import fs from "node:fs";
import { rootCertificates } from "node:tls";
import nodemailer from "nodemailer";
import { createTranslator } from "next-intl";
import type { Locale } from "@/i18n/config";
import { MESSAGES } from "@/i18n/messages";

type Mail = { to: string; subject: string; text: string; html?: string };

/**
 * Outgoing email over SMTP, configured only with environment variables:
 * SMTP_HOST, SMTP_PORT, SMTP_SECURE, SMTP_USER, SMTP_PASSWORD, MAIL_FROM.
 *
 * - Production: SMTP_HOST, SMTP_USER and SMTP_PASSWORD are required; a missing value or a failed send
 *   is an error (the user sees it, the server log says why).
 * - Development: if any of them is missing, or the server cannot be reached, the email is printed
 *   to the console instead, so links can still be followed locally.
 * - SMTP_TLS_CA_FILE: path to a PEM certificate to trust for the mail server, for a server with a
 *   self-signed certificate. Only that certificate is added; verification stays on.
 * - MAIL_CONSOLE=true prints every email instead of sending it, in any environment (for tests).
 * - MAIL_OUTBOX_DIR=<folder> writes every email there as a JSON file instead of sending it (end-to-end tests).
 */
const isProduction = () => process.env.NODE_ENV === "production";

function smtpSettings() {
  const host = process.env.SMTP_HOST?.trim();
  const user = process.env.SMTP_USER?.trim();
  const pass = process.env.SMTP_PASSWORD;
  const missing = [!host && "SMTP_HOST", !user && "SMTP_USER", !pass && "SMTP_PASSWORD"].filter(Boolean) as string[];
  if (missing.length) return { ok: false, missing } as const;
  const port = Number(process.env.SMTP_PORT || 587);
  // Port 465 uses TLS from the start; 587 upgrades with STARTTLS. SMTP_SECURE overrides the guess.
  const secure = process.env.SMTP_SECURE ? process.env.SMTP_SECURE === "true" : port === 465;
  return { ok: true, host: host!, port, secure, user: user!, pass: pass!, from: process.env.MAIL_FROM?.trim() || user! } as const;
}

/** Extra CA/certificate for the mail server (SMTP_TLS_CA_FILE), added to the trusted ones. */
function extraCa() {
  const file = process.env.SMTP_TLS_CA_FILE?.trim();
  if (!file) return undefined;
  // Keep the public CAs too, so the setting does no harm once the server gets a real certificate.
  return [...rootCertificates, fs.readFileSync(/*turbopackIgnore: true*/ file, "utf8")];
}

let transporter: nodemailer.Transporter | null = null;

function getTransporter(cfg: { host: string; port: number; secure: boolean; user: string; pass: string }) {
  transporter ??= nodemailer.createTransport({
    host: cfg.host,
    port: cfg.port,
    secure: cfg.secure,
    requireTLS: !cfg.secure, // never send the password over an unencrypted connection
    auth: { user: cfg.user, pass: cfg.pass },
    tls: { servername: cfg.host, ...(extraCa() ? { ca: extraCa() } : {}) },
  });
  return transporter;
}

function printToConsole(mail: Mail, reason: string) {
  console.log(`[mail] (${reason}: printed instead of sent)\n[mail] To: ${mail.to}\n[mail] Subject: ${mail.subject}\n${mail.text}\n`);
}

export async function sendMail(mail: Mail) {
  const outbox = process.env.MAIL_OUTBOX_DIR?.trim();
  if (outbox) {
    fs.mkdirSync(/*turbopackIgnore: true*/ outbox, { recursive: true });
    const file = `${Date.now()}-${Math.random().toString(36).slice(2, 8)}.json`;
    fs.writeFileSync(/*turbopackIgnore: true*/ `${outbox}/${file}`, JSON.stringify({ ...mail, at: new Date().toISOString() }));
    return;
  }
  if (process.env.MAIL_CONSOLE === "true") {
    printToConsole(mail, "MAIL_CONSOLE=true");
    return;
  }
  const cfg = smtpSettings();
  if (!cfg.ok) {
    if (isProduction()) {
      console.error(`[mail] not configured, missing ${cfg.missing.join(", ")}; email to ${mail.to} not sent`);
      throw new Error("Email is not configured on the server.");
    }
    printToConsole(mail, `SMTP not configured, missing ${cfg.missing.join(", ")}`);
    return;
  }
  try {
    await getTransporter(cfg).sendMail({ from: cfg.from, to: mail.to, subject: mail.subject, text: mail.text, html: mail.html });
  } catch (e) {
    console.error(`[mail] sending to ${mail.to} via ${cfg.host}:${cfg.port} failed:`, e instanceof Error ? e.message : e);
    if (isProduction()) throw e;
    printToConsole(mail, "SMTP send failed");
  }
}

/** Translator for the email texts ("email" in messages/*.json) in the recipient's language. */
export function mailTranslator(locale: Locale) {
  return createTranslator({ locale, messages: MESSAGES[locale], namespace: "email" });
}

const escapeHtml = (s: string) => s.replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);

export function linkEmail(intro: string, url: string, outro: string) {
  const text = `${intro}\n\n${url}\n\n${outro}\n\n— job-control`;
  const [i, u, o] = [intro, url, outro].map(escapeHtml);
  const html = `<p>${i}</p><p><a href="${u}">${u}</a></p><p>${o}</p><p>— job-control</p>`;
  return { text, html };
}
