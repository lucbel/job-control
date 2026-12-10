// Starts the production build against an empty test database for the Playwright tests.
// Run through `npm run test:e2e` (which builds first). Never point it at a real database:
// the database name must end in "_test", and its tables are dropped on every run.
import { spawn, spawnSync } from "node:child_process";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import postgres from "postgres";

const root = path.join(path.dirname(fileURLToPath(import.meta.url)), "..");
const url = process.env.E2E_DATABASE_URL ?? "postgres://jobcontrol:jobcontrol@127.0.0.1:5432/jobcontrol_test";
const dbName = new URL(url).pathname.slice(1);
if (!dbName.endsWith("_test")) {
  console.error(`[e2e] refusing to use database "${dbName}": its name must end in _test`);
  process.exit(1);
}
const port = process.env.E2E_PORT ?? "3100";
const tmp = path.join(root, ".e2e");

// 1. Empty database
const sql = postgres(url, { max: 1, onnotice: () => {} });
try {
  await sql.unsafe('drop schema if exists drizzle cascade; drop schema if exists public cascade; create schema public;');
} catch (e) {
  console.error(`[e2e] cannot prepare ${url.replace(/:[^:@/]*@/, ":***@")}: ${e.message}`);
  console.error('[e2e] create it once with: psql -U postgres -c "CREATE DATABASE jobcontrol_test OWNER jobcontrol;"');
  process.exit(1);
}
await sql.end();

// 2. Migrations
const env = {
  ...process.env,
  NODE_ENV: "production",
  DATABASE_URL: url,
  PORT: port,
  HOSTNAME: "127.0.0.1",
  BETTER_AUTH_URL: `http://localhost:${port}`,
  BETTER_AUTH_SECRET: "e2e-test-secret-0123456789abcdef0123456789",
  ADMIN_EMAIL: "admin@e2e.test",
  REGISTRATION_MODE: "open",
  EMAIL_VERIFICATION: "on",
  MAIL_OUTBOX_DIR: path.join(tmp, "outbox"),
  UPLOAD_DIR: path.join(tmp, "uploads"),
  SMTP_HOST: "",
  TURNSTILE_SITE_KEY: "",
  TURNSTILE_SECRET_KEY: "",
  DEMO_DATA: "false",
  AUTH_RATE_LIMIT: "off",
};
fs.rmSync(tmp, { recursive: true, force: true });
fs.mkdirSync(env.MAIL_OUTBOX_DIR, { recursive: true });
fs.mkdirSync(env.UPLOAD_DIR, { recursive: true });
const m = spawnSync(process.execPath, [path.join(root, "scripts/migrate.mjs")], { env, stdio: "inherit" });
if (m.status !== 0) process.exit(m.status ?? 1);

// 3. Standalone server (same as production)
const standalone = path.join(root, ".next/standalone");
if (!fs.existsSync(path.join(standalone, "server.js"))) {
  console.error("[e2e] no build found: run `npm run build` first (npm run test:e2e does it)");
  process.exit(1);
}
fs.cpSync(path.join(root, ".next/static"), path.join(standalone, ".next/static"), { recursive: true });
fs.cpSync(path.join(root, "public"), path.join(standalone, "public"), { recursive: true });
const server = spawn(process.execPath, ["server.js"], { cwd: standalone, env, stdio: "inherit" });
for (const sig of ["SIGINT", "SIGTERM"]) process.on(sig, () => server.kill(sig));
server.on("exit", (code) => process.exit(code ?? 0));
