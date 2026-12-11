import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { getLocale, getMessages, getTranslations } from "next-intl/server";
import { ConfirmButton, SubmitButton } from "@/components/form";
import { Button, Card, EmptyState, LinkButton, Select, StatusBadge, Tag, cx, Input } from "@/components/ui";
import { FINAL_STATUSES } from "@/db/schema";
import { getProcessDetail } from "@/lib/data";
import { annualEquivalent, compensationSummary, formatBytes, formatDate, formatDateTime, formatMoneyRange } from "@/lib/format";
import { requireUser } from "@/lib/session";
import { MAX_UPLOAD_BYTES } from "@/lib/storage";
import { dateToLocalInput, getTimeZone } from "@/lib/tz";
import {
  addContact,
  addFeedback,
  changeStatus,
  deleteAttachment,
  deleteFeedback,
  deleteInterview,
  deleteProcess,
  linkContact,
  saveInterview,
  setArchived,
  unlinkContact,
} from "../actions";
import { ChangeStatusDialog, ContactForm, FeedbackForm, InterviewForm, UploadForm } from "./client";

export async function generateMetadata(): Promise<Metadata> {
  return { title: (await getTranslations("process"))("pageTitle") };
}

const TABS = ["summary", "interviews", "feedback", "contacts", "documents", "history"] as const;
type Tab = (typeof TABS)[number];

function Dl({ items }: { items: [string, React.ReactNode][] }) {
  const shown = items.filter(([, v]) => v !== null && v !== undefined && v !== "");
  return (
    <dl className="grid gap-x-6 gap-y-3 sm:grid-cols-2">
      {shown.map(([k, v]) => (
        <div key={k}>
          <dt className="text-xs font-medium uppercase tracking-wide text-slate-500">{k}</dt>
          <dd className="mt-0.5 text-sm text-slate-900 break-words">{v}</dd>
        </div>
      ))}
    </dl>
  );
}

export default async function ProcessPage({ params, searchParams }: PageProps<"/processes/[id]">) {
  const user = await requireUser();
  const { id } = await params;
  const sp = await searchParams;
  const tab: Tab = TABS.includes(sp.tab as Tab) ? (sp.tab as Tab) : "summary";
  const [detail, tz, locale, { enums }] = await Promise.all([getProcessDetail(user.id, id), getTimeZone(), getLocale(), getMessages()]);
  if (!detail) notFound();
  const [t, tc, tf, ti, tfb, tct, td] = await Promise.all([
    getTranslations("process"),
    getTranslations("common"),
    getTranslations("format"),
    getTranslations("interviews"),
    getTranslations("feedback"),
    getTranslations("contacts"),
    getTranslations("documents"),
  ]);
  const pay = compensationSummary(detail.process, locale, tf);
  const { process: p, company } = detail;
  const billableDays = (user as { billableDaysPerYear?: number }).billableDaysPerYear ?? 220;
  const isFinal = (FINAL_STATUSES as readonly string[]).includes(p.status);
  const editingInterview = typeof sp.edit === "string" ? detail.interviews.find((i) => i.id === sp.edit) : undefined;
  const counts: Partial<Record<Tab, number>> = {
    interviews: detail.interviews.length,
    feedback: detail.feedback.length,
    contacts: detail.contacts.length,
    documents: detail.attachments.length,
  };
  const interviewOptions = Object.fromEntries(
    detail.interviews.map((i) => [i.id, `${enums.interviewType[i.type]} · ${formatDateTime(i.scheduledAt, tz, locale)}`]),
  );
  const annual = annualEquivalent(p, billableDays);

  return (
    <>
      <div className="mb-4">
        <Link href="/processes" className="text-sm text-blue-700 hover:underline">
          {t("backToList")}
        </Link>
      </div>

      <div className="mb-6 flex flex-wrap items-start justify-between gap-4">
        <div className="min-w-0">
          <div className="flex flex-wrap items-center gap-2">
            <h1 className="text-2xl font-semibold text-slate-900">{p.title}</h1>
            <StatusBadge status={p.status} />
            {p.archived && <Tag>{tc("archived")}</Tag>}
          </div>
          <p className="mt-1 text-slate-600">
            {company.name}
            {p.location ? ` · ${p.location}` : ""}
          </p>
          <div className="mt-2 flex flex-wrap gap-1.5">
            <Tag>{enums.contractType[p.contractType]}</Tag>
            <Tag>{enums.contractTimeType[p.contractTimeType]}</Tag>
            <Tag>
              {enums.wfhPolicy[p.wfhPolicy]}
              {p.wfhPolicy === "hybrid" && p.onSiteDaysPerWeek !== null ? ` ${t("onSiteDays", { days: p.onSiteDaysPerWeek })}` : ""}
            </Tag>
            {pay && <Tag>{pay}</Tag>}
          </div>
        </div>
        <div className="flex flex-wrap gap-2">
          <ChangeStatusDialog action={changeStatus.bind(null, p.id)} current={p.status} />
          <LinkButton href={`/processes/${p.id}/edit`} variant="secondary">
            {tc("edit")}
          </LinkButton>
          <form action={setArchived.bind(null, p.id, !p.archived)}>
            <SubmitButton variant="secondary" pendingText="…">
              {p.archived ? t("unarchive") : t("archive")}
            </SubmitButton>
          </form>
        </div>
      </div>

      {sp.suggest === "interviewing" && p.status !== "interviewing" && !isFinal && (
        <Card className="mb-6 flex flex-wrap items-center justify-between gap-3 border-violet-200 bg-violet-50">
          <p className="text-sm text-violet-900">{t("suggestInterviewing")}</p>
          <form
            action={async () => {
              "use server";
              const fd = new FormData();
              fd.set("status", "interviewing");
              fd.set("changedAt", new Date().toISOString().slice(0, 10));
              fd.set("comment", (await getTranslations("process"))("firstInterviewComment"));
              await changeStatus(p.id, {}, fd);
            }}
          >
            <SubmitButton pendingText={t("moving")}>{t("moveToInterviewing")}</SubmitButton>
          </form>
        </Card>
      )}

      <nav className="-mx-4 mb-6 overflow-x-auto px-4 sm:mx-0 sm:px-0" aria-label={(await getTranslations("nav"))("sections")}>
        <div className="flex min-w-max gap-1 border-b border-slate-200">
          {TABS.map((name) => (
            <Link
              key={name}
              href={`/processes/${p.id}${name === "summary" ? "" : `?tab=${name}`}`}
              className={cx(
                "-mb-px border-b-2 px-3 py-2 text-sm font-medium",
                tab === name ? "border-blue-600 text-blue-700" : "border-transparent text-slate-600 hover:text-slate-900",
              )}
            >
              {t(`tabs.${name}`)}
              {counts[name] ? <span className="ml-1 text-xs text-slate-500">{counts[name]}</span> : null}
            </Link>
          ))}
        </div>
      </nav>

      {tab === "summary" && (
        <div className="space-y-6">
          <Card>
            <Dl
              items={[
                [t("fields.company"), company.name],
                [t("fields.offer"), p.offerUrl ? <a href={p.offerUrl} target="_blank" rel="noopener noreferrer nofollow" className="text-blue-700 hover:underline">{p.offerUrl}</a> : null],
                [t("fields.source"), p.source],
                [t("fields.status"), enums.status[p.status]],
                [t("fields.contractType"), enums.contractType[p.contractType]],
                [t("fields.contractTime"), enums.contractTimeType[p.contractTimeType]],
                [t("fields.wfhPolicy"), enums.wfhPolicy[p.wfhPolicy]],
                [t("fields.onSiteDays"), p.wfhPolicy === "hybrid" ? p.onSiteDaysPerWeek : null],
                [t("fields.location"), p.location],
                [p.contractType === "freelance" ? t("fields.dailyRate") : t("fields.annualSalary"), pay],
                [
                  t("fields.annualEquivalent"),
                  p.contractType === "freelance" && annual
                    ? t("fields.annualEquivalentValue", { amount: formatMoneyRange(annual.min, annual.max, p.currency, locale) ?? "", days: billableDays })
                    : null,
                ],
                [t("fields.contractStart"), formatDate(p.contractStartDate, locale)],
                [t("fields.contractEnd"), formatDate(p.contractEndDate, locale)],
                [t("fields.appliedOn"), formatDate(p.appliedAt, locale)],
                [t("fields.deadline"), formatDate(p.deadline, locale)],
                [t("fields.priority"), p.priority ? tc("outOfFive", { value: p.priority }) : null],
                [t("fields.interest"), p.interest ? tc("outOfFive", { value: p.interest }) : null],
              ]}
            />
          </Card>
          {p.notes && (
            <Card>
              <h2 className="mb-2 text-sm font-semibold text-slate-900">{t("notes")}</h2>
              <p className="whitespace-pre-wrap text-sm text-slate-700">{p.notes}</p>
            </Card>
          )}
          {p.description && (
            <Card>
              <h2 className="mb-2 text-sm font-semibold text-slate-900">{t("description")}</h2>
              <p className="whitespace-pre-wrap text-sm text-slate-700">{p.description}</p>
            </Card>
          )}
          <Card className="border-red-200">
            <h2 className="text-sm font-semibold text-slate-900">{t("deleteTitle")}</h2>
            <p className="mt-1 mb-3 text-sm text-slate-600">{t("deleteText")}</p>
            <form action={deleteProcess.bind(null, p.id)}>
              <ConfirmButton message={t("deleteConfirm")}>{t("deleteTitle")}</ConfirmButton>
            </form>
          </Card>
        </div>
      )}

      {tab === "interviews" && (
        <div className="space-y-6">
          {detail.interviews.length === 0 ? (
            <EmptyState>{ti("empty")}</EmptyState>
          ) : (
            <ul className="space-y-3">
              {detail.interviews.map((i) => (
                <li key={i.id}>
                  <Card>
                    <div className="flex flex-wrap items-start justify-between gap-2">
                      <div>
                        <p className="font-medium text-slate-900">
                          {enums.interviewType[i.type]}
                          {i.round ? ` · ${ti("round", { round: i.round })}` : ""}
                        </p>
                        <p className="text-sm text-slate-600">
                          {formatDateTime(i.scheduledAt, tz, locale)}
                          {i.durationMinutes ? ` · ${ti("minutes", { minutes: i.durationMinutes })}` : ""} · {enums.interviewFormat[i.format]}
                        </p>
                      </div>
                      <Tag>{enums.interviewResult[i.result]}</Tag>
                    </div>
                    <div className="mt-3 space-y-1 text-sm text-slate-700">
                      {i.location && <p className="break-words">{ti("where", { location: i.location })}</p>}
                      {i.interviewers && <p>{ti("with", { people: i.interviewers })}</p>}
                      {i.preparation && <p className="whitespace-pre-wrap">{i.preparation}</p>}
                    </div>
                    <div className="mt-3 flex gap-2">
                      <LinkButton href={`/processes/${p.id}?tab=interviews&edit=${i.id}#interview-form`} variant="secondary">
                        {tc("edit")}
                      </LinkButton>
                      <form action={deleteInterview.bind(null, p.id, i.id)}>
                        <ConfirmButton message={ti("deleteConfirm")} variant="ghost">
                          {tc("delete")}
                        </ConfirmButton>
                      </form>
                    </div>
                  </Card>
                </li>
              ))}
            </ul>
          )}
          <Card id="interview-form">
            <h2 className="mb-4 text-base font-semibold">{editingInterview ? ti("editTitle") : ti("addTitle")}</h2>
            <InterviewForm
              key={editingInterview?.id ?? "new"}
              action={saveInterview.bind(null, p.id, editingInterview?.id ?? null)}
              submitLabel={editingInterview ? ti("save") : ti("add")}
              initial={{
                scheduledAt: editingInterview ? dateToLocalInput(editingInterview.scheduledAt, tz) : "",
                durationMinutes: editingInterview?.durationMinutes?.toString() ?? "60",
                type: editingInterview?.type ?? "screening",
                round: editingInterview?.round?.toString() ?? String(detail.interviews.length + 1),
                format: editingInterview?.format ?? "video",
                location: editingInterview?.location ?? "",
                interviewers: editingInterview?.interviewers ?? "",
                preparation: editingInterview?.preparation ?? "",
                result: editingInterview?.result ?? "pending",
              }}
            />
          </Card>
        </div>
      )}

      {tab === "feedback" && (
        <div className="space-y-6">
          {detail.feedback.length === 0 ? (
            <EmptyState>{tfb("empty")}</EmptyState>
          ) : (
            <ul className="space-y-3">
              {detail.feedback.map((f) => (
                <li key={f.id}>
                  <Card>
                    <div className="flex flex-wrap items-center justify-between gap-2 text-sm">
                      <p className="font-medium text-slate-900">
                        {enums.feedbackSource[f.source]} · {formatDate(f.receivedAt, locale)}
                        {f.interviewId && interviewOptions[f.interviewId] ? (
                          <span className="font-normal text-slate-600"> · {interviewOptions[f.interviewId]}</span>
                        ) : null}
                      </p>
                      {f.rating && <Tag>{tc("outOfFive", { value: f.rating })}</Tag>}
                    </div>
                    <p className="mt-2 whitespace-pre-wrap text-sm text-slate-700">{f.body}</p>
                    <form action={deleteFeedback.bind(null, p.id, f.id)} className="mt-2">
                      <ConfirmButton message={tfb("deleteConfirm")} variant="ghost">
                        {tc("delete")}
                      </ConfirmButton>
                    </form>
                  </Card>
                </li>
              ))}
            </ul>
          )}
          <Card>
            <h2 className="mb-4 text-base font-semibold">{tfb("addTitle")}</h2>
            <FeedbackForm action={addFeedback.bind(null, p.id)} interviews={interviewOptions} />
          </Card>
        </div>
      )}

      {tab === "contacts" && (
        <div className="space-y-6">
          {detail.contacts.length === 0 ? (
            <EmptyState>{tct("empty")}</EmptyState>
          ) : (
            <ul className="grid gap-3 sm:grid-cols-2">
              {detail.contacts.map(({ contact: c, processRole }) => (
                <li key={c.id}>
                  <Card className="h-full">
                    <p className="font-medium text-slate-900">{c.name}</p>
                    <p className="text-sm text-slate-600">{[c.role, processRole].filter(Boolean).join(" · ")}</p>
                    <div className="mt-2 space-y-0.5 text-sm">
                      {c.email && <a href={`mailto:${c.email}`} className="block text-blue-700 hover:underline">{c.email}</a>}
                      {c.phone && <a href={`tel:${c.phone}`} className="block text-blue-700 hover:underline">{c.phone}</a>}
                      {c.linkedinUrl && (
                        <a href={c.linkedinUrl} target="_blank" rel="noopener noreferrer nofollow" className="block text-blue-700 hover:underline">
                          {tct("linkedin")}
                        </a>
                      )}
                      {c.notes && <p className="whitespace-pre-wrap text-slate-700">{c.notes}</p>}
                    </div>
                    <form action={unlinkContact.bind(null, p.id, c.id)} className="mt-2">
                      <SubmitButton variant="ghost" pendingText="…">{tct("remove")}</SubmitButton>
                    </form>
                  </Card>
                </li>
              ))}
            </ul>
          )}
          {detail.companyContacts.some((c) => !detail.contacts.find((l) => l.contact.id === c.id)) && (
            <Card>
              <h2 className="mb-4 text-base font-semibold">{tct("linkTitle", { company: company.name })}</h2>
              <form action={linkContact.bind(null, p.id)} className="grid gap-3 sm:grid-cols-[2fr_2fr_auto] sm:items-end">
                <Select
                  name="contactId"
                  aria-label={tct("contact")}
                  required
                  options={Object.fromEntries(
                    detail.companyContacts
                      .filter((c) => !detail.contacts.find((l) => l.contact.id === c.id))
                      .map((c) => [c.id, c.role ? `${c.name} (${c.role})` : c.name]),
                  )}
                />
                <Input name="processRole" placeholder={tct("roleInProcess")} aria-label={tct("roleInProcess")} maxLength={100} />
                <SubmitButton variant="secondary">{tct("link")}</SubmitButton>
              </form>
            </Card>
          )}
          <Card>
            <h2 className="mb-4 text-base font-semibold">{tct("addTitle")}</h2>
            <ContactForm action={addContact.bind(null, p.id)} />
          </Card>
        </div>
      )}

      {tab === "documents" && (
        <div className="space-y-6">
          {detail.attachments.length === 0 ? (
            <EmptyState>{td("empty")}</EmptyState>
          ) : (
            <Card className="p-0 sm:p-0">
              <ul className="divide-y divide-slate-100">
                {detail.attachments.map((a) => (
                  <li key={a.id} className="flex flex-wrap items-center justify-between gap-3 px-4 py-3">
                    <div className="min-w-0">
                      <a href={`/api/attachments/${a.id}`} className="block truncate font-medium text-blue-700 hover:underline">
                        {a.originalName}
                      </a>
                      <p className="text-xs text-slate-500">
                        {enums.attachmentKind[a.kind]} · {formatBytes(a.sizeBytes, locale)} · {td("uploaded", { date: formatDate(a.createdAt, locale) })}
                      </p>
                    </div>
                    <form action={deleteAttachment.bind(null, p.id, a.id)}>
                      <ConfirmButton message={td("deleteConfirm", { name: a.originalName })} variant="ghost">
                        {tc("delete")}
                      </ConfirmButton>
                    </form>
                  </li>
                ))}
              </ul>
            </Card>
          )}
          <Card>
            <h2 className="mb-4 text-base font-semibold">{td("uploadTitle")}</h2>
            <UploadForm processId={p.id} maxMb={Math.round(MAX_UPLOAD_BYTES / 1024 / 1024)} />
          </Card>
        </div>
      )}

      {tab === "history" && <History detail={detail} tz={tz} />}
    </>
  );
}

async function History({ detail, tz }: { detail: NonNullable<Awaited<ReturnType<typeof getProcessDetail>>>; tz: string }) {
  const [t, locale, { enums }] = await Promise.all([getTranslations("history"), getLocale(), getMessages()]);
  type Event = { at: Date; title: string; body?: string | null; kind: "status" | "interview" | "feedback" };
  const events: Event[] = [
    ...detail.history.map((h) => ({
      at: h.changedAt,
      kind: "status" as const,
      title: h.fromStatus
        ? `${enums.status[h.fromStatus]} → ${enums.status[h.toStatus]}`
        : t("created", { status: enums.status[h.toStatus] }),
      // Processes created before translations stored this English comment; the title already says it.
      body: h.comment === "Process created" ? null : h.comment,
    })),
    ...detail.interviews.map((i) => ({
      at: i.scheduledAt,
      kind: "interview" as const,
      title: t("interview", { type: enums.interviewType[i.type], result: enums.interviewResult[i.result].toLocaleLowerCase(locale) }),
      body: i.interviewers ? t("with", { people: i.interviewers }) : null,
    })),
    ...detail.feedback.map((f) => ({
      at: new Date(`${f.receivedAt}T12:00:00Z`),
      kind: "feedback" as const,
      title: t("feedbackFrom", { source: enums.feedbackSource[f.source] }),
      body: f.body,
    })),
  ].sort((a, b) => b.at.getTime() - a.at.getTime());

  const dot = { status: "bg-blue-600", interview: "bg-violet-600", feedback: "bg-emerald-600" };
  return (
    <ol className="relative space-y-5 border-l border-slate-200 pl-6">
      {events.map((e, i) => (
        <li key={i} className="relative">
          <span className={cx("absolute top-1.5 -left-[29px] h-2.5 w-2.5 rounded-full ring-4 ring-slate-50", dot[e.kind])} />
          <p className="text-xs text-slate-500">{e.kind === "interview" ? formatDateTime(e.at, tz, locale) : formatDate(e.at, locale)}</p>
          <p className="text-sm font-medium text-slate-900">{e.title}</p>
          {e.body && <p className="mt-0.5 line-clamp-3 whitespace-pre-wrap text-sm text-slate-600">{e.body}</p>}
        </li>
      ))}
    </ol>
  );
}
