"use client";

import Link from "next/link";
import { useCallback, useState } from "react";
import { Button, Field, Input } from "@/components/ui";
import { Turnstile } from "@/components/turnstile";
import { authClient } from "@/lib/auth-client";

export function ForgotPasswordForm({ siteKey }: { siteKey: string | null }) {
  const [done, setDone] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [pending, setPending] = useState(false);
  const [captcha, setCaptcha] = useState<string | null>(null);
  const onToken = useCallback((t: string | null) => setCaptcha(t), []);

  async function onSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const form = new FormData(e.currentTarget);
    setPending(true);
    setError(null);
    const { error } = await authClient.requestPasswordReset(
      { email: String(form.get("email")).trim(), redirectTo: "/reset-password" },
      { headers: captcha ? { "x-captcha-response": captcha } : undefined },
    );
    setPending(false);
    if (error) {
      setError(error.status === 429 ? "Too many requests. Try again in a few minutes." : (error.message ?? "Something went wrong."));
      return;
    }
    setDone(true);
  }

  if (done) {
    return (
      <div className="space-y-3">
        <h1 className="text-xl font-semibold">Check your email</h1>
        <p className="text-sm text-slate-600">If an account exists for that address, we sent a link to reset the password.</p>
        <Link href="/login" className="text-sm text-blue-700 hover:underline">
          Back to log in
        </Link>
      </div>
    );
  }

  return (
    <form onSubmit={onSubmit} className="space-y-4">
      <h1 className="text-xl font-semibold">Reset your password</h1>
      <Field label="Email" htmlFor="email">
        <Input id="email" name="email" type="email" autoComplete="email" required />
      </Field>
      <Turnstile siteKey={siteKey} onToken={onToken} />
      {error && <p role="alert" className="text-sm text-red-600">{error}</p>}
      <Button type="submit" className="w-full" disabled={pending || (!!siteKey && !captcha)}>
        {pending ? "Sending…" : "Send reset link"}
      </Button>
      <Link href="/login" className="block text-sm text-blue-700 hover:underline">
        Back to log in
      </Link>
    </form>
  );
}
