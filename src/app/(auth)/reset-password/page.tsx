import type { Metadata } from "next";
import Link from "next/link";
import { ResetPasswordForm } from "./reset-password-form";

export const metadata: Metadata = { title: "Choose a new password" };

export default async function ResetPasswordPage({ searchParams }: PageProps<"/reset-password">) {
  const { token, error } = await searchParams;
  if (typeof token !== "string" || error) {
    return (
      <div className="space-y-3">
        <h1 className="text-xl font-semibold">Link not valid</h1>
        <p className="text-sm text-slate-600">This reset link is invalid or has expired. Ask for a new one.</p>
        <Link href="/forgot-password" className="text-sm text-blue-700 hover:underline">
          Send a new link
        </Link>
      </div>
    );
  }
  return <ResetPasswordForm token={token} />;
}
