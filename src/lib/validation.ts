import { z } from "zod";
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

export const currencySchema = z
  .string()
  .trim()
  .toUpperCase()
  .regex(/^[A-Z]{3}$/, "Use a 3-letter currency code, for example EUR");

export const processSchema = z
  .object({
    title: z.string().trim().min(1, "Job title is required").max(200),
    // An existing company id, or NEW_COMPANY with the new company's fields.
    companyId: z.string().trim().min(1, "Choose a company or add a new one"),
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
    dailyRate: optMoney,
    annualGrossSalary: optMoney,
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
  .transform((p) => ({
    ...p,
    // Only keep the compensation field that matches the contract type.
    dailyRate: p.contractType === "freelance" ? p.dailyRate : null,
    annualGrossSalary: p.contractType === "contract" ? p.annualGrossSalary : null,
    onSiteDaysPerWeek: p.wfhPolicy === "hybrid" ? p.onSiteDaysPerWeek : null,
  }))
  .refine((p) => !p.contractStartDate || !p.contractEndDate || p.contractEndDate >= p.contractStartDate, {
    message: "The end date must be after the start date",
    path: ["contractEndDate"],
  })
  .refine((p) => p.companyId !== NEW_COMPANY || !!p.newCompanyName, {
    message: "Enter the name of the new company",
    path: ["newCompanyName"],
  })
  .refine((p) => p.companyId === NEW_COMPANY || z.uuid().safeParse(p.companyId).success, {
    message: "Choose a company or add a new one",
    path: ["companyId"],
  });

export const statusChangeSchema = z.object({
  status: z.enum(PROCESS_STATUSES),
  changedAt: z.iso.date(),
  comment: optText(2000),
});

export const interviewSchema = z.object({
  scheduledAt: z.string().regex(/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}$/, "Pick a date and time"),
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
  body: z.string().trim().min(1, "Write the feedback").max(20000),
  rating: optInt(1, 5),
  interviewId: z
    .preprocess(emptyToNull, z.uuid().nullable().optional())
    .transform((v) => v ?? null),
});

export const contactSchema = z.object({
  name: z.string().trim().min(1, "Name is required").max(200),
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
  defaultCurrency: currencySchema,
  billableDaysPerYear: z.coerce.number().int().min(1).max(366),
});

export type FormState = { error?: string; fieldErrors?: Record<string, string[] | undefined>; ok?: boolean };

export function formErrors(error: z.ZodError): FormState {
  const flat = z.flattenError(error);
  return {
    error: flat.formErrors[0] ?? "Please fix the highlighted fields.",
    fieldErrors: flat.fieldErrors as Record<string, string[] | undefined>,
  };
}
