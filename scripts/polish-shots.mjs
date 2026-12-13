import { execFileSync } from "node:child_process";
import { mkdirSync } from "node:fs";
import { devices, webkit } from "@playwright/test";

const phase = process.argv[2] === "polish2" ? "polish2" : process.argv[2] === "after" ? "after" : "before";
const dir = phase === "polish2" ? "docs/screenshots/polish2" : `docs/screenshots/polish/${phase}`;
mkdirSync(dir, { recursive: true });

const phone = devices["iPhone 13"];

function ensureUser(email) {
  const sql = `
    with upserted as (
      insert into auth.users (
        instance_id, id, aud, role, email, encrypted_password, email_confirmed_at,
        raw_app_meta_data, raw_user_meta_data, created_at, updated_at,
        confirmation_token, recovery_token, email_change_token_new, email_change
      )
      values (
        '00000000-0000-0000-0000-000000000000', gen_random_uuid(), 'authenticated', 'authenticated',
        '${email}', extensions.crypt('local-test-pass', extensions.gen_salt('bf')), now(),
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
  execFileSync("psql", ["-h", "127.0.0.1", "-p", "54322", "-U", "postgres", "-d", "postgres", "-v", "ON_ERROR_STOP=1", "-c", sql], {
    env: { ...process.env, PGPASSWORD: "postgres" },
    stdio: "pipe",
  });
}

async function fonts(page) {
  return page.evaluate(() => {
    const read = (selector) => {
      const el = document.querySelector(selector);
      if (!el) return null;
      return getComputedStyle(el).fontFamily;
    };
    return { body: read("body"), h1: read("h1"), input: read("input") };
  });
}

async function shoot(page, name) {
  await page.screenshot({ path: `${dir}/${name}.png` });
}

const browser = await webkit.launch();
try {
  for (const scheme of ["light", "dark"]) {
    const context = await browser.newContext({
      viewport: { width: 390, height: 844 },
      deviceScaleFactor: 2,
      isMobile: true,
      hasTouch: true,
      userAgent: phone.userAgent,
      colorScheme: scheme,
    });
    const page = await context.newPage();
    await page.goto("http://localhost:3000/sign-in", { waitUntil: "networkidle" });
    console.log(phase, scheme, "sign-in", JSON.stringify(await fonts(page)));
    await shoot(page, `sign-in-${scheme}`);
    await page.goto("http://localhost:3000/offline", { waitUntil: "networkidle" });
    await shoot(page, `offline-${scheme}`);
    await page.goto("http://localhost:3000/sign-in", { waitUntil: "networkidle" });
    await page.getByLabel("Email").fill("seth@example.test");
    await page.getByLabel("Password").fill("local-test-pass");
    await page.getByRole("button", { name: "Sign in", exact: true }).click();
    await page.waitForURL("http://localhost:3000/");
    await page.getByRole("heading", { level: 1 }).waitFor();
    await page.waitForFunction(() => document.documentElement.dataset.theme === "system");
    await shoot(page, `home-${scheme}`);
    if (phase === "polish2" && scheme === "light") {
      await page.getByRole("button", { name: "Edit" }).click();
      await shoot(page, "home-edit");
      await page.getByRole("button", { name: "Done" }).click();
    }
    await page.goto("http://localhost:3000/today", { waitUntil: "networkidle" });
    await page.getByRole("heading", { level: 1 }).waitFor();
    await shoot(page, `today-${scheme}`);
    if (phase === "polish2" && scheme === "light") {
      const event = page.locator(".row-open").first();
      if (await event.count()) {
        await event.click();
        await page.getByRole("button", { name: "Delete" }).waitFor();
        await shoot(page, "row-actions");
      }
    }
    await page.goto("http://localhost:3000/money", { waitUntil: "networkidle" });
    await page.getByRole("heading", { name: "Money" }).waitFor();
    await shoot(page, `money-${scheme}`);
    await page.goto("http://localhost:3000/family", { waitUntil: "networkidle" });
    await page.getByRole("heading", { name: "Family" }).waitFor();
    await shoot(page, `family-${scheme}`);
    await page.goto("http://localhost:3000/profile", { waitUntil: "networkidle" });
    await page.getByRole("heading", { name: "Profile" }).waitFor();
    await shoot(page, `profile-${scheme}`);
    await page.goto("http://localhost:3000/invite/preview-token", { waitUntil: "networkidle" });
    await shoot(page, `invite-${scheme}`);
    await page.goto("http://localhost:3000/", { waitUntil: "networkidle" });
    await page.getByTestId("quick-add").click();
    await page.locator("#quick-add").waitFor({ state: "visible" });
    await shoot(page, `quick-add-${scheme}`);
    await context.close();
  }

  const email = `polish.${phase}@example.test`;
  ensureUser(email);
  const context = await browser.newContext({
    viewport: { width: 390, height: 844 },
    deviceScaleFactor: 2,
    isMobile: true,
    hasTouch: true,
    userAgent: phone.userAgent,
    colorScheme: "light",
  });
  const page = await context.newPage();
  await page.goto("http://localhost:3000/sign-in", { waitUntil: "networkidle" });
  await page.getByLabel("Email").fill(email);
  await page.getByLabel("Password").fill("local-test-pass");
  await page.getByRole("button", { name: "Sign in", exact: true }).click();
  await page.waitForURL(/\/onboarding/);
  await shoot(page, "onboarding-light");
  await context.close();

  const dark = await browser.newContext({
    viewport: { width: 390, height: 844 },
    deviceScaleFactor: 2,
    isMobile: true,
    hasTouch: true,
    userAgent: phone.userAgent,
    colorScheme: "dark",
  });
  const darkPage = await dark.newPage();
  await darkPage.goto("http://localhost:3000/sign-in", { waitUntil: "networkidle" });
  await darkPage.getByLabel("Email").fill(email);
  await darkPage.getByLabel("Password").fill("local-test-pass");
  await darkPage.getByRole("button", { name: "Sign in", exact: true }).click();
  await darkPage.waitForURL(/\/onboarding/);
  await shoot(darkPage, "onboarding-dark");
  await dark.close();
} finally {
  await browser.close();
}
