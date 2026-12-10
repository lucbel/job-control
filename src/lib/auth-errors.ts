/** Translated text for a Better Auth client error (by its code), with a generic fallback. */
export function authErrorMessage(
  error: { code?: string; status?: number } | null | undefined,
  // eslint-disable-next-line @typescript-eslint/no-explicit-any -- next-intl's translator only accepts its own literal keys
  t: { (key: any): string; has(key: any): boolean },
) {
  const key = error?.code ? `errors.${error.code}` : null;
  return key && t.has(key) ? t(key) : t("errors.generic");
}
