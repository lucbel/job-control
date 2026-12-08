import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { emailVerificationEnabled, registrationOpen } from "@/lib/auth";
import { getSession } from "@/lib/session";
import { SignupForm } from "./signup-form";

export const metadata: Metadata = { title: "Create an account" };

export default async function SignupPage() {
  if (await getSession()) redirect("/processes");
  if (!registrationOpen()) {
    return (
      <div className="space-y-2">
        <h1 className="text-xl font-semibold">Registration is closed</h1>
        <p className="text-sm text-slate-600">New accounts cannot be created at the moment.</p>
      </div>
    );
  }
  return <SignupForm siteKey={process.env.TURNSTILE_SITE_KEY || null} verifyEmail={emailVerificationEnabled()} />;
}
