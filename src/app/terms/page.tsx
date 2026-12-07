import type { Metadata } from "next";
import Link from "next/link";

export const metadata: Metadata = { title: "Terms" };

// TODO(owner): replace this placeholder with the real terms of use and legal notice.
export default function TermsPage() {
  return (
    <main className="mx-auto max-w-2xl space-y-4 px-4 py-10 text-sm leading-6 text-slate-700">
      <h1 className="text-2xl font-semibold text-slate-900">Terms of use</h1>
      <p className="rounded-md bg-amber-50 p-3 text-amber-800">
        Placeholder text. The operator of this site must replace it with reviewed terms and a legal notice.
      </p>
      <p>
        job-control is provided as is, without warranty. Do not upload documents you are not allowed to store. Accounts
        that abuse the service may be blocked or deleted.
      </p>
      <Link href="/" className="text-blue-700 hover:underline">
        Back
      </Link>
    </main>
  );
}
