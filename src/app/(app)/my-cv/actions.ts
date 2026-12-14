"use server";

import { eq } from "drizzle-orm";
import { revalidatePath } from "next/cache";
import { getTranslations } from "next-intl/server";
import { db } from "@/db";
import { publicCv } from "@/db/schema";
import { getOwnCv, isSlugTaken } from "@/lib/cv";
import { requireUser } from "@/lib/session";
import { deleteStoredFile } from "@/lib/storage";
import { cvSettingsSchema, type FormState } from "@/lib/validation";

export async function saveCvSettings(_prev: FormState, fd: FormData): Promise<FormState> {
  const current = await requireUser();
  const t = await getTranslations("cv");
  const cv = await getOwnCv(current.id);
  if (!cv) return { error: t("uploadFirst") };
  const parsed = cvSettingsSchema.safeParse(Object.fromEntries(fd.entries()));
  if (!parsed.success) return { error: t("slugInvalid"), fieldErrors: { slug: [t("slugInvalid")] } };
  if (await isSlugTaken(parsed.data.slug, current.id)) {
    return { error: t("slugTaken"), fieldErrors: { slug: [t("slugTaken")] } };
  }
  try {
    await db.update(publicCv).set(parsed.data).where(eq(publicCv.userId, current.id));
  } catch (e) {
    // Two users picking the same free address at the same moment: the unique index decides.
    if ((e as { code?: string }).code === "23505") return { error: t("slugTaken"), fieldErrors: { slug: [t("slugTaken")] } };
    throw e;
  }
  revalidatePath("/my-cv");
  revalidatePath(`/cv/${cv.slug}`);
  revalidatePath(`/cv/${parsed.data.slug}`);
  return { ok: true };
}

export async function deleteCv() {
  const current = await requireUser();
  const [row] = await db.delete(publicCv).where(eq(publicCv.userId, current.id)).returning();
  if (row) {
    await deleteStoredFile(row.storagePath);
    revalidatePath(`/cv/${row.slug}`);
  }
  revalidatePath("/my-cv");
}
