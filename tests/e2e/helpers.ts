import fs from "node:fs";
import path from "node:path";
import { expect, type Page } from "@playwright/test";

const OUTBOX = path.join(__dirname, "../../.e2e/outbox");
export const FIXTURES = path.join(__dirname, "fixtures");
export const PASSWORD = "correct-horse-battery";
/** Signing up with this email makes the account an admin (see scripts/e2e-server.mjs). */
export const ADMIN_EMAIL = "admin@e2e.test";

let counter = 0;
/** A new address for each test, so tests don't depend on each other. */
export function uniqueEmail(prefix = "user") {
  return `${prefix}-${Date.now()}-${++counter}@e2e.test`;
}

type Mail = { to: string; subject: string; text: string; at: string };

/** The newest email sent to `to` whose text contains a link matching `pattern`. */
export async function linkFromEmail(to: string, pattern: RegExp, timeoutMs = 10_000): Promise<string> {
  const deadline = Date.now() + timeoutMs;
  while (Date.now() < deadline) {
    const mails: Mail[] = fs.existsSync(OUTBOX)
      ? fs.readdirSync(OUTBOX).map((f) => JSON.parse(fs.readFileSync(path.join(OUTBOX, f), "utf8")))
      : [];
    const match = mails
      .filter((m) => m.to === to)
      .sort((a, b) => b.at.localeCompare(a.at))
      .map((m) => m.text.match(pattern)?.[0])
      .find(Boolean);
    if (match) return match;
    await new Promise((r) => setTimeout(r, 200));
  }
  throw new Error(`No email to ${to} with a link matching ${pattern}`);
}

/** The newest email sent to `to` (waits for it). */
export async function lastEmailTo(to: string, timeoutMs = 10_000): Promise<Mail> {
  const deadline = Date.now() + timeoutMs;
  while (Date.now() < deadline) {
    const mails: Mail[] = fs.existsSync(OUTBOX)
      ? fs.readdirSync(OUTBOX).map((f) => JSON.parse(fs.readFileSync(path.join(OUTBOX, f), "utf8")))
      : [];
    const mail = mails.filter((m) => m.to === to).sort((a, b) => b.at.localeCompare(a.at))[0];
    if (mail) return mail;
    await new Promise((r) => setTimeout(r, 200));
  }
  throw new Error(`No email to ${to}`);
}

export async function fillSignUp(page: Page, name: string, email: string, password = PASSWORD) {
  await page.goto("/signup");
  await page.fill("#name", name);
  await page.fill("#email", email);
  await page.fill("#password", password);
  await page.fill("#confirm", password);
  await page.check('input[name="terms"]');
  await page.click('button[type="submit"]');
}

/** Signs up, opens the verification link from the email and ends signed in on /processes. */
export async function signUpAndVerify(page: Page, email = uniqueEmail(), name = "Test User") {
  await fillSignUp(page, name, email);
  await expect(page.getByText("Check your email")).toBeVisible();
  await page.goto(await linkFromEmail(email, /http\S+\/api\/auth\/verify-email\S+/));
  await page.waitForURL(/\/processes/);
  return email;
}

export async function logIn(page: Page, email: string, password = PASSWORD) {
  await page.goto("/login");
  await page.fill("#email", email);
  await page.fill("#password", password);
  await page.click('button[type="submit"]');
}

type NewProcess = {
  title: string;
  company: string;
  newCompany?: boolean;
  contractType?: "contract" | "freelance";
  /** Minimum pay (daily rate or annual salary); payMax is the top of the range. */
  pay?: string;
  payMax?: string;
  wfh?: "remote" | "hybrid" | "on_site";
  onSiteDays?: string;
  status?: string;
};

/** Creates a process through the form and returns its URL. */
export async function createProcess(page: Page, p: NewProcess) {
  await page.goto("/processes/new");
  await page.fill("#title", p.title);
  if (p.newCompany ?? true) {
    if (!(await page.isVisible("#newCompanyName"))) await page.click('button:has-text("+ New")');
    await page.fill("#newCompanyName", p.company);
  } else {
    await page.selectOption("#companyId", { label: p.company });
  }
  await page.selectOption("#contractType", p.contractType ?? "contract");
  if (p.wfh) await page.selectOption("#wfhPolicy", p.wfh);
  if (p.onSiteDays) await page.fill("#onSiteDaysPerWeek", p.onSiteDays);
  const payField = p.contractType === "freelance" ? "#dailyRate" : "#annualGrossSalary";
  if (p.pay) await page.fill(`${payField}Min`, p.pay);
  if (p.payMax) await page.fill(`${payField}Max`, p.payMax);
  if (p.status) await page.selectOption("#status", p.status);
  await page.click('button[type="submit"]');
  await page.waitForURL(/\/processes\/[0-9a-f-]{36}$/);
  return page.url();
}
