// Applies pending Drizzle migrations and makes ADMIN_EMAIL an admin. Runs before the server starts.
import { drizzle } from "drizzle-orm/postgres-js";
import { migrate } from "drizzle-orm/postgres-js/migrator";
import postgres from "postgres";
import path from "node:path";
import { fileURLToPath } from "node:url";

const url = process.env.DATABASE_URL;
if (!url || url.startsWith("pglite:")) {
  // Mock database: the app applies migrations itself when it starts (src/db/mock.ts).
  if (url || process.env.NODE_ENV !== "production") {
    console.log("[migrate] mock database (PGlite): migrations run when the app starts");
    process.exit(0);
  }
  console.error("[migrate] DATABASE_URL is not set");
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
    if (++attempts >= 30) throw e;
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
