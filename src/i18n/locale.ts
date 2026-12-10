import "server-only";
import { cookies, headers } from "next/headers";
import { getSession } from "@/lib/session";
import { DEFAULT_LOCALE, isLocale, LOCALE_COOKIE, localeFromAcceptLanguage, type Locale } from "./config";

/**
 * The language for this request, in order of preference:
 * 1. the signed-in user's setting, 2. the language cookie (chosen on the login page, for example),
 * 3. the browser's Accept-Language header, 4. English.
 */
export async function resolveLocale(): Promise<Locale> {
  const session = await getSession().catch(() => null);
  const userLocale = (session?.user as { locale?: string | null } | undefined)?.locale;
  if (isLocale(userLocale)) return userLocale;
  const cookie = (await cookies()).get(LOCALE_COOKIE)?.value;
  if (isLocale(cookie)) return cookie;
  return localeFromAcceptLanguage((await headers()).get("accept-language")) ?? DEFAULT_LOCALE;
}
