"use server";

import { eq } from "drizzle-orm";
import { cookies } from "next/headers";
import { revalidatePath } from "next/cache";
import { db } from "@/db";
import { user } from "@/db/schema";
import { getSession } from "@/lib/session";
import { isLocale, LOCALE_COOKIE } from "./config";

/** Changes the language: remembered in a cookie and, when signed in, in the user's settings. */
export async function changeLocale(locale: string) {
  if (!isLocale(locale)) return;
  (await cookies()).set(LOCALE_COOKIE, locale, { path: "/", maxAge: 60 * 60 * 24 * 365, sameSite: "lax" });
  const session = await getSession();
  if (session) await db.update(user).set({ locale, updatedAt: new Date() }).where(eq(user.id, session.user.id));
  revalidatePath("/", "layout");
}
