#!/bin/sh
set -eu

DB_PATH="${DB_PATH:-/data/whitehat.db}"
BACKUP_DIR="${BACKUP_DIR:-/backups}"
STAMP="$(date -u +%Y%m%dT%H%M%SZ)"
DEST="$BACKUP_DIR/whitehat-$STAMP.db"

mkdir -p "$BACKUP_DIR"

if [ ! -f "$DB_PATH" ]; then
  echo "database not found: $DB_PATH" >&2
  exit 1
fi

if command -v sqlite3 >/dev/null 2>&1; then
  sqlite3 "$DB_PATH" ".backup '$DEST'"
else
  echo "sqlite3 not found; falling back to file copy. Stop the app first for a fully consistent backup." >&2
  cp "$DB_PATH" "$DEST"
fi
gzip -f "$DEST"
echo "$DEST.gz"
