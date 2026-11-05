#!/usr/bin/env node

import { spawnSync } from "node:child_process";

import { MARKETPLACE_SAMPLE_SELLERS } from "@repo/marketplace-sample-data";
import {
  disconnectTcgRecMarketplaceUsers,
  seedTcgRecMarketplaceUsers,
} from "../mtg-main/scripts/seed-tcgrec-marketplace-users.mjs";

async function main() {
  console.log("Seeding TCGRec marketplace sample users in the core database…");
  const users = await seedTcgRecMarketplaceUsers();
  const usersByEmail = new Map(users.map((user) => [user.email, user]));
  const userMap = Object.fromEntries(
    MARKETPLACE_SAMPLE_SELLERS.map((fixture) => {
      const user = usersByEmail.get(fixture.email);
      if (!user)
        throw new Error(
          `Core marketplace user was not created: ${fixture.email}`,
        );
      return [fixture.email, user.id];
    }),
  );

  console.log("Seeding seller profiles, card inventory, and offers in Medusa…");
  const result = spawnSync(
    "npm",
    ["run", "seed:marketplace-samples", "--workspace", "medusa-backend"],
    {
      cwd: process.cwd(),
      env: { ...process.env, TCGREC_SAMPLE_USER_MAP: JSON.stringify(userMap) },
      stdio: "inherit",
    },
  );
  if (result.error) throw result.error;
  if (result.status !== 0)
    throw new Error(
      `Medusa marketplace sample seed failed with exit code ${result.status}.`,
    );
  console.log("TCGRec marketplace sample data is ready.");
}

main()
  .catch((error) => {
    console.error(error);
    process.exitCode = 1;
  })
  .finally(disconnectTcgRecMarketplaceUsers);
