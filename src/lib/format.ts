export function formatMoney(amount: string | number | null | undefined, currency: string) {
  if (amount === null || amount === undefined || amount === "") return null;
  const value = typeof amount === "string" ? Number(amount) : amount;
  if (!Number.isFinite(value)) return null;
  try {
    return new Intl.NumberFormat("en-GB", { style: "currency", currency, maximumFractionDigits: 0 }).format(value);
  } catch {
    return `${value.toFixed(0)} ${currency}`;
  }
}

export function compensationSummary(p: {
  contractType: "freelance" | "contract";
  dailyRate: string | null;
  annualGrossSalary: string | null;
  currency: string;
}) {
  if (p.contractType === "freelance") {
    const v = formatMoney(p.dailyRate, p.currency);
    return v ? `${v}/day` : null;
  }
  const v = formatMoney(p.annualGrossSalary, p.currency);
  return v ? `${v}/year` : null;
}

/** Indicative annual figure used to compare offers (daily rate × billable days). */
export function annualEquivalent(
  p: { contractType: "freelance" | "contract"; dailyRate: string | null; annualGrossSalary: string | null },
  billableDays: number,
) {
  if (p.contractType === "freelance") return p.dailyRate ? Number(p.dailyRate) * billableDays : null;
  return p.annualGrossSalary ? Number(p.annualGrossSalary) : null;
}

export function formatDate(d: string | Date | null | undefined) {
  if (!d) return "";
  const date = typeof d === "string" ? new Date(d.length === 10 ? `${d}T00:00:00` : d) : d;
  return new Intl.DateTimeFormat("en-GB", { day: "numeric", month: "short", year: "numeric" }).format(date);
}

export function formatDateTime(d: Date | string | null | undefined, timeZone?: string) {
  if (!d) return "";
  const date = typeof d === "string" ? new Date(d) : d;
  return new Intl.DateTimeFormat("en-GB", {
    weekday: "short",
    day: "numeric",
    month: "short",
    hour: "2-digit",
    minute: "2-digit",
    timeZone,
  }).format(date);
}

export function formatBytes(n: number) {
  if (n < 1024) return `${n} B`;
  if (n < 1024 * 1024) return `${(n / 1024).toFixed(0)} KB`;
  return `${(n / 1024 / 1024).toFixed(1)} MB`;
}
