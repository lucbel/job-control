# Deploying job-control to the server (step by step)

This runbook is for the person who deploys, connected to the server over SSH. Every command runs **on the server** unless it says otherwise. Nothing here needs passwords to be written anywhere except `.env.production` on the server.

What you end up with:

- The app in one Docker container (`docker-compose.yml`), listening only on `127.0.0.1:3000`.
- The server's existing PostgreSQL (`127.0.0.1:5432`) with its own `jobcontrol` user and database.
- The host's Nginx in front, with a Let's Encrypt certificate for `job-control.moifi.com`.
- A daily backup of the database and the uploaded documents.

Server facts this guide assumes: Ubuntu, Docker 29 with Compose v5, Nginx 1.24, PostgreSQL on `127.0.0.1:5432`, port 3000 free. Adjust if any of that changed.

## 0. Before you start (once)

1. **DNS (GoDaddy):** add an `A` record `job-control` → the server's public IP. Check from your PC: `nslookup job-control.moifi.com`. Certbot (step 6) fails until this resolves.
2. **Connect:** `ssh <your-user>@<server>`. Use a user that can run `sudo` and `docker` (`groups` should list `docker`; if not: `sudo usermod -aG docker $USER`, then log out and in).
3. **Check the tools:**
   ```bash
   docker --version && docker compose version && nginx -v && psql --version && certbot --version
   sudo ss -ltnp | grep -E ':3000|:5432'   # 5432 = PostgreSQL; nothing should be on 3000
   ```
   If `certbot` is missing: `sudo apt install certbot python3-certbot-nginx`.

## 1. Database

```bash
DB_PASSWORD=$(openssl rand -hex 24)   # hex: safe inside a URL
sudo -u postgres psql -c "CREATE ROLE jobcontrol LOGIN PASSWORD '$DB_PASSWORD';" \
                      -c "CREATE DATABASE jobcontrol OWNER jobcontrol;"
echo "DATABASE_URL=postgres://jobcontrol:$DB_PASSWORD@127.0.0.1:5432/jobcontrol"
```

Keep the printed line for step 3. Check that it works:

```bash
psql "postgres://jobcontrol:$DB_PASSWORD@127.0.0.1:5432/jobcontrol" -c "select 1"
```

If it says `password authentication failed` or `no pg_hba.conf entry`, the server's `pg_hba.conf` needs a `host jobcontrol jobcontrol 127.0.0.1/32 scram-sha-256` line (then `sudo systemctl reload postgresql`). The tables are created by the app when it starts.

## 2. Code

The repository is private, so the server needs read access. The simplest is a **deploy key** (read-only, only this repository):

```bash
ssh-keygen -t ed25519 -f ~/.ssh/job-control-deploy -N "" -C "job-control deploy"
cat ~/.ssh/job-control-deploy.pub
```

On GitHub: repository → Settings → Deploy keys → Add deploy key, paste the line, leave "Allow write access" off. Then:

```bash
cat >> ~/.ssh/config <<'CFG'
Host github-job-control
  HostName github.com
  User git
  IdentityFile ~/.ssh/job-control-deploy
  IdentitiesOnly yes
CFG

sudo mkdir -p /opt/job-control && sudo chown $USER: /opt/job-control
git clone --branch main github-job-control:lucbel/job-control.git /opt/job-control
cd /opt/job-control
```

The server always runs `main`: merge to `main` what you want deployed, then run `deploy/update.sh` (see [Updating later](#updating-later)).

## 3. Settings (`.env.production`)

```bash
cd /opt/job-control
cp .env.example .env.production && chmod 600 .env.production
openssl rand -base64 32   # value for BETTER_AUTH_SECRET
nano .env.production
```

| Setting | Value |
|---|---|
| `BETTER_AUTH_URL` | `https://job-control.moifi.com` |
| `BETTER_AUTH_SECRET` | the `openssl rand -base64 32` output |
| `DATABASE_URL` | the line printed in step 1 |
| `SMTP_HOST` / `SMTP_PORT` / `SMTP_SECURE` | `mail.moifi.com` / `587` / `false` |
| `SMTP_USER` / `SMTP_PASSWORD` | `job-control@moifi.com` / its password |
| `MAIL_FROM` | `"job-control <job-control@moifi.com>"` |
| `SMTP_TLS_CA_FILE` | empty if mail.moifi.com has a real certificate; otherwise see below |
| `ADMIN_EMAIL` | your address (gets the admin role) |
| `REGISTRATION_MODE` | `open`, or `closed` until you are ready |
| `TURNSTILE_SITE_KEY` / `TURNSTILE_SECRET_KEY` | recommended with open registration |
| `DEMO_DATA`, `EMAIL_VERIFICATION`, `MAIL_CONSOLE` | leave empty |

**Mail server with a self-signed certificate** (until mail.moifi.com gets a Let's Encrypt one):

```bash
mkdir -p certs
openssl s_client -starttls smtp -connect mail.moifi.com:587 -servername mail.moifi.com </dev/null \
  | openssl x509 > certs/mail.moifi.com.pem
```

and set `SMTP_TLS_CA_FILE=/app/certs/mail.moifi.com.pem` (the `certs` folder is mounted read-only into the container).

## 4. Start the app

```bash
cd /opt/job-control
mkdir -p certs
docker compose --env-file .env.production up -d --build
docker compose --env-file .env.production logs -f app   # Ctrl+C to stop following
```

The first build takes a few minutes. Migrations run when the container starts; the logs should show them and then `Ready`. Check:

```bash
curl -I http://127.0.0.1:3000/login   # expect HTTP/1.1 200
```

## 5. Nginx

```bash
cd /opt/job-control
sudo cp deploy/nginx/job-control-proxy.conf /etc/nginx/snippets/
sudo cp deploy/nginx/job-control.moifi.com.conf /etc/nginx/sites-available/
sudo ln -s /etc/nginx/sites-available/job-control.moifi.com.conf /etc/nginx/sites-enabled/
printf 'limit_req_zone $binary_remote_addr zone=jc_auth:10m rate=10r/m;\nlimit_req_zone $binary_remote_addr zone=jc_general:10m rate=20r/s;\n' \
  | sudo tee /etc/nginx/conf.d/job-control-ratelimit.conf
sudo nginx -t && sudo systemctl reload nginx
curl -I http://job-control.moifi.com/login   # expect 200
```

`nginx -t` checks the whole configuration, so it also protects the other sites on the server: if it fails, nothing is reloaded.

## 6. HTTPS

```bash
sudo certbot --nginx -d job-control.moifi.com
```

Choose to redirect HTTP to HTTPS. Then open `/etc/nginx/sites-available/job-control.moifi.com.conf`, compare with `deploy/nginx/job-control.moifi.com.https-example.conf` and add what Certbot did not: the security headers, `client_max_body_size` (12m for uploads) and the `limit_req` lines. Then `sudo nginx -t && sudo systemctl reload nginx`. Renewal is automatic (`systemctl list-timers | grep certbot`).

## 7. First check in the browser

1. Open https://job-control.moifi.com and sign up with `ADMIN_EMAIL`.
2. The verification email should arrive (check spam). If not: `docker compose --env-file .env.production logs app | grep -i mail`.
3. After verifying, the **Admin** link should appear in the menu.
4. Create a process, add an interview and upload a small PDF.

## 8. Backups

```bash
sudo mkdir -p /var/backups/job-control && sudo chown $USER: /var/backups/job-control
sudo touch /var/log/job-control-backup.log && sudo chown $USER: /var/log/job-control-backup.log
/opt/job-control/deploy/backup.sh          # run once by hand; it should print "backup ok"
( crontab -l 2>/dev/null; echo "15 3 * * * /opt/job-control/deploy/backup.sh >> /var/log/job-control-backup.log 2>&1" ) | crontab -
```

`pg_dump` comes from the server's PostgreSQL. Copy `/var/backups/job-control` off the server as well (rsync, rclone): a backup on the same disk does not survive losing the server. Test a restore once (commands at the end of `deploy/backup.sh`).

## 9. Email deliverability (DNS)

So verification emails do not land in spam, `moifi.com` needs SPF, DKIM and DMARC records for the mail server (the mail panel usually shows the DKIM value). Check with https://www.mail-tester.com.

## Updating later

```bash
cd /opt/job-control && ./deploy/update.sh
```

It switches to `main` if needed, pulls the latest `main` from GitHub, rebuilds, restarts (migrations run on start) and waits until the app answers.

## Troubleshooting

| Symptom | Look at |
|---|---|
| Container restarts in a loop | `docker compose --env-file .env.production logs --tail=100 app`; usually `DATABASE_URL` or a missing setting |
| `ECONNREFUSED 127.0.0.1:5432` | `sudo systemctl status postgresql`; `sudo ss -ltnp \| grep 5432` |
| 502 Bad Gateway from Nginx | the app is not up: `curl -I http://127.0.0.1:3000/login` |
| `self-signed certificate` when sending mail | step 3, mail server certificate |
| Certbot fails | DNS not resolving yet, or port 80 closed in the firewall (`sudo ufw status`) |

Before opening registration to others, replace the placeholder text in `src/app/privacy/page.tsx` and `src/app/terms/page.tsx`.
