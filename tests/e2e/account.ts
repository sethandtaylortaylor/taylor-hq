import { execFileSync } from "node:child_process";
import type { Page } from "@playwright/test";

export const TEST_PASSWORD = "local-test-pass";

export function ensureUser(email: string, password = TEST_PASSWORD) {
  const normalized = email.toLowerCase();
  if (!/^[a-z0-9.+-]+@example\.test$/.test(normalized)) throw new Error("Refusing a non-test email");
  if (!/^[A-Za-z0-9-]{8,72}$/.test(password)) throw new Error("Refusing an unexpected test password");
  const sql = `
    with upserted as (
      insert into auth.users (
        instance_id, id, aud, role, email, encrypted_password, email_confirmed_at,
        raw_app_meta_data, raw_user_meta_data, created_at, updated_at,
        confirmation_token, recovery_token, email_change_token_new, email_change
      )
      values (
        '00000000-0000-0000-0000-000000000000', gen_random_uuid(), 'authenticated', 'authenticated',
        '${normalized}', extensions.crypt('${password}', extensions.gen_salt('bf')), now(),
        '{"provider":"email","providers":["email"]}', '{}', now(), now(), '', '', '', ''
      )
      on conflict (email) where is_sso_user = false do update
        set encrypted_password = excluded.encrypted_password,
            email_confirmed_at = coalesce(auth.users.email_confirmed_at, now()),
            updated_at = now()
      returning id, email
    )
    insert into auth.identities (provider_id, user_id, identity_data, provider, created_at, updated_at)
    select id::text, id, jsonb_build_object('sub', id::text, 'email', email, 'email_verified', true), 'email', now(), now()
    from upserted
    on conflict (provider_id, provider) do nothing;
  `;
  execFileSync(
    "psql",
    ["-h", "127.0.0.1", "-p", "54322", "-U", "postgres", "-d", "postgres", "-v", "ON_ERROR_STOP=1", "-c", sql],
    { env: { ...process.env, PGPASSWORD: "postgres" }, stdio: "pipe" },
  );
}

export async function signIn(page: Page, email: string, password = TEST_PASSWORD) {
  ensureUser(email, password);
  await page.goto("/sign-in");
  await page.getByLabel("Email").fill(email);
  await page.getByLabel("Password").fill(password);
  await page.getByRole("button", { name: "Sign in", exact: true }).click();
  await page.waitForURL((url) => url.pathname !== "/sign-in" && !url.pathname.startsWith("/auth/"), { timeout: 20_000 });
}
