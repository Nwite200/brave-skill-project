#!/usr/bin/env bash
# Brave Skill — SQLite/D1 restore
#
# Cloudflare production:   ./scripts/restore-db.sh backup.sql.gz
# Self-hosted SQLite file: ./scripts/restore-db.sh --local backup.sql.gz
#
# Usage: ./scripts/restore-db.sh [--local] <backup.sql.gz>
set -euo pipefail

cd "$(dirname "$0")/.."
[ -f .env ] && set -a && . ./.env && set +a

MODE="d1"
if [ "${1:-}" = "--local" ]; then
  MODE="local"
  shift
fi

FILE="${1:-}"
if [ -z "$FILE" ] || [ ! -f "$FILE" ]; then
  echo "Usage: $0 [--local] <backup.sql.gz>" >&2
  exit 1
fi

if [ "$MODE" = "local" ]; then
  DB_FILE="${DATABASE_URL#file:}"
  DB_FILE="${DB_FILE:-./prisma/dev.db}"
  echo "!! This will overwrite ${DB_FILE}."
else
  echo "!! This will write into the remote D1 database 'brave-skill'."
fi
printf "Type RESTORE to continue: "
read -r confirm
[ "$confirm" = "RESTORE" ] || { echo "Aborted."; exit 1; }

if [ "$MODE" = "local" ]; then
  gunzip -c "$FILE" | sqlite3 "$DB_FILE"
  echo "✓ Restore complete into ${DB_FILE}."
else
  TMP="$(mktemp -t braveskill-restore).sql"
  gunzip -c "$FILE" > "$TMP"
  npx wrangler d1 execute brave-skill --remote --file="$TMP"
  rm -f "$TMP"
  echo "✓ Restore complete on D1."
fi
