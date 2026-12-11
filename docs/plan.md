# job-control technical plan (summary)

Summary of the full technical plan, written on 7 December 2026.

## Confirmed decisions

- Multi-user with open registration: email verification, captcha (Cloudflare Turnstile), sign-up rate limit per IP, `admin` role, GDPR (privacy policy, account export and deletion).
- Language: the application UI and all documentation are in English.
- Own server: Ubuntu, 32 GB RAM, Nginx 1.24 already serving other apps on 80/443, Docker 29.6.2 and Compose v5.3.1. Port 3000 is free. A system PostgreSQL already listens on 127.0.0.1:5432, so job-control's database runs in Docker without publishing a host port.
- DNS on GoDaddy: an `A` record `jobcontrol`, created by hand.
- Outgoing email from job-control@moifi.com through the server's own mail server (port 587, STARTTLS). Check SPF, DKIM, DMARC and PTR.
- Proxy: Nginx on the host plus Certbot, forwarding to `127.0.0.1:3000`.

## Stack

Next.js (App Router) + TypeScript, Tailwind + shadcn/ui, PostgreSQL 17, Drizzle ORM, Better Auth, Zod, Docker Compose (app + db).

## Data model (core)

Enums: `process_status` (saved, applied, in_review, interviewing, technical_test, offer_received, negotiating, hired, rejected, withdrawn, offer_closed), `contract_type` (freelance, contract), `contract_time_type` (full_time, partial), `wfh_policy` (remote, hybrid, on_site), `interview_type`, `feedback_source`.

Tables: `user` and the Better Auth tables, `company`, `job_process`, `process_status_history`, `interview`, `feedback`, `contact` + `process_contact`, `attachment`.

`job_process`: job title, company, link, source, status, `contract_type`, `contract_time_type`, `wfh_policy`, on-site days per week (if hybrid), location, a pay range: `daily_rate_min`/`daily_rate_max` (freelance only) or `annual_gross_salary_min`/`annual_gross_salary_max` (contract only), with min = max for a single figure, currency (EUR by default), optional contract start and end dates, application date, deadline, priority, interest, description, notes, archived. CHECK constraints prevent filling the pay range that does not apply and a maximum below the minimum.

Attachments (CV, cover letter, job description): Docker volume `/data/uploads`, authenticated download through the app, 10 MB per file, 100 MB per user.

## Screens

Sign up and login, active processes (filters by status, wfh_policy, contract type, contract time type), board (phase 2), new/edit process, process detail (summary, interviews, feedback, contacts, documents, history), interview calendar, companies and contacts, settings.

## Phases

0. Base: repo, Next.js, Compose with PostgreSQL, schema and migrations, sign-up and login with email verification and captcha, email, deployment with HTTPS.
1. MVP: processes, filtered list, detail with interviews, feedback, contacts, attachments and status changes with history.
2. Board, calendar, PWA, CSV export, salary comparison.
3. Email reminders, statistics, Google login and 2FA.
