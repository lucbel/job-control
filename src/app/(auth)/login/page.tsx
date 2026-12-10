import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { getTranslations } from "next-intl/server";
import { registrationOpen } from "@/lib/auth";
import { getSession } from "@/lib/session";
import { LoginForm } from "./login-form";

export async function generateMetadata(): Promise<Metadata> {
  return { title: (await getTranslations("auth"))("logIn") };
}

export default async function LoginPage() {
  if (await getSession()) redirect("/processes");
  return <LoginForm siteKey={process.env.TURNSTILE_SITE_KEY || null} canRegister={registrationOpen()} />;
}
