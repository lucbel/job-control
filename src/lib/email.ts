import nodemailer from "nodemailer";

type Mail = { to: string; subject: string; text: string; html?: string };

/**
 * Outgoing email over SMTP, configured only with environment variables:
 * SMTP_HOST, SMTP_PORT, SMTP_SECURE, SMTP_USER, SMTP_PASSWORD, MAIL_FROM.
 *
 * - Production: SMTP_HOST, SMTP_USER and SMTP_PASSWORD are required; a missing value or a failed send
 *   is an error (the user sees it, the server log says why).
 * - Development: if any of them is missing, or the server cannot be reached, the email is printed
 *   to the console instead, so links can still be followed locally.
 * - MAIL_CONSOLE=true prints every email instead of sending it, in any environment (for tests).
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

let transporter: nodemailer.Transporter | null = null;

function getTransporter(cfg: { host: string; port: number; secure: boolean; user: string; pass: string }) {
  transporter ??= nodemailer.createTransport({
    host: cfg.host,
    port: cfg.port,
    secure: cfg.secure,
    requireTLS: !cfg.secure, // never send the password over an unencrypted connection
    auth: { user: cfg.user, pass: cfg.pass },
  });
  return transporter;
}

function printToConsole(mail: Mail, reason: string) {
  console.log(`[mail] (${reason}: printed instead of sent)\n[mail] To: ${mail.to}\n[mail] Subject: ${mail.subject}\n${mail.text}\n`);
}

export async function sendMail(mail: Mail) {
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

export function linkEmail(intro: string, url: string, outro: string) {
  const text = `${intro}\n\n${url}\n\n${outro}\n\n— job-control`;
  const html = `<p>${intro}</p><p><a href="${url}">${url}</a></p><p>${outro}</p><p>— job-control</p>`;
  return { text, html };
}
