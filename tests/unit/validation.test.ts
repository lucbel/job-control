import { describe, expect, it } from "vitest";
import { contactSchema, CV_SLUG_PATTERN, cvSettingsSchema, slugify, feedbackSchema, interviewSchema, NEW_COMPANY, processSchema, settingsSchema, SOURCE_SUGGESTIONS, statusChangeSchema } from "@/lib/validation";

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
  it("accepts a contract process and keeps only the annual salary range", () => {
    const r = processSchema.parse({ ...base, annualGrossSalaryMin: "55000", annualGrossSalaryMax: "65000", dailyRateMin: "400" });
    expect(r.annualGrossSalaryMin).toBe("55000.00");
    expect(r.annualGrossSalaryMax).toBe("65000.00");
    expect(r.dailyRateMin).toBeNull();
    expect(r.dailyRateMax).toBeNull();
    expect(r.currency).toBe("EUR");
    expect(r.status).toBe("saved");
  });

  it("keeps only the daily rate range for freelance", () => {
    const r = processSchema.parse({ ...base, contractType: "freelance", dailyRateMin: "400", dailyRateMax: "500", annualGrossSalaryMin: "1" });
    expect([r.dailyRateMin, r.dailyRateMax]).toEqual(["400.00", "500.00"]);
    expect([r.annualGrossSalaryMin, r.annualGrossSalaryMax]).toEqual([null, null]);
  });

  it("stores a single figure as min = max", () => {
    const onlyMin = processSchema.parse({ ...base, contractType: "freelance", dailyRateMin: "450", dailyRateMax: "" });
    expect([onlyMin.dailyRateMin, onlyMin.dailyRateMax]).toEqual(["450.00", "450.00"]);
    const onlyMax = processSchema.parse({ ...base, annualGrossSalaryMax: "60000" });
    expect([onlyMax.annualGrossSalaryMin, onlyMax.annualGrossSalaryMax]).toEqual(["60000.00", "60000.00"]);
    const none = processSchema.parse({ ...base });
    expect([none.annualGrossSalaryMin, none.annualGrossSalaryMax]).toEqual([null, null]);
  });

  it("rejects a maximum below the minimum", () => {
    const r = processSchema.safeParse({ ...base, annualGrossSalaryMin: "60000", annualGrossSalaryMax: "50000" });
    expect(r.success).toBe(false);
    expect(r.error?.issues[0]).toMatchObject({ message: "@rangeOrder", path: ["annualGrossSalaryMax"] });
    const d = processSchema.safeParse({ ...base, contractType: "freelance", dailyRateMin: "500", dailyRateMax: "400" });
    expect(d.error?.issues[0]).toMatchObject({ message: "@rangeOrder", path: ["dailyRateMax"] });
    expect(processSchema.safeParse({ ...base, annualGrossSalaryMin: "50000", annualGrossSalaryMax: "50000" }).success).toBe(true);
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

describe("public CV", () => {
  it("makes slugs from names", () => {
    expect(slugify("Rodrigo Durán")).toBe("rodrigo-duran");
    expect(slugify("  José  María  ")).toBe("jose-maria");
    expect(slugify("Al")).toBe("cv-al");
    expect(slugify("李")).toBe("cv-me");
    expect(slugify("a".repeat(60))).toHaveLength(40);
    for (const s of ["Rodrigo Durán", "Al", "李", "x-".repeat(30)]) expect(slugify(s)).toMatch(CV_SLUG_PATTERN);
  });

  it("validates the address and the publish flag", () => {
    expect(cvSettingsSchema.parse({ slug: "Rodrigo-CV", published: "on" })).toEqual({ slug: "rodrigo-cv", published: true });
    expect(cvSettingsSchema.parse({ slug: "rodrigo" })).toEqual({ slug: "rodrigo", published: false });
    for (const slug of ["ab", "-rodrigo", "rodrigo-", "rod rigo", "rodrigo/../x", "a".repeat(41)]) {
      expect(cvSettingsSchema.safeParse({ slug }).success, slug).toBe(false);
    }
  });
});
