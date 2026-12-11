import { DEFAULT_LOCALE, INTL_LOCALE, isLocale } from "@/i18n/config";

/** Intl locale ("es-ES") for an app language ("es"). */
const intl = (locale: string) => INTL_LOCALE[isLocale(locale) ? locale : DEFAULT_LOCALE];

export function formatMoney(amount: string | number | null | undefined, currency: string, locale: string = DEFAULT_LOCALE) {
  if (amount === null || amount === undefined || amount === "") return null;
  const value = typeof amount === "string" ? Number(amount) : amount;
  if (!Number.isFinite(value)) return null;
  try {
    return new Intl.NumberFormat(intl(locale), { style: "currency", currency, maximumFractionDigits: 0 }).format(value);
  } catch {
    return `${value.toFixed(0)} ${currency}`;
  }
}

/** "€400–€500" for a range, "€450" for a single figure (min = max, or only one end known). */
export function formatMoneyRange(
  min: string | number | null | undefined,
  max: string | number | null | undefined,
  currency: string,
  locale: string = DEFAULT_LOCALE,
) {
  const lo = min === null || min === undefined || min === "" ? null : Number(min);
  const hi = max === null || max === undefined || max === "" ? null : Number(max);
  if (lo === null || hi === null || lo === hi || !Number.isFinite(lo) || !Number.isFinite(hi)) {
    return formatMoney(lo ?? hi, currency, locale);
  }
  try {
    return new Intl.NumberFormat(intl(locale), { style: "currency", currency, maximumFractionDigits: 0 }).formatRange(lo, hi);
  } catch {
    return `${lo.toFixed(0)}–${hi.toFixed(0)} ${currency}`;
  }
}

/** Builds "€400 – €500/day" style texts; `t` is the "format" translator ("{amount}/day"). */
type PayTranslator = (key: "perDay" | "perYear", values: { amount: string }) => string;

type PayFields = {
  contractType: "freelance" | "contract";
  dailyRateMin: string | null;
  dailyRateMax: string | null;
  annualGrossSalaryMin: string | null;
  annualGrossSalaryMax: string | null;
};

export function compensationSummary(p: PayFields & { currency: string }, locale: string, t: PayTranslator) {
  if (p.contractType === "freelance") {
    const v = formatMoneyRange(p.dailyRateMin, p.dailyRateMax, p.currency, locale);
    return v ? t("perDay", { amount: v }) : null;
  }
  const v = formatMoneyRange(p.annualGrossSalaryMin, p.annualGrossSalaryMax, p.currency, locale);
  return v ? t("perYear", { amount: v }) : null;
}

/** Indicative annual range used to compare offers (daily rate × billable days); null without pay. */
export function annualEquivalent(p: PayFields, billableDays: number): { min: number; max: number } | null {
  const [lo, hi] =
    p.contractType === "freelance" ? [p.dailyRateMin, p.dailyRateMax] : [p.annualGrossSalaryMin, p.annualGrossSalaryMax];
  if (lo === null && hi === null) return null;
  const factor = p.contractType === "freelance" ? billableDays : 1;
  const min = Number(lo ?? hi) * factor;
  const max = Number(hi ?? lo) * factor;
  return { min, max };
}

export function formatDate(d: string | Date | null | undefined, locale: string = DEFAULT_LOCALE) {
  if (!d) return "";
  const date = typeof d === "string" ? new Date(d.length === 10 ? `${d}T00:00:00` : d) : d;
  return new Intl.DateTimeFormat(intl(locale), { day: "numeric", month: "short", year: "numeric" }).format(date);
}

export function formatDateTime(d: Date | string | null | undefined, timeZone?: string, locale: string = DEFAULT_LOCALE) {
  if (!d) return "";
  const date = typeof d === "string" ? new Date(d) : d;
  return new Intl.DateTimeFormat(intl(locale), {
    weekday: "short",
    day: "numeric",
    month: "short",
    hour: "2-digit",
    minute: "2-digit",
    timeZone,
  }).format(date);
}

/** "12 December 2026" style date in a time zone (calendar week headings). */
export function formatLongDate(d: Date, locale: string = DEFAULT_LOCALE) {
  return new Intl.DateTimeFormat(intl(locale), { day: "numeric", month: "long", year: "numeric" }).format(d);
}

export function formatBytes(n: number, locale: string = DEFAULT_LOCALE) {
  const num = (v: number, digits: number) =>
    new Intl.NumberFormat(intl(locale), { minimumFractionDigits: digits, maximumFractionDigits: digits }).format(v);
  if (n < 1024) return `${n} B`;
  if (n < 1024 * 1024) return `${num(n / 1024, 0)} KB`;
  return `${num(n / 1024 / 1024, 1)} MB`;
}
