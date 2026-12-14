# job-control

A responsive web app (works on mobile and desktop, installable as a PWA) to track job offers and the whole hiring process through to getting hired. Multi-user with open registration. Hosted at https://jobcontrol.moifi.com.

The plan is in [docs/plan.md](docs/plan.md). The code and all documentation are in English; the app is available in English, Spanish and French (see [Languages](#languages)).

## Features (phase 1)

- Accounts: sign up with email verification, sign in, password reset, account deletion, optional Cloudflare Turnstile captcha, admin page (ban, unban, delete users).
- Processes: list with filters (status, contract type, work from home policy, search) and an active / closed / all view, create, edit, archive and delete.
- Process properties: company, role, offer link, location, contract type (freelance with a daily rate range, or contract with an annual gross salary range; offers usually give a min–max), full time or partial, remote / hybrid / on-site (with on-site days), optional contract start and end dates, priority, interest, source, notes.
- Inside a process: change status (with a note and a history), interviews, feedback, contacts, documents (CV, cover letter, job description, other), timeline.
- Documents: 10 MB per file, 100 MB per user, content type checked from the file bytes, downloads only for the owner.
- Public CV ("My CV"): each user can upload a CV as a PDF and publish it at `/cv/<address>`, visible without logging in (embedded on desktop, open or download on phones). Unpublished CVs are only visible to their owner, as a preview. The CV counts towards the storage quota.
- Calendar of upcoming interviews, companies list, settings (language, default currency, billable days per year), CSV export.
- Languages: English, Spanish and French, for the whole UI, emails, validation messages, dates and money.

## Stack

Next.js 16 (App Router, TypeScript), Tailwind CSS 4, Drizzle ORM, Better Auth, PostgreSQL 17, Nodemailer (SMTP). Deployed with Docker Compose behind the host's Nginx.

## Local development

Requirements: Node.js 22 and PostgreSQL 17 installed on your computer (no Docker needed).

```bash
npm ci
cp .env.example .env.local   # then edit it: see below
npm run dev                  # applies migrations, then http://localhost:3000
```

In `.env.local` set `BETTER_AUTH_URL=http://localhost:3000` and any long `BETTER_AUTH_SECRET`, and leave the Turnstile keys empty. For email, see [Email](#email). `.env.local` is ignored by git.

### Database

1. Install PostgreSQL 17 (on Windows, the installer from https://www.postgresql.org/download/windows/; keep port 5432).
2. Create the user and database once, as the `postgres` superuser:
   ```bash
   psql -U postgres -c "CREATE ROLE jobcontrol LOGIN PASSWORD 'jobcontrol';" -c "CREATE DATABASE jobcontrol OWNER jobcontrol;"
   ```
3. That's it: in development an empty `DATABASE_URL` means `postgres://jobcontrol:jobcontrol@localhost:5432/jobcontrol`. To use other credentials, set a full `postgres://user:password@host:port/database` URL in `.env.local` (a value like `localhost:5432` is rejected).

- `npm run dev` runs `npm run db:migrate` first, so new migrations are applied automatically. If PostgreSQL can't be reached it stops with a hint.
- When the dev server starts, the demo users that are missing are created with sample companies, processes, interviews and feedback (see `DEMO_USERS` in `src/db/seed.ts`): `demo@job-control.test` / `demo-password-123` and `rodrigo@moifi.com` / `potato`, both admins. Set `DEMO_DATA=false` to skip them. This never runs in production.
- To start over: `psql -U postgres -c "DROP DATABASE jobcontrol;" -c "CREATE DATABASE jobcontrol OWNER jobcontrol;"`.
- Email verification is off in development: new sign-ups are signed in straight away. Set `EMAIL_VERIFICATION=on` to test it.

Other scripts: `npm run typecheck`, `npm run build`, `npm run db:generate` (new migration after editing `src/db/schema.ts`).

## Tests

```bash
npm test            # unit tests (Vitest), a few seconds, no database needed
npm run test:e2e    # end-to-end tests (Playwright): builds the app, runs it against a test database, drives a browser
npm run test:all    # both
```

One-time setup for the end-to-end tests:

```bash
psql -U postgres -c "CREATE DATABASE jobcontrol_test OWNER jobcontrol;"
npx playwright install --with-deps chromium     # browser for the tests (asks for sudo in WSL/Linux)
```

- The tests use `postgres://jobcontrol:jobcontrol@127.0.0.1:5432/jobcontrol_test`; set `E2E_DATABASE_URL` to use another one. Its name must end in `_test`: **all its tables are deleted at the start of every run.** Your development database is never touched.
- The app runs as in production (`.next/standalone`) on port 3100 (`E2E_PORT`), with email verification on. Emails are written to `.e2e/outbox/` instead of being sent, and the tests open the links from there. Uploads go to `.e2e/uploads/`.
- After a failure, `npx playwright show-report` opens the report, with a trace of each failed test.
- CI (`.github/workflows/ci.yml`) runs both on every pull request, with a PostgreSQL service.

### What is covered

| Area | Unit tests (`tests/unit`) | End-to-end tests (`tests/e2e`) |
| --- | --- | --- |
| Accounts | | Sign-up with email verification, unverified login blocked, password mismatch, wrong password, redirect when signed out, password reset by email, log out, delete account |
| Processes | Validation of every field (contract/freelance pay, hybrid days, URLs, enums, currency, dates, company) | Validation keeps input, contract and freelance processes, annual equivalent, new company from the form, reuse of an existing company (from the list or by name), list filters and search, edit, archive, final status closes, delete |
| Inside a process | Status, interview, feedback and contact validation; local time zone conversion | Interview in local time and the "move to Interviewing" suggestion, status change with comment and history, feedback, contacts |
| Documents | Content check by file signature (real vs. disguised files) | Upload, rejection of a fake PDF, download with `nosniff`, no download or upload by another user |
| Public CV | Address (slug) rules and making one from a name | PDF only, owner-only preview, publish, public page and PDF without login, change of address, address taken by another user, replace, delete |
| Other pages | Money formatting, CSV escaping (formula injection) | Calendar, companies, settings (billable days change the annual equivalent), CSV export, admin page only for admins |
| Security | | Users only see their own processes (pages, edit, export) |
| Languages | Every language has the same keys and placeholders as English, Accept-Language detection, translated validation messages, money and dates per language | Browser language (and English fallback), language picker on the login page, sign-up and reset emails in the user's language, settings change, account language wins on another device |
| Mobile | | Phone layout: no sideways scrolling, bottom navigation |

Not covered yet: real SMTP sending, the Turnstile captcha, the registration-closed mode, unverified-account cleanup, rate limits (turned off in the tests with `AUTH_RATE_LIMIT=off`), and the Docker/Nginx deployment.

## Languages

The app is translated with [next-intl](https://next-intl.dev) into English (`en`), Spanish (`es`) and French (`fr`). URLs are the same in every language.

The language of each request is, in order:

1. the signed-in user's setting (Settings → Language, stored in `user.locale`);
2. the `locale` cookie, set by the language picker at the bottom of the login and sign-up pages;
3. the browser's `Accept-Language` header;
4. English.

New accounts keep the language they signed up in, and their emails (verification, password reset) are sent in the account's language. Dates and amounts use that language's format (`en-GB`, `es-ES`, `fr-FR`).

Where things are:

- `messages/en.json`, `es.json`, `fr.json`: all texts, grouped by page. English is the reference.
- `src/i18n/config.ts`: the list of languages, their names and date/number formats.
- `src/i18n/request.ts` and `locale.ts`: how the language is chosen.
- Enum labels (statuses, contract types…) are under `enums` in the messages; the database keeps the codes, and CSV exports use the codes.

To change a text, edit it in the three files. To add a language (for example German):

1. Copy `messages/en.json` to `messages/de.json` and translate the values (keep the keys, the `{placeholders}` and the `<tags>`).
2. In `src/i18n/config.ts`, add `"de"` to `LOCALES`, `LOCALE_NAMES` (`"Deutsch"`) and `INTL_LOCALE` (`"de-DE"`).
3. In `src/i18n/messages.ts`, import the file and add it to `MESSAGES`.
4. Run `npm test`: it checks that every language has exactly the English keys and the same placeholders.

## Email

The app sends verification and password reset emails through the moifi.com mail server, as `job-control@moifi.com`. Everything is configured with environment variables; the password is never stored in the repository.

| Variable | Value |
| --- | --- |
| `SMTP_HOST` | `mail.example.com` |
| `SMTP_PORT` | `587` (STARTTLS) or `465` (TLS) |
| `SMTP_SECURE` | `false` for 587, `true` for 465 (empty: guessed from the port) |
| `SMTP_USER` | `job-control@moifi.com` |
| `SMTP_PASSWORD` | the mailbox password |
| `MAIL_FROM` | `job-control <job-control@moifi.com>` |

- **Development** (`.env.local`): fill these in to send real emails. If `SMTP_HOST`, `SMTP_USER` or `SMTP_PASSWORD` is empty, or the mail server can't be reached, the email is printed to the `npm run dev` console instead, and nothing fails.
- **Production** (`.env.production` on the server): all of them are required. A missing value or a failed send is logged as `[mail] …` in `docker compose logs app` and the user sees an error.
- `.env.local` and `.env.production` are ignored by git (`.gitignore`) and by the Docker build (`.dockerignore`). Keep `.env.production` readable only by the deploy user (`chmod 600`).
- **Self-signed mail certificate:** if sending fails with `self-signed certificate`, the mail server isn't using a real certificate. The proper fix is a Let's Encrypt certificate on the mail server. Until then, save the server's certificate and point `SMTP_TLS_CA_FILE` at it; only that certificate is trusted and verification stays on:
  ```bash
  mkdir -p certs
  openssl s_client -starttls smtp -connect mail.example.com:587 -servername mail.example.com </dev/null | openssl x509 > certs/mail.pem
  # .env.local: SMTP_TLS_CA_FILE=/absolute/path/to/certs/mail.pem
  ```
  `certs/` is ignored by git. In Docker the file must be inside the container (mount it and use the path inside the container).
- `MAIL_CONSOLE=true` prints every email instead of sending it, in any environment (used by tests).


## Deployment on the server

Full step-by-step runbook (SSH, deploy key, checks, troubleshooting, updates): [docs/deploy.md](docs/deploy.md). Summary:

Only the app runs in Docker (`docker-compose.yml`). It uses the PostgreSQL already installed on the server (`127.0.0.1:5432`) with its own user and database, and listens on `127.0.0.1:3000`, so Nginx on the host is the only way in. The container uses host networking so it can reach PostgreSQL on `127.0.0.1` without exposing the database to Docker networks.

1. **DNS (GoDaddy):** add an `A` record `jobcontrol` pointing to the server's IP.
2. **Database** (on the server's PostgreSQL, version 13 or later; check with `psql --version`):
   ```bash
   DB_PASSWORD=$(openssl rand -hex 24)   # hex: safe inside a URL
   sudo -u postgres psql -c "CREATE ROLE jobcontrol LOGIN PASSWORD '$DB_PASSWORD';" \
                         -c "CREATE DATABASE jobcontrol OWNER jobcontrol;"
   echo "DATABASE_URL=postgres://jobcontrol:$DB_PASSWORD@127.0.0.1:5432/jobcontrol"   # goes in .env.production
   ```
   Ubuntu's default `pg_hba.conf` already allows password logins from `127.0.0.1`. The tables are created by the app on start.
3. **Code and settings:**
   ```bash
   sudo mkdir -p /opt/job-control && sudo chown $USER /opt/job-control
   git clone --branch main git@github.com:lucbel/job-control.git /opt/job-control   # the server always runs main
   cd /opt/job-control
   cp .env.example .env.production && chmod 600 .env.production
   ```
   Fill in `.env.production` (it stays on the server, outside git):
   - `BETTER_AUTH_SECRET`: `openssl rand -base64 32`
   - `DATABASE_URL`: the line printed in step 2.
   - `SMTP_*` and `MAIL_FROM`: the `job-control@moifi.com` mailbox (see [Email](#email)). Use your mail server's host name (for example `mail.example.com`), the name on its certificate (with host networking the container resolves and reaches it like the server itself).
   - `ADMIN_EMAIL`: your address.
   - `TURNSTILE_SITE_KEY` and `TURNSTILE_SECRET_KEY` (recommended with open registration).
4. **Start:** `docker compose --env-file .env.production up -d --build`. Migrations run automatically when the app container starts. Check with `docker compose --env-file .env.production logs -f app` and `curl -I http://127.0.0.1:3000/login`.
5. **Nginx and HTTPS:**
   ```bash
   sudo cp deploy/nginx/job-control-proxy.conf /etc/nginx/snippets/
   sudo cp deploy/nginx/jobcontrol.moifi.com.conf /etc/nginx/sites-available/
   sudo ln -s /etc/nginx/sites-available/jobcontrol.moifi.com.conf /etc/nginx/sites-enabled/
   # rate limit zones (must be in the http {} block; files in conf.d are)
   printf 'limit_req_zone $binary_remote_addr zone=jc_auth:10m rate=10r/m;\nlimit_req_zone $binary_remote_addr zone=jc_general:10m rate=20r/s;\n' | sudo tee /etc/nginx/conf.d/job-control-ratelimit.conf
   sudo nginx -t && sudo systemctl reload nginx
   sudo certbot --nginx -d jobcontrol.moifi.com
   ```
   Then compare with `deploy/nginx/jobcontrol.moifi.com.https-example.conf` (HSTS, request rate limits, upload size) and copy what Certbot did not add.
6. **Email deliverability:** make sure `moifi.com` has SPF, DKIM and DMARC records for the mail server, or verification emails will land in spam.
7. **Backups:** install `deploy/backup.sh` in the deploy user's crontab (instructions at the top of the file) and copy the backup folder off the server. It dumps the `jobcontrol` database with the server's `pg_dump` and archives the uploads volume.
8. **Before opening registration:** replace the placeholder text in `src/app/privacy/page.tsx` and `src/app/terms/page.tsx`.

### Testing the container on a PC

`docker-compose.yml` uses host networking, which only reaches the host's PostgreSQL on Linux. With Docker Desktop, add `docker-compose.local.yml`:

```bash
docker compose -f docker-compose.yml -f docker-compose.local.yml --env-file .env.production up -d --build
```

In that `.env.production`, `DATABASE_URL` uses `host.docker.internal` instead of `localhost`, and the PC's PostgreSQL must allow Docker's addresses (`172.16.0.0/12`, `192.168.65.0/24`) in `pg_hba.conf` and the firewall.

### Updating

```bash
cd /opt/job-control && git pull && docker compose --env-file .env.production up -d --build
```

## CI

- `.github/workflows/ci.yml`: type check and build on every push to main and pull request.
- `.github/workflows/docker.yml`: builds and pushes `ghcr.io/lucbel/job-control` on `v*` tags (or by hand).
