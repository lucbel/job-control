import { asc, eq } from "drizzle-orm";
import { headers } from "next/headers";
import { db } from "@/db";
import { company, contact, feedback, interview, jobProcess, processStatusHistory } from "@/db/schema";
import { auth } from "@/lib/auth";
import { toCsv } from "@/lib/csv";

const TYPES = ["processes", "interviews", "feedback", "contacts", "history"] as const;
type ExportType = (typeof TYPES)[number];

async function build(type: ExportType, userId: string) {
  switch (type) {
    case "processes": {
      const rows = await db
        .select({ p: jobProcess, companyName: company.name })
        .from(jobProcess)
        .innerJoin(company, eq(company.id, jobProcess.companyId))
        .where(eq(jobProcess.userId, userId))
        .orderBy(asc(jobProcess.createdAt));
      return toCsv(
        ["id", "company", "title", "status", "contract_type", "contract_time_type", "wfh_policy", "on_site_days_per_week", "location",
          "daily_rate_min", "daily_rate_max", "annual_gross_salary_min", "annual_gross_salary_max", "currency", "contract_start_date", "contract_end_date", "applied_at", "deadline",
          "priority", "interest", "source", "offer_url", "archived", "notes", "description", "created_at"],
        rows.map(({ p, companyName }) => [p.id, companyName, p.title, p.status, p.contractType, p.contractTimeType, p.wfhPolicy,
          p.onSiteDaysPerWeek, p.location, p.dailyRateMin, p.dailyRateMax, p.annualGrossSalaryMin, p.annualGrossSalaryMax, p.currency, p.contractStartDate, p.contractEndDate,
          p.appliedAt, p.deadline, p.priority, p.interest, p.source, p.offerUrl, p.archived, p.notes, p.description, p.createdAt]),
      );
    }
    case "interviews": {
      const rows = await db.select().from(interview).where(eq(interview.userId, userId)).orderBy(asc(interview.scheduledAt));
      return toCsv(
        ["id", "process_id", "scheduled_at", "duration_minutes", "type", "round", "format", "location", "interviewers", "preparation", "result"],
        rows.map((i) => [i.id, i.processId, i.scheduledAt, i.durationMinutes, i.type, i.round, i.format, i.location, i.interviewers, i.preparation, i.result]),
      );
    }
    case "feedback": {
      const rows = await db.select().from(feedback).where(eq(feedback.userId, userId)).orderBy(asc(feedback.receivedAt));
      return toCsv(
        ["id", "process_id", "interview_id", "received_at", "source", "rating", "body"],
        rows.map((f) => [f.id, f.processId, f.interviewId, f.receivedAt, f.source, f.rating, f.body]),
      );
    }
    case "contacts": {
      const rows = await db
        .select({ c: contact, companyName: company.name })
        .from(contact)
        .innerJoin(company, eq(company.id, contact.companyId))
        .where(eq(contact.userId, userId))
        .orderBy(asc(contact.name));
      return toCsv(
        ["id", "company", "name", "role", "email", "phone", "linkedin_url", "notes"],
        rows.map(({ c, companyName }) => [c.id, companyName, c.name, c.role, c.email, c.phone, c.linkedinUrl, c.notes]),
      );
    }
    case "history": {
      const rows = await db
        .select()
        .from(processStatusHistory)
        .where(eq(processStatusHistory.userId, userId))
        .orderBy(asc(processStatusHistory.changedAt));
      return toCsv(
        ["id", "process_id", "from_status", "to_status", "changed_at", "comment"],
        rows.map((h) => [h.id, h.processId, h.fromStatus, h.toStatus, h.changedAt, h.comment]),
      );
    }
  }
}

export async function GET(request: Request) {
  const session = await auth.api.getSession({ headers: await headers() });
  if (!session) return new Response("Unauthorized", { status: 401 });
  const type = new URL(request.url).searchParams.get("type") as ExportType;
  if (!TYPES.includes(type)) return new Response("Unknown export type", { status: 400 });
  const csv = await build(type, session.user.id);
  return new Response(csv, {
    headers: {
      "Content-Type": "text/csv; charset=utf-8",
      "Content-Disposition": `attachment; filename="job-control-${type}-${new Date().toISOString().slice(0, 10)}.csv"`,
      "Cache-Control": "private, no-store",
    },
  });
}
