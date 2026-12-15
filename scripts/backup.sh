#!/usr/bin/env bash
# Weekly encrypted pg_dump. Synthetic data only. The private age key never goes in the repo.
set -euo pipefail

: "${DATABASE_URL:?Set DATABASE_URL}"
: "${BACKUP_AGE_RECIPIENT:?Set BACKUP_AGE_RECIPIENT to an age public key}"

out="${1:-taylor-hq.sql.age}"
container="$(docker ps --format '{{.Names}}' 2>/dev/null | grep '^supabase_db_' | head -1 || true)"
filter_dump() {
  sed -E '/^CREATE SCHEMA public;$/d;/^COMMENT ON SCHEMA public /d;/^ALTER SCHEMA public OWNER /d;/^\\restrict /d;/^\\unrestrict /d'
}
if [ -n "$container" ]; then
  docker exec "$container" pg_dump -U postgres --no-owner --no-acl --schema=public --schema=app postgres | filter_dump | age -r "$BACKUP_AGE_RECIPIENT" -o "$out"
else
  pg_dump --no-owner --no-acl --schema=public --schema=app "$DATABASE_URL" | filter_dump | age -r "$BACKUP_AGE_RECIPIENT" -o "$out"
fi
echo "wrote $out"
