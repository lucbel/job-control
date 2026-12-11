import { describe, expect, it } from "vitest";
import { contactSchema, feedbackSchema, interviewSchema, NEW_COMPANY, processSchema, settingsSchema, SOURCE_SUGGESTIONS, statusChangeSchema } from "@/lib/validation";

const COMPANY_ID = "6f1c2c8e-8f43-4f0e-9a43-3a3f2a1b9c10";
const base = {
  title: "Backend Engineer",
  companyId: COMPANY_ID,
  contractType: "contract",
  contractTimeType: "full_time",
  wfhPolicy: "remote",
  currency: "eur",
};

describe("processSchema", () => {
  it("accepts a contract process and keeps only the annual salary", () => {
    const r = processSchema.parse({ ...base, annualGrossSalary: "55000", dailyRate: "400" });
    expect(r.annualGrossSalary).toBe("55000.00");
    expect(r.dailyRate).toBeNull();
    expect(r.currency).toBe("EUR");
    expect(r.status).toBe("saved");
  });

  it("keeps only the daily rate for freelance", () => {
    const r = processSchema.parse({ ...base, contractType: "freelance", dailyRate: "450", annualGrossSalary: "1" });
    expect(r.dailyRate).toBe("450.00");
    expect(r.annualGrossSalary).toBeNull();
  });

  it("keeps on-site days only for hybrid", () => {
    expect(processSchema.parse({ ...base, wfhPolicy: "hybrid", onSiteDaysPerWeek: "2" }).onSiteDaysPerWeek).toBe(2);
    expect(processSchema.parse({ ...base, wfhPolicy: "remote", onSiteDaysPerWeek: "2" }).onSiteDaysPerWeek).toBeNull();
    expect(processSchema.safeParse({ ...base, wfhPolicy: "hybrid", onSiteDaysPerWeek: "9" }).success).toBe(false);
  });

  it("turns empty optional fields into null", () => {
    const r = processSchema.parse({ ...base, offerUrl: "", location: "  ", appliedAt: "" });
    expect(r.offerUrl).toBeNull();
    expect(r.location).toBeNull();
    expect(r.appliedAt).toBeNull();
  });

  it("rejects bad urls, enums, currencies and ranges", () => {
    for (const bad of [
      { offerUrl: "not a url" },
      { offerUrl: "javascript:alert(1)" },
      { contractType: "permanent" },
      { wfhPolicy: "office" },
      { currency: "EURO" },
      { priority: "6" },
      { title: "" },
    ]) {
      expect(processSchema.safeParse({ ...base, ...bad }).success, JSON.stringify(bad)).toBe(false);
    }
  });

  it("requires the contract end date to be after the start date", () => {
    const r = processSchema.safeParse({ ...base, contractStartDate: "2027-03-01", contractEndDate: "2027-01-01" });
    expect(r.success).toBe(false);
    expect(r.error?.issues[0].path).toEqual(["contractEndDate"]);
    expect(processSchema.safeParse({ ...base, contractStartDate: "2027-01-01", contractEndDate: "2027-03-01" }).success).toBe(true);
  });

  it("requires a company: an existing id or a new company name", () => {
    expect(processSchema.safeParse({ ...base, companyId: "" }).success).toBe(false);
    expect(processSchema.safeParse({ ...base, companyId: "acme" }).success).toBe(false);
    const missingName = processSchema.safeParse({ ...base, companyId: NEW_COMPANY });
    expect(missingName.error?.issues.map((i) => i.path[0])).toContain("newCompanyName");
    const ok = processSchema.parse({ ...base, companyId: NEW_COMPANY, newCompanyName: "Acme", newCompanyWebsite: "https://acme.example" });
    expect(ok.newCompanyName).toBe("Acme");
  });
});

describe("other schemas", () => {
  it("status change needs a known status and a date", () => {
    expect(statusChangeSchema.safeParse({ status: "interviewing", changedAt: "2026-12-10" }).success).toBe(true);
    expect(statusChangeSchema.safeParse({ status: "lost", changedAt: "2026-12-10" }).success).toBe(false);
    expect(statusChangeSchema.safeParse({ status: "hired", changedAt: "10/12/2026" }).success).toBe(false);
  });

  it("interview needs a local date-time and valid type/format", () => {
    const r = interviewSchema.parse({ scheduledAt: "2026-12-15T10:30", type: "technical", format: "video" });
    expect(r.result).toBe("pending");
    expect(interviewSchema.safeParse({ scheduledAt: "2026-12-15", type: "technical", format: "video" }).success).toBe(false);
    expect(interviewSchema.safeParse({ scheduledAt: "2026-12-15T10:30", type: "chat", format: "video" }).success).toBe(false);
  });

  it("feedback needs a body; rating 1-5", () => {
    expect(feedbackSchema.safeParse({ receivedAt: "2026-12-10", source: "company", body: "  " }).success).toBe(false);
    expect(feedbackSchema.safeParse({ receivedAt: "2026-12-10", source: "company", body: "Good", rating: "7" }).success).toBe(false);
    expect(feedbackSchema.parse({ receivedAt: "2026-12-10", source: "own", body: "Good", interviewId: "" }).interviewId).toBeNull();
  });

  it("contact validates email and LinkedIn url", () => {
    expect(contactSchema.safeParse({ name: "Laura", email: "laura@" }).success).toBe(false);
    expect(contactSchema.parse({ name: "Laura", email: "", linkedinUrl: "" }).email).toBeNull();
  });

  it("settings: 3-letter currency and 1-366 billable days", () => {
    expect(settingsSchema.parse({ name: "R", locale: "es", defaultCurrency: "usd", billableDaysPerYear: "200" })).toMatchObject({
      defaultCurrency: "USD",
      billableDaysPerYear: 200,
    });
    expect(settingsSchema.safeParse({ name: "R", locale: "es", defaultCurrency: "EUR", billableDaysPerYear: "0" }).success).toBe(false);
    expect(settingsSchema.safeParse({ name: "R", locale: "de", defaultCurrency: "EUR", billableDaysPerYear: "200" }).success).toBe(false);
  });
});

describe("process source", () => {
  it("suggests Welcome to the Jungle and accepts it as a source", () => {
    expect(SOURCE_SUGGESTIONS).toContain("Welcome to the Jungle");
    const parsed = processSchema.parse({ ...base, source: "Welcome to the Jungle" });
    expect(parsed.source).toBe("Welcome to the Jungle");
  });
});
