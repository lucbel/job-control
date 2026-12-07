import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ConfirmButton, SubmitButton } from "@/components/form";
import { Button, Card, EmptyState, LinkButton, Select, StatusBadge, Tag, cx, Input } from "@/components/ui";
import { FINAL_STATUSES } from "@/db/schema";
import { getProcessDetail } from "@/lib/data";
import { annualEquivalent, compensationSummary, formatBytes, formatDate, formatDateTime, formatMoney } from "@/lib/format";
import {
  attachmentKindLabels,
  contractTimeTypeLabels,
  contractTypeLabels,
  feedbackSourceLabels,
  interviewFormatLabels,
  interviewResultLabels,
  interviewTypeLabels,
  statusLabels,
  wfhPolicyLabels,
} from "@/lib/labels";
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

export const metadata: Metadata = { title: "Process" };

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
  const [detail, tz] = await Promise.all([getProcessDetail(user.id, id), getTimeZone()]);
  if (!detail) notFound();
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
    detail.interviews.map((i) => [i.id, `${interviewTypeLabels[i.type]} · ${formatDateTime(i.scheduledAt, tz)}`]),
  );
  const annual = annualEquivalent(p, billableDays);

  return (
    <>
      <div className="mb-4">
        <Link href="/processes" className="text-sm text-blue-700 hover:underline">
          ← Processes
        </Link>
      </div>

      <div className="mb-6 flex flex-wrap items-start justify-between gap-4">
        <div className="min-w-0">
          <div className="flex flex-wrap items-center gap-2">
            <h1 className="text-2xl font-semibold text-slate-900">{p.title}</h1>
            <StatusBadge status={p.status} />
            {p.archived && <Tag>Archived</Tag>}
          </div>
          <p className="mt-1 text-slate-600">
            {company.name}
            {p.location ? ` · ${p.location}` : ""}
          </p>
          <div className="mt-2 flex flex-wrap gap-1.5">
            <Tag>{contractTypeLabels[p.contractType]}</Tag>
            <Tag>{contractTimeTypeLabels[p.contractTimeType]}</Tag>
            <Tag>
              {wfhPolicyLabels[p.wfhPolicy]}
              {p.wfhPolicy === "hybrid" && p.onSiteDaysPerWeek !== null ? ` (${p.onSiteDaysPerWeek} days on-site)` : ""}
            </Tag>
            {compensationSummary(p) && <Tag>{compensationSummary(p)}</Tag>}
          </div>
        </div>
        <div className="flex flex-wrap gap-2">
          <ChangeStatusDialog action={changeStatus.bind(null, p.id)} current={p.status} />
          <LinkButton href={`/processes/${p.id}/edit`} variant="secondary">
            Edit
          </LinkButton>
          <form action={setArchived.bind(null, p.id, !p.archived)}>
            <SubmitButton variant="secondary" pendingText="…">
              {p.archived ? "Unarchive" : "Archive"}
            </SubmitButton>
          </form>
        </div>
      </div>

      {sp.suggest === "interviewing" && p.status !== "interviewing" && !isFinal && (
        <Card className="mb-6 flex flex-wrap items-center justify-between gap-3 border-violet-200 bg-violet-50">
          <p className="text-sm text-violet-900">You added the first interview. Move this process to “Interviewing”?</p>
          <form
            action={async () => {
              "use server";
              const fd = new FormData();
              fd.set("status", "interviewing");
              fd.set("changedAt", new Date().toISOString().slice(0, 10));
              fd.set("comment", "First interview scheduled");
              await changeStatus(p.id, {}, fd);
            }}
          >
            <SubmitButton pendingText="Moving…">Move to Interviewing</SubmitButton>
          </form>
        </Card>
      )}

      <nav className="-mx-4 mb-6 overflow-x-auto px-4 sm:mx-0 sm:px-0" aria-label="Sections">
        <div className="flex min-w-max gap-1 border-b border-slate-200">
          {TABS.map((t) => (
            <Link
              key={t}
              href={`/processes/${p.id}${t === "summary" ? "" : `?tab=${t}`}`}
              className={cx(
                "-mb-px border-b-2 px-3 py-2 text-sm font-medium capitalize",
                tab === t ? "border-blue-600 text-blue-700" : "border-transparent text-slate-600 hover:text-slate-900",
              )}
            >
              {t}
              {counts[t] ? <span className="ml-1 text-xs text-slate-500">{counts[t]}</span> : null}
            </Link>
          ))}
        </div>
      </nav>

      {tab === "summary" && (
        <div className="space-y-6">
          <Card>
            <Dl
              items={[
                ["Company", company.name],
                ["Offer", p.offerUrl ? <a href={p.offerUrl} target="_blank" rel="noopener noreferrer nofollow" className="text-blue-700 hover:underline">{p.offerUrl}</a> : null],
                ["Source", p.source],
                ["Status", statusLabels[p.status]],
                ["Contract type", contractTypeLabels[p.contractType]],
                ["Contract time", contractTimeTypeLabels[p.contractTimeType]],
                ["Work from home policy", wfhPolicyLabels[p.wfhPolicy]],
                ["On-site days per week", p.wfhPolicy === "hybrid" ? p.onSiteDaysPerWeek : null],
                ["Location", p.location],
                [p.contractType === "freelance" ? "Daily rate" : "Annual gross salary", compensationSummary(p)],
                [
                  "Annual equivalent",
                  p.contractType === "freelance" && annual
                    ? `${formatMoney(annual, p.currency)} (${billableDays} billable days, indicative)`
                    : null,
                ],
                ["Contract start", formatDate(p.contractStartDate)],
                ["Contract end", formatDate(p.contractEndDate)],
                ["Applied on", formatDate(p.appliedAt)],
                ["Deadline", formatDate(p.deadline)],
                ["Priority", p.priority ? `${p.priority} / 5` : null],
                ["Interest", p.interest ? `${p.interest} / 5` : null],
              ]}
            />
          </Card>
          {p.notes && (
            <Card>
              <h2 className="mb-2 text-sm font-semibold text-slate-900">Notes</h2>
              <p className="whitespace-pre-wrap text-sm text-slate-700">{p.notes}</p>
            </Card>
          )}
          {p.description && (
            <Card>
              <h2 className="mb-2 text-sm font-semibold text-slate-900">Job description</h2>
              <p className="whitespace-pre-wrap text-sm text-slate-700">{p.description}</p>
            </Card>
          )}
          <Card className="border-red-200">
            <h2 className="text-sm font-semibold text-slate-900">Delete process</h2>
            <p className="mt-1 mb-3 text-sm text-slate-600">Deletes the process with its interviews, feedback, history and documents.</p>
            <form action={deleteProcess.bind(null, p.id)}>
              <ConfirmButton message="Delete this process permanently? This cannot be undone.">Delete process</ConfirmButton>
            </form>
          </Card>
        </div>
      )}

      {tab === "interviews" && (
        <div className="space-y-6">
          {detail.interviews.length === 0 ? (
            <EmptyState>No interviews yet.</EmptyState>
          ) : (
            <ul className="space-y-3">
              {detail.interviews.map((i) => (
                <li key={i.id}>
                  <Card>
                    <div className="flex flex-wrap items-start justify-between gap-2">
                      <div>
                        <p className="font-medium text-slate-900">
                          {interviewTypeLabels[i.type]}
                          {i.round ? ` · round ${i.round}` : ""}
                        </p>
                        <p className="text-sm text-slate-600">
                          {formatDateTime(i.scheduledAt, tz)}
                          {i.durationMinutes ? ` · ${i.durationMinutes} min` : ""} · {interviewFormatLabels[i.format]}
                        </p>
                      </div>
                      <Tag>{interviewResultLabels[i.result]}</Tag>
                    </div>
                    <div className="mt-3 space-y-1 text-sm text-slate-700">
                      {i.location && <p className="break-words">Where: {i.location}</p>}
                      {i.interviewers && <p>With: {i.interviewers}</p>}
                      {i.preparation && <p className="whitespace-pre-wrap">{i.preparation}</p>}
                    </div>
                    <div className="mt-3 flex gap-2">
                      <LinkButton href={`/processes/${p.id}?tab=interviews&edit=${i.id}#interview-form`} variant="secondary">
                        Edit
                      </LinkButton>
                      <form action={deleteInterview.bind(null, p.id, i.id)}>
                        <ConfirmButton message="Delete this interview?" variant="ghost">
                          Delete
                        </ConfirmButton>
                      </form>
                    </div>
                  </Card>
                </li>
              ))}
            </ul>
          )}
          <Card id="interview-form">
            <h2 className="mb-4 text-base font-semibold">{editingInterview ? "Edit interview" : "Add interview"}</h2>
            <InterviewForm
              key={editingInterview?.id ?? "new"}
              action={saveInterview.bind(null, p.id, editingInterview?.id ?? null)}
              submitLabel={editingInterview ? "Save interview" : "Add interview"}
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
            <EmptyState>No feedback yet.</EmptyState>
          ) : (
            <ul className="space-y-3">
              {detail.feedback.map((f) => (
                <li key={f.id}>
                  <Card>
                    <div className="flex flex-wrap items-center justify-between gap-2 text-sm">
                      <p className="font-medium text-slate-900">
                        {feedbackSourceLabels[f.source]} · {formatDate(f.receivedAt)}
                        {f.interviewId && interviewOptions[f.interviewId] ? (
                          <span className="font-normal text-slate-600"> · {interviewOptions[f.interviewId]}</span>
                        ) : null}
                      </p>
                      {f.rating && <Tag>{f.rating} / 5</Tag>}
                    </div>
                    <p className="mt-2 whitespace-pre-wrap text-sm text-slate-700">{f.body}</p>
                    <form action={deleteFeedback.bind(null, p.id, f.id)} className="mt-2">
                      <ConfirmButton message="Delete this feedback?" variant="ghost">
                        Delete
                      </ConfirmButton>
                    </form>
                  </Card>
                </li>
              ))}
            </ul>
          )}
          <Card>
            <h2 className="mb-4 text-base font-semibold">Add feedback</h2>
            <FeedbackForm action={addFeedback.bind(null, p.id)} interviews={interviewOptions} />
          </Card>
        </div>
      )}

      {tab === "contacts" && (
        <div className="space-y-6">
          {detail.contacts.length === 0 ? (
            <EmptyState>No contacts linked to this process.</EmptyState>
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
                          LinkedIn
                        </a>
                      )}
                      {c.notes && <p className="whitespace-pre-wrap text-slate-700">{c.notes}</p>}
                    </div>
                    <form action={unlinkContact.bind(null, p.id, c.id)} className="mt-2">
                      <SubmitButton variant="ghost" pendingText="…">Remove from process</SubmitButton>
                    </form>
                  </Card>
                </li>
              ))}
            </ul>
          )}
          {detail.companyContacts.some((c) => !detail.contacts.find((l) => l.contact.id === c.id)) && (
            <Card>
              <h2 className="mb-4 text-base font-semibold">Link a contact from {company.name}</h2>
              <form action={linkContact.bind(null, p.id)} className="grid gap-3 sm:grid-cols-[2fr_2fr_auto] sm:items-end">
                <Select
                  name="contactId"
                  aria-label="Contact"
                  required
                  options={Object.fromEntries(
                    detail.companyContacts
                      .filter((c) => !detail.contacts.find((l) => l.contact.id === c.id))
                      .map((c) => [c.id, c.role ? `${c.name} (${c.role})` : c.name]),
                  )}
                />
                <Input name="processRole" placeholder="Role in this process" aria-label="Role in this process" maxLength={100} />
                <SubmitButton variant="secondary">Link</SubmitButton>
              </form>
            </Card>
          )}
          <Card>
            <h2 className="mb-4 text-base font-semibold">Add a new contact</h2>
            <ContactForm action={addContact.bind(null, p.id)} />
          </Card>
        </div>
      )}

      {tab === "documents" && (
        <div className="space-y-6">
          {detail.attachments.length === 0 ? (
            <EmptyState>No documents yet. Upload the CV you sent, your cover letter or the job description.</EmptyState>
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
                        {attachmentKindLabels[a.kind]} · {formatBytes(a.sizeBytes)} · uploaded {formatDate(a.createdAt)}
                      </p>
                    </div>
                    <form action={deleteAttachment.bind(null, p.id, a.id)}>
                      <ConfirmButton message={`Delete ${a.originalName}?`} variant="ghost">
                        Delete
                      </ConfirmButton>
                    </form>
                  </li>
                ))}
              </ul>
            </Card>
          )}
          <Card>
            <h2 className="mb-4 text-base font-semibold">Upload a document</h2>
            <UploadForm processId={p.id} maxMb={Math.round(MAX_UPLOAD_BYTES / 1024 / 1024)} />
          </Card>
        </div>
      )}

      {tab === "history" && <History detail={detail} tz={tz} />}
    </>
  );
}

function History({ detail, tz }: { detail: NonNullable<Awaited<ReturnType<typeof getProcessDetail>>>; tz: string }) {
  type Event = { at: Date; title: string; body?: string | null; kind: "status" | "interview" | "feedback" };
  const events: Event[] = [
    ...detail.history.map((h) => ({
      at: h.changedAt,
      kind: "status" as const,
      title: h.fromStatus ? `${statusLabels[h.fromStatus]} → ${statusLabels[h.toStatus]}` : `Created as ${statusLabels[h.toStatus]}`,
      body: h.comment,
    })),
    ...detail.interviews.map((i) => ({
      at: i.scheduledAt,
      kind: "interview" as const,
      title: `${interviewTypeLabels[i.type]} interview (${interviewResultLabels[i.result].toLowerCase()})`,
      body: i.interviewers ? `With ${i.interviewers}` : null,
    })),
    ...detail.feedback.map((f) => ({
      at: new Date(`${f.receivedAt}T12:00:00Z`),
      kind: "feedback" as const,
      title: `Feedback from ${feedbackSourceLabels[f.source].toLowerCase()}`,
      body: f.body,
    })),
  ].sort((a, b) => b.at.getTime() - a.at.getTime());

  const dot = { status: "bg-blue-600", interview: "bg-violet-600", feedback: "bg-emerald-600" };
  return (
    <ol className="relative space-y-5 border-l border-slate-200 pl-6">
      {events.map((e, i) => (
        <li key={i} className="relative">
          <span className={cx("absolute top-1.5 -left-[29px] h-2.5 w-2.5 rounded-full ring-4 ring-slate-50", dot[e.kind])} />
          <p className="text-xs text-slate-500">{e.kind === "interview" ? formatDateTime(e.at, tz) : formatDate(e.at)}</p>
          <p className="text-sm font-medium text-slate-900">{e.title}</p>
          {e.body && <p className="mt-0.5 line-clamp-3 whitespace-pre-wrap text-sm text-slate-600">{e.body}</p>}
        </li>
      ))}
    </ol>
  );
}
