// Launcher: if a local extra-CA bundle exists (corporate/school TLS proxy) and
// NODE_EXTRA_CA_CERTS isn't already set, re-exec Node with it configured, then
// run the requested script. Keeps `npm run dev|check|mint-key` working behind
// an intercepting firewall without any per-machine shell setup.
import { existsSync } from "node:fs";
import { spawnSync } from "node:child_process";
import { fileURLToPath, pathToFileURL } from "node:url";
import { dirname, resolve } from "node:path";

const root = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const caPath = resolve(root, "certs/extra-ca.pem");
const [target, ...rest] = process.argv.slice(2);

if (!target) {
  console.error("usage: node scripts/run.mjs <script.mjs> [args...]");
  process.exit(1);
}

if (existsSync(caPath) && !process.env.NODE_EXTRA_CA_CERTS) {
  const r = spawnSync(process.execPath, [resolve(root, target), ...rest], {
    stdio: "inherit",
    env: { ...process.env, NODE_EXTRA_CA_CERTS: caPath },
  });
  process.exit(r.status ?? 1);
} else {
  await import(pathToFileURL(resolve(root, target)).href);
}
