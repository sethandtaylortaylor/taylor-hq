-- Local screenshot cleanup only. Do not apply this to production.
-- It hides invite-test adults and extra practice rows created by Playwright
-- so the v2 shots show one of each event.

update public.members set is_active = false
where household_id = 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa'
  and display_name = 'Riley';

update public.events set deleted_at = now()
where household_id = 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa'
  and title = 'Practice'
  and id <> 'e1111111-1111-4111-8111-111111111111';

update public.events set
  deleted_at = null,
  starts_at = ((((now() at time zone 'America/Chicago')::date + 1) + time '16:30') at time zone 'America/Chicago'),
  ends_at = ((((now() at time zone 'America/Chicago')::date + 1) + time '17:30') at time zone 'America/Chicago'),
  location = 'Field',
  rrule = null
where id = 'e1111111-1111-4111-8111-111111111111';

delete from public.transactions
where household_id = 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa'
  and payee = 'Electric'
  and id not in (
    select id from public.transactions
    where household_id = 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa' and payee = 'Electric'
    order by created_at
    limit 1
  );
