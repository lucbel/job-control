import { describe, expect, it } from "vitest";
import { createTranslator } from "next-intl";
import { annualEquivalent, compensationSummary, formatBytes, formatDate, formatMoney } from "@/lib/format";
import { MESSAGES } from "@/i18n/messages";

const fmt = (locale: "en" | "es" | "fr") => createTranslator({ locale, messages: MESSAGES[locale], namespace: "format" });
import { toCsv } from "@/lib/csv";

describe("money", () => {
  it("formats amounts without decimals", () => {
    expect(formatMoney("55000", "EUR")).toBe("€55,000");
    expect(formatMoney(null, "EUR")).toBeNull();
    expect(formatMoney("abc", "EUR")).toBeNull();
  });

  it("summarises pay by contract type", () => {
    expect(compensationSummary({ contractType: "freelance", dailyRate: "450", annualGrossSalary: null, currency: "EUR" }, "en", fmt("en"))).toBe("€450/day");
    expect(compensationSummary({ contractType: "contract", dailyRate: null, annualGrossSalary: "55000", currency: "EUR" }, "en", fmt("en"))).toBe("€55,000/year");
    expect(compensationSummary({ contractType: "contract", dailyRate: null, annualGrossSalary: null, currency: "EUR" }, "en", fmt("en"))).toBeNull();
  });

  it("formats money, pay and dates in the user's language", () => {
    const nbsp = (v: string | null) => v?.replace(/[\u00a0\u202f]/g, " ");
    expect(nbsp(formatMoney("55000", "EUR", "es"))).toBe("55.000 €");
    expect(nbsp(formatMoney("55000", "EUR", "fr"))).toBe("55 000 €");
    expect(nbsp(compensationSummary({ contractType: "freelance", dailyRate: "450", annualGrossSalary: null, currency: "EUR" }, "es", fmt("es")))).toBe("450 €/día");
    expect(nbsp(compensationSummary({ contractType: "contract", dailyRate: null, annualGrossSalary: "55000", currency: "EUR" }, "fr", fmt("fr")))).toBe("55 000 €/an");
    expect(formatDate("2026-12-10", "en")).toBe("10 Dec 2026");
    expect(formatDate("2026-12-10", "es")).toBe("10 dic 2026");
    expect(formatDate("2026-12-10", "fr")).toBe("10 déc. 2026");
    expect(formatBytes(5 * 1024 * 1024, "es")).toBe("5,0 MB");
  });

  it("annual equivalent = daily rate × billable days", () => {
    expect(annualEquivalent({ contractType: "freelance", dailyRate: "450", annualGrossSalary: null }, 220)).toBe(99000);
    expect(annualEquivalent({ contractType: "contract", dailyRate: null, annualGrossSalary: "55000" }, 220)).toBe(55000);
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
