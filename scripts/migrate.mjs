// Applies pending Drizzle migrations and makes ADMIN_EMAIL an admin. Runs before the server starts.
import { drizzle } from "drizzle-orm/postgres-js";
import { migrate } from "drizzle-orm/postgres-js/migrator";
import postgres from "postgres";
import path from "node:path";
import { fileURLToPath } from "node:url";

const isProduction = process.env.NODE_ENV === "production";
// Same default as src/db/index.ts: a PostgreSQL installed on this computer (see README).
const url =
  process.env.DATABASE_URL || (isProduction ? undefined : "postgres://jobcontrol:jobcontrol@localhost:5432/jobcontrol");
if (!url) {
  console.error("[migrate] DATABASE_URL is not set");
  process.exit(1);
}
if (!/^postgres(ql)?:\/\//.test(url)) {
  console.error("[migrate] DATABASE_URL must start with postgres:// or postgresql://");
  process.exit(1);
}

const here = path.dirname(fileURLToPath(import.meta.url));
const migrationsFolder = process.env.MIGRATIONS_DIR ?? path.join(here, "..", "drizzle");

const sql = postgres(url, { max: 1, onnotice: () => {} });
let attempts = 0;
for (;;) {
  try {
    await sql`select 1`;
    break;
  } catch (e) {
    if (++attempts >= (isProduction ? 30 : 5)) {
      if (!isProduction) {
        console.error(
          `[migrate] cannot reach PostgreSQL at ${url.replace(/:[^:@/]*@/, ":***@")} (${e.code ?? e.message}).\n` +
            "[migrate] Is PostgreSQL installed and running, with the jobcontrol user and database? See README, Local development.",
        );
        process.exit(1);
      }
      throw e;
    }
    console.log("[migrate] waiting for the database…");
    await new Promise((r) => setTimeout(r, 2000));
  }
}

await migrate(drizzle({ client: sql }), { migrationsFolder });
console.log("[migrate] migrations applied");

const adminEmail = process.env.ADMIN_EMAIL?.trim().toLowerCase();
if (adminEmail) {
  const res = await sql`update "user" set role = 'admin' where lower(email) = ${adminEmail} and role is distinct from 'admin'`;
  if (res.count) console.log(`[migrate] ${adminEmail} is now an admin`);
}
await sql.end();
