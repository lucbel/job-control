#!/usr/bin/env bash
# Update job-control on the server to the latest commit of the deployed branch and restart it.
# Run on the server from the app folder:  ./deploy/update.sh
# Migrations run automatically when the new container starts.
set -euo pipefail

APP_DIR="${APP_DIR:-/opt/job-control}"
cd "$APP_DIR"

[ -f .env.production ] || { echo "Missing $APP_DIR/.env.production (see docs/deploy.md)"; exit 1; }
mkdir -p certs

git pull --ff-only
docker compose --env-file .env.production up -d --build
docker image prune -f >/dev/null

echo "Waiting for the app..."
for i in $(seq 1 30); do
  if curl -fsS -o /dev/null "http://127.0.0.1:${APP_PORT:-3000}/login"; then
    echo "job-control is up ($(git rev-parse --short HEAD))."
    exit 0
  fi
  sleep 2
done
echo "The app did not answer on 127.0.0.1:${APP_PORT:-3000}. Logs:"
docker compose --env-file .env.production logs --tail=50 app
exit 1
