#!/usr/bin/env bash
# Fail if a secret or a real personal email is committed. Synthetic @example.test addresses are allowed.
set -euo pipefail

if git grep -nE 'BEGIN [A-Z ]*PRIVATE KEY|AGE-SECRET-KEY-' -- . ':!scripts/check-secrets.sh' >/dev/null; then
  echo "private key material is committed" >&2
  git grep -nE 'BEGIN [A-Z ]*PRIVATE KEY|AGE-SECRET-KEY-' -- . ':!scripts/check-secrets.sh' >&2 || true
  exit 1
fi

if git grep -nE 'service_role["'\'']?[[:space:]]*[:=][[:space:]]*["'\'']eyJ' -- . >/dev/null; then
  echo "service role key is committed" >&2
  exit 1
fi

if git grep -nEI '@(gmail|icloud|yahoo|outlook|hotmail)\.' -- . ':!docs/**' ':!scripts/check-secrets.sh' >/dev/null; then
  echo "personal email address is committed" >&2
  exit 1
fi

echo "secret scan ok"
