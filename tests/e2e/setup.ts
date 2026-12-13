import { execSync } from "child_process";
import { test as setup } from "@playwright/test";
import { mkdirSync } from "fs";
import { signIn } from "./account";

setup("sign in as Seth", async ({ page }) => {
  execSync(
    `PGPASSWORD=postgres psql -h 127.0.0.1 -p 54322 -U postgres -d postgres -c "update public.member_preferences set home_cards = '[]'::jsonb; update public.bill_payments set status = 'unpaid', paid_on = null, paid_by = null where due_date < current_date;"`,
  );
  mkdirSync("tests/e2e/.auth", { recursive: true });
  await signIn(page, "seth@example.test");
  await page.getByRole("heading", { name: /day|Sunday|Monday|Tuesday|Wednesday|Thursday|Friday|Saturday/ }).waitFor();
  await page.context().storageState({ path: "tests/e2e/.auth/seth.json" });
});
