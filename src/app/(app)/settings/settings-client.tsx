"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { useTranslations } from "next-intl";
import { ActionForm, FormMessage, SubmitButton, useFormState } from "@/components/form";
import { Button, Field, Input, Select } from "@/components/ui";
import { LOCALE_NAMES } from "@/i18n/config";
import { authClient } from "@/lib/auth-client";
import { authErrorMessage } from "@/lib/auth-errors";
import type { FormState } from "@/lib/validation";

function Saved() {
  const state = useFormState();
  const t = useTranslations("common");
  return state.ok ? <span className="text-sm text-green-700">{t("saved")}</span> : null;
}

export function SettingsForm({
  action,
  initial,
}: {
  action: (prev: FormState, fd: FormData) => Promise<FormState>;
  initial: { name: string; locale: string; defaultCurrency: string; billableDaysPerYear: string };
}) {
  const t = useTranslations("settings");
  const tc = useTranslations("common");
  return (
    <ActionForm action={action} className="grid gap-4 sm:grid-cols-2">
      {(state) => (
        <>
          <Field label={tc("name")} htmlFor="name" error={state.fieldErrors?.name}>
            <Input id="name" name="name" required defaultValue={initial.name} />
          </Field>
          <Field label={tc("language")} htmlFor="locale" error={state.fieldErrors?.locale}>
            <Select id="locale" name="locale" defaultValue={initial.locale} options={LOCALE_NAMES} />
          </Field>
          <Field label={t("defaultCurrency")} htmlFor="defaultCurrency" error={state.fieldErrors?.defaultCurrency}>
            <Input id="defaultCurrency" name="defaultCurrency" required maxLength={3} className="uppercase" defaultValue={initial.defaultCurrency} />
          </Field>
          <Field
            label={t("billableDays")}
            htmlFor="billableDaysPerYear"
            error={state.fieldErrors?.billableDaysPerYear}
            hint={t("billableDaysHint")}
          >
            <Input id="billableDaysPerYear" name="billableDaysPerYear" type="number" min={1} max={366} required defaultValue={initial.billableDaysPerYear} />
          </Field>
          <div className="flex items-center gap-3 sm:col-span-2">
            <SubmitButton>{tc("save")}</SubmitButton>
            <Saved />
          </div>
          <div className="sm:col-span-2">
            <FormMessage />
          </div>
        </>
      )}
    </ActionForm>
  );
}

export function ChangePasswordForm() {
  const t = useTranslations("settings");
  const ta = useTranslations("auth");
  const tc = useTranslations("common");
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);
  const [pending, setPending] = useState(false);
  async function onSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const form = e.currentTarget;
    const fd = new FormData(form);
    if (fd.get("newPassword") !== fd.get("confirm")) {
      setMsg({ ok: false, text: t("passwordsDoNotMatch") });
      return;
    }
    setPending(true);
    const { error } = await authClient.changePassword({
      currentPassword: String(fd.get("currentPassword")),
      newPassword: String(fd.get("newPassword")),
      revokeOtherSessions: true,
    });
    setPending(false);
    if (error) setMsg({ ok: false, text: error.code ? authErrorMessage(error, ta) : t("passwordChangeFailed") });
    else {
      form.reset();
      setMsg({ ok: true, text: t("passwordChanged") });
    }
  }
  return (
    <form onSubmit={onSubmit} className="grid gap-4 sm:grid-cols-3">
      <Field label={t("currentPassword")} htmlFor="currentPassword">
        <Input id="currentPassword" name="currentPassword" type="password" autoComplete="current-password" required />
      </Field>
      <Field label={t("newPassword")} htmlFor="newPassword">
        <Input id="newPassword" name="newPassword" type="password" autoComplete="new-password" minLength={10} required />
      </Field>
      <Field label={t("repeatNewPassword")} htmlFor="confirm">
        <Input id="confirm" name="confirm" type="password" autoComplete="new-password" minLength={10} required />
      </Field>
      <div className="flex items-center gap-3 sm:col-span-3">
        <Button type="submit" disabled={pending}>{pending ? tc("saving") : t("changePassword")}</Button>
        {msg && <span className={msg.ok ? "text-sm text-green-700" : "text-sm text-red-600"}>{msg.text}</span>}
      </div>
    </form>
  );
}

export function AccountActions() {
  const t = useTranslations("settings");
  const tc = useTranslations("common");
  const router = useRouter();
  const [done, setDone] = useState(false);
  return (
    <div className="flex flex-wrap items-center gap-2">
      <Button
        variant="secondary"
        onClick={async () => {
          await authClient.signOut();
          router.push("/login");
          router.refresh();
        }}
      >
        {tc("logOut")}
      </Button>
      <Button
        variant="secondary"
        onClick={async () => {
          await authClient.revokeOtherSessions();
          setDone(true);
        }}
      >
        {t("logOutOthers")}
      </Button>
      {done && <span className="text-sm text-green-700">{t("othersClosed")}</span>}
    </div>
  );
}

export function DeleteAccount() {
  const t = useTranslations("settings");
  const ta = useTranslations("auth");
  const router = useRouter();
  const [error, setError] = useState<string | null>(null);
  const [pending, setPending] = useState(false);
  async function onSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const fd = new FormData(e.currentTarget);
    if (!window.confirm(t("deleteConfirm"))) return;
    setPending(true);
    const { error } = await authClient.deleteUser({ password: String(fd.get("password")) });
    setPending(false);
    if (error) {
      setError(error.code ? authErrorMessage(error, ta) : t("deleteFailed"));
      return;
    }
    router.push("/login");
    router.refresh();
  }
  return (
    <form onSubmit={onSubmit} className="flex flex-wrap items-end gap-3">
      <Field label={t("confirmWithPassword")} htmlFor="delete-password">
        <Input id="delete-password" name="password" type="password" autoComplete="current-password" required />
      </Field>
      <Button type="submit" variant="danger" disabled={pending}>
        {pending ? t("deleting") : t("deleteButton")}
      </Button>
      {error && <p className="w-full text-sm text-red-600">{error}</p>}
    </form>
  );
}
