"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { ActionForm, FormMessage, SubmitButton, useFormState } from "@/components/form";
import { Button, Field, Input } from "@/components/ui";
import { authClient } from "@/lib/auth-client";
import type { FormState } from "@/lib/validation";

function Saved() {
  const state = useFormState();
  return state.ok ? <span className="text-sm text-green-700">Saved</span> : null;
}

export function SettingsForm({
  action,
  initial,
}: {
  action: (prev: FormState, fd: FormData) => Promise<FormState>;
  initial: { name: string; defaultCurrency: string; billableDaysPerYear: string };
}) {
  return (
    <ActionForm action={action} className="grid gap-4 sm:grid-cols-3">
      {(state) => (
        <>
          <Field label="Name" htmlFor="name" error={state.fieldErrors?.name}>
            <Input id="name" name="name" required defaultValue={initial.name} />
          </Field>
          <Field label="Default currency" htmlFor="defaultCurrency" error={state.fieldErrors?.defaultCurrency}>
            <Input id="defaultCurrency" name="defaultCurrency" required maxLength={3} className="uppercase" defaultValue={initial.defaultCurrency} />
          </Field>
          <Field
            label="Billable days per year"
            htmlFor="billableDaysPerYear"
            error={state.fieldErrors?.billableDaysPerYear}
            hint="Used to compare daily rates with annual salaries."
          >
            <Input id="billableDaysPerYear" name="billableDaysPerYear" type="number" min={1} max={366} required defaultValue={initial.billableDaysPerYear} />
          </Field>
          <div className="flex items-center gap-3 sm:col-span-3">
            <SubmitButton>Save</SubmitButton>
            <Saved />
          </div>
          <div className="sm:col-span-3">
            <FormMessage />
          </div>
        </>
      )}
    </ActionForm>
  );
}

export function ChangePasswordForm() {
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);
  const [pending, setPending] = useState(false);
  async function onSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const form = e.currentTarget;
    const fd = new FormData(form);
    if (fd.get("newPassword") !== fd.get("confirm")) {
      setMsg({ ok: false, text: "The new passwords do not match." });
      return;
    }
    setPending(true);
    const { error } = await authClient.changePassword({
      currentPassword: String(fd.get("currentPassword")),
      newPassword: String(fd.get("newPassword")),
      revokeOtherSessions: true,
    });
    setPending(false);
    if (error) setMsg({ ok: false, text: error.message ?? "Could not change the password." });
    else {
      form.reset();
      setMsg({ ok: true, text: "Password changed. Other devices have been logged out." });
    }
  }
  return (
    <form onSubmit={onSubmit} className="grid gap-4 sm:grid-cols-3">
      <Field label="Current password" htmlFor="currentPassword">
        <Input id="currentPassword" name="currentPassword" type="password" autoComplete="current-password" required />
      </Field>
      <Field label="New password" htmlFor="newPassword">
        <Input id="newPassword" name="newPassword" type="password" autoComplete="new-password" minLength={10} required />
      </Field>
      <Field label="Repeat new password" htmlFor="confirm">
        <Input id="confirm" name="confirm" type="password" autoComplete="new-password" minLength={10} required />
      </Field>
      <div className="flex items-center gap-3 sm:col-span-3">
        <Button type="submit" disabled={pending}>{pending ? "Saving…" : "Change password"}</Button>
        {msg && <span className={msg.ok ? "text-sm text-green-700" : "text-sm text-red-600"}>{msg.text}</span>}
      </div>
    </form>
  );
}

export function AccountActions() {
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
        Log out
      </Button>
      <Button
        variant="secondary"
        onClick={async () => {
          await authClient.revokeOtherSessions();
          setDone(true);
        }}
      >
        Log out on all other devices
      </Button>
      {done && <span className="text-sm text-green-700">Other sessions closed.</span>}
    </div>
  );
}

export function DeleteAccount() {
  const router = useRouter();
  const [error, setError] = useState<string | null>(null);
  const [pending, setPending] = useState(false);
  async function onSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const fd = new FormData(e.currentTarget);
    if (!window.confirm("Delete your account and all your data permanently?")) return;
    setPending(true);
    const { error } = await authClient.deleteUser({ password: String(fd.get("password")) });
    setPending(false);
    if (error) {
      setError(error.message ?? "Could not delete the account.");
      return;
    }
    router.push("/login");
    router.refresh();
  }
  return (
    <form onSubmit={onSubmit} className="flex flex-wrap items-end gap-3">
      <Field label="Confirm with your password" htmlFor="delete-password">
        <Input id="delete-password" name="password" type="password" autoComplete="current-password" required />
      </Field>
      <Button type="submit" variant="danger" disabled={pending}>
        {pending ? "Deleting…" : "Delete my account"}
      </Button>
      {error && <p className="w-full text-sm text-red-600">{error}</p>}
    </form>
  );
}
