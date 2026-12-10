import Link from "next/link";
import { getTranslations } from "next-intl/server";
import { LanguagePicker } from "@/components/language-picker";

export default async function AuthLayout({ children }: { children: React.ReactNode }) {
  const t = await getTranslations("common");
  return (
    <main className="flex min-h-dvh flex-col items-center justify-center px-4 py-10">
      <Link href="/" className="mb-6 flex items-center gap-2 text-lg font-semibold text-slate-900">
        <img src="/icon.svg" alt="" className="h-8 w-8" />
        job-control
      </Link>
      <div className="w-full max-w-sm rounded-xl border border-slate-200 bg-white p-6 shadow-sm">{children}</div>
      <div className="mt-6 flex items-center gap-3 text-xs text-slate-500">
        <Link href="/privacy" className="hover:underline">{t("privacy")}</Link>
        <span aria-hidden>·</span>
        <Link href="/terms" className="hover:underline">{t("terms")}</Link>
        <span aria-hidden>·</span>
        <LanguagePicker className="text-xs" />
      </div>
    </main>
  );
}
