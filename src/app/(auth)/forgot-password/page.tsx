import type { Metadata } from "next";
import { connection } from "next/server";
import { getTranslations } from "next-intl/server";
import { ForgotPasswordForm } from "./forgot-password-form";

export async function generateMetadata(): Promise<Metadata> {
  return { title: (await getTranslations("auth"))("resetTitle") };
}

export default async function ForgotPasswordPage() {
  await connection(); // read TURNSTILE_SITE_KEY at request time, not build time
  return <ForgotPasswordForm siteKey={process.env.TURNSTILE_SITE_KEY || null} />;
}
