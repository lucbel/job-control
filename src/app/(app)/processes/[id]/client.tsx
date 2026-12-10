"use client";

import { useRouter } from "next/navigation";
import { useRef, useState } from "react";
import { useMessages, useTranslations } from "next-intl";
import { ActionForm, FormMessage, SubmitButton } from "@/components/form";
import { Button, Field, Input, Select, Textarea } from "@/components/ui";
import type { FormState } from "@/lib/validation";

type Action = (prev: FormState, fd: FormData) => Promise<FormState>;
const today = () => new Date().toISOString().slice(0, 10);

export function ChangeStatusDialog({ action, current }: { action: Action; current: string }) {
  const t = useTranslations("process");
  const tc = useTranslations("common");
  const { enums } = useMessages();
  const ref = useRef<HTMLDialogElement>(null);
  return (
    <>
      <Button onClick={() => ref.current?.showModal()}>{t("changeStatus")}</Button>
      <dialog ref={ref} className="m-auto w-full max-w-md rounded-xl p-0 backdrop:bg-slate-900/40">
        <ActionForm action={action} className="space-y-4 p-5" resetOnSuccess onSuccess={() => ref.current?.close()}>
          <h2 className="text-lg font-semibold">{t("changeStatus")}</h2>
          <Field label={t("newStatus")} htmlFor="status">
            <Select id="status" name="status" defaultValue={current} options={enums.status} />
          </Field>
          <Field label={tc("date")} htmlFor="changedAt">
            <Input id="changedAt" name="changedAt" type="date" defaultValue={today()} required />
          </Field>
          <Field label={t("comment")} htmlFor="comment">
            <Textarea id="comment" name="comment" rows={3} placeholder={tc("optional")} />
          </Field>
          <FormMessage />
          <div className="flex justify-end gap-2">
            <Button type="button" variant="secondary" onClick={() => ref.current?.close()}>
              {tc("cancel")}
            </Button>
            <SubmitButton>{tc("save")}</SubmitButton>
          </div>
        </ActionForm>
      </dialog>
    </>
  );
}

export type InterviewValues = {
  scheduledAt: string;
  durationMinutes: string;
  type: string;
  round: string;
  format: string;
  location: string;
  interviewers: string;
  preparation: string;
  result: string;
};

export function InterviewForm({ action, initial, submitLabel }: { action: Action; initial: InterviewValues; submitLabel: string }) {
  const t = useTranslations("interviews");
  const { enums } = useMessages();
  return (
    <ActionForm action={action} className="grid gap-4 sm:grid-cols-2">
      {(state) => (
        <>
          <Field label={t("dateTime")} htmlFor="scheduledAt" error={state.fieldErrors?.scheduledAt}>
            <Input id="scheduledAt" name="scheduledAt" type="datetime-local" required defaultValue={initial.scheduledAt} />
          </Field>
          <Field label={t("duration")} htmlFor="durationMinutes" error={state.fieldErrors?.durationMinutes}>
            <Input id="durationMinutes" name="durationMinutes" type="number" min={5} max={600} defaultValue={initial.durationMinutes} />
          </Field>
          <Field label={t("type")} htmlFor="type">
            <Select id="type" name="type" defaultValue={initial.type} options={enums.interviewType} />
          </Field>
          <Field label={t("roundLabel")} htmlFor="round" error={state.fieldErrors?.round}>
            <Input id="round" name="round" type="number" min={1} max={20} defaultValue={initial.round} />
          </Field>
          <Field label={t("format")} htmlFor="format">
            <Select id="format" name="format" defaultValue={initial.format} options={enums.interviewFormat} />
          </Field>
          <Field label={t("result")} htmlFor="result">
            <Select id="result" name="result" defaultValue={initial.result} options={enums.interviewResult} />
          </Field>
          <Field label={t("location")} htmlFor="location" className="sm:col-span-2">
            <Input id="location" name="location" maxLength={500} defaultValue={initial.location} />
          </Field>
          <Field label={t("interviewers")} htmlFor="interviewers" className="sm:col-span-2">
            <Input id="interviewers" name="interviewers" maxLength={500} defaultValue={initial.interviewers} />
          </Field>
          <Field label={t("preparation")} htmlFor="preparation" className="sm:col-span-2">
            <Textarea id="preparation" name="preparation" rows={4} defaultValue={initial.preparation} />
          </Field>
          <div className="space-y-3 sm:col-span-2">
            <FormMessage />
            <SubmitButton>{submitLabel}</SubmitButton>
          </div>
        </>
      )}
    </ActionForm>
  );
}

export function FeedbackForm({ action, interviews }: { action: Action; interviews: Record<string, string> }) {
  const t = useTranslations("feedback");
  const tc = useTranslations("common");
  const { enums } = useMessages();
  return (
    <ActionForm action={action} resetOnSuccess className="grid gap-4 sm:grid-cols-2">
      {(state) => (
        <>
          <Field label={tc("date")} htmlFor="receivedAt">
            <Input id="receivedAt" name="receivedAt" type="date" required defaultValue={today()} />
          </Field>
          <Field label={t("from")} htmlFor="source">
            <Select id="source" name="source" defaultValue="company" options={enums.feedbackSource} />
          </Field>
          <Field label={t("relatedInterview")} htmlFor="interviewId">
            <Select id="interviewId" name="interviewId" defaultValue="" options={interviews} placeholder={tc("none")} />
          </Field>
          <Field label={t("rating")} htmlFor="rating">
            <Select id="rating" name="rating" defaultValue="" options={{ "1": "1", "2": "2", "3": "3", "4": "4", "5": "5" }} placeholder="—" />
          </Field>
          <Field label={t("body")} htmlFor="body" error={state.fieldErrors?.body} className="sm:col-span-2">
            <Textarea id="body" name="body" rows={4} required />
          </Field>
          <div className="space-y-3 sm:col-span-2">
            <FormMessage />
            <SubmitButton>{t("add")}</SubmitButton>
          </div>
        </>
      )}
    </ActionForm>
  );
}

export function ContactForm({ action }: { action: Action }) {
  const t = useTranslations("contacts");
  const tc = useTranslations("common");
  return (
    <ActionForm action={action} resetOnSuccess className="grid gap-4 sm:grid-cols-2">
      {(state) => (
        <>
          <Field label={tc("name")} htmlFor="c-name" error={state.fieldErrors?.name}>
            <Input id="c-name" name="name" required maxLength={200} />
          </Field>
          <Field label={t("jobTitle")} htmlFor="c-role">
            <Input id="c-role" name="role" maxLength={200} />
          </Field>
          <Field label={t("roleInProcess")} htmlFor="c-processRole" hint={t("roleHint")}>
            <Input id="c-processRole" name="processRole" maxLength={100} />
          </Field>
          <Field label={tc("email")} htmlFor="c-email" error={state.fieldErrors?.email}>
            <Input id="c-email" name="email" type="email" />
          </Field>
          <Field label={t("phone")} htmlFor="c-phone">
            <Input id="c-phone" name="phone" type="tel" maxLength={50} />
          </Field>
          <Field label={t("linkedin")} htmlFor="c-linkedin" error={state.fieldErrors?.linkedinUrl}>
            <Input id="c-linkedin" name="linkedinUrl" type="url" placeholder="https://" />
          </Field>
          <Field label={tc("notes")} htmlFor="c-notes" className="sm:col-span-2">
            <Textarea id="c-notes" name="notes" rows={2} />
          </Field>
          <div className="space-y-3 sm:col-span-2">
            <FormMessage />
            <SubmitButton>{t("add")}</SubmitButton>
          </div>
        </>
      )}
    </ActionForm>
  );
}

export function UploadForm({ processId, maxMb }: { processId: string; maxMb: number }) {
  const t = useTranslations("documents");
  const tc = useTranslations("common");
  const { enums } = useMessages();
  const router = useRouter();
  const [error, setError] = useState<string | null>(null);
  const [pending, setPending] = useState(false);

  async function onSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const form = e.currentTarget;
    const fd = new FormData(form);
    const file = fd.get("file");
    if (!(file instanceof File) || file.size === 0) {
      setError(t("chooseFile"));
      return;
    }
    if (file.size > maxMb * 1024 * 1024) {
      setError(t("tooLarge", { max: maxMb }));
      return;
    }
    setPending(true);
    setError(null);
    const res = await fetch(`/api/processes/${processId}/attachments`, { method: "POST", body: fd });
    setPending(false);
    if (!res.ok) {
      const body = (await res.json().catch(() => null)) as { error?: string } | null;
      setError(body?.error ?? t("failed"));
      return;
    }
    form.reset();
    router.refresh();
  }

  return (
    <form onSubmit={onSubmit} className="grid gap-4 sm:grid-cols-[1fr_2fr_auto] sm:items-end">
      <Field label={tc("type")} htmlFor="kind">
        <Select id="kind" name="kind" defaultValue="cv" options={enums.attachmentKind} />
      </Field>
      <Field label={t("file")} htmlFor="file" hint={t("fileHint", { max: maxMb })}>
        <Input
          id="file"
          name="file"
          type="file"
          required
          accept=".pdf,.doc,.docx,.txt,.png,.jpg,.jpeg,application/pdf,image/png,image/jpeg,text/plain"
          className="file:mr-3 file:rounded file:border-0 file:bg-slate-100 file:px-3 file:py-1 file:text-sm"
        />
      </Field>
      <Button type="submit" disabled={pending} className="sm:mb-5">
        {pending ? t("uploading") : t("upload")}
      </Button>
      {error && (
        <p role="alert" className="text-sm text-red-600 sm:col-span-3">
          {error}
        </p>
      )}
    </form>
  );
}
