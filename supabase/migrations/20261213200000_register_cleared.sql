-- Checkbook register: a row can be cleared, and it can name a person.
-- Opening balance stays on accounts.balance_cents, dated by balance_as_of.
alter table public.transactions
  add column if not exists cleared boolean not null default false,
  add column if not exists member_id uuid references public.members(id) on delete set null;

comment on column public.accounts.balance_cents is
  'Opening balance. The checkbook current balance is this plus entries dated through today.';
comment on column public.accounts.balance_as_of is
  'When the opening balance applies.';
