import { execFileSync, spawnSync } from "node:child_process";
import { existsSync, readFileSync, writeFileSync } from "node:fs";
import path from "node:path";

import { readEnvAssignment, upsertEnvAssignment } from "./env-file.mjs";

const MEDUSA_DB_CONTAINER = "mtgcuberec-medusa-postgres";

function psql(sql, variables = {}) {
  const variableArgs = Object.entries(variables).flatMap(([name, value]) => [
    "-v",
    `${name}=${value}`,
  ]);
  return execFileSync(
    "docker",
    ["exec", "-i", MEDUSA_DB_CONTAINER, "psql", "-U", "medusa", "-d", "medusa", "-tA", ...variableArgs],
    { input: sql, encoding: "utf8", stdio: ["pipe", "pipe", "pipe"] },
  ).trim();
}

function readOptional(file) {
  return existsSync(file) ? readFileSync(file, "utf8") : "";
}

/**
 * Makes the local Medusa store usable without manual steps. Every step is
 * idempotent and non-fatal: failures are reported but never block `npm run dev`.
 */
export function bootstrapMedusa(cwd = process.cwd()) {
  const medusaDir = path.join(cwd, "apps/medusa-backend");
  if (!existsSync(medusaDir)) return;

  const warn = (message) => console.warn(`[medusa-bootstrap] ${message}`);
  const info = (message) => console.log(`[medusa-bootstrap] ${message}`);

  // 1. Seed region, shipping, products and the publishable key (safe to re-run).
  const seed = spawnSync("npm", ["run", "seed", "--workspace", "medusa-backend"], {
    cwd,
    stdio: "ignore",
  });
  if (seed.status !== 0) {
    warn("Seeding failed; run `npm run seed -w medusa-backend` to see why.");
  } else {
    info("Store seed is up to date.");
  }

  // 2. Create the admin user once, using the credentials in apps/medusa-backend/.env.
  const medusaEnv = readOptional(path.join(medusaDir, ".env"));
  const email = readEnvAssignment(medusaEnv, "MEDUSA_ADMIN_EMAIL");
  const password = readEnvAssignment(medusaEnv, "MEDUSA_ADMIN_PASSWORD");
  if (email && password) {
    try {
      const exists = psql(`select count(*) from "user" where email = :'email' and deleted_at is null;`, {
        email,
      });
      if (exists === "0") {
        const created = spawnSync("npx", ["medusa", "user", "--email", email, "--password", password], {
          cwd: medusaDir,
          env: { ...process.env, NODE_PATH: "./node_modules" },
          stdio: "ignore",
        });
        if (created.status === 0) info(`Created Medusa admin user ${email}.`);
        else warn("Could not create the Medusa admin user.");
      }
    } catch {
      warn("Could not check for the Medusa admin user.");
    }
  }

  // 3. Keep tcg-main's publishable key in sync with the Medusa database.
  try {
    const token = psql(
      `select token from api_key where type = 'publishable' and deleted_at is null and revoked_at is null order by created_at limit 1;`,
    );
    if (token) {
      const envFile = path.join(cwd, "tcg-main/.env.local");
      const current = readOptional(envFile);
      if (readEnvAssignment(current, "MEDUSA_PUBLISHABLE_KEY") !== token) {
        writeFileSync(envFile, upsertEnvAssignment(current, "MEDUSA_PUBLISHABLE_KEY", token), { mode: 0o600 });
        info("Updated MEDUSA_PUBLISHABLE_KEY in tcg-main/.env.local.");
      }
    } else {
      warn("No publishable API key found for tcg-main.");
    }
  } catch {
    warn("Could not read the publishable API key from the Medusa database.");
  }
}
