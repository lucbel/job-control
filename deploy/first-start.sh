#!/usr/bin/env bash
# First start on the production server: run the app container and put Nginx + HTTPS in front.
# Run from the repo root as root:  sudo bash deploy/first-start.sh
# Safe to run again: it rebuilds the image and reinstalls the Nginx files.
set -euo pipefail
cd "$(dirname "$0")/.."

DOMAIN=jobcontrol.moifi.com

echo "== 1/4 App container"
docker compose --env-file .env.production up -d --build

echo "== 2/4 Waiting for the app on 127.0.0.1:3000"
for i in $(seq 1 60); do
  if curl -fsS -o /dev/null http://127.0.0.1:3000/login; then echo "app is up"; break; fi
  if [ "$i" = 60 ]; then echo "app did not answer; see: docker compose logs app" >&2; exit 1; fi
  sleep 2
done

echo "== 3/4 Nginx site (HTTPS)"
# The shared www.moifi.com certificate (standalone Certbot) already lists jobcontrol.moifi.com,
# so the site is installed with HTTPS straight away: no certbot --nginx step.
test -e /etc/letsencrypt/live/www.moifi.com/fullchain.pem
cat > /etc/nginx/conf.d/job-control-ratelimit.conf <<'EOF2'
limit_req_zone $binary_remote_addr zone=jc_auth:10m rate=10r/m;
limit_req_zone $binary_remote_addr zone=jc_general:10m rate=20r/s;
EOF2
install -m 644 deploy/nginx/job-control-proxy.conf /etc/nginx/snippets/job-control-proxy.conf
install -m 644 deploy/nginx/$DOMAIN.https-example.conf /etc/nginx/sites-available/$DOMAIN.conf
ln -sf /etc/nginx/sites-available/$DOMAIN.conf /etc/nginx/sites-enabled/$DOMAIN.conf
nginx -t
systemctl reload nginx

echo "== 4/4 Check"
curl -fsS -o /dev/null https://$DOMAIN/login && echo "https://$DOMAIN is up"
echo "Sign up with ADMIN_EMAIL to get the admin account."
