import { drizzle as drizzlePostgres } from "drizzle-orm/postgres-js";
import { drizzle as drizzlePglite } from "drizzle-orm/pglite";
import { PGlite } from "@electric-sql/pglite";
import postgres from "postgres";
import fs from "node:fs";
import path from "node:path";
import * as schema from "./schema";

/**
 * Database connection.
 *
 * - DATABASE_URL=postgres://...      real PostgreSQL (production, Docker Compose).
 * - DATABASE_URL=pglite:<folder>     mock database: PostgreSQL compiled to WebAssembly, running
 *   DATABASE_URL=pglite:memory       inside the Node process. No server to install. Data is kept in
 *                                    <folder> (or lost on restart with "memory"). Migrations and demo
 *                                    data are applied at startup (see src/db/mock.ts).
 * - DATABASE_URL unset (development) same as pglite:./data/pglite.
 */
const url =
  process.env.DATABASE_URL ||
  (process.env.NODE_ENV === "production" ? undefined : "pglite:./data/pglite");

export const isMockDb = !!url?.startsWith("pglite:");

// Catch values like "localhost:5432", which the driver would silently treat as a different server.
if (url && !isMockDb && !/^postgres(ql)?:\/\//.test(url)) {
  throw new Error(
    `DATABASE_URL must start with postgres://, postgresql:// or pglite: (got "${url.replace(/:[^:@/]*@/, ":***@")}"). ` +
      "Leave it empty in development to use the mock database.",
  );
}

function pgliteDataDir(u: string) {
  const target = u.slice("pglite:".length);
  if (!target || target === "memory") return undefined; // in-memory
  const dir = path.resolve(/*turbopackIgnore: true*/ target);
  fs.mkdirSync(path.dirname(dir), { recursive: true });
  return dir;
}

type GlobalDb = { pgClient?: ReturnType<typeof postgres>; pglite?: PGlite };
const globalForDb = globalThis as unknown as GlobalDb;

function createDb() {
  if (isMockDb) {
    const client = globalForDb.pglite ?? new PGlite(pgliteDataDir(url!));
    globalForDb.pglite = client;
    // Both drivers expose the same Drizzle query API; the cast keeps one type for the app.
    return drizzlePglite({ client, schema }) as unknown as ReturnType<typeof drizzlePostgres<typeof schema>>;
  }
  // postgres() connects lazily, so importing this module during `next build` is safe
  // even when DATABASE_URL is not set; the first query fails loudly instead.
  const client =
    globalForDb.pgClient ?? postgres(url ?? "postgres://unset:unset@localhost:1/unset", { max: 10 });
  if (process.env.NODE_ENV !== "production") globalForDb.pgClient = client;
  return drizzlePostgres({ client, schema });
}

export const db = createDb();
export type Db = typeof db;
export { schema };

/** The PGlite instance when running on the mock database. */
export function mockClient() {
  return globalForDb.pglite;
}
