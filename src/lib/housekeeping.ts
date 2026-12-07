import { and, eq, lt } from "drizzle-orm";
import { db } from "@/db";
import { user, verification } from "@/db/schema";

const DAY = 24 * 60 * 60 * 1000;

/** Deletes accounts that never confirmed their email after 7 days, and expired verification tokens. */
export async function cleanUp() {
  const cutoff = new Date(Date.now() - 7 * DAY);
  const removed = await db
    .delete(user)
    .where(and(eq(user.emailVerified, false), lt(user.createdAt, cutoff)))
    .returning({ id: user.id });
  await db.delete(verification).where(lt(verification.expiresAt, new Date()));
  if (removed.length) console.log(`[housekeeping] removed ${removed.length} unverified account(s)`);
}

let started = false;
export function startHousekeeping() {
  if (started || process.env.NEXT_PHASE === "phase-production-build") return;
  started = true;
  const run = () => cleanUp().catch((e) => console.error("[housekeeping] failed", e));
  setTimeout(run, 60_000).unref();
  setInterval(run, 6 * 60 * 60 * 1000).unref();
}
