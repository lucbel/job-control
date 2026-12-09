#!/usr/bin/env bash
# Daily backup of the job-control database and uploaded documents.
# Install: copy to /opt/job-control/backup.sh, chmod +x, and add to the deploy user's crontab:
#   15 3 * * * /opt/job-control/backup.sh >> /var/log/job-control-backup.log 2>&1
# Copy BACKUP_DIR off the server as well (rclone, rsync, S3/B2): a backup on the same disk
# does not survive losing the server.
set -euo pipefail

APP_DIR="${APP_DIR:-/opt/job-control}"
BACKUP_DIR="${BACKUP_DIR:-/var/backups/job-control}"
KEEP_DAYS="${KEEP_DAYS:-14}"
STAMP="$(date +%Y-%m-%d_%H%M)"

cd "$APP_DIR"
set -a; . ./.env.production; set +a
mkdir -p "$BACKUP_DIR"

# The database is on the server's PostgreSQL; pg_dump reads the connection from DATABASE_URL.
pg_dump --format=custom --dbname="$DATABASE_URL" > "$BACKUP_DIR/db_$STAMP.dump"

docker compose --env-file .env.production exec -T app tar -C /data -czf - uploads > "$BACKUP_DIR/uploads_$STAMP.tar.gz"

find "$BACKUP_DIR" -type f -mtime +"$KEEP_DAYS" -delete
echo "[$(date -Is)] backup ok: db_$STAMP.dump uploads_$STAMP.tar.gz"

# Restore (test this at least once):
#   pg_restore --dbname="$DATABASE_URL" --clean --if-exists --no-owner db_<stamp>.dump
#   docker compose --env-file .env.production exec -T app tar -C /data -xzf - < uploads_<stamp>.tar.gz
