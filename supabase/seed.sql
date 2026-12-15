-- Synthetic demo data only. Emails are @example.test. Amounts are made up.
-- Local sign-in password for these three accounts is local-test-pass. Not for production.
set time zone 'America/Chicago';
-- Household A is the Taylor family. Household B exists so isolation tests have something to miss.

create extension if not exists pgcrypto with schema extensions;

insert into auth.users (
  instance_id, id, aud, role, email, encrypted_password, email_confirmed_at,
  raw_app_meta_data, raw_user_meta_data, created_at, updated_at,
  confirmation_token, recovery_token, email_change_token_new, email_change
)
values
  ('00000000-0000-0000-0000-000000000000', '11111111-1111-4111-8111-111111111111', 'authenticated', 'authenticated', 'seth@example.test', crypt('local-test-pass', gen_salt('bf')), now(), '{"provider":"email","providers":["email"]}', '{"display_name":"Seth"}', now(), now(), '', '', '', ''),
  ('00000000-0000-0000-0000-000000000000', '22222222-2222-4222-8222-222222222222', 'authenticated', 'authenticated', 'taylor@example.test', crypt('local-test-pass', gen_salt('bf')), now(), '{"provider":"email","providers":["email"]}', '{"display_name":"Taylor"}', now(), now(), '', '', '', ''),
  ('00000000-0000-0000-0000-000000000000', '33333333-3333-4333-8333-333333333333', 'authenticated', 'authenticated', 'casey@example.test', crypt('local-test-pass', gen_salt('bf')), now(), '{"provider":"email","providers":["email"]}', '{"display_name":"Casey"}', now(), now(), '', '', '', '');

insert into auth.identities (provider_id, user_id, identity_data, provider, last_sign_in_at, created_at, updated_at)
values
  ('11111111-1111-4111-8111-111111111111', '11111111-1111-4111-8111-111111111111', '{"sub":"11111111-1111-4111-8111-111111111111","email":"seth@example.test","email_verified":true}', 'email', now(), now(), now()),
  ('22222222-2222-4222-8222-222222222222', '22222222-2222-4222-8222-222222222222', '{"sub":"22222222-2222-4222-8222-222222222222","email":"taylor@example.test","email_verified":true}', 'email', now(), now(), now()),
  ('33333333-3333-4333-8333-333333333333', '33333333-3333-4333-8333-333333333333', '{"sub":"33333333-3333-4333-8333-333333333333","email":"casey@example.test","email_verified":true}', 'email', now(), now(), now());

insert into public.households (id, name, time_zone, dinner_note, dinner_on, created_by, setup_completed_at)
values
  ('aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa', 'Taylor Family', 'America/Chicago', 'Tacos', current_date, '11111111-1111-4111-8111-111111111111', now()),
  ('bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb', 'Other Household', 'America/Chicago', null, null, '33333333-3333-4333-8333-333333333333', now());

insert into public.members (id, household_id, user_id, role, display_name, color_key, birthdate, notes, sort_order) values
  ('a1111111-1111-4111-8111-111111111111', 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa', '11111111-1111-4111-8111-111111111111', 'adult', 'Seth', 'seth', '1990-04-12', 'Dad.', 0),
  ('a2222222-2222-4222-8222-222222222222', 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa', '22222222-2222-4222-8222-222222222222', 'adult', 'Taylor', 'taylor', '1991-08-03', 'Mom.', 1),
  ('a3333333-3333-4333-8333-333333333333', 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa', null, 'child', 'Zayn', 'zayn', '2014-02-02', 'Loves soccer.', 2),
  ('a4444444-4444-4444-8444-444444444444', 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa', null, 'child', 'Judah', 'judah', '2016-06-16', 'Practice on Tuesdays.', 3),
  ('a5555555-5555-4555-8555-555555555555', 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa', null, 'child', 'Maizy', 'maizy', '2018-11-09', null, 4),
  ('a6666666-6666-4666-8666-666666666666', 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa', null, 'child', 'McLaren', 'mclaren', '2023-01-20', null, 5),
  ('b1111111-1111-4111-8111-111111111111', 'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb', '33333333-3333-4333-8333-333333333333', 'adult', 'Casey', 'seth', null, 'Isolation fixture.', 0);

insert into public.member_preferences (member_id, household_id) values
  ('a1111111-1111-4111-8111-111111111111', 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa'),
  ('a2222222-2222-4222-8222-222222222222', 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa'),
  ('b1111111-1111-4111-8111-111111111111', 'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb');

-- Soon event so Home can rank "within 3 hours" any day the seed runs.
insert into public.events (id, household_id, title, location, category, all_day, starts_at, ends_at, time_zone, visibility, owner_member_id)
values (
  'e1111111-1111-4111-8111-111111111111',
  'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa',
  'Practice',
  'Field',
  'sports',
  false,
  now() + interval '90 minutes',
  now() + interval '150 minutes',
  'America/Chicago',
  'household',
  'a1111111-1111-4111-8111-111111111111'
);

insert into public.event_members (event_id, member_id) values
  ('e1111111-1111-4111-8111-111111111111', 'a4444444-4444-4444-8444-444444444444');

-- Fixed 5:30 PM Chicago event so another time zone can be checked without shifting the clock.
insert into public.events (id, household_id, title, category, all_day, starts_at, ends_at, time_zone, rrule, visibility, owner_member_id)
values (
  'e2222222-2222-4222-8222-222222222222',
  'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa',
  'Piano',
  'school',
  false,
  (current_date::timestamp + time '17:30') at time zone 'America/Chicago',
  (current_date::timestamp + time '18:15') at time zone 'America/Chicago',
  'America/Chicago',
  null,
  'household',
  'a2222222-2222-4222-8222-222222222222'
);

insert into public.event_members (event_id, member_id) values
  ('e2222222-2222-4222-8222-222222222222', 'a5555555-5555-4555-8555-555555555555');

insert into public.events (id, household_id, title, category, all_day, start_date, end_date, time_zone, visibility, owner_member_id)
values (
  'e3333333-3333-4333-8333-333333333333',
  'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa',
  'Sunday service',
  'church',
  true,
  current_date + ((7 - extract(dow from current_date)::int) % 7),
  current_date + ((7 - extract(dow from current_date)::int) % 7) + 1,
  'America/Chicago',
  'household',
  'a1111111-1111-4111-8111-111111111111'
);

insert into public.tasks (id, household_id, title, category, is_chore, due_date, rrule, recurrence_mode, visibility, owner_member_id)
values (
  '0a111111-1111-4111-8111-111111111111',
  'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa',
  'Take out trash',
  'cleaning',
  true,
  current_date - 1,
  'FREQ=WEEKLY;BYDAY=TU',
  'fixed_schedule',
  'household',
  'a1111111-1111-4111-8111-111111111111'
);

insert into public.task_assignees (task_id, member_id) values
  ('0a111111-1111-4111-8111-111111111111', 'a4444444-4444-4444-8444-444444444444');

insert into public.tasks (id, household_id, parent_task_id, title, visibility, owner_member_id)
values (
  '0a222222-2222-4222-8222-222222222222',
  'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa',
  '0a111111-1111-4111-8111-111111111111',
  'Rinse the bin',
  'household',
  'a1111111-1111-4111-8111-111111111111'
);

insert into public.tasks (id, household_id, title, visibility, owner_member_id, due_date)
values (
  '0a333333-3333-4333-8333-333333333333',
  'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa',
  'Plan a surprise',
  'private',
  'a1111111-1111-4111-8111-111111111111',
  current_date + 2
);

insert into public.lists (id, household_id, name, kind, store_name, visibility, owner_member_id)
values
  ('11111111-aaaa-4aaa-8aaa-111111111111', 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa', 'Walmart', 'shopping', 'Walmart', 'household', 'a2222222-2222-4222-8222-222222222222'),
  ('22222222-bbbb-4bbb-8bbb-222222222222', 'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb', 'Casey list', 'shopping', null, 'household', 'b1111111-1111-4111-8111-111111111111');

insert into public.list_items (id, list_id, household_id, name, quantity, aisle, added_by, checked_at, checked_by) values
  ('11111111-bbbb-4bbb-8bbb-111111111111', '11111111-aaaa-4aaa-8aaa-111111111111', 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa', 'Milk', 1, 'Dairy', 'a2222222-2222-4222-8222-222222222222', null, null),
  ('11111111-cccc-4ccc-8ccc-111111111111', '11111111-aaaa-4aaa-8aaa-111111111111', 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa', 'Bread', 1, 'Bakery', 'a2222222-2222-4222-8222-222222222222', now() - interval '1 day', 'a1111111-1111-4111-8111-111111111111'),
  ('22222222-cccc-4ccc-8ccc-222222222222', '22222222-bbbb-4bbb-8bbb-222222222222', 'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb', 'Secret cereal', 1, 'Breakfast', 'b1111111-1111-4111-8111-111111111111', null, null);

insert into public.item_catalog (household_id, name_key, display_name, aisle, purchase_count, last_purchased_at) values
  ('aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa', 'milk', 'Milk', 'Dairy', 4, now() - interval '7 days'),
  ('aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa', 'eggs', 'Eggs', 'Dairy', 3, now() - interval '10 days'),
  ('aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa', 'bananas', 'Bananas', 'Produce', 2, now() - interval '14 days');

insert into public.accounts (id, household_id, name, kind, balance_cents, is_cashflow, visibility, owner_member_id) values
  ('c1111111-1111-4111-8111-111111111111', 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa', 'Checking', 'checking', 184000, true, 'household', 'a1111111-1111-4111-8111-111111111111'),
  ('c2222222-2222-4222-8222-222222222222', 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa', 'Savings', 'savings', 50000, false, 'household', 'a1111111-1111-4111-8111-111111111111');

insert into public.budget_categories (id, household_id, name, grp) values
  ('d1111111-1111-4111-8111-111111111111', 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa', 'Groceries', 'essential'),
  ('d2222222-2222-4222-8222-222222222222', 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa', 'Giving', 'giving'),
  ('d3333333-3333-4333-8333-333333333333', 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa', 'Fun', 'lifestyle');

insert into public.budgets (household_id, category_id, period_start, planned_cents) values
  ('aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa', 'd1111111-1111-4111-8111-111111111111', date_trunc('month', current_date)::date, 18000),
  ('aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa', 'd2222222-2222-4222-8222-222222222222', date_trunc('month', current_date)::date, 2000);

-- Giving envelope is already spent, so it does not reduce left-to-spend.
insert into public.transactions (household_id, account_id, occurred_on, amount_cents, payee, category_id, created_by)
values (
  'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa',
  'c1111111-1111-4111-8111-111111111111',
  current_date - 4,
  -2000,
  'Giving',
  'd2222222-2222-4222-8222-222222222222',
  'a1111111-1111-4111-8111-111111111111'
);

insert into public.income_sources (id, household_id, earner_member_id, name, amount_cents, rrule, dtstart, account_id)
values (
  'f1111111-1111-4111-8111-111111111111',
  'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa',
  'a1111111-1111-4111-8111-111111111111',
  'Work',
  220000,
  'FREQ=WEEKLY;INTERVAL=2;BYDAY=FR',
  current_date,
  'c1111111-1111-4111-8111-111111111111'
);

insert into public.paychecks (household_id, income_source_id, expected_date, expected_cents, status) values
  ('aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa', 'f1111111-1111-4111-8111-111111111111', current_date + 5, 220000, 'expected'),
  ('aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa', 'f1111111-1111-4111-8111-111111111111', current_date + 19, 220000, 'expected');

insert into public.bills (id, household_id, name, amount_cents, is_variable, next_due_date, visibility, owner_member_id) values
  ('b1111111-1111-4111-8111-111111111111', 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa', 'Electric', 14600, false, current_date - 3, 'household', 'a1111111-1111-4111-8111-111111111111'),
  ('b2222222-2222-4222-8222-222222222222', 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa', 'Water', 6200, false, current_date + 2, 'household', 'a1111111-1111-4111-8111-111111111111'),
  ('b3333333-3333-4333-8333-333333333333', 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa', 'Phone', 1000, true, current_date + 3, 'household', 'a1111111-1111-4111-8111-111111111111'),
  ('b4444444-4444-4444-8444-444444444444', 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa', 'Rent', 180000, false, current_date + 5, 'household', 'a1111111-1111-4111-8111-111111111111'),
  ('b5555555-5555-4555-8555-555555555555', 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa', 'Insurance', 24700, false, current_date + 12, 'household', 'a1111111-1111-4111-8111-111111111111'),
  ('b6666666-6666-4666-8666-666666666666', 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa', 'Car', 20000, false, current_date + 14, 'household', 'a1111111-1111-4111-8111-111111111111');

insert into public.bill_payments (id, bill_id, household_id, due_date, amount_cents, status) values
  ('0b111111-1111-4111-8111-111111111111', 'b1111111-1111-4111-8111-111111111111', 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa', current_date - 3, 14600, 'unpaid'),
  ('0b222222-2222-4222-8222-222222222222', 'b2222222-2222-4222-8222-222222222222', 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa', current_date + 2, 6200, 'unpaid'),
  ('0b333333-3333-4333-8333-333333333333', 'b3333333-3333-4333-8333-333333333333', 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa', current_date + 3, 1000, 'unpaid'),
  ('0b444444-4444-4444-8444-444444444444', 'b4444444-4444-4444-8444-444444444444', 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa', current_date + 5, 180000, 'unpaid'),
  ('0b555555-5555-4555-8555-555555555555', 'b5555555-5555-4555-8555-555555555555', 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa', current_date + 12, 24700, 'unpaid'),
  ('0b666666-6666-4666-8666-666666666666', 'b6666666-6666-4666-8666-666666666666', 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa', current_date + 14, 20000, 'unpaid');

insert into public.goals (id, household_id, title, kind, target_cents, current_cents, visibility, owner_member_id)
values (
  '91111111-1111-4111-8111-111111111111',
  'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa',
  'Emergency fund',
  'financial',
  100000,
  25000,
  'household',
  'a1111111-1111-4111-8111-111111111111'
);

insert into public.gift_ideas (household_id, recipient_member_id, title, price_cents, visibility, owner_member_id)
values (
  'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa',
  'a2222222-2222-4222-8222-222222222222',
  'Sketchbook',
  1800,
  'household',
  'a1111111-1111-4111-8111-111111111111'
);

insert into public.inbox_items (household_id, body, created_by)
values (
  'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa',
  'Call the dentist',
  'a2222222-2222-4222-8222-222222222222'
);

insert into public.activity_log (household_id, actor_member_id, verb, entity_type, summary, visibility, owner_member_id)
values (
  'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa',
  'a2222222-2222-4222-8222-222222222222',
  'created',
  'list_item',
  'Taylor added milk to Walmart',
  'household',
  'a2222222-2222-4222-8222-222222222222'
);

insert into storage.objects (bucket_id, name, owner, metadata)
values (
  'household-files',
  'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa/note.txt',
  '11111111-1111-4111-8111-111111111111',
  '{"size": 24, "mimetype": "text/plain"}'::jsonb
);
