#!/bin/sh
set -eu

DB_PATH="${DB_PATH:-/data/whitehat.db}"
SOURCE="${1:-}"

if [ -z "$SOURCE" ]; then
  echo "usage: sh scripts/restore-db.sh <backup.db.gz|backup.db>" >&2
  exit 1
fi

mkdir -p "$(dirname "$DB_PATH")"
cp "$DB_PATH" "$DB_PATH.before-restore-$(date -u +%Y%m%dT%H%M%SZ)" 2>/dev/null || true

case "$SOURCE" in
  *.gz) gzip -dc "$SOURCE" > "$DB_PATH" ;;
  *) cp "$SOURCE" "$DB_PATH" ;;
esac

echo "restored $SOURCE to $DB_PATH"
