#!/usr/bin/env bash
# Brave Skill — SQLite/D1 backup
#
# Cloudflare production:   ./scripts/backup-db.sh            (exports D1 via wrangler)
# Self-hosted SQLite file: ./scripts/backup-db.sh --local [dir]
#
# Usage: ./scripts/backup-db.sh [--local] [output-directory]
set -euo pipefail

cd "$(dirname "$0")/.."
[ -f .env ] && set -a && . ./.env && set +a

MODE="d1"
if [ "${1:-}" = "--local" ]; then
  MODE="local"
  shift
fi

BACKUP_DIR="${1:-${BACKUP_DIR:-./backups}}"
STAMP="$(date +%Y%m%d-%H%M%S)"
FILE="${BACKUP_DIR}/braveskill-${STAMP}.sql"
mkdir -p "$BACKUP_DIR"

if [ "$MODE" = "local" ]; then
  DB_FILE="${DATABASE_URL#file:}"
  DB_FILE="${DB_FILE:-./prisma/dev.db}"
  if [ ! -f "$DB_FILE" ]; then
    echo "Database file not found: ${DB_FILE}" >&2
    exit 1
  fi
  echo "→ Backing up ${DB_FILE} to ${FILE}"
  sqlite3 "$DB_FILE" ".backup '${FILE}'"
else
  echo "→ Exporting D1 database brave-skill to ${FILE}"
  npx wrangler d1 export brave-skill --remote --output="$FILE" --no-schema
fi

gzip -9 "$FILE"
FILE="${FILE}.gz"

# Checksum for integrity verification
shasum -a 256 "$FILE" >> "${BACKUP_DIR}/checksums.txt"

# Keep 30 days of backups
find "$BACKUP_DIR" -name 'braveskill-*.sql.gz' -type f -mtime +30 -delete

echo "✓ Backup complete ($(du -h "$FILE" | cut -f1))"
if [ "$MODE" = "local" ]; then
  echo "  Restore: gunzip -c ${FILE} | sqlite3 <database-file>"
else
  echo "  Restore: gunzip -c ${FILE} | npx wrangler d1 execute brave-skill --remote --file=/dev/stdin"
fi
