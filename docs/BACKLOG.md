# Backlog

Priority: P0 = MVP must-have, P1 = MVP nice-to-have, P2 = later.

## Decisions (settled by Seth, Dec 11, 2026)

- [x] App name: **Taylor HQ**
- [x] Money as a tab instead of the Assistant
- [x] Real data is entered by Seth and Taylor at go-live. No bank sync.
- [x] Sign-in: magic link, then passkey. No Apple developer account.
- [x] Dec 13, 2026: sign-in is email and password, then a passkey. Accounts are created in the Supabase dashboard. The free mailbox cap (about 2 emails an hour) made magic links unusable.
- [x] Dec 13, 2026: first-run setup covers family, paychecks, bills, weekly events, a rotating chore, and a grocery list. Quick Add previews what it understood.
- [x] Backups: free weekly encrypted backup, not Supabase Pro
- [x] Calendar sync is Phase 4: ICS feed out first, then Google Calendar import
- [x] Dec 13, 2026: backups are encrypted GitHub Actions artifacts kept 90 days
- [x] Dec 13, 2026: the build uses test-only email addresses

## MVP (Phase 2)

Built in the Dec 13 run, against local Supabase. Hosted Supabase and Vercel are the deploy steps in `DEPLOY.md`.

- [x] Repo scaffold, CI, env handling
- [x] Schema applied. RLS tests with a second household
- [x] Auth, onboarding, partner invite, passkeys
- [x] Home ranking, hide, and reorder
- [x] Calendar day/week/month/agenda, RRULE, this-event overrides
- [x] Tasks and chores, both recurrence modes, idempotent completion
- [x] Lists with realtime, shopping mode, and the item catalog
- [x] Money: accounts, income, paychecks, bills, budgets, cash-flow view, goals
- [x] Quick Add and the rules parser
- [x] Web push dispatcher, quiet hours, morning digest (the iPhone delivery check is manual)
- [x] PWA manifest, service worker, install guide, offline read cache
- [x] Export ZIP and the weekly encrypted backup workflow

## Later

- P2 Optional: magic-link sign-in, and custom SMTP if a mailbox is already available. Not required. Password sign-in is the path that ships.
- P2 Faith, Meals, Kids profiles, Goals review, Home maintenance, Trips, Gifts UI
- P2 ICS feed, Google Calendar import, assistant, screenshot reading
- P2 Tighten member updates so one adult cannot change another adult's user id
- P2 A read-only reading-plan import for Seth's separate Bible app, with no shared database
