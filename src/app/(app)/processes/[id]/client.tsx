"use client";

import { useRouter } from "next/navigation";
import { useRef, useState } from "react";
import { ActionForm, FormMessage, SubmitButton } from "@/components/form";
import { Button, Field, Input, Select, Textarea } from "@/components/ui";
import {
  attachmentKindLabels,
  feedbackSourceLabels,
  interviewFormatLabels,
  interviewResultLabels,
  interviewTypeLabels,
  statusLabels,
} from "@/lib/labels";
import type { FormState } from "@/lib/validation";

type Action = (prev: FormState, fd: FormData) => Promise<FormState>;
const today = () => new Date().toISOString().slice(0, 10);

export function ChangeStatusDialog({ action, current }: { action: Action; current: string }) {
  const ref = useRef<HTMLDialogElement>(null);
  return (
    <>
      <Button onClick={() => ref.current?.showModal()}>Change status</Button>
      <dialog ref={ref} className="m-auto w-full max-w-md rounded-xl p-0 backdrop:bg-slate-900/40">
        <ActionForm action={action} className="space-y-4 p-5" resetOnSuccess onSuccess={() => ref.current?.close()}>
          <h2 className="text-lg font-semibold">Change status</h2>
          <Field label="New status" htmlFor="status">
            <Select id="status" name="status" defaultValue={current} options={statusLabels} />
          </Field>
          <Field label="Date" htmlFor="changedAt">
            <Input id="changedAt" name="changedAt" type="date" defaultValue={today()} required />
          </Field>
          <Field label="Comment" htmlFor="comment">
            <Textarea id="comment" name="comment" rows={3} placeholder="Optional" />
          </Field>
          <FormMessage />
          <div className="flex justify-end gap-2">
            <Button type="button" variant="secondary" onClick={() => ref.current?.close()}>
              Cancel
            </Button>
            <SubmitButton>Save</SubmitButton>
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
  return (
    <ActionForm action={action} className="grid gap-4 sm:grid-cols-2">
      {(state) => (
        <>
          <Field label="Date and time" htmlFor="scheduledAt" error={state.fieldErrors?.scheduledAt}>
            <Input id="scheduledAt" name="scheduledAt" type="datetime-local" required defaultValue={initial.scheduledAt} />
          </Field>
          <Field label="Duration (minutes)" htmlFor="durationMinutes" error={state.fieldErrors?.durationMinutes}>
            <Input id="durationMinutes" name="durationMinutes" type="number" min={5} max={600} defaultValue={initial.durationMinutes} />
          </Field>
          <Field label="Type" htmlFor="type">
            <Select id="type" name="type" defaultValue={initial.type} options={interviewTypeLabels} />
          </Field>
          <Field label="Round" htmlFor="round" error={state.fieldErrors?.round}>
            <Input id="round" name="round" type="number" min={1} max={20} defaultValue={initial.round} />
          </Field>
          <Field label="Format" htmlFor="format">
            <Select id="format" name="format" defaultValue={initial.format} options={interviewFormatLabels} />
          </Field>
          <Field label="Result" htmlFor="result">
            <Select id="result" name="result" defaultValue={initial.result} options={interviewResultLabels} />
          </Field>
          <Field label="Link or address" htmlFor="location" className="sm:col-span-2">
            <Input id="location" name="location" maxLength={500} defaultValue={initial.location} />
          </Field>
          <Field label="Interviewers" htmlFor="interviewers" className="sm:col-span-2">
            <Input id="interviewers" name="interviewers" maxLength={500} defaultValue={initial.interviewers} />
          </Field>
          <Field label="Preparation notes" htmlFor="preparation" className="sm:col-span-2">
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
  return (
    <ActionForm action={action} resetOnSuccess className="grid gap-4 sm:grid-cols-2">
      {(state) => (
        <>
          <Field label="Date" htmlFor="receivedAt">
            <Input id="receivedAt" name="receivedAt" type="date" required defaultValue={today()} />
          </Field>
          <Field label="From" htmlFor="source">
            <Select id="source" name="source" defaultValue="company" options={feedbackSourceLabels} />
          </Field>
          <Field label="Related interview" htmlFor="interviewId">
            <Select id="interviewId" name="interviewId" defaultValue="" options={interviews} placeholder="None" />
          </Field>
          <Field label="Rating" htmlFor="rating">
            <Select id="rating" name="rating" defaultValue="" options={{ "1": "1", "2": "2", "3": "3", "4": "4", "5": "5" }} placeholder="—" />
          </Field>
          <Field label="Feedback" htmlFor="body" error={state.fieldErrors?.body} className="sm:col-span-2">
            <Textarea id="body" name="body" rows={4} required />
          </Field>
          <div className="space-y-3 sm:col-span-2">
            <FormMessage />
            <SubmitButton>Add feedback</SubmitButton>
          </div>
        </>
      )}
    </ActionForm>
  );
}

export function ContactForm({ action }: { action: Action }) {
  return (
    <ActionForm action={action} resetOnSuccess className="grid gap-4 sm:grid-cols-2">
      {(state) => (
        <>
          <Field label="Name" htmlFor="c-name" error={state.fieldErrors?.name}>
            <Input id="c-name" name="name" required maxLength={200} />
          </Field>
          <Field label="Job title" htmlFor="c-role">
            <Input id="c-role" name="role" maxLength={200} />
          </Field>
          <Field label="Role in this process" htmlFor="c-processRole" hint="Recruiter, hiring manager…">
            <Input id="c-processRole" name="processRole" maxLength={100} />
          </Field>
          <Field label="Email" htmlFor="c-email" error={state.fieldErrors?.email}>
            <Input id="c-email" name="email" type="email" />
          </Field>
          <Field label="Phone" htmlFor="c-phone">
            <Input id="c-phone" name="phone" type="tel" maxLength={50} />
          </Field>
          <Field label="LinkedIn" htmlFor="c-linkedin" error={state.fieldErrors?.linkedinUrl}>
            <Input id="c-linkedin" name="linkedinUrl" type="url" placeholder="https://" />
          </Field>
          <Field label="Notes" htmlFor="c-notes" className="sm:col-span-2">
            <Textarea id="c-notes" name="notes" rows={2} />
          </Field>
          <div className="space-y-3 sm:col-span-2">
            <FormMessage />
            <SubmitButton>Add contact</SubmitButton>
          </div>
        </>
      )}
    </ActionForm>
  );
}

export function UploadForm({ processId, maxMb }: { processId: string; maxMb: number }) {
  const router = useRouter();
  const [error, setError] = useState<string | null>(null);
  const [pending, setPending] = useState(false);

  async function onSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const form = e.currentTarget;
    const fd = new FormData(form);
    const file = fd.get("file");
    if (!(file instanceof File) || file.size === 0) {
      setError("Choose a file.");
      return;
    }
    if (file.size > maxMb * 1024 * 1024) {
      setError(`The file is larger than ${maxMb} MB.`);
      return;
    }
    setPending(true);
    setError(null);
    const res = await fetch(`/api/processes/${processId}/attachments`, { method: "POST", body: fd });
    setPending(false);
    if (!res.ok) {
      const body = (await res.json().catch(() => null)) as { error?: string } | null;
      setError(body?.error ?? "Upload failed.");
      return;
    }
    form.reset();
    router.refresh();
  }

  return (
    <form onSubmit={onSubmit} className="grid gap-4 sm:grid-cols-[1fr_2fr_auto] sm:items-end">
      <Field label="Type" htmlFor="kind">
        <Select id="kind" name="kind" defaultValue="cv" options={attachmentKindLabels} />
      </Field>
      <Field label="File" htmlFor="file" hint={`PDF, DOC, DOCX, TXT, PNG or JPG, up to ${maxMb} MB.`}>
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
        {pending ? "Uploading…" : "Upload"}
      </Button>
      {error && (
        <p role="alert" className="text-sm text-red-600 sm:col-span-3">
          {error}
        </p>
      )}
    </form>
  );
}
