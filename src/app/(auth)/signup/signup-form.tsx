"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useLocale, useTranslations } from "next-intl";
import { useCallback, useState } from "react";
import { Button, Field, Input } from "@/components/ui";
import { Turnstile } from "@/components/turnstile";
import { authClient } from "@/lib/auth-client";
import { authErrorMessage } from "@/lib/auth-errors";

export function SignupForm({ siteKey, verifyEmail }: { siteKey: string | null; verifyEmail: boolean }) {
  const t = useTranslations("auth");
  const tc = useTranslations("common");
  const locale = useLocale();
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
      setError(t("passwordsDoNotMatch"));
      return;
    }
    setPending(true);
    setError(null);
    const email = String(form.get("email")).trim();
    const { error } = await authClient.signUp.email(
      { name: String(form.get("name")).trim(), email, password, locale, callbackURL: "/processes" },
      { headers: captcha ? { "x-captcha-response": captcha } : undefined },
    );
    setPending(false);
    if (error) {
      setError(error.status === 429 ? t("tooManySignUps") : authErrorMessage(error, t));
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
        <h1 className="text-xl font-semibold">{t("checkEmail")}</h1>
        <p className="text-sm text-slate-600">
          {t.rich("confirmationSent", { email: sentTo, strong: (chunks) => <strong>{chunks}</strong> })}
        </p>
        <Link href="/login" className="text-sm text-blue-700 hover:underline">
          {t("backToLogin")}
        </Link>
      </div>
    );
  }

  return (
    <form onSubmit={onSubmit} className="space-y-4">
      <h1 className="text-xl font-semibold">{t("createAccountTitle")}</h1>
      <Field label={tc("name")} htmlFor="name">
        <Input id="name" name="name" autoComplete="name" required maxLength={200} />
      </Field>
      <Field label={tc("email")} htmlFor="email">
        <Input id="email" name="email" type="email" autoComplete="email" required />
      </Field>
      <Field label={tc("password")} htmlFor="password" hint={t("passwordHint")}>
        <Input id="password" name="password" type="password" autoComplete="new-password" minLength={10} required />
      </Field>
      <Field label={t("repeatPassword")} htmlFor="confirm">
        <Input id="confirm" name="confirm" type="password" autoComplete="new-password" minLength={10} required />
      </Field>
      <label className="flex items-start gap-2 text-sm text-slate-700">
        <input type="checkbox" name="terms" required className="mt-1" />
        <span>
          {t.rich("acceptTerms", {
            terms: (chunks) => (
              <Link href="/terms" target="_blank" className="text-blue-700 hover:underline">
                {chunks}
              </Link>
            ),
            privacy: (chunks) => (
              <Link href="/privacy" target="_blank" className="text-blue-700 hover:underline">
                {chunks}
              </Link>
            ),
          })}
        </span>
      </label>
      <Turnstile siteKey={siteKey} onToken={onToken} />
      {error && (
        <p role="alert" className="text-sm text-red-600">
          {error}
        </p>
      )}
      <Button type="submit" className="w-full" disabled={pending || (!!siteKey && !captcha)}>
        {pending ? t("creatingAccount") : t("createAccount")}
      </Button>
      <p className="text-sm text-slate-600">
        {t.rich("haveAccount", {
          link: (chunks) => (
            <Link href="/login" className="text-blue-700 hover:underline">
              {chunks}
            </Link>
          ),
        })}
      </p>
    </form>
  );
}
