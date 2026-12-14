import { sql } from "drizzle-orm";
import {
  boolean,
  check,
  date,
  index,
  integer,
  numeric,
  pgEnum,
  pgTable,
  primaryKey,
  smallint,
  text,
  timestamp,
  uuid,
} from "drizzle-orm/pg-core";

/* ------------------------------------------------------------------ */
/* Better Auth tables (user, session, account, verification)           */
/* ------------------------------------------------------------------ */

export const user = pgTable("user", {
  id: text("id").primaryKey(),
  name: text("name").notNull(),
  email: text("email").notNull().unique(),
  emailVerified: boolean("email_verified").notNull().default(false),
  image: text("image"),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
  // admin plugin
  role: text("role").default("user"),
  banned: boolean("banned").default(false),
  banReason: text("ban_reason"),
  banExpires: timestamp("ban_expires", { withTimezone: true }),
  // app settings
  defaultCurrency: text("default_currency").notNull().default("EUR"),
  billableDaysPerYear: integer("billable_days_per_year").notNull().default(220),
  termsAcceptedAt: timestamp("terms_accepted_at", { withTimezone: true }),
  // UI and email language (en, es, fr); null = not chosen yet (browser language)
  locale: text("locale"),
});

export const session = pgTable(
  "session",
  {
    id: text("id").primaryKey(),
    expiresAt: timestamp("expires_at", { withTimezone: true }).notNull(),
    token: text("token").notNull().unique(),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
    ipAddress: text("ip_address"),
    userAgent: text("user_agent"),
    userId: text("user_id")
      .notNull()
      .references(() => user.id, { onDelete: "cascade" }),
    impersonatedBy: text("impersonated_by"),
  },
  (t) => [index("session_user_id_idx").on(t.userId)],
);

export const account = pgTable(
  "account",
  {
    id: text("id").primaryKey(),
    accountId: text("account_id").notNull(),
    providerId: text("provider_id").notNull(),
    userId: text("user_id")
      .notNull()
      .references(() => user.id, { onDelete: "cascade" }),
    accessToken: text("access_token"),
    refreshToken: text("refresh_token"),
    idToken: text("id_token"),
    accessTokenExpiresAt: timestamp("access_token_expires_at", { withTimezone: true }),
    refreshTokenExpiresAt: timestamp("refresh_token_expires_at", { withTimezone: true }),
    scope: text("scope"),
    password: text("password"),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [index("account_user_id_idx").on(t.userId)],
);

export const verification = pgTable(
  "verification",
  {
    id: text("id").primaryKey(),
    identifier: text("identifier").notNull(),
    value: text("value").notNull(),
    expiresAt: timestamp("expires_at", { withTimezone: true }).notNull(),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [index("verification_identifier_idx").on(t.identifier)],
);

/* ------------------------------------------------------------------ */
/* Enums                                                               */
/* ------------------------------------------------------------------ */

export const PROCESS_STATUSES = [
  "saved",
  "applied",
  "in_review",
  "interviewing",
  "technical_test",
  "offer_received",
  "negotiating",
  "hired",
  "rejected",
  "withdrawn",
  "offer_closed",
] as const;
export const FINAL_STATUSES = ["hired", "rejected", "withdrawn", "offer_closed"] as const;

export const CONTRACT_TYPES = ["freelance", "contract"] as const;
export const CONTRACT_TIME_TYPES = ["full_time", "partial"] as const;
export const WFH_POLICIES = ["remote", "hybrid", "on_site"] as const;
export const INTERVIEW_TYPES = ["screening", "technical", "take_home", "manager", "culture", "final"] as const;
export const INTERVIEW_FORMATS = ["video", "phone", "on_site"] as const;
export const INTERVIEW_RESULTS = ["pending", "passed", "failed"] as const;
export const FEEDBACK_SOURCES = ["company", "recruiter", "own"] as const;
export const ATTACHMENT_KINDS = ["cv", "cover_letter", "job_description", "other"] as const;

export const processStatus = pgEnum("process_status", PROCESS_STATUSES);
export const contractType = pgEnum("contract_type", CONTRACT_TYPES);
export const contractTimeType = pgEnum("contract_time_type", CONTRACT_TIME_TYPES);
export const wfhPolicy = pgEnum("wfh_policy", WFH_POLICIES);
export const interviewType = pgEnum("interview_type", INTERVIEW_TYPES);
export const interviewFormat = pgEnum("interview_format", INTERVIEW_FORMATS);
export const interviewResult = pgEnum("interview_result", INTERVIEW_RESULTS);
export const feedbackSource = pgEnum("feedback_source", FEEDBACK_SOURCES);
export const attachmentKind = pgEnum("attachment_kind", ATTACHMENT_KINDS);

const timestamps = {
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  updatedAt: timestamp("updated_at", { withTimezone: true })
    .notNull()
    .defaultNow()
    .$onUpdate(() => new Date()),
};

const ownerId = () =>
  text("user_id")
    .notNull()
    .references(() => user.id, { onDelete: "cascade" });

/* ------------------------------------------------------------------ */
/* Application tables                                                  */
/* ------------------------------------------------------------------ */

export const company = pgTable(
  "company",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    userId: ownerId(),
    name: text("name").notNull(),
    website: text("website"),
    industry: text("industry"),
    notes: text("notes"),
    ...timestamps,
  },
  (t) => [index("company_user_id_idx").on(t.userId)],
);

export const jobProcess = pgTable(
  "job_process",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    userId: ownerId(),
    companyId: uuid("company_id")
      .notNull()
      .references(() => company.id, { onDelete: "restrict" }),
    title: text("title").notNull(),
    offerUrl: text("offer_url"),
    source: text("source"),
    status: processStatus("status").notNull().default("saved"),
    contractType: contractType("contract_type").notNull(),
    contractTimeType: contractTimeType("contract_time_type").notNull().default("full_time"),
    wfhPolicy: wfhPolicy("wfh_policy").notNull(),
    onSiteDaysPerWeek: smallint("on_site_days_per_week"),
    location: text("location"),
    // Pay is a range: freelance => daily rate, contract => annual gross salary. A single figure has min = max.
    dailyRateMin: numeric("daily_rate_min", { precision: 12, scale: 2 }),
    dailyRateMax: numeric("daily_rate_max", { precision: 12, scale: 2 }),
    annualGrossSalaryMin: numeric("annual_gross_salary_min", { precision: 12, scale: 2 }),
    annualGrossSalaryMax: numeric("annual_gross_salary_max", { precision: 12, scale: 2 }),
    currency: text("currency").notNull().default("EUR"),
    contractStartDate: date("contract_start_date"),
    contractEndDate: date("contract_end_date"),
    appliedAt: date("applied_at"),
    deadline: date("deadline"),
    priority: smallint("priority"),
    interest: smallint("interest"),
    description: text("description"),
    notes: text("notes"),
    archived: boolean("archived").notNull().default(false),
    lastActivityAt: timestamp("last_activity_at", { withTimezone: true }).notNull().defaultNow(),
    ...timestamps,
  },
  (t) => [
    index("job_process_user_status_idx").on(t.userId, t.status),
    index("job_process_company_idx").on(t.companyId),
    check(
      "job_process_compensation_matches_contract",
      sql`(${t.contractType} = 'freelance' AND ${t.annualGrossSalaryMin} IS NULL AND ${t.annualGrossSalaryMax} IS NULL) OR (${t.contractType} = 'contract' AND ${t.dailyRateMin} IS NULL AND ${t.dailyRateMax} IS NULL)`,
    ),
    check(
      "job_process_daily_rate_range",
      sql`${t.dailyRateMin} IS NULL OR ${t.dailyRateMax} IS NULL OR ${t.dailyRateMax} >= ${t.dailyRateMin}`,
    ),
    check(
      "job_process_annual_gross_salary_range",
      sql`${t.annualGrossSalaryMin} IS NULL OR ${t.annualGrossSalaryMax} IS NULL OR ${t.annualGrossSalaryMax} >= ${t.annualGrossSalaryMin}`,
    ),
    check(
      "job_process_on_site_days_range",
      sql`${t.onSiteDaysPerWeek} IS NULL OR (${t.onSiteDaysPerWeek} BETWEEN 0 AND 7)`,
    ),
    check("job_process_priority_range", sql`${t.priority} IS NULL OR (${t.priority} BETWEEN 1 AND 5)`),
    check("job_process_interest_range", sql`${t.interest} IS NULL OR (${t.interest} BETWEEN 1 AND 5)`),
    check(
      "job_process_contract_dates",
      sql`${t.contractStartDate} IS NULL OR ${t.contractEndDate} IS NULL OR ${t.contractEndDate} >= ${t.contractStartDate}`,
    ),
  ],
);

export const processStatusHistory = pgTable(
  "process_status_history",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    userId: ownerId(),
    processId: uuid("process_id")
      .notNull()
      .references(() => jobProcess.id, { onDelete: "cascade" }),
    fromStatus: processStatus("from_status"),
    toStatus: processStatus("to_status").notNull(),
    changedAt: timestamp("changed_at", { withTimezone: true }).notNull().defaultNow(),
    comment: text("comment"),
    ...timestamps,
  },
  (t) => [index("process_status_history_process_idx").on(t.processId)],
);

export const interview = pgTable(
  "interview",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    userId: ownerId(),
    processId: uuid("process_id")
      .notNull()
      .references(() => jobProcess.id, { onDelete: "cascade" }),
    scheduledAt: timestamp("scheduled_at", { withTimezone: true }).notNull(),
    durationMinutes: smallint("duration_minutes"),
    type: interviewType("type").notNull(),
    round: smallint("round"),
    format: interviewFormat("format").notNull().default("video"),
    location: text("location"),
    interviewers: text("interviewers"),
    preparation: text("preparation"),
    result: interviewResult("result").notNull().default("pending"),
    ...timestamps,
  },
  (t) => [
    index("interview_process_idx").on(t.processId),
    index("interview_user_scheduled_idx").on(t.userId, t.scheduledAt),
  ],
);

export const feedback = pgTable(
  "feedback",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    userId: ownerId(),
    processId: uuid("process_id")
      .notNull()
      .references(() => jobProcess.id, { onDelete: "cascade" }),
    interviewId: uuid("interview_id").references(() => interview.id, { onDelete: "set null" }),
    receivedAt: date("received_at").notNull(),
    source: feedbackSource("source").notNull(),
    body: text("body").notNull(),
    rating: smallint("rating"),
    ...timestamps,
  },
  (t) => [
    index("feedback_process_idx").on(t.processId),
    check("feedback_rating_range", sql`${t.rating} IS NULL OR (${t.rating} BETWEEN 1 AND 5)`),
  ],
);

export const contact = pgTable(
  "contact",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    userId: ownerId(),
    companyId: uuid("company_id")
      .notNull()
      .references(() => company.id, { onDelete: "cascade" }),
    name: text("name").notNull(),
    role: text("role"),
    email: text("email"),
    phone: text("phone"),
    linkedinUrl: text("linkedin_url"),
    notes: text("notes"),
    ...timestamps,
  },
  (t) => [index("contact_company_idx").on(t.companyId)],
);

export const processContact = pgTable(
  "process_contact",
  {
    processId: uuid("process_id")
      .notNull()
      .references(() => jobProcess.id, { onDelete: "cascade" }),
    contactId: uuid("contact_id")
      .notNull()
      .references(() => contact.id, { onDelete: "cascade" }),
    userId: ownerId(),
    role: text("role"),
  },
  (t) => [primaryKey({ columns: [t.processId, t.contactId] })],
);

export const attachment = pgTable(
  "attachment",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    userId: ownerId(),
    processId: uuid("process_id")
      .notNull()
      .references(() => jobProcess.id, { onDelete: "cascade" }),
    kind: attachmentKind("kind").notNull(),
    originalName: text("original_name").notNull(),
    mimeType: text("mime_type").notNull(),
    sizeBytes: integer("size_bytes").notNull(),
    storagePath: text("storage_path").notNull(),
    ...timestamps,
  },
  (t) => [
    index("attachment_process_idx").on(t.processId),
    index("attachment_user_idx").on(t.userId),
  ],
);

/** A user's CV, shown as a PDF on a public page at /cv/<slug> once published. One per user. */
export const publicCv = pgTable(
  "public_cv",
  {
    userId: text("user_id")
      .primaryKey()
      .references(() => user.id, { onDelete: "cascade" }),
    slug: text("slug").notNull().unique(),
    published: boolean("published").notNull().default(false),
    originalName: text("original_name").notNull(),
    mimeType: text("mime_type").notNull(),
    sizeBytes: integer("size_bytes").notNull(),
    storagePath: text("storage_path").notNull(),
    ...timestamps,
  },
  (t) => [check("public_cv_slug_format", sql`${t.slug} ~ '^[a-z0-9](?:[a-z0-9-]{1,38}[a-z0-9])$'`)],
);

export type JobProcess = typeof jobProcess.$inferSelect;
export type ProcessStatus = (typeof PROCESS_STATUSES)[number];
export type ContractType = (typeof CONTRACT_TYPES)[number];
