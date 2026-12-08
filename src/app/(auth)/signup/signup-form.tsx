"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useCallback, useState } from "react";
import { Button, Field, Input } from "@/components/ui";
import { Turnstile } from "@/components/turnstile";
import { authClient } from "@/lib/auth-client";

export function SignupForm({ siteKey, verifyEmail }: { siteKey: string | null; verifyEmail: boolean }) {
  const router = useRouter();
  const [error, setError] = useState<string | null>(null);
  const [sentTo, setSentTo] = useState<string | null>(null);
  const [pending, setPending] = useState(false);
  const [captcha, setCaptcha] = useState<string | null>(null);
  const onToken = useCallback((t: string | null) => setCaptcha(t), []);

  async function onSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const form = new FormData(e.currentTarget);
    const password = String(form.get("password"));
    if (password !== String(form.get("confirm"))) {
      setError("The passwords do not match.");
      return;
    }
    setPending(true);
    setError(null);
    const email = String(form.get("email")).trim();
    const { error } = await authClient.signUp.email(
      { name: String(form.get("name")).trim(), email, password, callbackURL: "/processes" },
      { headers: captcha ? { "x-captcha-response": captcha } : undefined },
    );
    setPending(false);
    if (error) {
      setError(error.status === 429 ? "Too many sign-ups from your network. Try again later." : (error.message ?? "Could not create the account."));
      return;
    }
    if (!verifyEmail) {
      // Email verification is off (local development): the account is already signed in.
      router.replace("/processes");
      router.refresh();
      return;
    }
    setSentTo(email);
  }

  if (sentTo) {
    return (
      <div className="space-y-3">
        <h1 className="text-xl font-semibold">Check your email</h1>
        <p className="text-sm text-slate-600">
          We sent a confirmation link to <strong>{sentTo}</strong>. Open it to activate your account. The link is valid for
          24 hours.
        </p>
        <Link href="/login" className="text-sm text-blue-700 hover:underline">
          Back to log in
        </Link>
      </div>
    );
  }

  return (
    <form onSubmit={onSubmit} className="space-y-4">
      <h1 className="text-xl font-semibold">Create an account</h1>
      <Field label="Name" htmlFor="name">
        <Input id="name" name="name" autoComplete="name" required maxLength={200} />
      </Field>
      <Field label="Email" htmlFor="email">
        <Input id="email" name="email" type="email" autoComplete="email" required />
      </Field>
      <Field label="Password" htmlFor="password" hint="At least 10 characters.">
        <Input id="password" name="password" type="password" autoComplete="new-password" minLength={10} required />
      </Field>
      <Field label="Repeat password" htmlFor="confirm">
        <Input id="confirm" name="confirm" type="password" autoComplete="new-password" minLength={10} required />
      </Field>
      <label className="flex items-start gap-2 text-sm text-slate-700">
        <input type="checkbox" name="terms" required className="mt-1" />
        <span>
          I accept the{" "}
          <Link href="/terms" target="_blank" className="text-blue-700 hover:underline">
            terms
          </Link>{" "}
          and the{" "}
          <Link href="/privacy" target="_blank" className="text-blue-700 hover:underline">
            privacy policy
          </Link>
          .
        </span>
      </label>
      <Turnstile siteKey={siteKey} onToken={onToken} />
      {error && (
        <p role="alert" className="text-sm text-red-600">
          {error}
        </p>
      )}
      <Button type="submit" className="w-full" disabled={pending || (!!siteKey && !captcha)}>
        {pending ? "Creating account…" : "Create account"}
      </Button>
      <p className="text-sm text-slate-600">
        Already have an account?{" "}
        <Link href="/login" className="text-blue-700 hover:underline">
          Log in
        </Link>
      </p>
    </form>
  );
}
