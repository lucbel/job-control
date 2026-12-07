import type { Metadata } from "next";
import Link from "next/link";

export const metadata: Metadata = { title: "Privacy policy" };

// TODO(owner): replace this placeholder with a privacy policy reviewed for GDPR compliance.
export default function PrivacyPage() {
  return (
    <main className="mx-auto max-w-2xl space-y-4 px-4 py-10 text-sm leading-6 text-slate-700">
      <h1 className="text-2xl font-semibold text-slate-900">Privacy policy</h1>
      <p className="rounded-md bg-amber-50 p-3 text-amber-800">
        Placeholder text. The operator of this site must replace it with a reviewed privacy policy before opening
        registration to the public.
      </p>
      <p>
        job-control stores the data you enter (your account, job processes, interviews, feedback, contacts and the
        documents you upload) on a server operated by the owner of moifi.com, only to provide this service.
      </p>
      <p>
        You can export all your data as CSV from Settings and delete your account at any time. Deleting the account
        removes your data and uploaded files permanently.
      </p>
      <p>Emails are sent only to confirm your account and to reset your password.</p>
      <Link href="/" className="text-blue-700 hover:underline">
        Back
      </Link>
    </main>
  );
}
