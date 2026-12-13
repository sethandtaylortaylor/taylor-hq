# Deploy Taylor HQ

This run did not create a Supabase project or a Vercel project. Do that from this checklist. Expected cost stays **$0/month** on the free tiers. Do not enable auto-billing, a custom domain, Supabase Pro, Vercel Pro, or any paid email, monitoring, or AI API.

Synthetic data only until Seth and Taylor enter real data themselves.

## 1. Supabase (free, US East)

1. In the existing family organization, create a project named `taylor-hq` in **US East**. Stay on the free plan.
2. In **Project Settings → API**, copy the project URL and the anon (or publishable) key and the service-role key.
3. In **Project Settings → API → Exposed schemas**, add `app` next to `public`. The household RPCs live in `app`.
4. Apply the migrations in `supabase/migrations/` with the Supabase CLI (`supabase link` then `supabase db push`) or by running the SQL in the SQL editor in order. Do **not** run `supabase/seed.sql` on production. That file is local demo data, including test logins.
5. **Authentication → URL configuration**
   - Site URL: the Vercel production URL, `https://<project>.vercel.app`
   - Redirect URLs: `https://<project>.vercel.app/**` and `http://localhost:3000/**`
6. **Authentication → Providers → Email**: leave magic links on. Confirm email can stay on for production. Built-in email only sends to organization members and is limited to a few messages an hour. Passkeys after the first sign-in avoid most of that.
7. **Authentication → Passkeys**: enable them.
   - Relying party display name: `Taylor HQ`
   - Relying party ID: the bare host of the production URL, for example `<project>.vercel.app` (no scheme, no port). Changing this later invalidates existing passkeys.
   - Origins: `https://<project>.vercel.app`
8. Local development uses relying party `localhost` and origin `http://localhost:3000`. `127.0.0.1` is not a valid passkey domain.

## 2. Vercel (Hobby)

1. Import `sethandtaylortaylor/taylor-hq`. Framework: Next.js. Production branch: `main`.
2. Preview deployments for every branch stay on (Hobby default).
3. Environment variables (Production and Preview). Names only; values stay in Vercel, never in git. See `.env.example`.

| Name | Where it is safe |
|---|---|
| `NEXT_PUBLIC_SUPABASE_URL` | browser |
| `NEXT_PUBLIC_SUPABASE_ANON_KEY` | browser (anon or publishable key only) |
| `SUPABASE_SERVICE_ROLE_KEY` | server only |
| `NEXT_PUBLIC_APP_URL` | browser, the `https://<project>.vercel.app` origin |
| `NEXT_PUBLIC_VAPID_PUBLIC_KEY` | browser |
| `VAPID_PRIVATE_KEY` | server only |
| `VAPID_SUBJECT` | server, `mailto:reminders@example.test` until a real mailbox is chosen |
| `CRON_SECRET` | server only, a long random string |

Generate the VAPID pair once with `npx web-push generate-vapid-keys` and store both in Vercel. Do not commit them.

4. Deploy. The production URL is the free `*.vercel.app` address.

## 3. GitHub Actions secrets

Repo → Settings → Secrets and variables → Actions:

| Secret | Purpose |
|---|---|
| `BACKUP_DATABASE_URL` | Supabase Postgres URI (the pooler or direct URI from Project Settings → Database). Used only by the weekly backup. |
| `BACKUP_AGE_RECIPIENT` | An age public key. Generate with `age-keygen`. Keep the private key with Seth, not in GitHub. |
| `APP_URL` | `https://<project>.vercel.app` |
| `CRON_SECRET` | The same value as on Vercel |

`Weekly backup` (Mondays 08:00 UTC) writes an encrypted `pg_dump` as an artifact kept **90 days**. It does not run until `BACKUP_DATABASE_URL` is set. `Reminders` (every 15 minutes) POSTs to `/api/reminders/dispatch` and skips sends during quiet hours. Both workflows are in `.github/workflows/`.

Restore check (already run once in CI against synthetic data): `DATABASE_URL=... bash scripts/backup-restore-test.sh`.

## 4. After the first deploy

1. Open the production URL, sign in with a magic link, create the household, add the children (they have no login), and invite the second adult. The invite link works once, expires in 7 days, and only for that email.
2. On an iPhone, run `docs/IPHONE-CHECKLIST.md` (Home Screen install, Face ID passkey, and a real web push).
3. Confirm test 7's redeploy check: create a row, redeploy on Vercel, and confirm the row is still there.
4. Do not merge this PR until that review is done. Do not enter real family data during review.
