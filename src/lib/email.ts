import nodemailer from "nodemailer";

type Mail = { to: string; subject: string; text: string; html?: string };

let transporter: nodemailer.Transporter | null = null;

function getTransporter() {
  if (!process.env.SMTP_HOST) return null;
  if (!transporter) {
    transporter = nodemailer.createTransport({
      host: process.env.SMTP_HOST,
      port: Number(process.env.SMTP_PORT ?? 587),
      secure: process.env.SMTP_SECURE === "true",
      auth: process.env.SMTP_USER
        ? { user: process.env.SMTP_USER, pass: process.env.SMTP_PASSWORD ?? "" }
        : undefined,
    });
  }
  return transporter;
}

export async function sendMail(mail: Mail) {
  const t = getTransporter();
  if (!t) {
    if (process.env.NODE_ENV === "production") {
      console.error("[mail] SMTP_HOST is not configured; email not sent to", mail.to);
    }
    // Development fallback: print the email so links can be followed locally.
    console.log(`[mail] To: ${mail.to}\n[mail] Subject: ${mail.subject}\n${mail.text}\n`);
    return;
  }
  await t.sendMail({
    from: process.env.MAIL_FROM ?? process.env.SMTP_USER,
    to: mail.to,
    subject: mail.subject,
    text: mail.text,
    html: mail.html,
  });
}

export function linkEmail(intro: string, url: string, outro: string) {
  const text = `${intro}\n\n${url}\n\n${outro}\n\n— job-control`;
  const html = `<p>${intro}</p><p><a href="${url}">${url}</a></p><p>${outro}</p><p>— job-control</p>`;
  return { text, html };
}
