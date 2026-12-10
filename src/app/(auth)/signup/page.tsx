import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { getTranslations } from "next-intl/server";
import { emailVerificationEnabled, registrationOpen } from "@/lib/auth";
import { getSession } from "@/lib/session";
import { SignupForm } from "./signup-form";

export async function generateMetadata(): Promise<Metadata> {
  return { title: (await getTranslations("auth"))("createAccountTitle") };
}

export default async function SignupPage() {
  if (await getSession()) redirect("/processes");
  if (!registrationOpen()) {
    const t = await getTranslations("auth");
    return (
      <div className="space-y-2">
        <h1 className="text-xl font-semibold">{t("registrationClosedTitle")}</h1>
        <p className="text-sm text-slate-600">{t("registrationClosed")}</p>
      </div>
    );
  }
  return <SignupForm siteKey={process.env.TURNSTILE_SITE_KEY || null} verifyEmail={emailVerificationEnabled()} />;
}
