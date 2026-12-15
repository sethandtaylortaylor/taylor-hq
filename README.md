# Taylor HQ

A shared family home screen for two adults and the kids. It installs on an iPhone from Safari. This repository is the functional MVP: email-and-password and passkey sign-in, Home, Today, Money, Family, lists that sync, and an encrypted backup workflow.

Expected cost is **$0/month** on free tiers. No AI APIs, no bank sync, no paid services.

Synthetic data only. Emails in the seed and tests are `@example.test`.

## Local

Requires Docker, Node 22, and the Supabase CLI.

```bash
supabase start
npm ci
npm run icons
# write .env.local from `supabase status -o env` using the names in .env.example
npm run dev
```

Open `http://localhost:3000` (passkeys need `localhost`, not `127.0.0.1`). After `supabase db reset`, the seed accounts `seth@example.test`, `taylor@example.test`, and `casey@example.test` sign in with `local-test-pass`. That password is local only.

```bash
npm run lint
npm run typecheck
npm run test:unit
DATABASE_URL=postgresql://postgres:postgres@127.0.0.1:54322/postgres npm run test:rls
npm run build && npm run start
npx playwright test
```

Production setup is in [docs/DEPLOY.md](docs/DEPLOY.md). The iPhone checks are in [docs/IPHONE-CHECKLIST.md](docs/IPHONE-CHECKLIST.md).

## Design notes

The Phase 1 sources live in `docs/`. The database that actually runs is `supabase/migrations/`, which is that schema plus the grants, storage bucket, dinner field, profile notes, and idempotent chore completion the MVP needed.
