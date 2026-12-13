# Taylor HQ · MVP Build Brief

Status: **approved by Seth on Dec 13, 2026.** This run used the local Supabase stack and left production setup in `docs/DEPLOY.md`.

The approved defaults: weekly backups are encrypted GitHub Actions artifacts kept 90 days, and the build uses test-only email addresses.

## Summary

1. Build the working first version of **Taylor HQ**, a shared family app for Seth and Taylor that installs on the iPhone Home Screen.
2. Screens: Home, Today (calendar and chores), Quick Add (+), Money (paycheck to paycheck), Family (Lists, Inbox, Profiles), plus sign-in and invite.
3. Free stack only. Expected cost **$0/month**.
4. Done means the acceptance tests in this brief pass. Tests that need the hosted URL are listed as pending deploy.
5. The agent stops at an open pull request. It does not merge, enter real family data, or upgrade anything.

The full original brief, roadmap, architecture, data model, design system, information architecture, product concept, and backlog are the Phase 1 sources. The database that runs is `supabase/migrations/`.
