import { spawn } from "node:child_process";
import { copyFileSync, mkdirSync } from "node:fs";
import { createRequire } from "node:module";
import { isIP } from "node:net";
import { networkInterfaces } from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";

const require = createRequire(import.meta.url);

function isPrivateIpv4(address) {
  const parts = address.split(".").map(Number);
  return parts[0] === 10
    || (parts[0] === 172 && parts[1] >= 16 && parts[1] <= 31)
    || (parts[0] === 192 && parts[1] === 168);
}

export function listLanIpv4Addresses(interfaces = networkInterfaces()) {
  return Object.entries(interfaces)
    .flatMap(([name, entries]) => (entries ?? []).map((entry) => ({ name, entry })))
    .filter(({ entry }) => entry.family === "IPv4" && !entry.internal && isPrivateIpv4(entry.address))
    .sort((left, right) => {
      const preferred = (name) => /^(en0|wi-?fi|wlan0)$/i.test(name) ? 0 : 1;
      return preferred(left.name) - preferred(right.name) || left.name.localeCompare(right.name);
    })
    .map(({ name, entry }) => ({ interface: name, address: entry.address }));
}

export function resolveTcgRecDevelopmentHost(environment = process.env, interfaces = networkInterfaces()) {
  const configured = environment.TCGREC_DEV_HOST?.trim();
  if (configured) {
    if (isIP(configured) !== 4 || !isPrivateIpv4(configured)) {
      throw new Error("TCGREC_DEV_HOST must be a private IPv4 address reachable by your phone.");
    }
    return configured;
  }
  const addresses = listLanIpv4Addresses(interfaces);
  if (!addresses[0]) {
    throw new Error("No private LAN IPv4 address was found. Connect this computer to the phone's network or set TCGREC_DEV_HOST.");
  }
  return addresses[0].address;
}

export function tcgRecDevelopmentUrl(host, port = 3003) {
  return `https://${host}:${port}`;
}

async function start() {
  const useHttps = process.env.TCGREC_DEV_HTTPS === "1" || process.argv.includes("--https");
  const nextBin = require.resolve("next/dist/bin/next");
  const args = [nextBin, "dev", "-p", "3003"];
  const environment = { ...process.env };

  if (useHttps) {
    const host = resolveTcgRecDevelopmentHost(environment);
    const publicUrl = environment.TCGREC_PUBLIC_URL?.trim() || tcgRecDevelopmentUrl(host);
    const { createSelfSignedCertificate } = require("next/dist/lib/mkcert");
    const certificate = await createSelfSignedCertificate(host, "certificates");
    if (!certificate) throw new Error("Next.js could not create the trusted development certificate.");

    const certificateDirectory = path.resolve(process.cwd(), "certificates");
    const phoneCaPath = path.join(certificateDirectory, "tcgrec-dev-root-ca.crt");
    mkdirSync(certificateDirectory, { recursive: true });
    copyFileSync(certificate.rootCA, phoneCaPath);

    environment.TCGREC_PUBLIC_URL = publicUrl;
    args.push(
      "-H", "0.0.0.0",
      "--experimental-https",
      "--experimental-https-key", certificate.key,
      "--experimental-https-cert", certificate.cert,
      "--experimental-https-ca", certificate.rootCA,
    );

    console.log(`TCGRec secure phone URL: ${publicUrl}`);
    console.log(`Phone CA certificate: ${phoneCaPath}`);
    console.log("Install and fully trust that CA once on the phone before opening the secure URL.");
  }

  const child = spawn(process.execPath, args, {
    cwd: process.cwd(),
    env: environment,
    stdio: "inherit",
  });

  for (const signal of ["SIGINT", "SIGTERM"]) {
    process.once(signal, () => child.kill(signal));
  }
  child.once("error", (error) => {
    console.error(`Failed to start TCGRec: ${error.message}`);
    process.exitCode = 1;
  });
  child.once("exit", (code, signal) => {
    if (signal) process.kill(process.pid, signal);
    else process.exitCode = code ?? 1;
  });
}

const invokedPath = process.argv[1] ? path.resolve(process.argv[1]) : "";
if (invokedPath === fileURLToPath(import.meta.url)) await start();
