# job-control

A responsive web app (works on mobile and desktop, installable as a PWA) to track job offers and the whole hiring process through to getting hired. Multi-user with open registration. Hosted at https://job-control.moifi.com.

The plan is in [docs/plan.md](docs/plan.md). The application UI and all documentation are in English.

## Features (phase 1)

- Accounts: sign up with email verification, sign in, password reset, account deletion, optional Cloudflare Turnstile captcha, admin page (ban, unban, delete users).
- Processes: list with filters (status, contract type, work from home policy, search) and an active / closed / all view, create, edit, archive and delete.
- Process properties: company, role, offer link, location, contract type (freelance with a daily rate, or contract with an annual gross salary), full time or partial, remote / hybrid / on-site (with on-site days), optional contract start and end dates, priority, interest, source, notes.
- Inside a process: change status (with a note and a history), interviews, feedback, contacts, documents (CV, cover letter, job description, other), timeline.
- Documents: 10 MB per file, 100 MB per user, content type checked from the file bytes, downloads only for the owner.
- Calendar of upcoming interviews, companies list, settings (default currency, billable days per year), CSV export.

## Stack

Next.js 16 (App Router, TypeScript), Tailwind CSS 4, Drizzle ORM, Better Auth, PostgreSQL 17, Nodemailer (SMTP). Deployed with Docker Compose behind the host's Nginx.

## Local development

Requirements: Node.js 22 and Docker Desktop (for the local PostgreSQL).

```bash
npm ci
cp .env.example .env.local   # then edit it: see below
npm run db:up                # starts PostgreSQL 17 in Docker (docker-compose.dev.yml)
npm run dev                  # applies migrations, then http://localhost:3000
```

In `.env.local` set `BETTER_AUTH_URL=http://localhost:3000` and any long `BETTER_AUTH_SECRET`, and leave the Turnstile keys empty. For email, see [Email](#email). `.env.local` is ignored by git.

### Database

- `npm run db:up` starts PostgreSQL on `localhost:5432` (only reachable from your computer), with user, password and database `jobcontrol`. The data is kept in a Docker volume between restarts. `npm run db:down` stops it; `docker compose -f docker-compose.dev.yml down -v` also deletes the data.
- `DATABASE_URL` defaults to `postgres://jobcontrol:jobcontrol@localhost:5432/jobcontrol` in development. To use another server, set a full `postgres://user:password@host:port/database` URL in `.env.local` (a value like `localhost:5432` is rejected).
- `npm run dev` runs `npm run db:migrate` first, so new migrations are applied automatically. If PostgreSQL isn't running it stops with a hint.
- When the dev server starts, the demo users that are missing are created with sample companies, processes, interviews and feedback (see `DEMO_USERS` in `src/db/seed.ts`): `demo@job-control.test` / `demo-password-123` and `rodrigo@moifi.com` / `potato`, both admins. Set `DEMO_DATA=false` to skip them. This never runs in production.
- Email verification is off in development: new sign-ups are signed in straight away. Set `EMAIL_VERIFICATION=on` to test it.

Other scripts: `npm run typecheck`, `npm run build`, `npm run db:generate` (new migration after editing `src/db/schema.ts`).

## Email

The app sends verification and password reset emails through the moifi.com mail server, as `job-control@moifi.com`. Everything is configured with environment variables; the password is never stored in the repository.

| Variable | Value |
| --- | --- |
| `SMTP_HOST` | `mail.moifi.com` |
| `SMTP_PORT` | `587` (STARTTLS) or `465` (TLS) |
| `SMTP_SECURE` | `false` for 587, `true` for 465 (empty: guessed from the port) |
| `SMTP_USER` | `job-control@moifi.com` |
| `SMTP_PASSWORD` | the mailbox password |
| `MAIL_FROM` | `job-control <job-control@moifi.com>` |

- **Development** (`.env.local`): fill these in to send real emails. If `SMTP_HOST`, `SMTP_USER` or `SMTP_PASSWORD` is empty, or the mail server can't be reached, the email is printed to the `npm run dev` console instead, and nothing fails.
- **Production** (`.env.production` on the server): all of them are required. A missing value or a failed send is logged as `[mail] …` in `docker compose logs app` and the user sees an error.
- `.env.local` and `.env.production` are ignored by git (`.gitignore`) and by the Docker build (`.dockerignore`). Keep `.env.production` readable only by the deploy user (`chmod 600`).
- `MAIL_CONSOLE=true` prints every email instead of sending it, in any environment (used by tests).


## Deployment on the server

The app runs in Docker Compose (app + PostgreSQL 17). The database port is not published, and the app listens on `127.0.0.1:3000`, so Nginx on the host is the only way in.

1. **DNS (GoDaddy):** add an `A` record `job-control` pointing to the server's IP.
2. **Code and settings:**
   ```bash
   sudo mkdir -p /opt/job-control && sudo chown $USER /opt/job-control
   git clone git@github.com:lucbel/job-control.git /opt/job-control
   cd /opt/job-control
   cp .env.example .env.production && chmod 600 .env.production
   ```
   Fill in `.env.production` (it stays on the server, outside git):
   - `BETTER_AUTH_SECRET`: `openssl rand -base64 32`
   - `POSTGRES_PASSWORD`: `openssl rand -base64 24`
   - `SMTP_*` and `MAIL_FROM`: the `job-control@moifi.com` mailbox (see [Email](#email)). Use `mail.moifi.com`, the name on the mail server's certificate; if the container can't reach it by that name, `host.docker.internal` points to the server itself.
   - `ADMIN_EMAIL`: your address.
   - `TURNSTILE_SITE_KEY` and `TURNSTILE_SECRET_KEY` (recommended with open registration).
3. **Start:** `docker compose --env-file .env.production up -d --build`. Migrations run automatically when the app container starts. Check with `docker compose --env-file .env.production logs -f app` and `curl -I http://127.0.0.1:3000/login`.
4. **Nginx and HTTPS:**
   ```bash
   sudo cp deploy/nginx/job-control-proxy.conf /etc/nginx/snippets/
   sudo cp deploy/nginx/job-control.moifi.com.conf /etc/nginx/sites-available/
   sudo ln -s /etc/nginx/sites-available/job-control.moifi.com.conf /etc/nginx/sites-enabled/
   # rate limit zones (must be in the http {} block; files in conf.d are)
   printf 'limit_req_zone $binary_remote_addr zone=jc_auth:10m rate=10r/m;\nlimit_req_zone $binary_remote_addr zone=jc_general:10m rate=20r/s;\n' | sudo tee /etc/nginx/conf.d/job-control-ratelimit.conf
   sudo nginx -t && sudo systemctl reload nginx
   sudo certbot --nginx -d job-control.moifi.com
   ```
   Then compare with `deploy/nginx/job-control.moifi.com.https-example.conf` (HSTS, request rate limits, upload size) and copy what Certbot did not add.
5. **Email deliverability:** make sure `moifi.com` has SPF, DKIM and DMARC records for the mail server, or verification emails will land in spam.
6. **Backups:** install `deploy/backup.sh` in the deploy user's crontab (instructions at the top of the file) and copy the backup folder off the server.
7. **Before opening registration:** replace the placeholder text in `src/app/privacy/page.tsx` and `src/app/terms/page.tsx`.

### Updating

```bash
cd /opt/job-control && git pull && docker compose --env-file .env.production up -d --build
```

## CI

- `.github/workflows/ci.yml`: type check and build on every push to main and pull request.
- `.github/workflows/docker.yml`: builds and pushes `ghcr.io/lucbel/job-control` on `v*` tags (or by hand).
