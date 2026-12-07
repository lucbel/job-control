import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { registrationOpen } from "@/lib/auth";
import { getSession } from "@/lib/session";
import { LoginForm } from "./login-form";

export const metadata: Metadata = { title: "Log in" };

export default async function LoginPage() {
  if (await getSession()) redirect("/processes");
  return <LoginForm siteKey={process.env.TURNSTILE_SITE_KEY || null} canRegister={registrationOpen()} />;
}
