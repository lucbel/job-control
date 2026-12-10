import { describe, expect, it } from "vitest";
import { annualEquivalent, compensationSummary, formatBytes, formatMoney } from "@/lib/format";
import { toCsv } from "@/lib/csv";

describe("money", () => {
  it("formats amounts without decimals", () => {
    expect(formatMoney("55000", "EUR")).toBe("€55,000");
    expect(formatMoney(null, "EUR")).toBeNull();
    expect(formatMoney("abc", "EUR")).toBeNull();
  });

  it("summarises pay by contract type", () => {
    expect(compensationSummary({ contractType: "freelance", dailyRate: "450", annualGrossSalary: null, currency: "EUR" })).toBe("€450/day");
    expect(compensationSummary({ contractType: "contract", dailyRate: null, annualGrossSalary: "55000", currency: "EUR" })).toBe("€55,000/year");
    expect(compensationSummary({ contractType: "contract", dailyRate: null, annualGrossSalary: null, currency: "EUR" })).toBeNull();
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
