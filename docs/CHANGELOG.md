# Changelog

## 2026-12-15 — Setup completion and the new home

`households.setup_completed_at` is null until someone finishes guided setup or chooses Skip setup. A household that still has members but no other data opens setup after sign-in. The Family step lists the people who are already there. Apply `20261215050000_setup_completed.sql` and `20261215051000_family_rhythm.sql` by hand. The second file adds prayer requests, meals, and allowance entries.

Saved home-card order from the previous design is ignored. A new save stores version 2, so the old hidden cards (bills before payday, recent updates) do not stay hidden.

## 2026-12-13 — Add a bill from Money

Bills has an Add bill sheet with the common-bill chips, amount, due date, repeat, autopay, and a note. Tap a bill to edit this occurrence or all future ones, or to delete it. The balance header no longer repeats the forecast. Apply `supabase/migrations/20261213210000_bill_notes.sql` for the note.

## 2026-12-13 — Checkbook cleanup and forecast

Pickers are tappable rows, chips, or a two-choice segment instead of a browser dropdown. Amounts show a dollar sign and format to cents. Month headers say what came in and what went out. The forecast under the balance lists what you should have today, the low point before payday, payday itself, and the end of the month. Tap it for the coming weeks. Upcoming paychecks cover about eight weeks. Skip one, change one, or add a one-off. No new database migration.

## 2026-12-13 — Setup

A new household can walk through family, two paychecks, recurring bills, the weekly rhythm, a rotating chore, and a grocery list. Profile links back to it. Quick Add shows a live preview and can repeat. Tap a bill, paycheck, event, chore, or person to edit it. The plus button sits in the tab bar, and bill checks are a 24px circle inside a 44px tap.

Money is a checkbook. One checking account holds a starting balance. Deposits and payments are entered by hand. The header shows the current balance, the projected balance after unpaid bills due before payday, and the cleared balance. Marking a bill paid or a paycheck received writes a linked row. Quick Add reads "deposit 200" as a deposit and "$45 gas" as a payment. "Water bill $62 Fri" stays a bill. There is no bank connection.

Two database changes, applied by hand on production: `20261213190000_member_insert_adult.sql` (a second adult without a login) and `20261213200000_register_cleared.sql` (cleared flag and person on a register entry). See `docs/DEPLOY.md`.

## 2026-12-13 — Design pass 2

Home stays quiet until Edit. Today and Money use a check or a swipe instead of a permanent Delete or Paid button. Dates read as "Tue, Dec 15", "Today", or "Payday Fri, Dec 18". Lists are inset groups. The tab bar keeps the last row above it.

## 2026-12-13 — Visual polish

iPhone Safari was drawing Times. `font: inherit` on `body` came after the sans `font-family` and reset it, so WebKit used its standard face. The stack now sits on `html`, system font first.

- Type scale, inset cards, frosted tab bar, and form controls tightened to a calmer iPhone layout. Oat, sage, and pine stay.
- The service worker is network-first for pages and CSS, names its cache by version, and deletes older caches on activate.

## 2026-12-13 — Password sign-in

The free Supabase mailbox sends about two emails an hour, so magic-link sign-in was unusable. Seth chose email and password.

- Sign-in is email, password, and the existing passkey button. There is no sign-up screen. Accounts are added in the Supabase dashboard with auto-confirm.
- Profile has Change password (at least 10 characters). A wrong password shows one message, and the button pauses after five failures.
- Magic links and custom SMTP are optional later work. Old `/auth/callback` links still fail closed instead of crashing.

## 2026-12-13 — Phase 2: functional MVP (local stack, PR open)

Seth approved the build the same day, with the two brief defaults: weekly backups are encrypted GitHub Actions artifacts kept 90 days, and sign-in during the build uses test-only `@example.test` addresses.

- Next.js app: magic-link and passkey sign-in, household onboarding, one-time partner invite, Home cards, Today (day, week, month, agenda), chores, lists with realtime and shopping mode, Money paycheck view, Quick Add parser, inbox, profiles, export ZIP, and a PWA shell.
- Supabase migration applied locally (the Phase 1 schema, plus grants, the private storage bucket, dinner text, profile notes, and idempotent `app.complete_task`). Synthetic seed for the Taylor household and a second household used by the isolation tests.
- CI runs lint, types, unit tests, RLS, Playwright, a secret scan, and an encrypted backup restore. No Supabase or Vercel project was created in this run. Production steps are in `docs/DEPLOY.md`. The real-iPhone checks are in `docs/IPHONE-CHECKLIST.md`.

## 2026-12-11 — Phase 1: design foundation (no code, no accounts, no spend)

- Product concept, design system, information architecture, data model, schema, architecture, roadmap, and backlog.
- Clickable prototype (synthetic data only). The canvas keeps its original title on purpose.
- Seth chose the name **Taylor HQ**.

## 2026-12-11 — Name and decisions

- Recorded the Dec 11 decisions: Money as a tab, magic link then passkey, free weekly encrypted backup, calendar sync deferred.
- Added the MVP build brief for the single approved run.
