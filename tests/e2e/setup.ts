import { execSync } from "child_process";
import { test as setup } from "@playwright/test";
import { mkdirSync } from "fs";
import { signIn } from "./account";

setup("sign in as Seth", async ({ page }) => {
  execSync(
    `PGPASSWORD=postgres psql -h 127.0.0.1 -p 54322 -U postgres -d postgres -c "update public.member_preferences set home_cards = '[]'::jsonb; update public.households set setup_completed_at = coalesce(setup_completed_at, now()), dinner_on = (now() at time zone 'America/Chicago')::date where dinner_note is not null; update public.events set deleted_at = null, starts_at = (((now() at time zone 'America/Chicago')::date + time '17:30') at time zone 'America/Chicago'), ends_at = (((now() at time zone 'America/Chicago')::date + time '18:15') at time zone 'America/Chicago') where title = 'Piano' and household_id = 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa'; update public.events set deleted_at = null, starts_at = now() + interval '2 hours', ends_at = now() + interval '3 hours' where id = 'e1111111-1111-4111-8111-111111111111'; delete from public.event_overrides where is_cancelled; update public.bill_payments set status = 'unpaid', paid_on = null, paid_by = null, transaction_id = null; delete from public.bill_payments where bill_id in (select id from public.bills where name in ('Pond','Fiber')); delete from public.bills where name in ('Pond','Fiber'); delete from public.prayer_requests where body = 'Safe travel';"`,
  );
  mkdirSync("tests/e2e/.auth", { recursive: true });
  await signIn(page, "seth@example.test");
  await page.getByRole("heading", { name: /day|Sunday|Monday|Tuesday|Wednesday|Thursday|Friday|Saturday/ }).waitFor();
  await page.context().storageState({ path: "tests/e2e/.auth/seth.json" });
});
