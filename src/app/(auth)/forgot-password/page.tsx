import type { Metadata } from "next";
import { connection } from "next/server";
import { ForgotPasswordForm } from "./forgot-password-form";

export const metadata: Metadata = { title: "Reset your password" };

export default async function ForgotPasswordPage() {
  await connection(); // read TURNSTILE_SITE_KEY at request time, not build time
  return <ForgotPasswordForm siteKey={process.env.TURNSTILE_SITE_KEY || null} />;
}
