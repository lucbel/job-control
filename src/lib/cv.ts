import "server-only";
import { eq } from "drizzle-orm";
import { db } from "@/db";
import { publicCv, user } from "@/db/schema";
import { slugify } from "@/lib/validation";

export async function getOwnCv(userId: string) {
  const [row] = await db.select().from(publicCv).where(eq(publicCv.userId, userId));
  return row ?? null;
}

/** The CV at /cv/<slug> with its owner's name, published or not (callers decide who may see it). */
export async function getCvBySlug(slug: string) {
  const [row] = await db
    .select({ cv: publicCv, ownerName: user.name })
    .from(publicCv)
    .innerJoin(user, eq(user.id, publicCv.userId))
    .where(eq(publicCv.slug, slug));
  return row ?? null;
}

export async function isSlugTaken(slug: string, exceptUserId: string) {
  const [row] = await db.select({ userId: publicCv.userId }).from(publicCv).where(eq(publicCv.slug, slug));
  return !!row && row.userId !== exceptUserId;
}

/** A free slug based on the user's name: "rodrigo", then "rodrigo-2", "rodrigo-3"… */
export async function suggestSlug(name: string, userId: string) {
  const base = slugify(name).slice(0, 34).replace(/-+$/g, "");
  for (let i = 1; i < 1000; i++) {
    const candidate = i === 1 ? base : `${base}-${i}`;
    if (!(await isSlugTaken(candidate, userId))) return candidate;
  }
  return `${base}-${crypto.randomUUID().slice(0, 5)}`;
}
