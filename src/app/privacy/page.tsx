import type { Metadata } from "next";
import Link from "next/link";
import { getTranslations } from "next-intl/server";

export async function generateMetadata(): Promise<Metadata> {
  return { title: (await getTranslations("legal"))("privacyTitle") };
}

// TODO(owner): replace this placeholder (messages/*.json, "legal") with a privacy policy reviewed for GDPR compliance.
export default async function PrivacyPage() {
  const t = await getTranslations("legal");
  const tc = await getTranslations("common");
  return (
    <main className="mx-auto max-w-2xl space-y-4 px-4 py-10 text-sm leading-6 text-slate-700">
      <h1 className="text-2xl font-semibold text-slate-900">{t("privacyTitle")}</h1>
      <p className="rounded-md bg-amber-50 p-3 text-amber-800">{t("privacyPlaceholder")}</p>
      <p>{t("privacy1")}</p>
      <p>{t("privacy2")}</p>
      <p>{t("privacy3")}</p>
      <Link href="/" className="text-blue-700 hover:underline">
        {tc("back")}
      </Link>
    </main>
  );
}
