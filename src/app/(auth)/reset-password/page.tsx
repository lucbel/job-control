import type { Metadata } from "next";
import Link from "next/link";
import { getTranslations } from "next-intl/server";
import { ResetPasswordForm } from "./reset-password-form";

export async function generateMetadata(): Promise<Metadata> {
  return { title: (await getTranslations("auth"))("newPasswordTitle") };
}

export default async function ResetPasswordPage({ searchParams }: PageProps<"/reset-password">) {
  const { token, error } = await searchParams;
  if (typeof token !== "string" || error) {
    const t = await getTranslations("auth");
    return (
      <div className="space-y-3">
        <h1 className="text-xl font-semibold">{t("linkInvalidTitle")}</h1>
        <p className="text-sm text-slate-600">{t("linkInvalid")}</p>
        <Link href="/forgot-password" className="text-sm text-blue-700 hover:underline">
          {t("sendNewLink")}
        </Link>
      </div>
    );
  }
  return <ResetPasswordForm token={token} />;
}
