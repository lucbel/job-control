"use server";

import { eq } from "drizzle-orm";
import { cookies } from "next/headers";
import { revalidatePath } from "next/cache";
import { getTranslations } from "next-intl/server";
import { db } from "@/db";
import { user } from "@/db/schema";
import { LOCALE_COOKIE } from "@/i18n/config";
import { requireUser } from "@/lib/session";
import { formErrors, settingsSchema, type FormState } from "@/lib/validation";

export async function saveSettings(_prev: FormState, fd: FormData): Promise<FormState> {
  const current = await requireUser();
  const parsed = settingsSchema.safeParse(Object.fromEntries(fd.entries()));
  if (!parsed.success) return formErrors(parsed.error, await getTranslations("validation"));
  await db.update(user).set({ ...parsed.data, updatedAt: new Date() }).where(eq(user.id, current.id));
  // Keep the cookie in step, so the login page uses the same language after logging out.
  (await cookies()).set(LOCALE_COOKIE, parsed.data.locale, { path: "/", maxAge: 60 * 60 * 24 * 365, sameSite: "lax" });
  revalidatePath("/", "layout");
  return { ok: true };
}
