import { drizzle } from "drizzle-orm/postgres-js";
import postgres from "postgres";
import * as schema from "./schema";

/** PostgreSQL installed on the developer's computer, used in development when DATABASE_URL is not set. */
export const DEV_DATABASE_URL = "postgres://jobcontrol:jobcontrol@localhost:5432/jobcontrol";

const url = process.env.DATABASE_URL || (process.env.NODE_ENV === "production" ? undefined : DEV_DATABASE_URL);

// Catch values like "localhost:5432", which the driver would silently treat as a different server.
if (url && !/^postgres(ql)?:\/\//.test(url)) {
  throw new Error(
    `DATABASE_URL must start with postgres:// or postgresql:// (got "${url.replace(/:[^:@/]*@/, ":***@")}"). ` +
      "Example: postgres://jobcontrol:jobcontrol@localhost:5432/jobcontrol",
  );
}

const globalForDb = globalThis as unknown as { pgClient?: ReturnType<typeof postgres> };

// postgres() connects lazily, so importing this module during `next build` is safe
// even when DATABASE_URL is not set; the first query fails loudly instead.
const client =
  globalForDb.pgClient ?? postgres(url ?? "postgres://unset:unset@localhost:1/unset", { max: 10, onnotice: () => {} });
if (process.env.NODE_ENV !== "production") globalForDb.pgClient = client;

export const db = drizzle({ client, schema });
export type Db = typeof db;
export { schema };
