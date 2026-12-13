# Data Model

The applied schema is `docs/schema.sql` and `supabase/migrations/`. Money is integer cents. Instants are `timestamptz`. Each event also stores an IANA time zone used to expand recurrence. All-day events use floating dates.

Every row carries `household_id`. Adults have a `user_id`. Children must not. Visibility is `household` or `private`, enforced by RLS. A gift is hidden from its recipient.

Households are created only through `app.create_household`. Joining uses `app.accept_invite`, which checks the SHA-256 of a one-time token, the email, a 7-day expiry, and single use.

Chores advance in two modes. Fixed schedule moves to the next date after the old due date. After completion measures from the day it was done. `app.complete_task` records one completion per occurrence, so a double tap does not advance the date twice.

Cash flow, for the period from today until the next expected paycheck:

```
available        = cash-flow account balances
bills_before_pay = unpaid payments due strictly before payday
committed        = remaining essential and giving envelopes
left_to_spend    = available - bills_before_pay - committed
```

A bill due on payday counts in the next period. The next period warns when projected bills exceed the paycheck.
