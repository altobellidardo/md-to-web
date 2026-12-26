#!/usr/bin/env bash
set -euo pipefail
umask 077

# Safe daily SQLite backup for docker-compose deployments.
# Example crontab (runs daily at 03:30 UTC, keeps last 7 backups):
#   30 3 * * * /opt/md-to-web/scripts/backup-sqlite.sh >> /var/log/md-to-web-backup.log 2>&1

BACKUP_DIR="${BACKUP_DIR:-/opt/md-to-web/backups}"
RETENTION_DAYS="${RETENTION_DAYS:-7}"
CONTAINER_NAME="${CONTAINER_NAME:-md-to-web-api-1}"
TIMESTAMP="$(date -u +%Y%m%dT%H%M%SZ)"
TARGET_FILE="${BACKUP_DIR}/md-to-web-${TIMESTAMP}.db"

mkdir -p "$BACKUP_DIR"

cleanup() {
  docker exec "$CONTAINER_NAME" rm -f /data/backup-tmp.db >/dev/null 2>&1 || true
}
trap cleanup EXIT

# Remove any orphaned temp file from an interrupted previous run.
cleanup

# Create a consistent online snapshot using SQLite VACUUM INTO inside the API container.
docker exec "$CONTAINER_NAME" bun -e '
  import { Database } from "bun:sqlite";
  const db = new Database("/data/md-to-web.db", { readonly: true });
  db.exec("VACUUM INTO '\''/data/backup-tmp.db'\''");
'

docker cp "${CONTAINER_NAME}:/data/backup-tmp.db" "$TARGET_FILE"
gzip -f "$TARGET_FILE"
chmod 600 "${TARGET_FILE}.gz"
find "$BACKUP_DIR" -name "md-to-web-*.db.gz" -mtime "+${RETENTION_DAYS}" -delete

echo "[$(date -u +%FT%TZ)] Backup saved: ${TARGET_FILE}.gz"
