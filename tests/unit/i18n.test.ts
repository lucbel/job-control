import { describe, expect, it } from "vitest";
import { parse, TYPE, type MessageFormatElement } from "@formatjs/icu-messageformat-parser";
import { createTranslator } from "next-intl";
import { LOCALES, isLocale, localeFromAcceptLanguage } from "@/i18n/config";
import { MESSAGES } from "@/i18n/messages";
import { formErrors, processSchema } from "@/lib/validation";

/** "a.b.c" paths of every message, to compare languages. */
function keys(obj: object, prefix = ""): string[] {
  return Object.entries(obj).flatMap(([k, v]) =>
    v && typeof v === "object" ? keys(v, `${prefix}${k}.`) : [`${prefix}${k}`],
  );
}

/** ICU arguments and tags used in a message ("{count, plural…}" → count, "<link>" → <link>). */
function placeholders(message: string) {
  const found = new Set<string>();
  const walk = (elements: MessageFormatElement[]) => {
    for (const el of elements) {
      if (el.type === TYPE.argument || el.type === TYPE.number || el.type === TYPE.date || el.type === TYPE.time) found.add(el.value);
      if (el.type === TYPE.plural || el.type === TYPE.select) {
        found.add(el.value);
        Object.values(el.options).forEach((o) => walk(o.value));
      }
      if (el.type === TYPE.tag) {
        found.add(`<${el.value}>`);
        walk(el.children);
      }
    }
  };
  walk(parse(message));
  return [...found].sort();
}

const get = (obj: unknown, path: string) => path.split(".").reduce<unknown>((o, k) => (o as Record<string, unknown>)?.[k], obj);

describe("translations", () => {
  const reference = keys(MESSAGES.en).sort();

  for (const locale of LOCALES) {
    it(`${locale} has exactly the English keys`, () => {
      expect(keys(MESSAGES[locale]).sort()).toEqual(reference);
    });

    it(`${locale} uses the same placeholders as English`, () => {
      for (const key of reference) {
        const en = get(MESSAGES.en, key) as string;
        const other = get(MESSAGES[locale], key) as string;
        expect(other.trim(), `${locale}: ${key} is empty`).not.toBe("");
        expect(placeholders(other), `${locale}: ${key}`).toEqual(placeholders(en));
      }
    });

    it(`${locale} messages are valid ICU and render`, () => {
      const t = createTranslator({ locale, messages: MESSAGES[locale] });
      expect(t("processes.count.active", { count: 2 })).toMatch(/2/);
      expect(t("companies.counts", { processes: 1, contacts: 3 })).toMatch(/1.*3/);
      expect(t("admin.summary", { users: 2, recent: 1, open: "true" })).toMatch(/REGISTRATION_MODE/);
    });
  }

  it("Spanish and French are really translated", () => {
    const es = createTranslator({ locale: "es", messages: MESSAGES.es });
    const fr = createTranslator({ locale: "fr", messages: MESSAGES.fr });
    expect(es("auth.logIn")).toBe("Iniciar sesión");
    expect(fr("auth.logIn")).toBe("Se connecter");
    expect(es("enums.status.hired")).toBe("Contratado");
    expect(fr("enums.status.hired")).toBe("Embauché");
    expect(es("processes.count.active", { count: 1 })).toBe("1 proceso activo");
    expect(fr("processes.count.active", { count: 2 })).toBe("2 processus actifs");
  });
});

describe("language detection", () => {
  it("accepts only supported languages", () => {
    expect(isLocale("es")).toBe(true);
    expect(isLocale("de")).toBe(false);
    expect(isLocale(undefined)).toBe(false);
  });

  it("picks the best supported language from Accept-Language", () => {
    expect(localeFromAcceptLanguage("fr-CH, fr;q=0.9, en;q=0.8")).toBe("fr");
    expect(localeFromAcceptLanguage("es-ES,es;q=0.9")).toBe("es");
    expect(localeFromAcceptLanguage("de-DE, en;q=0.5, es;q=0.7")).toBe("es");
    expect(localeFromAcceptLanguage("de-DE, it")).toBeNull();
    expect(localeFromAcceptLanguage("")).toBeNull();
    expect(localeFromAcceptLanguage(null)).toBeNull();
  });
});

describe("validation messages", () => {
  const base = { title: "", companyId: "", contractType: "contract", contractTimeType: "full_time", wfhPolicy: "remote", currency: "EURO" };

  it("are shown in the user's language", () => {
    const r = processSchema.safeParse(base);
    expect(r.success).toBe(false);
    const es = formErrors(r.error!, createTranslator({ locale: "es", messages: MESSAGES.es, namespace: "validation" }));
    expect(es.error).toBe(MESSAGES.es.validation.fixFields);
    expect(es.fieldErrors?.title?.[0]).toBe(MESSAGES.es.validation.titleRequired);
    expect(es.fieldErrors?.currency?.[0]).toBe(MESSAGES.es.validation.currency);

    const fr = formErrors(
      processSchema.safeParse({ ...base, title: "x", companyId: "6f1c2c8e-8f43-4f0e-9a43-3a3f2a1b9c10", currency: "EUR", offerUrl: "nope", priority: "9" }).error!,
      createTranslator({ locale: "fr", messages: MESSAGES.fr, namespace: "validation" }),
    );
    expect(fr.fieldErrors?.offerUrl?.[0]).toBe(MESSAGES.fr.validation.url);
    expect(fr.fieldErrors?.priority?.[0]).toBe(createTranslator({ locale: "fr", messages: MESSAGES.fr, namespace: "validation" })("max", { max: 5 }));
  });
});
