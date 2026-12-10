"use client";

import { useLocale, useTranslations } from "next-intl";
import { useRouter } from "next/navigation";
import { useTransition } from "react";
import { changeLocale } from "@/i18n/actions";
import { LOCALE_NAMES, LOCALES } from "@/i18n/config";
import { cx } from "@/components/ui";

/** Language select: saves the choice (cookie, and the user's settings when signed in) and re-renders. */
export function LanguagePicker({ className, id = "language" }: { className?: string; id?: string }) {
  const t = useTranslations("common");
  const locale = useLocale();
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  return (
    <select
      id={id}
      aria-label={t("language")}
      value={locale}
      disabled={pending}
      onChange={(e) => {
        const next = e.target.value;
        startTransition(async () => {
          await changeLocale(next);
          router.refresh();
        });
      }}
      className={cx(
        "rounded-md border border-slate-300 bg-white px-2 py-1 text-sm text-slate-700 focus:border-blue-500 focus:outline-none",
        className,
      )}
    >
      {LOCALES.map((l) => (
        <option key={l} value={l} lang={l}>
          {LOCALE_NAMES[l]}
        </option>
      ))}
    </select>
  );
}
