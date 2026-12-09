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

Requirements: Node.js 22. No database server is needed for the first iteration.

```bash
npm ci
cp .env.example .env.local   # then edit it: see below
npm run dev                  # http://localhost:3000
```

In `.env.local` set `BETTER_AUTH_URL=http://localhost:3000` and any long `BETTER_AUTH_SECRET`, and leave `DATABASE_URL` and the Turnstile keys empty. For email, see [Email](#email). `.env.local` is ignored by git.

### Mock database

With `DATABASE_URL` empty (or set to `pglite:<folder>`), the app runs on [PGlite](https://pglite.dev): real PostgreSQL compiled to WebAssembly, running inside the Node process. It uses the same schema and migrations as production, so moving to the real database later needs no code changes.

- Data is stored in `./data/pglite` (git-ignored). Delete that folder to start over. `DATABASE_URL=pglite:memory` keeps nothing between restarts.
- On start, demo users that are missing are created with sample data (see `DEMO_USERS` in `src/db/mock.ts`): `demo@job-control.test` / `demo-password-123` and `rodrigo@moifi.com` / `potato`, both admins. Set `MOCK_SEED=false` to start empty.
- Email verification is off in development: new sign-ups are signed in straight away and no email is sent. Set `EMAIL_VERIFICATION=on` to test it.
- PGlite allows one process per data folder: don't run two dev servers on the same folder.

### Real PostgreSQL in local (optional)

`DATABASE_URL` must be a full URL (`postgres://user:password@host:port/database`); a value like `localhost:5432` is rejected at startup. The quickest way to get a local server is Docker Desktop:

```bash
docker run -d --name job-control-db -p 5432:5432 \
  -e POSTGRES_USER=jobcontrol -e POSTGRES_PASSWORD=jobcontrol -e POSTGRES_DB=jobcontrol \
  -v job-control-db:/var/lib/postgresql/data postgres:17-alpine
```

Then in `.env.local` set `DATABASE_URL=postgres://jobcontrol:jobcontrol@localhost:5432/jobcontrol` and `ADMIN_EMAIL` to your address, and run:

```bash
npm run db:migrate   # reads .env.local, creates the tables, makes ADMIN_EMAIL an admin
npm run dev
```

The demo users are only created in the mock database: sign up to create your account (with `ADMIN_EMAIL` it becomes an admin). Run `npm run db:migrate` again after pulling changes that add migrations. `docker stop job-control-db` / `docker start job-control-db` stop and start the server; the data is kept in the `job-control-db` volume.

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

Other scripts: `npm run typecheck`, `npm run build`, `npm run db:generate` (new migration after editing `src/db/schema.ts`).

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
