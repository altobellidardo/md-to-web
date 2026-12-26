#!/usr/bin/env bash
set -euo pipefail

# Safe daily SQLite backup for docker-compose deployments.
# Example crontab (runs daily at 03:30 UTC, keeps last 7 backups):
#   30 3 * * * /opt/md-to-web/scripts/backup-sqlite.sh >> /var/log/md-to-web-backup.log 2>&1

BACKUP_DIR="${BACKUP_DIR:-/opt/md-to-web/backups}"
RETENTION_DAYS="${RETENTION_DAYS:-7}"
CONTAINER_NAME="${CONTAINER_NAME:-md-to-web-api-1}"
TIMESTAMP="$(date -u +%Y%m%dT%H%M%SZ)"
TARGET_FILE="${BACKUP_DIR}/md-to-web-${TIMESTAMP}.db"

mkdir -p "$BACKUP_DIR"

# Create a consistent online snapshot using SQLite VACUUM INTO inside the API container.
docker exec "$CONTAINER_NAME" bun -e "
  import { Database } from 'bun:sqlite';
  const db = new Database('/data/md-to-web.db', { readonly: true });
  db.exec(\"VACUUM INTO '/data/backup-tmp.db'\");
"

docker cp "${CONTAINER_NAME}:/data/backup-tmp.db" "$TARGET_FILE"
docker exec "$CONTAINER_NAME" rm -f /data/backup-tmp.db

gzip -f "$TARGET_FILE"
find "$BACKUP_DIR" -name "md-to-web-*.db.gz" -mtime "+${RETENTION_DAYS}" -delete

echo "[$(date -u +%FT%TZ)] Backup saved: ${TARGET_FILE}.gz"
