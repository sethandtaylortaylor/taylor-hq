-- Prayer, the weekly meal plan, and a manual allowance tally.
-- Household members can read and write rows for their own household.

create table public.prayer_requests (
  id            uuid primary key default gen_random_uuid(),
  household_id  uuid not null references public.households(id) on delete cascade,
  body          text not null,
  requested_on  date not null default current_date,
  answered_at   timestamptz,
  created_by    uuid not null references public.members(id),
  created_at    timestamptz not null default now()
);

create table public.meals (
  id            uuid primary key default gen_random_uuid(),
  household_id  uuid not null references public.households(id) on delete cascade,
  meal_date     date not null,
  slot          text not null default 'dinner',
  title         text not null,
  ingredients   text not null default '',
  created_by    uuid not null references public.members(id),
  created_at    timestamptz not null default now()
);

create table public.allowance_entries (
  id            uuid primary key default gen_random_uuid(),
  household_id  uuid not null references public.households(id) on delete cascade,
  member_id     uuid not null references public.members(id) on delete cascade,
  amount_cents  bigint not null,
  note          text,
  occurred_on   date not null default current_date,
  created_by    uuid not null references public.members(id),
  created_at    timestamptz not null default now()
);

alter table public.prayer_requests enable row level security;
alter table public.meals enable row level security;
alter table public.allowance_entries enable row level security;

create policy prayer_rw on public.prayer_requests for all to authenticated
  using (app.is_member(household_id))
  with check (app.is_member(household_id));

create policy meals_rw on public.meals for all to authenticated
  using (app.is_member(household_id))
  with check (app.is_member(household_id));

create policy allowance_rw on public.allowance_entries for all to authenticated
  using (app.is_member(household_id))
  with check (app.is_member(household_id));

grant select on public.prayer_requests, public.meals, public.allowance_entries to anon, authenticated, service_role;
grant insert, update, delete on public.prayer_requests, public.meals, public.allowance_entries to authenticated, service_role;
grant all on public.prayer_requests, public.meals, public.allowance_entries to service_role;
