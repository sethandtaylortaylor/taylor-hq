# Architecture

| Layer | Choice |
|---|---|
| App | Next.js App Router, TypeScript, React server components for the first paint |
| UI | CSS variables from the design tokens, Lucide icons |
| Data | Supabase Postgres, Auth, Realtime, Storage. Row Level Security is the boundary |
| Hosting | Vercel Hobby, not created in this run. See `DEPLOY.md` |
| Recurrence | `rrule`, expanded in the household time zone so wall-clock times survive DST |
| Tests | Vitest, Playwright, SQL RLS tests |

Realtime uses one channel per household. Postgres changes are filtered by RLS, so a private row never reaches the other phone. Writes that fail roll back and show a message.

Sign-in is email and password, then an optional passkey. There is no public sign-up. Sessions are Supabase cookies via `@supabase/ssr`, kept for up to 400 days, so the Home Screen app stays signed in. The service-role key is server-only.

The installed PWA covers the Home Screen icon, full screen, and web push on iOS 16.4+ once the app is installed. Widgets, Siri, and on-device Apple Calendar are native-only and are not in this version.

Export builds a ZIP of the rows the signed-in adult can see. The weekly backup is an encrypted `pg_dump` stored as a GitHub Actions artifact for 90 days.

Free-tier limits that matter: a free Supabase project can pause after about a week of no use, and it has no restorable backups of its own. The backup workflow also pings `/api/health`.
