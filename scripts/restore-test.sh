#!/usr/bin/env bash
set -euo pipefail
umask 077

# Verifies that the latest SQLite backup (created by scripts/backup-sqlite.sh)
# decompresses cleanly, passes PRAGMA integrity_check, and contains valid tables.
# Usage:
#   ./scripts/restore-test.sh
#   ./scripts/restore-test.sh /opt/md-to-web/backups/md-to-web-20261226T033000Z.db.gz

BACKUP_DIR="${BACKUP_DIR:-/opt/md-to-web/backups}"
CONTAINER_NAME="${CONTAINER_NAME:-md-to-web-api-1}"
BACKUP_FILE="${1:-}"

if [ -z "$BACKUP_FILE" ]; then
  BACKUP_FILE="$(find "$BACKUP_DIR" -maxdepth 1 -name 'md-to-web-*.db.gz' -type f | sort | tail -n 1)"
fi

if [ -z "$BACKUP_FILE" ] || [ ! -f "$BACKUP_FILE" ]; then
  echo "ERROR: No backup file found in ${BACKUP_DIR}" >&2
  exit 1
fi

TMP_DB="$(mktemp /tmp/md-to-web-restore-XXXXXX.db)"
CONTAINER_TMP="/tmp/md-to-web-restore-check.db"

cleanup() {
  rm -f "$TMP_DB"
  docker exec "$CONTAINER_NAME" rm -f "$CONTAINER_TMP" >/dev/null 2>&1 || true
}
trap cleanup EXIT

echo "[$(date -u +%FT%TZ)] Testing backup: ${BACKUP_FILE}"
gzip -dc "$BACKUP_FILE" > "$TMP_DB"

if command -v bun >/dev/null 2>&1; then
  bun -e '
    import { Database } from "bun:sqlite";
    const db = new Database(process.argv[1], { readonly: true });
    const [check] = db.query("PRAGMA integrity_check;").all() as Array<{ integrity_check: string }>;
    if (!check || check.integrity_check !== "ok") {
      throw new Error(`Integrity check failed: ${JSON.stringify(check)}`);
    }
    const tables = (db.query("SELECT name FROM sqlite_master WHERE type = '\''table'\'';").all() as Array<{ name: string }>).map(t => t.name);
    for (const required of ["user", "passkey", "post"]) {
      if (!tables.includes(required)) {
        throw new Error(`Missing required table: ${required}`);
      }
    }
    const users = (db.query("SELECT COUNT(*) AS n FROM \"user\";").get() as { n: number }).n;
    const posts = (db.query("SELECT COUNT(*) AS n FROM \"post\";").get() as { n: number }).n;
    const passkeys = (db.query("SELECT COUNT(*) AS n FROM \"passkey\";").get() as { n: number }).n;
    console.log(`integrity_check=ok users=${users} passkeys=${passkeys} posts=${posts}`);
  ' "$TMP_DB"
else
  docker exec -i "$CONTAINER_NAME" sh -c "cat > '${CONTAINER_TMP}'" < "$TMP_DB"
  docker exec "$CONTAINER_NAME" bun -e '
    import { Database } from "bun:sqlite";
    const db = new Database("/tmp/md-to-web-restore-check.db", { readonly: true });
    const [check] = db.query("PRAGMA integrity_check;").all() as Array<{ integrity_check: string }>;
    if (!check || check.integrity_check !== "ok") {
      throw new Error(`Integrity check failed: ${JSON.stringify(check)}`);
    }
    const tables = (db.query("SELECT name FROM sqlite_master WHERE type = '\''table'\'';").all() as Array<{ name: string }>).map(t => t.name);
    for (const required of ["user", "passkey", "post"]) {
      if (!tables.includes(required)) {
        throw new Error(`Missing required table: ${required}`);
      }
    }
    const users = (db.query("SELECT COUNT(*) AS n FROM \"user\";").get() as { n: number }).n;
    const posts = (db.query("SELECT COUNT(*) AS n FROM \"post\";").get() as { n: number }).n;
    const passkeys = (db.query("SELECT COUNT(*) AS n FROM \"passkey\";").get() as { n: number }).n;
    console.log(`integrity_check=ok users=${users} passkeys=${passkeys} posts=${posts}`);
  '
fi

echo "[$(date -u +%FT%TZ)] Restore drill PASSED"
