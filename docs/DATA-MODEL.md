# Data Model

The applied schema is `docs/schema.sql` and `supabase/migrations/`. Money is integer cents. Instants are `timestamptz`. Each event also stores an IANA time zone used to expand recurrence. All-day events use floating dates.

Every row carries `household_id`. The adult who signs in has a `user_id`. Another adult can be added without a login, for a second paycheck. Children must not have a `user_id`. Visibility is `household` or `private`, enforced by RLS. A gift is hidden from its recipient. A weekly chore with several kids rotates by week from its first due date.

Households are created only through `app.create_household`. Joining uses `app.accept_invite`, which checks the SHA-256 of a one-time token, the email, a 7-day expiry, and single use.

Chores advance in two modes. Fixed schedule moves to the next date after the old due date. After completion measures from the day it was done. `app.complete_task` records one completion per occurrence, so a double tap does not advance the date twice.

Cash flow, for the period from today until the next expected paycheck:

```
available        = cash-flow account balances
bills_before_pay = unpaid payments due strictly before payday
committed        = remaining essential and giving envelopes
left_to_spend    = available - bills_before_pay - committed
```

A bill due on payday counts in the next period. Paychecks that land on the same day are added together. The next period warns when projected bills exceed that payday.

`households.setup_completed_at` is null until guided setup is finished or skipped. Apply `20261215050000_setup_completed.sql`. A null value sends the household to setup after sign-in. Prayer requests, meals, and allowance entries live in `20261215051000_family_rhythm.sql`. Home card preferences saved before version 2 are ignored.

A bill can carry an optional `notes` value. Apply `20261213210000_bill_notes.sql`. The next unpaid `bill_payments` row is what the forecast counts. "This one" changes that row's amount and date. "All future" also updates the bill template.

Upcoming paychecks for the next eight weeks are the stored rows plus dates the paycheck rule still implies. A row marked missed is skipped. A one-off uses `rrule` `FREQ=ONCE` and a single expected row. None of those expected amounts are in the current balance until the paycheck is marked received. The forecast (today, the low point before payday, payday, and month end) and the coming-up timeline are computed from those rows, unpaid bills, and future register deposits. No extra table.

The checkbook is separate from that plan. `accounts` holds one checking account for now (the kind column already allows savings later). `balance_cents` is the opening balance and `balance_as_of` is its date. `transactions` are the register: a positive amount is a deposit, a negative amount is a payment. Current balance is the opening balance plus entries dated through today. Projected balance adds later entries that fall before the next payday, then subtracts unpaid bills due before that payday. Cleared balance uses only entries marked cleared. A bill payment stores `transactions.bill_payment_id`, and a received paycheck stores `paycheck_id`. Editing the register row does not change the bill. There is no bank sync.
