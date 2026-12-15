#!/usr/bin/env bash
# Prove an encrypted dump can be restored into a scratch database. Synthetic data only.
set -euo pipefail

: "${DATABASE_URL:?Set DATABASE_URL}"

workdir="$(mktemp -d)"
trap 'rm -rf "$workdir"' EXIT

age-keygen -o "$workdir/key.txt" >/dev/null
recipient="$(age-keygen -y "$workdir/key.txt")"
BACKUP_AGE_RECIPIENT="$recipient" bash scripts/backup.sh "$workdir/dump.sql.age"

admin_url="${DATABASE_URL%/*}/postgres"
psql "$admin_url" -v ON_ERROR_STOP=1 -c "drop database if exists taylor_restore;"
psql "$admin_url" -v ON_ERROR_STOP=1 -c "create database taylor_restore;"
restore_url="${DATABASE_URL%/*}/taylor_restore"
psql "$restore_url" -v ON_ERROR_STOP=1 <<'SQL'
create schema if not exists auth;
create table if not exists auth.users (id uuid primary key);
insert into auth.users (id) values
  ('11111111-1111-4111-8111-111111111111'),
  ('22222222-2222-4222-8222-222222222222'),
  ('33333333-3333-4333-8333-333333333333')
on conflict do nothing;
SQL
if ! age -d -i "$workdir/key.txt" "$workdir/dump.sql.age" | psql "$restore_url" >"$workdir/restore.log"; then
  cat "$workdir/restore.log" >&2
  exit 1
fi
count="$(psql "$restore_url" -tA -c "select count(*) from public.households;")"
if [ "$count" -lt 1 ]; then
  echo "restore produced no households" >&2
  exit 1
fi
psql "$admin_url" -c "drop database if exists taylor_restore;" >/dev/null
echo "restore ok ($count households)"
