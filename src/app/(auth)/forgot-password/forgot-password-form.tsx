"use client";

import Link from "next/link";
import { useCallback, useState } from "react";
import { useTranslations } from "next-intl";
import { Button, Field, Input } from "@/components/ui";
import { Turnstile } from "@/components/turnstile";
import { authClient } from "@/lib/auth-client";
import { authErrorMessage } from "@/lib/auth-errors";

export function ForgotPasswordForm({ siteKey }: { siteKey: string | null }) {
  const t = useTranslations("auth");
  const tc = useTranslations("common");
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
      setError(error.status === 429 ? t("tooManyRequests") : authErrorMessage(error, t));
      return;
    }
    setDone(true);
  }

  if (done) {
    return (
      <div className="space-y-3">
        <h1 className="text-xl font-semibold">{t("checkEmail")}</h1>
        <p className="text-sm text-slate-600">{t("resetSent")}</p>
        <Link href="/login" className="text-sm text-blue-700 hover:underline">
          {t("backToLogin")}
        </Link>
      </div>
    );
  }

  return (
    <form onSubmit={onSubmit} className="space-y-4">
      <h1 className="text-xl font-semibold">{t("resetTitle")}</h1>
      <Field label={tc("email")} htmlFor="email">
        <Input id="email" name="email" type="email" autoComplete="email" required />
      </Field>
      <Turnstile siteKey={siteKey} onToken={onToken} />
      {error && <p role="alert" className="text-sm text-red-600">{error}</p>}
      <Button type="submit" className="w-full" disabled={pending || (!!siteKey && !captcha)}>
        {pending ? t("sending") : t("sendResetLink")}
      </Button>
      <Link href="/login" className="block text-sm text-blue-700 hover:underline">
        {t("backToLogin")}
      </Link>
    </form>
  );
}
