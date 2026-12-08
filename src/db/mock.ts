// Mock database setup: runs at server start when DATABASE_URL is pglite:… (or unset in development).
// Applies the same Drizzle migrations as production, then fills an empty database with demo data.
import path from "node:path";
import { randomUUID } from "node:crypto";
import { eq } from "drizzle-orm";
import { drizzle } from "drizzle-orm/pglite";
import { migrate } from "drizzle-orm/pglite/migrator";
import { hashPassword } from "better-auth/crypto";
import { mockClient } from "./index";
import * as s from "./schema";

/** Users created in the mock database, each with the same sample data. Development only. */
export const DEMO_USERS = [
  { name: "Demo User", email: "demo@job-control.test", password: "demo-password-123", role: "admin" },
  { name: "rodrigo", email: "rodrigo@moifi.com", password: "potato", role: "admin" },
] as const;

const DAY = 24 * 60 * 60 * 1000;
const isoDate = (d: Date) => d.toISOString().slice(0, 10);
const daysFromNow = (n: number, hour = 10) => {
  const d = new Date(Date.now() + n * DAY);
  d.setHours(hour, 0, 0, 0);
  return d;
};

export async function setUpMockDb() {
  const client = mockClient();
  if (!client) return;
  const db = drizzle({ client, schema: s });
  await migrate(db, {
    migrationsFolder: process.env.MIGRATIONS_DIR ?? path.resolve(/*turbopackIgnore: true*/ "drizzle"),
  });

  if (process.env.MOCK_SEED === "false") {
    console.log("[mock-db] ready (PGlite)");
    return;
  }
  // A demo user missing from the database is added with sample data; existing ones are left alone.
  for (const demo of DEMO_USERS) {
    const existing = await db.select({ id: s.user.id }).from(s.user).where(eq(s.user.email, demo.email));
    if (existing.length) continue;
    await seedUser(db, demo);
    console.log(`[mock-db] added demo user ${demo.email} / ${demo.password}`);
  }
  console.log("[mock-db] ready (PGlite)");
}

type MockDb = ReturnType<typeof drizzle<typeof s>>;

async function seedUser(db: MockDb, demo: (typeof DEMO_USERS)[number]) {
  const userId = randomUUID();
  await db.transaction(async (tx) => {
    await tx.insert(s.user).values({
      id: userId,
      name: demo.name,
      email: demo.email,
      emailVerified: true,
      role: demo.role,
      termsAcceptedAt: new Date(),
    });
    await tx.insert(s.account).values({
      id: randomUUID(),
      accountId: userId,
      providerId: "credential",
      userId,
      password: await hashPassword(demo.password),
    });

    const [acme, globex, initech, umbrella] = await tx
      .insert(s.company)
      .values([
        { userId, name: "Acme", website: "https://acme.example", industry: "Logistics" },
        { userId, name: "Globex", website: "https://globex.example", industry: "Energy" },
        { userId, name: "Initech", industry: "Software" },
        { userId, name: "Umbrella", industry: "Healthcare" },
      ])
      .returning();

    const procs = await tx
      .insert(s.jobProcess)
      .values([
        {
          userId, companyId: acme.id, title: "Senior Backend Engineer", status: "interviewing",
          contractType: "contract", contractTimeType: "full_time", wfhPolicy: "hybrid", onSiteDaysPerWeek: 2,
          location: "Madrid", annualGrossSalary: "58000", source: "LinkedIn", priority: 5, interest: 4,
          appliedAt: isoDate(daysFromNow(-12)), offerUrl: "https://jobs.example/acme/123",
        },
        {
          userId, companyId: globex.id, title: "Freelance React Developer", status: "applied",
          contractType: "freelance", contractTimeType: "full_time", wfhPolicy: "remote", dailyRate: "450",
          contractStartDate: isoDate(daysFromNow(30)), contractEndDate: isoDate(daysFromNow(210)),
          source: "Recruiter", priority: 4, interest: 5, appliedAt: isoDate(daysFromNow(-5)),
        },
        {
          userId, companyId: initech.id, title: "Tech Lead", status: "offer_received",
          contractType: "contract", contractTimeType: "full_time", wfhPolicy: "on_site",
          location: "Barcelona", annualGrossSalary: "72000", priority: 3, interest: 3,
          appliedAt: isoDate(daysFromNow(-30)), deadline: isoDate(daysFromNow(4)),
        },
        {
          userId, companyId: umbrella.id, title: "Part-time Data Engineer", status: "saved",
          contractType: "freelance", contractTimeType: "partial", wfhPolicy: "remote", dailyRate: "380",
          interest: 2, notes: "Ask about the number of days per week.",
        },
        {
          userId, companyId: acme.id, title: "Platform Engineer", status: "rejected",
          contractType: "contract", contractTimeType: "full_time", wfhPolicy: "hybrid", onSiteDaysPerWeek: 3,
          location: "Madrid", annualGrossSalary: "52000", appliedAt: isoDate(daysFromNow(-60)),
        },
      ])
      .returning();
    const [backend, react, lead, , platform] = procs;

    const history: (typeof s.processStatusHistory.$inferInsert)[] = [
      { userId, processId: backend.id, fromStatus: null, toStatus: "applied", changedAt: daysFromNow(-12) },
      { userId, processId: backend.id, fromStatus: "applied", toStatus: "interviewing", changedAt: daysFromNow(-6) },
      { userId, processId: react.id, fromStatus: null, toStatus: "applied", changedAt: daysFromNow(-5) },
      { userId, processId: lead.id, fromStatus: null, toStatus: "applied", changedAt: daysFromNow(-30) },
      { userId, processId: lead.id, fromStatus: "applied", toStatus: "interviewing", changedAt: daysFromNow(-20) },
      { userId, processId: lead.id, fromStatus: "interviewing", toStatus: "offer_received", changedAt: daysFromNow(-2), comment: "Verbal offer by phone" },
      { userId, processId: procs[3].id, fromStatus: null, toStatus: "saved" },
      { userId, processId: platform.id, fromStatus: null, toStatus: "applied", changedAt: daysFromNow(-60) },
      { userId, processId: platform.id, fromStatus: "applied", toStatus: "rejected", changedAt: daysFromNow(-40), comment: "Position filled internally" },
    ];
    await tx.insert(s.processStatusHistory).values(history);

    const [screening] = await tx
      .insert(s.interview)
      .values([
        { userId, processId: backend.id, scheduledAt: daysFromNow(-6), durationMinutes: 30, type: "screening", round: 1, format: "phone", interviewers: "Laura (HR)", result: "passed" },
        { userId, processId: backend.id, scheduledAt: daysFromNow(2, 16), durationMinutes: 60, type: "technical", round: 2, format: "video", interviewers: "Two senior engineers", preparation: "System design: rate limiter, queues." },
        { userId, processId: lead.id, scheduledAt: daysFromNow(-10), durationMinutes: 45, type: "final", round: 3, format: "on_site", location: "Barcelona office", result: "passed" },
      ])
      .returning();

    await tx.insert(s.feedback).values([
      { userId, processId: backend.id, interviewId: screening.id, receivedAt: isoDate(daysFromNow(-5)), source: "recruiter", body: "Good communication; they want to go deeper on distributed systems.", rating: 4 },
      { userId, processId: platform.id, receivedAt: isoDate(daysFromNow(-40)), source: "company", body: "The role was filled internally.", rating: 2 },
    ]);

    const [laura] = await tx
      .insert(s.contact)
      .values([{ userId, companyId: acme.id, name: "Laura Gómez", role: "Talent Acquisition", email: "laura@acme.example" }])
      .returning();
    await tx.insert(s.processContact).values({ userId, processId: backend.id, contactId: laura.id, role: "Recruiter" });
  });
}
