import { describe, expect, it } from "vitest";
import { createTranslator } from "next-intl";
import { annualEquivalent, compensationSummary, formatBytes, formatDate, formatMoney, formatMoneyRange } from "@/lib/format";
import { MESSAGES } from "@/i18n/messages";

const NO_PAY = { dailyRateMin: null, dailyRateMax: null, annualGrossSalaryMin: null, annualGrossSalaryMax: null };
const daily = (min: string | null, max: string | null) => ({ ...NO_PAY, contractType: "freelance" as const, dailyRateMin: min, dailyRateMax: max });
const annual = (min: string | null, max: string | null) => ({ ...NO_PAY, contractType: "contract" as const, annualGrossSalaryMin: min, annualGrossSalaryMax: max });
const nbsp = (v: string | null) => v?.replace(/[\u00a0\u202f]/g, " ");
const fmt = (locale: "en" | "es" | "fr") => createTranslator({ locale, messages: MESSAGES[locale], namespace: "format" });
import { toCsv } from "@/lib/csv";

describe("money", () => {
  it("formats amounts without decimals", () => {
    expect(formatMoney("55000", "EUR")).toBe("€55,000");
    expect(formatMoney(null, "EUR")).toBeNull();
    expect(formatMoney("abc", "EUR")).toBeNull();
  });

  it("formats ranges, and a single figure when min = max or one end is missing", () => {
    expect(formatMoneyRange("400", "500", "EUR")).toBe("€400 – €500");
    expect(formatMoneyRange("450", "450", "EUR")).toBe("€450");
    expect(formatMoneyRange(null, "450", "EUR")).toBe("€450");
    expect(formatMoneyRange("450", null, "EUR")).toBe("€450");
    expect(formatMoneyRange(null, null, "EUR")).toBeNull();
    expect(nbsp(formatMoneyRange("50000", "60000", "EUR", "es"))).toBe("50.000-60.000 €");
    expect(nbsp(formatMoneyRange("50000", "60000", "EUR", "fr"))).toBe("50 000–60 000 €");
  });

  it("summarises pay by contract type", () => {
    expect(compensationSummary({ ...daily("450", "450"), currency: "EUR" }, "en", fmt("en"))).toBe("€450/day");
    expect(compensationSummary({ ...daily("400", "500"), currency: "EUR" }, "en", fmt("en"))).toBe("€400 – €500/day");
    expect(compensationSummary({ ...annual("55000", "65000"), currency: "EUR" }, "en", fmt("en"))).toBe("€55,000 – €65,000/year");
    expect(compensationSummary({ ...annual(null, null), currency: "EUR" }, "en", fmt("en"))).toBeNull();
  });

  it("formats money, pay and dates in the user's language", () => {
    expect(nbsp(formatMoney("55000", "EUR", "es"))).toBe("55.000 €");
    expect(nbsp(formatMoney("55000", "EUR", "fr"))).toBe("55 000 €");
    expect(nbsp(compensationSummary({ ...daily("450", "450"), currency: "EUR" }, "es", fmt("es")))).toBe("450 €/día");
    expect(nbsp(compensationSummary({ ...daily("400", "500"), currency: "EUR" }, "es", fmt("es")))).toBe("400-500 €/día");
    expect(nbsp(compensationSummary({ ...annual("55000", "55000"), currency: "EUR" }, "fr", fmt("fr")))).toBe("55 000 €/an");
    expect(formatDate("2026-12-10", "en")).toBe("10 Dec 2026");
    expect(formatDate("2026-12-10", "es")).toBe("10 dic 2026");
    expect(formatDate("2026-12-10", "fr")).toBe("10 déc. 2026");
    expect(formatBytes(5 * 1024 * 1024, "es")).toBe("5,0 MB");
  });

  it("annual equivalent = daily rate range × billable days", () => {
    expect(annualEquivalent(daily("400", "500"), 220)).toEqual({ min: 88000, max: 110000 });
    expect(annualEquivalent(daily("450", null), 220)).toEqual({ min: 99000, max: 99000 });
    expect(annualEquivalent(annual("55000", "60000"), 220)).toEqual({ min: 55000, max: 60000 });
    expect(annualEquivalent(annual(null, null), 220)).toBeNull();
  });

  it("formats bytes", () => {
    expect(formatBytes(500)).toBe("500 B");
    expect(formatBytes(2048)).toBe("2 KB");
    expect(formatBytes(5 * 1024 * 1024)).toBe("5.0 MB");
  });
});

describe("CSV export", () => {
  it("quotes, escapes and blocks spreadsheet formulas", () => {
    const csv = toCsv(["a", "b", "c"], [["x,y", 'say "hi"', "=SUM(A1)"], [null, 3, "-1"]]);
    expect(csv.startsWith("﻿")).toBe(true);
    const lines = csv.slice(1).trim().split("\r\n");
    expect(lines[0]).toBe("a,b,c");
    expect(lines[1]).toBe(`"x,y","say ""hi""",'=SUM(A1)`);
    expect(lines[2]).toBe(",3,'-1");
  });
});
