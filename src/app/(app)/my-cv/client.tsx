"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { useTranslations } from "next-intl";
import { ActionForm, FormMessage, SubmitButton } from "@/components/form";
import { Button, Field, Input } from "@/components/ui";
import type { FormState } from "@/lib/validation";

export function CvUploadForm({ maxMb, hasCv }: { maxMb: number; hasCv: boolean }) {
  const t = useTranslations("cv");
  const td = useTranslations("documents");
  const router = useRouter();
  const [error, setError] = useState<string | null>(null);
  const [pending, setPending] = useState(false);

  async function onSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const form = e.currentTarget;
    const fd = new FormData(form);
    const file = fd.get("file");
    if (!(file instanceof File) || file.size === 0) return setError(td("chooseFile"));
    if (file.size > maxMb * 1024 * 1024) return setError(td("tooLarge", { max: maxMb }));
    setPending(true);
    setError(null);
    const res = await fetch("/api/cv", { method: "POST", body: fd });
    setPending(false);
    if (!res.ok) {
      const body = (await res.json().catch(() => null)) as { error?: string } | null;
      setError(body?.error ?? td("failed"));
      return;
    }
    form.reset();
    router.refresh();
  }

  return (
    <form onSubmit={onSubmit} className="grid gap-4 sm:grid-cols-[1fr_auto] sm:items-end">
      <Field label={t("file")} htmlFor="cv-file" hint={t("fileHint", { max: maxMb })}>
        <Input
          id="cv-file"
          name="file"
          type="file"
          required
          accept=".pdf,application/pdf"
          className="file:mr-3 file:rounded file:border-0 file:bg-slate-100 file:px-3 file:py-1 file:text-sm"
        />
      </Field>
      <Button type="submit" disabled={pending} className="sm:mb-5">
        {pending ? td("uploading") : hasCv ? t("replace") : td("upload")}
      </Button>
      {error && (
        <p role="alert" className="text-sm text-red-600 sm:col-span-2">
          {error}
        </p>
      )}
    </form>
  );
}

export function CvSettingsForm({
  action,
  origin,
  initial,
}: {
  action: (prev: FormState, fd: FormData) => Promise<FormState>;
  origin: string;
  initial: { slug: string; published: boolean };
}) {
  const t = useTranslations("cv");
  const tc = useTranslations("common");
  const router = useRouter();
  const url = `${origin}/cv/${initial.slug}`;
  const [copied, setCopied] = useState(false);

  return (
    <div className="space-y-5">
      <div className="rounded-md bg-slate-50 p-3 text-sm">
        <p className="mb-1 font-medium text-slate-700">
          {initial.published ? t("statusPublished") : t("statusHidden")}
        </p>
        <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
          <Link href={`/cv/${initial.slug}`} target="_blank" className="break-all text-blue-700 hover:underline" data-testid="cv-url">
            {url}
          </Link>
          {initial.published && (
            <button
              type="button"
              className="text-xs font-medium text-slate-600 hover:text-slate-900"
              onClick={async () => {
                await navigator.clipboard?.writeText(url);
                setCopied(true);
              }}
            >
              {copied ? t("copied") : t("copy")}
            </button>
          )}
        </div>
        {!initial.published && <p className="mt-1 text-xs text-slate-500">{t("hiddenHint")}</p>}
      </div>

      <ActionForm action={action} onSuccess={() => router.refresh()} className="grid gap-4 sm:grid-cols-2">
        {(state) => (
          <>
            <Field label={t("slug")} htmlFor="slug" error={state.fieldErrors?.slug} hint={t("slugHint")}>
              <div className="flex items-stretch">
                <span className="hidden items-center rounded-l-md border border-r-0 border-slate-300 bg-slate-50 px-2 text-sm text-slate-500 sm:flex">
                  /cv/
                </span>
                <Input
                  id="slug"
                  name="slug"
                  required
                  minLength={3}
                  maxLength={40}
                  pattern="[a-z0-9][a-z0-9\-]{1,38}[a-z0-9]"
                  autoCapitalize="none"
                  autoCorrect="off"
                  spellCheck={false}
                  defaultValue={initial.slug}
                  className="sm:rounded-l-none"
                />
              </div>
            </Field>
            <label className="flex items-start gap-3 self-center text-sm sm:pt-5">
              <input
                type="checkbox"
                name="published"
                defaultChecked={initial.published}
                className="mt-0.5 h-4 w-4 rounded border-slate-300 text-blue-600"
              />
              <span>
                <span className="block font-medium text-slate-800">{t("publish")}</span>
                <span className="block text-xs text-slate-500">{t("publishHint")}</span>
              </span>
            </label>
            <div className="flex items-center gap-3 sm:col-span-2">
              <SubmitButton>{tc("save")}</SubmitButton>
              {state.ok && <span className="text-sm text-green-700">{tc("saved")}</span>}
            </div>
            <div className="sm:col-span-2">
              <FormMessage />
            </div>
          </>
        )}
      </ActionForm>
    </div>
  );
}
