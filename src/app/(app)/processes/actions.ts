"use server";

import { and, eq } from "drizzle-orm";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { getTranslations } from "next-intl/server";
import { db } from "@/db";
import {
  attachment,
  company,
  contact,
  feedback,
  interview,
  jobProcess,
  processContact,
  processStatusHistory,
} from "@/db/schema";
import { findOrCreateCompany, getProcess, isUuid } from "@/lib/data";
import { requireUser } from "@/lib/session";
import { deleteStoredFile } from "@/lib/storage";
import { getTimeZone, localInputToDate } from "@/lib/tz";
import {
  contactSchema,
  feedbackSchema,
  formErrors,
  interviewSchema,
  NEW_COMPANY,
  processSchema,
  statusChangeSchema,
  type FormState,
} from "@/lib/validation";

const formObject = (fd: FormData) => Object.fromEntries(fd.entries());
const tv = () => getTranslations("validation");

async function ownedProcess(userId: string, processId: string) {
  const row = await getProcess(userId, processId);
  if (!row) throw new Error("Process not found");
  return row.process;
}

type CompanyChoice = {
  companyId: string;
  newCompanyName: string | null;
  newCompanyWebsite: string | null;
  newCompanyIndustry: string | null;
};

/** Checks that an existing company belongs to the user. Returns a form error if not. */
async function checkCompany(userId: string, c: CompanyChoice): Promise<FormState | null> {
  if (c.companyId === NEW_COMPANY) return null;
  const [row] = await db
    .select({ id: company.id })
    .from(company)
    .where(and(eq(company.id, c.companyId), eq(company.userId, userId)));
  if (row) return null;
  const t = await tv();
  return { error: t("fixFields"), fieldErrors: { companyId: [t("chooseCompany")] } };
}

/** Returns the company id to use: the chosen one, or a new company (reusing one with the same name). */
async function resolveCompany(userId: string, c: CompanyChoice, tx: Parameters<Parameters<typeof db.transaction>[0]>[0]) {
  if (c.companyId !== NEW_COMPANY) return c.companyId;
  const co = await findOrCreateCompany(userId, c.newCompanyName!, tx);
  if ((c.newCompanyWebsite && !co.website) || (c.newCompanyIndustry && !co.industry)) {
    await tx
      .update(company)
      .set({ website: co.website ?? c.newCompanyWebsite, industry: co.industry ?? c.newCompanyIndustry })
      .where(eq(company.id, co.id));
  }
  return co.id;
}

async function touch(processId: string) {
  await db.update(jobProcess).set({ lastActivityAt: new Date() }).where(eq(jobProcess.id, processId));
}

/* ----------------------------- processes ----------------------------- */

export async function createProcess(_prev: FormState, fd: FormData): Promise<FormState> {
  const user = await requireUser();
  const parsed = processSchema.safeParse(formObject(fd));
  if (!parsed.success) return formErrors(parsed.error, await tv());
  const { companyId: _c, newCompanyName: _n, newCompanyWebsite: _w, newCompanyIndustry: _i, ...data } = parsed.data;
  const companyError = await checkCompany(user.id, parsed.data);
  if (companyError) return companyError;

  const id = await db.transaction(async (tx) => {
    const companyId = await resolveCompany(user.id, parsed.data, tx);
    const [created] = await tx
      .insert(jobProcess)
      .values({ ...data, userId: user.id, companyId })
      .returning({ id: jobProcess.id });
    await tx.insert(processStatusHistory).values({
      userId: user.id,
      processId: created.id,
      fromStatus: null,
      toStatus: data.status,
      comment: null, // shown as "Created as <status>" in the history
    });
    return created.id;
  });

  revalidatePath("/processes");
  redirect(`/processes/${id}`);
}

export async function updateProcess(processId: string, _prev: FormState, fd: FormData): Promise<FormState> {
  const user = await requireUser();
  const current = await ownedProcess(user.id, processId);
  const parsed = processSchema.safeParse({ ...formObject(fd), status: current.status });
  if (!parsed.success) return formErrors(parsed.error, await tv());
  const { companyId: _c, newCompanyName: _n, newCompanyWebsite: _w, newCompanyIndustry: _i, status: _status, ...data } =
    parsed.data;
  const companyError = await checkCompany(user.id, parsed.data);
  if (companyError) return companyError;

  await db.transaction(async (tx) => {
    const companyId = await resolveCompany(user.id, parsed.data, tx);
    await tx
      .update(jobProcess)
      .set({ ...data, companyId, lastActivityAt: new Date() })
      .where(and(eq(jobProcess.id, processId), eq(jobProcess.userId, user.id)));
  });

  revalidatePath(`/processes/${processId}`);
  redirect(`/processes/${processId}`);
}

export async function deleteProcess(processId: string) {
  const user = await requireUser();
  await ownedProcess(user.id, processId);
  const files = await db
    .select({ storagePath: attachment.storagePath })
    .from(attachment)
    .where(and(eq(attachment.processId, processId), eq(attachment.userId, user.id)));
  await db.delete(jobProcess).where(and(eq(jobProcess.id, processId), eq(jobProcess.userId, user.id)));
  await Promise.all(files.map((f) => deleteStoredFile(f.storagePath)));
  revalidatePath("/processes");
  redirect("/processes");
}

export async function setArchived(processId: string, archived: boolean) {
  const user = await requireUser();
  await db
    .update(jobProcess)
    .set({ archived, lastActivityAt: new Date() })
    .where(and(eq(jobProcess.id, processId), eq(jobProcess.userId, user.id)));
  revalidatePath(`/processes/${processId}`);
  revalidatePath("/processes");
}

export async function changeStatus(processId: string, _prev: FormState, fd: FormData): Promise<FormState> {
  const user = await requireUser();
  const current = await ownedProcess(user.id, processId);
  const parsed = statusChangeSchema.safeParse(formObject(fd));
  if (!parsed.success) return formErrors(parsed.error, await tv());
  const { status, changedAt, comment } = parsed.data;
  if (status === current.status && !comment) return { error: (await tv())("statusUnchanged") };

  // The status and its history row are written in one transaction so they never diverge.
  await db.transaction(async (tx) => {
    await tx
      .update(jobProcess)
      .set({ status, lastActivityAt: new Date() })
      .where(and(eq(jobProcess.id, processId), eq(jobProcess.userId, user.id)));
    await tx.insert(processStatusHistory).values({
      userId: user.id,
      processId,
      fromStatus: current.status,
      toStatus: status,
      changedAt: new Date(`${changedAt}T12:00:00Z`),
      comment,
    });
  });

  revalidatePath(`/processes/${processId}`);
  revalidatePath("/processes");
  return { ok: true };
}

/* ----------------------------- interviews ---------------------------- */

export async function saveInterview(
  processId: string,
  interviewId: string | null,
  _prev: FormState,
  fd: FormData,
): Promise<FormState> {
  const user = await requireUser();
  const proc = await ownedProcess(user.id, processId);
  const parsed = interviewSchema.safeParse(formObject(fd));
  if (!parsed.success) return formErrors(parsed.error, await tv());
  const scheduledAt = localInputToDate(parsed.data.scheduledAt, await getTimeZone());
  if (!scheduledAt) {
    const t = await tv();
    return { error: t("invalidDateTime"), fieldErrors: { scheduledAt: [t("date")] } };
  }
  const values = { ...parsed.data, scheduledAt };

  if (interviewId) {
    if (!isUuid(interviewId)) return { error: (await tv())("interviewNotFound") };
    await db
      .update(interview)
      .set(values)
      .where(and(eq(interview.id, interviewId), eq(interview.userId, user.id), eq(interview.processId, processId)));
  } else {
    await db.insert(interview).values({ ...values, userId: user.id, processId });
  }
  await touch(processId);
  revalidatePath(`/processes/${processId}`);

  // When the first interview arrives, offer to move the process to "interviewing".
  const suggest = !interviewId && ["saved", "applied", "in_review"].includes(proc.status);
  redirect(`/processes/${processId}?tab=interviews${suggest ? "&suggest=interviewing" : ""}`);
}

export async function deleteInterview(processId: string, interviewId: string) {
  const user = await requireUser();
  if (!isUuid(interviewId)) return;
  await db.delete(interview).where(and(eq(interview.id, interviewId), eq(interview.userId, user.id)));
  revalidatePath(`/processes/${processId}`);
}

/* ------------------------------ feedback ----------------------------- */

export async function addFeedback(processId: string, _prev: FormState, fd: FormData): Promise<FormState> {
  const user = await requireUser();
  await ownedProcess(user.id, processId);
  const parsed = feedbackSchema.safeParse(formObject(fd));
  if (!parsed.success) return formErrors(parsed.error, await tv());
  if (parsed.data.interviewId) {
    const [iv] = await db
      .select({ id: interview.id })
      .from(interview)
      .where(and(eq(interview.id, parsed.data.interviewId), eq(interview.userId, user.id), eq(interview.processId, processId)));
    if (!iv) return { error: (await tv())("interviewNotInProcess") };
  }
  await db.insert(feedback).values({ ...parsed.data, userId: user.id, processId });
  await touch(processId);
  revalidatePath(`/processes/${processId}`);
  return { ok: true };
}

export async function deleteFeedback(processId: string, feedbackId: string) {
  const user = await requireUser();
  if (!isUuid(feedbackId)) return;
  await db.delete(feedback).where(and(eq(feedback.id, feedbackId), eq(feedback.userId, user.id)));
  revalidatePath(`/processes/${processId}`);
}

/* ------------------------------ contacts ----------------------------- */

export async function addContact(processId: string, _prev: FormState, fd: FormData): Promise<FormState> {
  const user = await requireUser();
  const proc = await ownedProcess(user.id, processId);
  const parsed = contactSchema.safeParse(formObject(fd));
  if (!parsed.success) return formErrors(parsed.error, await tv());
  const { processRole, ...data } = parsed.data;
  await db.transaction(async (tx) => {
    const [c] = await tx
      .insert(contact)
      .values({ ...data, userId: user.id, companyId: proc.companyId })
      .returning({ id: contact.id });
    await tx.insert(processContact).values({ processId, contactId: c.id, userId: user.id, role: processRole });
  });
  revalidatePath(`/processes/${processId}`);
  return { ok: true };
}

export async function linkContact(processId: string, fd: FormData) {
  const user = await requireUser();
  const proc = await ownedProcess(user.id, processId);
  const contactId = String(fd.get("contactId") ?? "");
  if (!isUuid(contactId)) return;
  const [c] = await db
    .select({ id: contact.id })
    .from(contact)
    .where(and(eq(contact.id, contactId), eq(contact.userId, user.id), eq(contact.companyId, proc.companyId)));
  if (!c) return;
  const role = String(fd.get("processRole") ?? "").trim() || null;
  await db.insert(processContact).values({ processId, contactId, userId: user.id, role }).onConflictDoNothing();
  revalidatePath(`/processes/${processId}`);
}

export async function unlinkContact(processId: string, contactId: string) {
  const user = await requireUser();
  if (!isUuid(contactId)) return;
  await db
    .delete(processContact)
    .where(
      and(eq(processContact.processId, processId), eq(processContact.contactId, contactId), eq(processContact.userId, user.id)),
    );
  revalidatePath(`/processes/${processId}`);
}

/* ----------------------------- attachments --------------------------- */

export async function deleteAttachment(processId: string, attachmentId: string) {
  const user = await requireUser();
  if (!isUuid(attachmentId)) return;
  const [row] = await db
    .delete(attachment)
    .where(and(eq(attachment.id, attachmentId), eq(attachment.userId, user.id)))
    .returning({ storagePath: attachment.storagePath });
  if (row) await deleteStoredFile(row.storagePath);
  revalidatePath(`/processes/${processId}`);
}
