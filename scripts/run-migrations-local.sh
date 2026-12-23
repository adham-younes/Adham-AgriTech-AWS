#!/usr/bin/env bash
set -euo pipefail

# Runs SQL migrations in migrations/ sequentially against DATABASE_URL (local dev or staging).
# Never run destructive commands against production without approval and backups.

: "${DATABASE_URL:?Set DATABASE_URL before running migrations}"

for file in migrations/*.sql; do
  echo "Applying migration: $file"
  psql "$DATABASE_URL" -v ON_ERROR_STOP=1 -f "$file"
done

echo "All migrations applied successfully."
