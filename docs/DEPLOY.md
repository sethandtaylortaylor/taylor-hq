# Deploy Taylor HQ

This run did not create a Supabase project or a Vercel project. Do that from this checklist. Expected cost stays **$0/month** on the free tiers. Do not enable auto-billing, a custom domain, Supabase Pro, Vercel Pro, or any paid email, monitoring, or AI API.

Synthetic data only until Seth and Taylor enter real data themselves.

## 1. Supabase (free, US East)

1. In the existing family organization, create a project named `taylor-hq` in **US East**. Stay on the free plan.
2. In **Project Settings → API**, copy the project URL and the anon (or publishable) key and the service-role key.
3. In **Project Settings → API → Exposed schemas**, add `app` next to `public`. The household RPCs live in `app`.
4. Apply the migrations in `supabase/migrations/` with the Supabase CLI (`supabase link` then `supabase db push`) or by running the SQL in the SQL editor in order. Do **not** run `supabase/seed.sql` on production. That file is local demo data, including test logins. The second migration, `20261213190000_member_insert_adult.sql`, lets an adult add another adult who does not have a login yet (a second paycheck). `20261213200000_register_cleared.sql` adds a cleared flag and a person on each register entry. `20261213210000_bill_notes.sql` adds an optional note on a bill. `20261215050000_setup_completed.sql` adds `households.setup_completed_at`. Leave it null on the wiped household so the next sign-in opens guided setup; finishing or skipping setup sets it. `20261215051000_family_rhythm.sql` adds prayer requests, meals, and allowance entries. Apply them with the rest. Home card preferences from the previous design are ignored until someone saves a new order. Do not treat the account balance as a bank feed. The checkbook is manual.
5. **Authentication → URL configuration**
   - Site URL: the Vercel production URL, `https://<project>.vercel.app`
   - Redirect URLs: `https://<project>.vercel.app/**` and `http://localhost:3000/**`
6. **Authentication → Providers → Email**: leave the email provider on. Password sign-in uses it. Turn **Allow new users to sign up** off. There is no sign-up screen in the app. Do not rely on magic links. The built-in mailbox only sends about two emails an hour, which is why sign-in is a password instead.
7. **Add the two adult accounts** (Authentication → Users → Add user). Enter the email and a password of at least 10 characters, and check **Auto Confirm User**. Do this for Seth, then for Taylor, before either of them opens the app. Kids do not get accounts.
8. Leave **Secure password change** off. Profile → Password sets a new password for the person who is already signed in, and it does not ask for the old one.
9. **Authentication → Passkeys**: enable them.
   - Relying party display name: `Taylor HQ`
   - Relying party ID: the bare host of the production URL, for example `<project>.vercel.app` (no scheme, no port). Changing this later invalidates existing passkeys.
   - Origins: `https://<project>.vercel.app`
10. Local development uses relying party `localhost` and origin `http://localhost:3000`. `127.0.0.1` is not a valid passkey domain. The local seed accounts (`seth@example.test`, `taylor@example.test`, `casey@example.test`) use the password `local-test-pass`. That password is not for production.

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

1. Open the production URL and sign in with the email and password you added in Supabase. Create the household and add the children (they have no login). Invite the second adult from Profile: their account must already exist, they sign in, and they open the invite link. It works once, expires in 7 days, and only for that email.
2. On an iPhone, run `docs/IPHONE-CHECKLIST.md` (Home Screen install, Face ID passkey, and a real web push).
3. Confirm test 7's redeploy check: create a row, redeploy on Vercel, and confirm the row is still there.
4. Do not merge this PR until that review is done. Do not enter real family data during review.
