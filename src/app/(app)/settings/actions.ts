"use server";

import { eq } from "drizzle-orm";
import { revalidatePath } from "next/cache";
import { db } from "@/db";
import { user } from "@/db/schema";
import { requireUser } from "@/lib/session";
import { formErrors, settingsSchema, type FormState } from "@/lib/validation";

export async function saveSettings(_prev: FormState, fd: FormData): Promise<FormState> {
  const current = await requireUser();
  const parsed = settingsSchema.safeParse(Object.fromEntries(fd.entries()));
  if (!parsed.success) return formErrors(parsed.error);
  await db.update(user).set({ ...parsed.data, updatedAt: new Date() }).where(eq(user.id, current.id));
  revalidatePath("/", "layout");
  return { ok: true };
}
