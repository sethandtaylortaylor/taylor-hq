-- Applied Taylor HQ schema. See supabase/migrations for the migration history.

-- Taylor HQ schema. Adapted from docs/schema.sql (parse-checked, never applied) so it
-- runs on local Supabase Postgres. Additions for the MVP are marked MVP FIX.
-- Synthetic data only. Money is integer cents. Instants are timestamptz.

create extension if not exists pgcrypto with schema extensions;
create schema if not exists app;

-- ---------- enums ----------
create type app.member_role as enum ('adult', 'child');
create type app.visibility as enum ('household', 'private');
create type app.event_category as enum ('family','school','sports','church','medical','birthday','date_night','travel','work','other');
create type app.task_category as enum ('cleaning','laundry','yard','home_maintenance','vehicle','admin','errands','school','church','personal','other');
create type app.recurrence_mode as enum ('fixed_schedule','after_completion');
create type app.list_kind as enum ('shopping','todo','packing','template');
create type app.account_kind as enum ('checking','savings','credit','cash','loan');
create type app.bill_status as enum ('unpaid','scheduled','paid','skipped');
create type app.paycheck_status as enum ('expected','received','missed');
create type app.budget_group as enum ('essential','lifestyle','giving','savings','debt');
create type app.goal_kind as enum ('individual','marriage','family','financial','spiritual','fitness','home','travel','annual');

-- ---------- tenancy ----------
create table public.households (
  id          uuid primary key default gen_random_uuid(),
  name        text not null check (char_length(name) between 1 and 80),
  time_zone   text not null default 'America/Chicago',
  week_start  smallint not null default 0 check (week_start between 0 and 6),
  dinner_note text,          -- MVP FIX: manual dinner line, no meal planner
  dinner_on   date,
  created_by  uuid not null references auth.users(id),
  created_at  timestamptz not null default now(),
  updated_at  timestamptz not null default now()
);

create table public.members (
  id            uuid primary key default gen_random_uuid(),
  household_id  uuid not null references public.households(id) on delete cascade,
  user_id       uuid references auth.users(id) on delete set null,
  role          app.member_role not null,
  display_name  text not null check (char_length(display_name) between 1 and 40),
  color_key     text not null default 'seth',
  birthdate     date,
  notes         text,          -- MVP FIX: profile notes
  avatar_path   text,
  sort_order    smallint not null default 0,
  is_active     boolean not null default true,
  created_at    timestamptz not null default now(),
  updated_at    timestamptz not null default now(),
  constraint child_has_no_login check (role = 'adult' or user_id is null),
  unique (household_id, user_id)
);
create index members_user_idx on public.members(user_id) where user_id is not null;
create index members_household_idx on public.members(household_id);

create table public.household_invites (
  id            uuid primary key default gen_random_uuid(),
  household_id  uuid not null references public.households(id) on delete cascade,
  email         text not null,
  token_hash    text not null unique,
  invited_by    uuid not null references public.members(id),
  expires_at    timestamptz not null default now() + interval '7 days',
  accepted_at   timestamptz,
  revoked_at    timestamptz,
  created_at    timestamptz not null default now()
);

create table public.member_preferences (
  member_id          uuid primary key references public.members(id) on delete cascade,
  household_id       uuid not null references public.households(id) on delete cascade,
  theme              text not null default 'system' check (theme in ('system','light','dark')),
  home_cards         jsonb not null default '[]'::jsonb,
  quiet_hours_start  time default '21:30',
  quiet_hours_end    time default '06:30',
  digest_morning_at  time default '06:45',
  digest_evening_at  time,
  last_digest_on     date,       -- MVP FIX
  notify             jsonb not null default '{}'::jsonb,
  updated_at         timestamptz not null default now()
);

create table public.push_subscriptions (
  id            uuid primary key default gen_random_uuid(),
  member_id     uuid not null references public.members(id) on delete cascade,
  household_id  uuid not null references public.households(id) on delete cascade,
  endpoint      text not null unique,
  p256dh        text not null,
  auth_key      text not null,
  user_agent    text,
  created_at    timestamptz not null default now(),
  last_ok_at    timestamptz
);

-- ---------- helpers (security definer, fixed search_path, schema-qualified) ----------
create or replace function app.is_member(hid uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (
    select 1 from public.members m
    where m.household_id = hid and m.user_id = (select auth.uid()) and m.is_active
  );
$$;

create or replace function app.my_member_id(hid uuid) returns uuid
language sql stable security definer set search_path = '' as $$
  select m.id from public.members m
  where m.household_id = hid and m.user_id = (select auth.uid()) and m.is_active
  limit 1;
$$;

create or replace function app.is_adult(hid uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (
    select 1 from public.members m
    where m.household_id = hid and m.user_id = (select auth.uid())
      and m.role = 'adult' and m.is_active
  );
$$;

create or replace function app.can_see(hid uuid, vis app.visibility, owner uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select app.is_member(hid) and (vis = 'household' or owner = app.my_member_id(hid));
$$;

create or replace function app.touch_updated_at() returns trigger
language plpgsql set search_path = '' as $$
begin
  new.updated_at := pg_catalog.now();
  return new;
end $$;

-- ---------- calendar ----------
create table public.events (
  id              uuid primary key default gen_random_uuid(),
  household_id    uuid not null references public.households(id) on delete cascade,
  title           text not null check (char_length(title) between 1 and 140),
  notes           text,
  location        text,
  category        app.event_category not null default 'family',
  all_day         boolean not null default false,
  starts_at       timestamptz,
  ends_at         timestamptz,
  start_date      date,
  end_date        date,
  time_zone       text not null default 'America/Chicago',
  rrule           text,
  exdates         timestamptz[] not null default '{}',
  recurrence_end  timestamptz,
  visibility      app.visibility not null default 'household',
  owner_member_id uuid not null references public.members(id),
  source          text not null default 'local' check (source in ('local','google','apple_ics')),
  external_id     text,
  created_at      timestamptz not null default now(),
  updated_at      timestamptz not null default now(),
  deleted_at      timestamptz,
  constraint timed_or_allday check (
    (all_day and start_date is not null and end_date is not null and end_date > start_date)
    or (not all_day and starts_at is not null and ends_at is not null and ends_at >= starts_at))
);
create index events_range_idx on public.events(household_id, starts_at, recurrence_end) where deleted_at is null;

create table public.event_members (
  event_id   uuid not null references public.events(id) on delete cascade,
  member_id  uuid not null references public.members(id) on delete cascade,
  primary key (event_id, member_id)
);

create table public.event_overrides (
  id                uuid primary key default gen_random_uuid(),
  event_id          uuid not null references public.events(id) on delete cascade,
  household_id      uuid not null references public.households(id) on delete cascade,
  original_start    timestamptz not null,
  is_cancelled      boolean not null default false,
  title             text,
  starts_at         timestamptz,
  ends_at           timestamptz,
  location          text,
  notes             text,
  unique (event_id, original_start)
);

create table public.reminders (
  id              uuid primary key default gen_random_uuid(),
  household_id    uuid not null references public.households(id) on delete cascade,
  target_type     text not null check (target_type in ('event','task','bill','list','custom','digest')),
  target_id       uuid,
  recipient_member_id uuid not null references public.members(id) on delete cascade,
  offset_minutes  integer,
  remind_at       timestamptz,
  message         text,
  snoozed_until   timestamptz,
  last_sent_at    timestamptz,
  created_by      uuid not null references public.members(id),
  created_at      timestamptz not null default now(),
  check (offset_minutes is not null or remind_at is not null)
);
create index reminders_due_idx on public.reminders(remind_at) where last_sent_at is null;

-- ---------- tasks ----------
create table public.tasks (
  id              uuid primary key default gen_random_uuid(),
  household_id    uuid not null references public.households(id) on delete cascade,
  parent_task_id  uuid references public.tasks(id) on delete cascade,
  title           text not null check (char_length(title) between 1 and 200),
  notes           text,
  category        app.task_category not null default 'other',
  priority        smallint not null default 0 check (priority between 0 and 3),
  is_chore        boolean not null default false,
  reward_cents    integer check (reward_cents is null or reward_cents >= 0),
  due_date        date,
  due_time        time,
  time_zone       text not null default 'America/Chicago',
  rrule           text,
  recurrence_mode app.recurrence_mode not null default 'fixed_schedule',
  completed_at    timestamptz,
  completed_by    uuid references public.members(id),
  visibility      app.visibility not null default 'household',
  owner_member_id uuid not null references public.members(id),
  sort_order      integer not null default 0,
  created_at      timestamptz not null default now(),
  updated_at      timestamptz not null default now(),
  deleted_at      timestamptz
);
create index tasks_due_idx on public.tasks(household_id, due_date) where completed_at is null and deleted_at is null;

create table public.task_assignees (
  task_id    uuid not null references public.tasks(id) on delete cascade,
  member_id  uuid not null references public.members(id) on delete cascade,
  primary key (task_id, member_id)
);

create table public.task_completions (
  id              uuid primary key default gen_random_uuid(),
  task_id         uuid not null references public.tasks(id) on delete cascade,
  household_id    uuid not null references public.households(id) on delete cascade,
  occurrence_date date not null,
  completed_by    uuid not null references public.members(id),
  credited_member uuid references public.members(id),
  reward_cents    integer,
  completed_at    timestamptz not null default now(),
  unique (task_id, occurrence_date)
);

-- ---------- lists ----------
create table public.lists (
  id              uuid primary key default gen_random_uuid(),
  household_id    uuid not null references public.households(id) on delete cascade,
  name            text not null,
  kind            app.list_kind not null default 'shopping',
  store_name      text,
  visibility      app.visibility not null default 'household',
  owner_member_id uuid not null references public.members(id),
  assigned_member_id uuid references public.members(id),
  sort_order      integer not null default 0,
  archived_at     timestamptz,
  created_at      timestamptz not null default now(),
  updated_at      timestamptz not null default now()
);

create table public.list_items (
  id              uuid primary key default gen_random_uuid(),
  list_id         uuid not null references public.lists(id) on delete cascade,
  household_id    uuid not null references public.households(id) on delete cascade,
  name            text not null check (char_length(name) between 1 and 120),
  quantity        numeric(8,2),
  unit            text,
  aisle           text,
  est_price_cents integer,
  note            text,
  for_recipe      text,
  added_by        uuid not null references public.members(id),
  checked_at      timestamptz,
  checked_by      uuid references public.members(id),
  sort_order      integer not null default 0,
  created_at      timestamptz not null default now(),
  updated_at      timestamptz not null default now()
);
create index list_items_list_idx on public.list_items(list_id, checked_at);
create index list_items_household_idx on public.list_items(household_id);

create table public.item_catalog (
  id              uuid primary key default gen_random_uuid(),
  household_id    uuid not null references public.households(id) on delete cascade,
  name_key        text not null,
  display_name    text not null,
  aisle           text,
  last_price_cents integer,
  purchase_count  integer not null default 0,
  last_purchased_at timestamptz,
  unique (household_id, name_key)
);

-- ---------- money ----------
create table public.accounts (
  id              uuid primary key default gen_random_uuid(),
  household_id    uuid not null references public.households(id) on delete cascade,
  name            text not null,
  kind            app.account_kind not null,
  balance_cents   bigint not null default 0,
  balance_as_of   timestamptz not null default now(),
  is_cashflow     boolean not null default false,
  visibility      app.visibility not null default 'household',
  owner_member_id uuid not null references public.members(id),
  created_at      timestamptz not null default now(),
  updated_at      timestamptz not null default now()
);

create table public.budget_categories (
  id              uuid primary key default gen_random_uuid(),
  household_id    uuid not null references public.households(id) on delete cascade,
  name            text not null,
  grp             app.budget_group not null default 'essential',
  sort_order      integer not null default 0,
  unique (household_id, name)
);

create table public.income_sources (
  id              uuid primary key default gen_random_uuid(),
  household_id    uuid not null references public.households(id) on delete cascade,
  earner_member_id uuid references public.members(id),
  name            text not null,
  amount_cents    bigint not null check (amount_cents >= 0),
  rrule           text not null,
  dtstart         date not null,
  account_id      uuid references public.accounts(id),
  is_variable     boolean not null default false,
  active          boolean not null default true
);

create table public.paychecks (
  id              uuid primary key default gen_random_uuid(),
  household_id    uuid not null references public.households(id) on delete cascade,
  income_source_id uuid not null references public.income_sources(id) on delete cascade,
  expected_date   date not null,
  expected_cents  bigint not null,
  received_date   date,
  received_cents  bigint,
  status          app.paycheck_status not null default 'expected',
  unique (income_source_id, expected_date)
);

create table public.bills (
  id              uuid primary key default gen_random_uuid(),
  household_id    uuid not null references public.households(id) on delete cascade,
  name            text not null,
  amount_cents    bigint not null check (amount_cents >= 0),
  is_variable     boolean not null default false,
  rrule           text,
  next_due_date   date not null,
  autopay         boolean not null default false,
  is_subscription boolean not null default false,
  account_id      uuid references public.accounts(id),
  category_id     uuid references public.budget_categories(id),
  visibility      app.visibility not null default 'household',
  owner_member_id uuid not null references public.members(id),
  active          boolean not null default true,
  created_at      timestamptz not null default now(),
  updated_at      timestamptz not null default now()
);

create table public.bill_payments (
  id              uuid primary key default gen_random_uuid(),
  bill_id         uuid not null references public.bills(id) on delete cascade,
  household_id    uuid not null references public.households(id) on delete cascade,
  due_date        date not null,
  amount_cents    bigint not null,
  status          app.bill_status not null default 'unpaid',
  paid_on         date,
  paid_by         uuid references public.members(id),
  transaction_id  uuid,
  unique (bill_id, due_date)
);

create table public.budgets (
  id              uuid primary key default gen_random_uuid(),
  household_id    uuid not null references public.households(id) on delete cascade,
  category_id     uuid not null references public.budget_categories(id) on delete cascade,
  period_start    date not null,
  planned_cents   bigint not null check (planned_cents >= 0),
  unique (category_id, period_start)
);

create table public.transactions (
  id              uuid primary key default gen_random_uuid(),
  household_id    uuid not null references public.households(id) on delete cascade,
  account_id      uuid not null references public.accounts(id) on delete cascade,
  occurred_on     date not null,
  amount_cents    bigint not null,
  payee           text,
  category_id     uuid references public.budget_categories(id),
  note            text,
  bill_payment_id uuid references public.bill_payments(id),
  paycheck_id     uuid references public.paychecks(id),
  source          text not null default 'manual' check (source in ('manual','import_csv','bank_sync')),
  created_by      uuid not null references public.members(id),
  visibility      app.visibility not null default 'household',
  created_at      timestamptz not null default now()
);
create index transactions_period_idx on public.transactions(household_id, occurred_on);
alter table public.bill_payments
  add constraint bill_payments_txn_fk foreign key (transaction_id) references public.transactions(id) on delete set null;

-- ---------- goals ----------
create table public.goals (
  id              uuid primary key default gen_random_uuid(),
  household_id    uuid not null references public.households(id) on delete cascade,
  title           text not null,
  kind            app.goal_kind not null default 'family',
  target_cents    bigint,
  current_cents   bigint,
  target_value    numeric,
  current_value   numeric,
  unit            text,
  target_date     date,
  visibility      app.visibility not null default 'household',
  owner_member_id uuid not null references public.members(id),
  archived_at     timestamptz,
  created_at      timestamptz not null default now(),
  updated_at      timestamptz not null default now()
);

create table public.goal_steps (
  id              uuid primary key default gen_random_uuid(),
  goal_id         uuid not null references public.goals(id) on delete cascade,
  household_id    uuid not null references public.households(id) on delete cascade,
  title           text not null,
  due_date        date,
  done_at         timestamptz,
  sort_order      integer not null default 0
);

create table public.gift_ideas (
  id                  uuid primary key default gen_random_uuid(),
  household_id        uuid not null references public.households(id) on delete cascade,
  recipient_member_id uuid not null references public.members(id) on delete cascade,
  title               text not null,
  price_cents         integer,
  purchased_at        timestamptz,
  hiding_spot         text,
  visibility          app.visibility not null default 'household',
  owner_member_id     uuid not null references public.members(id),
  created_at          timestamptz not null default now()
);

create table public.inbox_items (
  id              uuid primary key default gen_random_uuid(),
  household_id    uuid not null references public.households(id) on delete cascade,
  body            text not null,
  created_by      uuid not null references public.members(id),
  converted_type  text check (converted_type in ('task','event','list_item','reminder','note')),
  converted_id    uuid,
  processed_at    timestamptz,
  visibility      app.visibility not null default 'household',
  created_at      timestamptz not null default now()
);

create table public.activity_log (
  id              bigint generated always as identity primary key,
  household_id    uuid not null references public.households(id) on delete cascade,
  actor_member_id uuid references public.members(id),
  verb            text not null,
  entity_type     text not null,
  entity_id       uuid,
  summary         text not null,
  visibility      app.visibility not null default 'household',
  owner_member_id uuid references public.members(id),
  created_at      timestamptz not null default now()
);
create index activity_recent_idx on public.activity_log(household_id, created_at desc);

create table public.attachments (
  id              uuid primary key default gen_random_uuid(),
  household_id    uuid not null references public.households(id) on delete cascade,
  entity_type     text not null,
  entity_id       uuid not null,
  storage_path    text not null unique,
  mime_type       text not null,
  bytes           integer not null check (bytes > 0 and bytes <= 10485760),
  uploaded_by     uuid not null references public.members(id),
  visibility      app.visibility not null default 'household',
  owner_member_id uuid not null references public.members(id),
  created_at      timestamptz not null default now()
);

-- ---------- updated_at triggers ----------
do $$ declare t text; begin
  foreach t in array array['households','members','events','tasks','lists','list_items','accounts','bills','goals'] loop
    execute format('create trigger %I_touch before update on public.%I for each row execute function app.touch_updated_at()', t, t);
  end loop;
end $$;

-- ---------- RLS ----------
-- Not FORCE RLS: security-definer helpers are owned by a role that bypasses RLS,
-- which is what lets app.is_member() read members without recursing.
do $$ declare t text; begin
  foreach t in array array['households','members','household_invites','member_preferences','push_subscriptions',
    'events','event_members','event_overrides','reminders','tasks','task_assignees','task_completions',
    'lists','list_items','item_catalog','accounts','budget_categories','income_sources','paychecks','bills',
    'bill_payments','budgets','transactions','goals','goal_steps','gift_ideas','inbox_items','activity_log','attachments'] loop
    execute format('alter table public.%I enable row level security', t);
  end loop;
end $$;

-- Policies are TO authenticated. anon has no policy, so RLS returns 0 rows.
create policy hh_select on public.households for select to authenticated using (app.is_member(id));
create policy hh_update on public.households for update to authenticated using (app.is_adult(id)) with check (app.is_adult(id));

create policy mem_select on public.members for select to authenticated using (app.is_member(household_id));
create policy mem_insert_child on public.members for insert to authenticated
  with check (app.is_adult(household_id) and role = 'child' and user_id is null);
create policy mem_update on public.members for update to authenticated
  using (app.is_adult(household_id))
  with check (app.is_adult(household_id));

create policy inv_all on public.household_invites for all to authenticated
  using (app.is_adult(household_id)) with check (app.is_adult(household_id));

create policy pref_own on public.member_preferences for all to authenticated
  using (member_id = app.my_member_id(household_id)) with check (member_id = app.my_member_id(household_id));
create policy push_own on public.push_subscriptions for all to authenticated
  using (member_id = app.my_member_id(household_id)) with check (member_id = app.my_member_id(household_id));

create policy events_select on public.events for select to authenticated using (app.can_see(household_id, visibility, owner_member_id));
create policy events_insert on public.events for insert to authenticated with check (app.is_member(household_id) and owner_member_id = app.my_member_id(household_id));
create policy events_update on public.events for update to authenticated using (app.can_see(household_id, visibility, owner_member_id))
  with check (app.can_see(household_id, visibility, owner_member_id));
create policy events_delete on public.events for delete to authenticated using (app.is_adult(household_id) and app.can_see(household_id, visibility, owner_member_id));

create policy tasks_select on public.tasks for select to authenticated using (app.can_see(household_id, visibility, owner_member_id));
create policy tasks_insert on public.tasks for insert to authenticated with check (app.is_member(household_id) and owner_member_id = app.my_member_id(household_id));
create policy tasks_update on public.tasks for update to authenticated using (app.can_see(household_id, visibility, owner_member_id))
  with check (app.can_see(household_id, visibility, owner_member_id));
create policy tasks_delete on public.tasks for delete to authenticated using (app.is_adult(household_id) and app.can_see(household_id, visibility, owner_member_id));

create policy lists_select on public.lists for select to authenticated using (app.can_see(household_id, visibility, owner_member_id));
create policy lists_insert on public.lists for insert to authenticated with check (app.is_member(household_id) and owner_member_id = app.my_member_id(household_id));
create policy lists_update on public.lists for update to authenticated using (app.can_see(household_id, visibility, owner_member_id))
  with check (app.can_see(household_id, visibility, owner_member_id));
create policy lists_delete on public.lists for delete to authenticated using (app.is_adult(household_id) and app.can_see(household_id, visibility, owner_member_id));

create policy accounts_select on public.accounts for select to authenticated using (app.can_see(household_id, visibility, owner_member_id));
create policy accounts_insert on public.accounts for insert to authenticated with check (app.is_member(household_id) and owner_member_id = app.my_member_id(household_id));
create policy accounts_update on public.accounts for update to authenticated using (app.can_see(household_id, visibility, owner_member_id))
  with check (app.can_see(household_id, visibility, owner_member_id));
create policy accounts_delete on public.accounts for delete to authenticated using (app.is_adult(household_id) and app.can_see(household_id, visibility, owner_member_id));

create policy bills_select on public.bills for select to authenticated using (app.can_see(household_id, visibility, owner_member_id));
create policy bills_insert on public.bills for insert to authenticated with check (app.is_member(household_id) and owner_member_id = app.my_member_id(household_id));
create policy bills_update on public.bills for update to authenticated using (app.can_see(household_id, visibility, owner_member_id))
  with check (app.can_see(household_id, visibility, owner_member_id));
create policy bills_delete on public.bills for delete to authenticated using (app.is_adult(household_id) and app.can_see(household_id, visibility, owner_member_id));

create policy goals_select on public.goals for select to authenticated using (app.can_see(household_id, visibility, owner_member_id));
create policy goals_insert on public.goals for insert to authenticated with check (app.is_member(household_id) and owner_member_id = app.my_member_id(household_id));
create policy goals_update on public.goals for update to authenticated using (app.can_see(household_id, visibility, owner_member_id))
  with check (app.can_see(household_id, visibility, owner_member_id));
create policy goals_delete on public.goals for delete to authenticated using (app.is_adult(household_id) and app.can_see(household_id, visibility, owner_member_id));

create policy attachments_select on public.attachments for select to authenticated using (app.can_see(household_id, visibility, owner_member_id));
create policy attachments_insert on public.attachments for insert to authenticated with check (app.is_member(household_id) and owner_member_id = app.my_member_id(household_id));
create policy attachments_update on public.attachments for update to authenticated using (app.can_see(household_id, visibility, owner_member_id))
  with check (app.can_see(household_id, visibility, owner_member_id));
create policy attachments_delete on public.attachments for delete to authenticated using (app.is_adult(household_id) and app.can_see(household_id, visibility, owner_member_id));

create policy event_overrides_rw on public.event_overrides for all to authenticated
  using (app.is_member(household_id) and exists (select 1 from public.events x where x.id = event_id))
  with check (app.is_member(household_id) and exists (select 1 from public.events x where x.id = event_id));
create policy reminders_rw on public.reminders for all to authenticated
  using (app.is_member(household_id)) with check (app.is_member(household_id));
create policy task_completions_rw on public.task_completions for all to authenticated
  using (app.is_member(household_id) and exists (select 1 from public.tasks x where x.id = task_id))
  with check (app.is_member(household_id) and exists (select 1 from public.tasks x where x.id = task_id));
create policy list_items_rw on public.list_items for all to authenticated
  using (app.is_member(household_id) and exists (select 1 from public.lists x where x.id = list_id))
  with check (app.is_member(household_id) and exists (select 1 from public.lists x where x.id = list_id));
create policy item_catalog_rw on public.item_catalog for all to authenticated
  using (app.is_member(household_id)) with check (app.is_member(household_id));
create policy budget_categories_rw on public.budget_categories for all to authenticated
  using (app.is_member(household_id)) with check (app.is_member(household_id));
create policy income_sources_rw on public.income_sources for all to authenticated
  using (app.is_member(household_id)) with check (app.is_member(household_id));
create policy paychecks_rw on public.paychecks for all to authenticated
  using (app.is_member(household_id)) with check (app.is_member(household_id));
create policy bill_payments_rw on public.bill_payments for all to authenticated
  using (app.is_member(household_id) and exists (select 1 from public.bills x where x.id = bill_id))
  with check (app.is_member(household_id) and exists (select 1 from public.bills x where x.id = bill_id));
create policy budgets_rw on public.budgets for all to authenticated
  using (app.is_member(household_id)) with check (app.is_member(household_id));
create policy goal_steps_rw on public.goal_steps for all to authenticated
  using (app.is_member(household_id) and exists (select 1 from public.goals x where x.id = goal_id))
  with check (app.is_member(household_id) and exists (select 1 from public.goals x where x.id = goal_id));

create policy em_rw on public.event_members for all to authenticated
  using (exists (select 1 from public.events e where e.id = event_id))
  with check (exists (select 1 from public.events e where e.id = event_id));
create policy ta_rw on public.task_assignees for all to authenticated
  using (exists (select 1 from public.tasks t where t.id = task_id))
  with check (exists (select 1 from public.tasks t where t.id = task_id));

create policy txn_select on public.transactions for select to authenticated using (app.can_see(household_id, visibility, created_by));
create policy txn_write on public.transactions for insert to authenticated with check (app.is_member(household_id) and created_by = app.my_member_id(household_id));
create policy txn_update on public.transactions for update to authenticated using (app.can_see(household_id, visibility, created_by)) with check (app.is_member(household_id));
create policy txn_delete on public.transactions for delete to authenticated using (app.can_see(household_id, visibility, created_by));

create policy inbox_rw on public.inbox_items for all to authenticated
  using (app.can_see(household_id, visibility, created_by))
  with check (app.is_member(household_id) and created_by = app.my_member_id(household_id));

create policy gifts_select on public.gift_ideas for select to authenticated using (
  app.can_see(household_id, visibility, owner_member_id)
  and recipient_member_id is distinct from app.my_member_id(household_id));
create policy gifts_write on public.gift_ideas for insert to authenticated with check (
  app.is_member(household_id) and owner_member_id = app.my_member_id(household_id)
  and recipient_member_id is distinct from app.my_member_id(household_id));
create policy gifts_update on public.gift_ideas for update to authenticated
  using (app.can_see(household_id, visibility, owner_member_id) and recipient_member_id is distinct from app.my_member_id(household_id))
  with check (app.can_see(household_id, visibility, owner_member_id) and recipient_member_id is distinct from app.my_member_id(household_id));
create policy gifts_delete on public.gift_ideas for delete to authenticated using (owner_member_id = app.my_member_id(household_id));

create policy act_select on public.activity_log for select to authenticated using (app.can_see(household_id, visibility, owner_member_id));

-- ---------- RPCs ----------
create or replace function app.create_household(p_name text, p_display_name text, p_time_zone text default 'America/Chicago')
returns uuid language plpgsql security definer set search_path = '' as $$
declare hid uuid; mid uuid;
begin
  if (select auth.uid()) is null then raise exception 'not signed in'; end if;
  if exists (select 1 from public.members m where m.user_id = (select auth.uid()) and m.is_active) then
    raise exception 'you already belong to a household';
  end if;
  insert into public.households(name, time_zone, created_by)
    values (p_name, p_time_zone, (select auth.uid())) returning id into hid;
  insert into public.members(household_id, user_id, role, display_name, color_key)
    values (hid, (select auth.uid()), 'adult', p_display_name, 'seth') returning id into mid;
  insert into public.member_preferences(member_id, household_id) values (mid, hid);
  return hid;
end $$;

create or replace function app.accept_invite(p_token text, p_display_name text)
returns uuid language plpgsql security definer set search_path = '' as $$
declare inv public.household_invites%rowtype; mid uuid; my_email text;
begin
  if (select auth.uid()) is null then raise exception 'not signed in'; end if;
  select email into my_email from auth.users where id = (select auth.uid());
  select * into inv from public.household_invites
   where token_hash = encode(extensions.digest(p_token, 'sha256'), 'hex')
     and accepted_at is null and revoked_at is null and expires_at > pg_catalog.now()
   for update;
  if not found then raise exception 'invite invalid or expired'; end if;
  if lower(inv.email) <> lower(my_email) then raise exception 'invite is for a different email'; end if;
  if exists (select 1 from public.members m where m.user_id = (select auth.uid()) and m.household_id = inv.household_id) then
    raise exception 'already a member';
  end if;
  insert into public.members(household_id, user_id, role, display_name, color_key)
    values (inv.household_id, (select auth.uid()), 'adult', p_display_name, 'taylor') returning id into mid;
  insert into public.member_preferences(member_id, household_id) values (mid, inv.household_id);
  update public.household_invites set accepted_at = pg_catalog.now() where id = inv.id;
  return inv.household_id;
end $$;

create or replace function app.log_activity(
  p_household uuid, p_verb text, p_entity_type text, p_entity_id uuid,
  p_summary text, p_visibility app.visibility default 'household')
returns void language plpgsql security definer set search_path = '' as $$
begin
  if not app.is_member(p_household) then raise exception 'forbidden'; end if;
  insert into public.activity_log(household_id, actor_member_id, verb, entity_type, entity_id, summary, visibility, owner_member_id)
  values (p_household, app.my_member_id(p_household), p_verb, p_entity_type, p_entity_id, p_summary, p_visibility, app.my_member_id(p_household));
end $$;

-- Idempotent completion. A second call for the same occurrence does not advance the due date.
create or replace function app.complete_task(p_task uuid, p_occurrence date, p_next_due date)
returns boolean language plpgsql security invoker set search_path = '' as $$
declare
  t public.tasks%rowtype;
  inserted uuid;
  actor uuid;
begin
  select * into t from public.tasks where id = p_task and deleted_at is null;
  if not found then raise exception 'task not found'; end if;
  actor := app.my_member_id(t.household_id);
  if actor is null then raise exception 'forbidden'; end if;
  if t.rrule is null then
    update public.tasks
      set completed_at = pg_catalog.now(), completed_by = actor
      where id = p_task and completed_at is null;
    return found;
  end if;
  insert into public.task_completions(task_id, household_id, occurrence_date, completed_by, credited_member, reward_cents)
  values (p_task, t.household_id, p_occurrence, actor, actor, t.reward_cents)
  on conflict (task_id, occurrence_date) do nothing
  returning id into inserted;
  if inserted is null then
    return false;
  end if;
  update public.tasks set due_date = p_next_due, completed_at = null where id = p_task;
  return true;
end $$;

revoke all on function app.create_household(text, text, text) from public;
revoke all on function app.accept_invite(text, text) from public;
revoke all on function app.log_activity(uuid, text, text, uuid, text, app.visibility) from public;
revoke all on function app.complete_task(uuid, date, date) from public;
revoke all on function app.is_member(uuid) from public;
revoke all on function app.my_member_id(uuid) from public;
revoke all on function app.is_adult(uuid) from public;
revoke all on function app.can_see(uuid, app.visibility, uuid) from public;

grant usage on schema app to anon, authenticated, service_role;
grant execute on function app.is_member(uuid), app.my_member_id(uuid), app.is_adult(uuid),
  app.can_see(uuid, app.visibility, uuid) to anon, authenticated, service_role;
grant execute on function app.create_household(text, text, text), app.accept_invite(text, text),
  app.log_activity(uuid, text, text, uuid, text, app.visibility),
  app.complete_task(uuid, date, date) to authenticated, service_role;

grant usage on schema public to anon, authenticated, service_role;
grant select on all tables in schema public to anon, authenticated, service_role;
grant insert, update, delete on all tables in schema public to authenticated, service_role;
grant usage, select on all sequences in schema public to authenticated, service_role;
grant all on all tables in schema public to service_role;
grant all on all sequences in schema public to service_role;

-- ---------- storage ----------
insert into storage.buckets (id, name, public, file_size_limit)
values ('household-files', 'household-files', false, 10485760)
on conflict (id) do nothing;

create policy files_read on storage.objects for select to authenticated
  using (bucket_id = 'household-files' and app.is_member(((storage.foldername(name))[1])::uuid));
create policy files_write on storage.objects for insert to authenticated
  with check (bucket_id = 'household-files' and app.is_member(((storage.foldername(name))[1])::uuid));
create policy files_update on storage.objects for update to authenticated
  using (bucket_id = 'household-files' and app.is_member(((storage.foldername(name))[1])::uuid))
  with check (bucket_id = 'household-files' and app.is_member(((storage.foldername(name))[1])::uuid));
create policy files_delete on storage.objects for delete to authenticated
  using (bucket_id = 'household-files' and app.is_adult(((storage.foldername(name))[1])::uuid));

-- ---------- realtime ----------
alter table public.list_items replica identity full;
alter table public.tasks replica identity full;
alter table public.events replica identity full;
alter table public.bill_payments replica identity full;
alter table public.activity_log replica identity full;

alter publication supabase_realtime add table
  public.events, public.event_members, public.tasks, public.task_assignees, public.task_completions,
  public.lists, public.list_items, public.bills, public.bill_payments, public.transactions,
  public.inbox_items, public.activity_log;
