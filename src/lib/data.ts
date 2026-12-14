import "server-only";
import { and, asc, desc, eq, gte, ilike, inArray, notInArray, or, sql, type SQL } from "drizzle-orm";
import { db } from "@/db";
import {
  attachment,
  company,
  contact,
  FINAL_STATUSES,
  feedback,
  interview,
  jobProcess,
  processContact,
  processStatusHistory,
  type ContractType,
  type ProcessStatus,
} from "@/db/schema";

export type ProcessFilters = {
  q?: string;
  status?: ProcessStatus;
  contractType?: ContractType;
  contractTimeType?: "full_time" | "partial";
  wfhPolicy?: "remote" | "hybrid" | "on_site";
  view?: "active" | "closed" | "all";
};

export async function listProcesses(userId: string, f: ProcessFilters) {
  const where: SQL[] = [eq(jobProcess.userId, userId)];
  const view = f.view ?? "active";
  if (view === "active") {
    where.push(eq(jobProcess.archived, false), notInArray(jobProcess.status, [...FINAL_STATUSES]));
  } else if (view === "closed") {
    where.push(or(eq(jobProcess.archived, true), inArray(jobProcess.status, [...FINAL_STATUSES]))!);
  }
  if (f.status) where.push(eq(jobProcess.status, f.status));
  if (f.contractType) where.push(eq(jobProcess.contractType, f.contractType));
  if (f.contractTimeType) where.push(eq(jobProcess.contractTimeType, f.contractTimeType));
  if (f.wfhPolicy) where.push(eq(jobProcess.wfhPolicy, f.wfhPolicy));
  if (f.q) {
    const term = `%${f.q.replace(/[\\%_]/g, (c) => `\\${c}`)}%`;
    where.push(
      or(
        ilike(jobProcess.title, term),
        ilike(company.name, term),
        ilike(jobProcess.location, term),
        ilike(jobProcess.notes, term),
      )!,
    );
  }

  const nextInterview = db
    .select({
      processId: interview.processId,
      next: sql<Date>`min(${interview.scheduledAt})`.as("next"),
    })
    .from(interview)
    .where(and(eq(interview.userId, userId), gte(interview.scheduledAt, sql`now()`)))
    .groupBy(interview.processId)
    .as("next_interview");

  return db
    .select({
      process: jobProcess,
      companyName: company.name,
      nextInterviewAt: nextInterview.next,
    })
    .from(jobProcess)
    .innerJoin(company, eq(company.id, jobProcess.companyId))
    .leftJoin(nextInterview, eq(nextInterview.processId, jobProcess.id))
    .where(and(...where))
    .orderBy(desc(jobProcess.lastActivityAt));
}

export async function getProcess(userId: string, id: string) {
  if (!isUuid(id)) return null;
  const [row] = await db
    .select({ process: jobProcess, company })
    .from(jobProcess)
    .innerJoin(company, eq(company.id, jobProcess.companyId))
    .where(and(eq(jobProcess.id, id), eq(jobProcess.userId, userId)));
  return row ?? null;
}

export async function getProcessDetail(userId: string, id: string) {
  const base = await getProcess(userId, id);
  if (!base) return null;
  const [interviews, feedbackRows, history, contacts, attachments] = await Promise.all([
    db
      .select()
      .from(interview)
      .where(and(eq(interview.processId, id), eq(interview.userId, userId)))
      .orderBy(asc(interview.scheduledAt)),
    db
      .select()
      .from(feedback)
      .where(and(eq(feedback.processId, id), eq(feedback.userId, userId)))
      .orderBy(desc(feedback.receivedAt), desc(feedback.createdAt)),
    db
      .select()
      .from(processStatusHistory)
      .where(and(eq(processStatusHistory.processId, id), eq(processStatusHistory.userId, userId)))
      .orderBy(desc(processStatusHistory.changedAt), desc(processStatusHistory.createdAt)),
    db
      .select({ contact, processRole: processContact.role })
      .from(processContact)
      .innerJoin(contact, eq(contact.id, processContact.contactId))
      .where(and(eq(processContact.processId, id), eq(processContact.userId, userId)))
      .orderBy(asc(contact.name)),
    db
      .select()
      .from(attachment)
      .where(and(eq(attachment.processId, id), eq(attachment.userId, userId)))
      .orderBy(asc(attachment.kind), desc(attachment.createdAt)),
  ]);
  const companyContacts = await db
    .select()
    .from(contact)
    .where(and(eq(contact.companyId, base.company.id), eq(contact.userId, userId)))
    .orderBy(asc(contact.name));
  return { ...base, interviews, feedback: feedbackRows, history, contacts, attachments, companyContacts };
}

/** Finds the user's company by name (case-insensitive) or creates it. */
export async function findOrCreateCompany(userId: string, name: string, tx: Pick<typeof db, "select" | "insert"> = db) {
  const [existing] = await tx
    .select()
    .from(company)
    .where(and(eq(company.userId, userId), sql`lower(${company.name}) = lower(${name})`))
    .limit(1);
  if (existing) return existing;
  const [created] = await tx.insert(company).values({ userId, name }).returning();
  return created;
}

export async function listCompanies(userId: string) {
  return db
    .select({
      company,
      processCount: sql<number>`(select count(*)::int from "job_process" jp where jp.company_id = "company"."id")`,
      contactCount: sql<number>`(select count(*)::int from "contact" ct where ct.company_id = "company"."id")`,
    })
    .from(company)
    .where(eq(company.userId, userId))
    .orderBy(asc(company.name));
}

export async function listUpcomingInterviews(userId: string, from: Date) {
  return db
    .select({ interview, processTitle: jobProcess.title, companyName: company.name, processId: jobProcess.id })
    .from(interview)
    .innerJoin(jobProcess, eq(jobProcess.id, interview.processId))
    .innerJoin(company, eq(company.id, jobProcess.companyId))
    .where(and(eq(interview.userId, userId), gte(interview.scheduledAt, from)))
    .orderBy(asc(interview.scheduledAt))
    .limit(200);
}

export async function storageUsedBytes(userId: string) {
  // Process documents plus the public CV, if any.
  const [row] = await db
    .select({
      total: sql<number>`coalesce(sum(${attachment.sizeBytes}), 0)::bigint + coalesce((select "public_cv"."size_bytes" from "public_cv" where "public_cv"."user_id" = ${userId}), 0)`,
    })
    .from(attachment)
    .where(eq(attachment.userId, userId));
  return Number(row?.total ?? 0);
}

export function isUuid(v: string) {
  return /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(v);
}

