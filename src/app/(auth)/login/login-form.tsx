"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useCallback, useState } from "react";
import { Button, Field, Input } from "@/components/ui";
import { Turnstile } from "@/components/turnstile";
import { authClient } from "@/lib/auth-client";

export function LoginForm({ siteKey, canRegister }: { siteKey: string | null; canRegister: boolean }) {
  const router = useRouter();
  const [error, setError] = useState<string | null>(null);
  const [unverified, setUnverified] = useState(false);
  const [pending, setPending] = useState(false);
  const [captcha, setCaptcha] = useState<string | null>(null);
  const onToken = useCallback((t: string | null) => setCaptcha(t), []);

  async function onSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const form = new FormData(e.currentTarget);
    setPending(true);
    setError(null);
    setUnverified(false);
    const { error } = await authClient.signIn.email(
      {
        email: String(form.get("email")),
        password: String(form.get("password")),
        rememberMe: true,
        callbackURL: "/processes",
      },
      { headers: captcha ? { "x-captcha-response": captcha } : undefined },
    );
    setPending(false);
    if (error) {
      if (error.status === 403 && error.code === "EMAIL_NOT_VERIFIED") {
        setUnverified(true);
        setError("Confirm your email first. We have just sent you a new confirmation link.");
      } else if (error.status === 429) {
        setError("Too many attempts. Wait a minute and try again.");
      } else {
        setError(error.message ?? "Could not log in.");
      }
      return;
    }
    router.push("/processes");
    router.refresh();
  }

  return (
    <form onSubmit={onSubmit} className="space-y-4">
      <h1 className="text-xl font-semibold">Log in</h1>
      <Field label="Email" htmlFor="email">
        <Input id="email" name="email" type="email" autoComplete="email" required />
      </Field>
      <Field label="Password" htmlFor="password">
        <Input id="password" name="password" type="password" autoComplete="current-password" required />
      </Field>
      <Turnstile siteKey={siteKey} onToken={onToken} />
      {error && (
        <p role="alert" className={unverified ? "text-sm text-amber-700" : "text-sm text-red-600"}>
          {error}
        </p>
      )}
      <Button type="submit" className="w-full" disabled={pending || (!!siteKey && !captcha)}>
        {pending ? "Logging in…" : "Log in"}
      </Button>
      <div className="flex justify-between text-sm">
        <Link href="/forgot-password" className="text-blue-700 hover:underline">
          Forgot your password?
        </Link>
        {canRegister && (
          <Link href="/signup" className="text-blue-700 hover:underline">
            Create an account
          </Link>
        )}
      </div>
    </form>
  );
}
