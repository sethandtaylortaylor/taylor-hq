-- RLS and invite checks. Synthetic ids from supabase/seed.sql.
\set ON_ERROR_STOP on

-- Household B cannot see household A.
begin;
select set_config('request.jwt.claims', '{"sub":"33333333-3333-4333-8333-333333333333","role":"authenticated"}', true);
select set_config('request.jwt.claim.sub', '33333333-3333-4333-8333-333333333333', true);
set local role authenticated;
do $$
declare
  n int;
  tables text[] := array['events','tasks','lists','list_items','accounts','bills','bill_payments','transactions','goals','gift_ideas','inbox_items','activity_log','attachments','members'];
  t text;
begin
  if auth.uid() <> '33333333-3333-4333-8333-333333333333' then
    raise exception 'jwt was not applied';
  end if;
  foreach t in array tables loop
    execute format('select count(*) from public.%I where household_id = %L', t, 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa') into n;
    if n <> 0 then raise exception 'household B saw % rows in %', n, t; end if;
  end loop;
  select count(*) into n from public.households where id = 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa';
  if n <> 0 then raise exception 'household B saw household A'; end if;
  select count(*) into n from storage.objects where name like 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa/%';
  if n <> 0 then raise exception 'household B read % files', n; end if;
end $$;
rollback;

-- Anonymous visitor sees nothing.
begin;
select set_config('request.jwt.claims', '{"role":"anon"}', true);
select set_config('request.jwt.claim.sub', '', true);
set local role anon;
do $$
declare n int;
begin
  select count(*) into n from public.households;
  if n <> 0 then raise exception 'anon saw households'; end if;
  select count(*) into n from public.members;
  if n <> 0 then raise exception 'anon saw members'; end if;
  select count(*) into n from public.tasks;
  if n <> 0 then raise exception 'anon saw tasks'; end if;
  select count(*) into n from public.lists;
  if n <> 0 then raise exception 'anon saw lists'; end if;
  select count(*) into n from storage.objects;
  if n <> 0 then raise exception 'anon saw files'; end if;
end $$;
rollback;

-- Private task and a gift are hidden from the other adult / the recipient.
begin;
select set_config('request.jwt.claims', '{"sub":"22222222-2222-4222-8222-222222222222","role":"authenticated"}', true);
select set_config('request.jwt.claim.sub', '22222222-2222-4222-8222-222222222222', true);
set local role authenticated;
do $$
declare n int;
begin
  select count(*) into n from public.tasks where title = 'Plan a surprise';
  if n <> 0 then raise exception 'Taylor saw a private task'; end if;
  select count(*) into n from public.gift_ideas where title = 'Sketchbook';
  if n <> 0 then raise exception 'Taylor saw her own gift'; end if;
end $$;
rollback;

begin;
select set_config('request.jwt.claims', '{"sub":"11111111-1111-4111-8111-111111111111","role":"authenticated"}', true);
select set_config('request.jwt.claim.sub', '11111111-1111-4111-8111-111111111111', true);
set local role authenticated;
do $$
declare n int; advanced boolean;
begin
  select count(*) into n from public.tasks where title = 'Plan a surprise';
  if n <> 1 then raise exception 'Seth should see his private task, saw %', n; end if;
  select count(*) into n from public.gift_ideas where title = 'Sketchbook';
  if n <> 1 then raise exception 'Seth should see the gift, saw %', n; end if;
  select count(*) into n from storage.objects where name like 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa/%';
  if n <> 1 then raise exception 'Seth should read the household file, saw %', n; end if;

  advanced := app.complete_task('0a111111-1111-4111-8111-111111111111', current_date - 1, current_date + 6);
  if advanced is not true then raise exception 'first completion failed'; end if;
  advanced := app.complete_task('0a111111-1111-4111-8111-111111111111', current_date - 1, current_date + 13);
  if advanced is not false then raise exception 'double tap advanced the chore'; end if;
  select count(*) into n from public.task_completions where task_id = '0a111111-1111-4111-8111-111111111111';
  if n <> 1 then raise exception 'expected 1 completion, saw %', n; end if;
end $$;
rollback;

-- A child member cannot be given a login.
do $$
begin
  update public.members set user_id = '11111111-1111-4111-8111-111111111111'
   where id = 'a3333333-3333-4333-8333-333333333333';
  raise exception 'child login was allowed';
exception when check_violation then
  null;
end $$;

-- Invite: works once, rejects a second use, an expired token, and the wrong email.
begin;
insert into auth.users (
  instance_id, id, aud, role, email, encrypted_password, email_confirmed_at,
  raw_app_meta_data, raw_user_meta_data, created_at, updated_at,
  confirmation_token, recovery_token, email_change_token_new, email_change
) values (
  '00000000-0000-0000-0000-000000000000', '44444444-4444-4444-8444-444444444444', 'authenticated', 'authenticated',
  'quinn@example.test', crypt('unused', gen_salt('bf')), now(),
  '{"provider":"email","providers":["email"]}', '{}', now(), now(), '', '', '', ''
);
insert into auth.identities (provider_id, user_id, identity_data, provider, created_at, updated_at)
values (
  '44444444-4444-4444-8444-444444444444', '44444444-4444-4444-8444-444444444444',
  '{"sub":"44444444-4444-4444-8444-444444444444","email":"quinn@example.test"}', 'email', now(), now()
);
insert into public.household_invites (household_id, email, token_hash, invited_by)
values (
  'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa',
  'quinn@example.test',
  encode(extensions.digest('invite-token-once', 'sha256'), 'hex'),
  'a1111111-1111-4111-8111-111111111111'
);
insert into public.household_invites (household_id, email, token_hash, invited_by, expires_at)
values (
  'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa',
  'quinn@example.test',
  encode(extensions.digest('invite-token-old', 'sha256'), 'hex'),
  'a1111111-1111-4111-8111-111111111111',
  now() - interval '1 minute'
);
insert into public.household_invites (household_id, email, token_hash, invited_by)
values (
  'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa',
  'someoneelse@example.test',
  encode(extensions.digest('invite-token-wrong', 'sha256'), 'hex'),
  'a1111111-1111-4111-8111-111111111111'
);

select set_config('request.jwt.claims', '{"sub":"44444444-4444-4444-8444-444444444444","role":"authenticated"}', true);
select set_config('request.jwt.claim.sub', '44444444-4444-4444-8444-444444444444', true);
set local role authenticated;

do $$
declare hid uuid;
begin
  hid := app.accept_invite('invite-token-once', 'Quinn');
  if hid <> 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa' then raise exception 'invite did not join household A'; end if;
  begin
    perform app.accept_invite('invite-token-once', 'Quinn');
    raise exception 'invite was reused';
  exception when others then
    if sqlerrm not like '%invalid or expired%' and sqlerrm not like '%already a member%' then
      raise exception 'unexpected reuse error: %', sqlerrm;
    end if;
  end;
  begin
    perform app.accept_invite('invite-token-old', 'Quinn');
    raise exception 'expired invite worked';
  exception when others then
    if sqlerrm not like '%invalid or expired%' then raise exception 'unexpected expiry error: %', sqlerrm; end if;
  end;
  begin
    perform app.accept_invite('invite-token-wrong', 'Quinn');
    raise exception 'wrong email was accepted';
  exception when others then
    if sqlerrm not like '%different email%' then raise exception 'unexpected email error: %', sqlerrm; end if;
  end;
end $$;
rollback;
