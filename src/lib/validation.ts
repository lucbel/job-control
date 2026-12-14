import { z } from "zod";
import { LOCALES } from "@/i18n/config";
import {
  ATTACHMENT_KINDS,
  CONTRACT_TIME_TYPES,
  CONTRACT_TYPES,
  FEEDBACK_SOURCES,
  INTERVIEW_FORMATS,
  INTERVIEW_RESULTS,
  INTERVIEW_TYPES,
  PROCESS_STATUSES,
  WFH_POLICIES,
} from "@/db/schema";

/** Value of the company picker's "add a new company" option. */
/** Job board names suggested in the process "source" field (brand names, not translated). */
export const SOURCE_SUGGESTIONS = ["LinkedIn", "InfoJobs", "Indeed", "Welcome to the Jungle"] as const;

export const NEW_COMPANY = "__new__";

const emptyToNull = (v: unknown) => (typeof v === "string" && v.trim() === "" ? null : v);
const optText = (max = 5000) =>
  z.preprocess(emptyToNull, z.string().trim().max(max).nullable().optional()).transform((v) => v ?? null);
const optUrl = z
  .preprocess(emptyToNull, z.url({ protocol: /^https?$/ }).max(2000).nullable().optional())
  .transform((v) => v ?? null);
const optDate = z
  .preprocess(emptyToNull, z.iso.date().nullable().optional())
  .transform((v) => v ?? null);
const optInt = (min: number, max: number) =>
  z.preprocess(emptyToNull, z.coerce.number().int().min(min).max(max).nullable().optional()).transform((v) => v ?? null);
const optMoney = z
  .preprocess(emptyToNull, z.coerce.number().positive().max(1e10).nullable().optional())
  .transform((v) => (v === null || v === undefined ? null : v.toFixed(2)));

const rangeInOrder = (min: string | null, max: string | null) => min === null || max === null || Number(max) >= Number(min);

/** A pay range from the form: one figure alone (min or max) is stored as min = max. */
export function payRange(min: string | null, max: string | null): [string | null, string | null] {
  return [min ?? max, max ?? min];
}

export const currencySchema = z
  .string()
  .trim()
  .toUpperCase()
  .regex(/^[A-Z]{3}$/, "@currency");

export const processSchema = z
  .object({
    title: z.string().trim().min(1, "@titleRequired").max(200),
    // An existing company id, or NEW_COMPANY with the new company's fields.
    companyId: z.string().trim().min(1, "@chooseCompany"),
    newCompanyName: optText(200),
    newCompanyWebsite: optUrl,
    newCompanyIndustry: optText(100),
    offerUrl: optUrl,
    source: optText(100),
    status: z.enum(PROCESS_STATUSES).default("saved"),
    contractType: z.enum(CONTRACT_TYPES),
    contractTimeType: z.enum(CONTRACT_TIME_TYPES),
    wfhPolicy: z.enum(WFH_POLICIES),
    onSiteDaysPerWeek: optInt(0, 7),
    location: optText(200),
    dailyRateMin: optMoney,
    dailyRateMax: optMoney,
    annualGrossSalaryMin: optMoney,
    annualGrossSalaryMax: optMoney,
    currency: currencySchema,
    contractStartDate: optDate,
    contractEndDate: optDate,
    appliedAt: optDate,
    deadline: optDate,
    priority: optInt(1, 5),
    interest: optInt(1, 5),
    description: optText(50000),
    notes: optText(20000),
  })
  .refine((p) => p.contractType !== "freelance" || rangeInOrder(p.dailyRateMin, p.dailyRateMax), { message: "@rangeOrder", path: ["dailyRateMax"] })
  .refine((p) => p.contractType !== "contract" || rangeInOrder(p.annualGrossSalaryMin, p.annualGrossSalaryMax), {
    message: "@rangeOrder",
    path: ["annualGrossSalaryMax"],
  })
  .transform((p) => {
    // Only keep the pay range that matches the contract type; a single figure becomes min = max.
    const daily = p.contractType === "freelance" ? payRange(p.dailyRateMin, p.dailyRateMax) : [null, null];
    const annual = p.contractType === "contract" ? payRange(p.annualGrossSalaryMin, p.annualGrossSalaryMax) : [null, null];
    return {
      ...p,
      dailyRateMin: daily[0],
      dailyRateMax: daily[1],
      annualGrossSalaryMin: annual[0],
      annualGrossSalaryMax: annual[1],
      onSiteDaysPerWeek: p.wfhPolicy === "hybrid" ? p.onSiteDaysPerWeek : null,
    };
  })
  .refine((p) => !p.contractStartDate || !p.contractEndDate || p.contractEndDate >= p.contractStartDate, {
    message: "@endBeforeStart",
    path: ["contractEndDate"],
  })
  .refine((p) => p.companyId !== NEW_COMPANY || !!p.newCompanyName, {
    message: "@newCompanyName",
    path: ["newCompanyName"],
  })
  .refine((p) => p.companyId === NEW_COMPANY || z.uuid().safeParse(p.companyId).success, {
    message: "@chooseCompany",
    path: ["companyId"],
  });

export const statusChangeSchema = z.object({
  status: z.enum(PROCESS_STATUSES),
  changedAt: z.iso.date(),
  comment: optText(2000),
});

export const interviewSchema = z.object({
  scheduledAt: z.string().regex(/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}$/, "@dateTime"),
  durationMinutes: optInt(5, 600),
  type: z.enum(INTERVIEW_TYPES),
  round: optInt(1, 20),
  format: z.enum(INTERVIEW_FORMATS),
  location: optText(500),
  interviewers: optText(500),
  preparation: optText(20000),
  result: z.enum(INTERVIEW_RESULTS).default("pending"),
});

export const feedbackSchema = z.object({
  receivedAt: z.iso.date(),
  source: z.enum(FEEDBACK_SOURCES),
  body: z.string().trim().min(1, "@feedbackRequired").max(20000),
  rating: optInt(1, 5),
  interviewId: z
    .preprocess(emptyToNull, z.uuid().nullable().optional())
    .transform((v) => v ?? null),
});

export const contactSchema = z.object({
  name: z.string().trim().min(1, "@nameRequired").max(200),
  role: optText(200),
  email: z.preprocess(emptyToNull, z.email().max(320).nullable().optional()).transform((v) => v ?? null),
  phone: optText(50),
  linkedinUrl: optUrl,
  notes: optText(5000),
  processRole: optText(100),
});

export const attachmentKindSchema = z.enum(ATTACHMENT_KINDS);

export const settingsSchema = z.object({
  name: z.string().trim().min(1).max(200),
  locale: z.enum(LOCALES),
  defaultCurrency: currencySchema,
  billableDaysPerYear: z.coerce.number().int().min(1).max(366),
});

/** Public CV address (/cv/<slug>): 3–40 lowercase letters, digits and hyphens, not starting or ending with a hyphen. */
export const CV_SLUG_PATTERN = /^[a-z0-9](?:[a-z0-9-]{1,38}[a-z0-9])$/;

export const cvSettingsSchema = z.object({
  slug: z.string().trim().toLowerCase().regex(CV_SLUG_PATTERN),
  published: z.preprocess((v) => v === "on" || v === "true" || v === true, z.boolean()),
});

/** Turns a name into a CV slug candidate ("Rodrigo Durán" -> "rodrigo-duran"). */
export function slugify(input: string) {
  const s = input
    .normalize("NFKD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 40)
    .replace(/-+$/g, "");
  return s.length >= 3 ? s : `cv-${s || "me"}`.replace(/-+$/g, "");
}

export type FormState = { error?: string; fieldErrors?: Record<string, string[] | undefined>; ok?: boolean };

/**
 * Translator for the "validation" messages (next-intl's getTranslations("validation")).
 * Custom messages in the schemas are keys written as "@key"; zod's own issues are mapped by their code.
 */
// eslint-disable-next-line @typescript-eslint/no-explicit-any -- next-intl's translator only accepts its own literal keys
export type ValidationTranslator = (key: any, values?: any) => string;

export function issueMessage(issue: z.core.$ZodIssue, t: ValidationTranslator): string {
  if (issue.message.startsWith("@")) return t(issue.message.slice(1));
  const origin = "origin" in issue ? String(issue.origin) : "";
  switch (issue.code) {
    case "too_small":
      if (origin === "string" && Number(issue.minimum) <= 1) return t("required");
      return origin === "string" ? t("tooShort", { min: Number(issue.minimum) }) : t("min", { min: Number(issue.minimum) });
    case "too_big":
      return origin === "string" ? t("tooLong", { max: Number(issue.maximum) }) : t("max", { max: Number(issue.maximum) });
    case "invalid_format":
      if (issue.format === "url") return t("url");
      if (issue.format === "email") return t("email");
      if (issue.format === "date" || issue.format === "datetime") return t("date");
      return t("invalid");
    case "invalid_type":
      if (issue.input === undefined || issue.input === null) return t("required");
      return issue.expected === "number" ? t("number") : t("invalid");
    case "invalid_value":
      return t("option");
    default:
      return t("invalid");
  }
}

export function formErrors(error: z.ZodError, t: ValidationTranslator): FormState {
  const flat = z.flattenError(error, (issue) => issueMessage(issue, t));
  return {
    error: flat.formErrors[0] ?? t("fixFields"),
    fieldErrors: flat.fieldErrors as Record<string, string[] | undefined>,
  };
}
