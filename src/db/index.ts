import { drizzle } from "drizzle-orm/postgres-js";
import postgres from "postgres";
import * as schema from "./schema";

const globalForDb = globalThis as unknown as { pgClient?: ReturnType<typeof postgres> };

// postgres() connects lazily, so importing this module during `next build` is safe
// even when DATABASE_URL is not set; the first query fails loudly instead.
const client =
  globalForDb.pgClient ??
  postgres(process.env.DATABASE_URL ?? "postgres://unset:unset@localhost:1/unset", { max: 10 });
if (process.env.NODE_ENV !== "production") globalForDb.pgClient = client;

export const db = drizzle({ client, schema });
export type Db = typeof db;
export { schema };
