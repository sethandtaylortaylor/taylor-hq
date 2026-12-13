import { mkdirSync } from "node:fs";
import { devices, webkit } from "@playwright/test";

const dir = "docs/screenshots/setup";
mkdirSync(dir, { recursive: true });
const phone = devices["iPhone 13"];
const browser = await webkit.launch();

async function contextFor(scheme) {
  return browser.newContext({
    viewport: { width: 390, height: 844 },
    deviceScaleFactor: 2,
    isMobile: true,
    hasTouch: true,
    userAgent: phone.userAgent,
    colorScheme: scheme,
  });
}

async function signedIn(scheme) {
  const context = await contextFor(scheme);
  const page = await context.newPage();
  await page.goto("http://localhost:3000/sign-in", { waitUntil: "networkidle" });
  await page.getByLabel("Email").fill("seth@example.test");
  await page.getByLabel("Password").fill("local-test-pass");
  await page.getByRole("button", { name: "Sign in", exact: true }).click();
  await page.waitForURL("http://localhost:3000/");
  return { context, page };
}

try {
  const seed = await signedIn("light");
  await seed.page.goto("http://localhost:3000/money", { waitUntil: "networkidle" });
  const register = seed.page.getByTestId("register");
  if ((await register.getByText("Gas", { exact: true }).count()) === 0) {
    await seed.page.getByRole("button", { name: "+ Deposit" }).click();
    const deposit = seed.page.locator(".sheet:popover-open");
    await deposit.getByLabel("Amount").fill("500");
    await deposit.getByLabel("Description").fill("Paycheck");
    await deposit.getByRole("button", { name: "Save deposit" }).click();
    await seed.page.getByRole("button", { name: "+ Deposit" }).waitFor();
    await seed.page.getByRole("button", { name: "− Payment" }).click();
    const payment = seed.page.locator(".sheet:popover-open");
    await payment.getByLabel("Amount").fill("200");
    await payment.getByLabel("Description").fill("Gas");
    await payment.getByRole("button", { name: "Category" }).click();
    await seed.page.getByRole("option", { name: "Gas" }).click();
    await payment.getByRole("button", { name: "Save payment" }).click();
    await seed.page.getByText("Gas", { exact: true }).first().waitFor();
  }
  await seed.context.close();

  for (const scheme of ["light", "dark"]) {
    const { context, page } = await signedIn(scheme);
    for (const step of ["family", "pay", "bills", "rhythm", "chores", "list"]) {
      await page.goto(`http://localhost:3000/setup?step=${step}`, { waitUntil: "networkidle" });
      await page.getByRole("heading", { level: 1 }).waitFor();
      await page.screenshot({ path: `${dir}/${step}-${scheme}.png` });
    }
    await page.goto("http://localhost:3000/", { waitUntil: "networkidle" });
    await page.getByRole("heading", { level: 1 }).waitFor();
    await page.screenshot({ path: `${dir}/home-${scheme}.png` });
    await page.goto("http://localhost:3000/money", { waitUntil: "networkidle" });
    await page.getByRole("heading", { name: "Money" }).waitFor();
    await page.getByTestId("balance-current").waitFor();
    await page.screenshot({ path: `${dir}/money-${scheme}.png` });
    await page.getByTestId("forecast").scrollIntoViewIfNeeded();
    await page.screenshot({ path: `${dir}/forecast-${scheme}.png` });
    if (scheme === "light") {
      await page.getByTestId("forecast").click();
      await page.getByText("Coming up").waitFor();
      await page.screenshot({ path: `${dir}/coming-up-light.png` });
      await page.keyboard.press("Escape");
    }
    await page.getByRole("button", { name: "+ Deposit" }).click();
    const deposit = page.locator(".sheet:popover-open");
    await deposit.getByLabel("Amount").fill("500");
    await deposit.getByLabel("Description").fill("Paycheck");
    await page.screenshot({ path: `${dir}/deposit-sheet-${scheme}.png` });
    await deposit.getByRole("button", { name: "Category" }).click();
    if (scheme === "light") await page.screenshot({ path: `${dir}/money-entry-sheet-light.png` });
    await page.keyboard.press("Escape");
    await page.keyboard.press("Escape");
    await page.locator(".sheet:popover-open").waitFor({ state: "hidden" }).catch(() => {});
    await page.locator("#register .group").first().scrollIntoViewIfNeeded();
    await page.screenshot({ path: `${dir}/register-${scheme}.png` });
    if (scheme === "light") {
      await page.locator("#paychecks").evaluate((el) => el.scrollIntoView({ block: "start" }));
      await page.screenshot({ path: `${dir}/paychecks-light.png` });
    }
    await page.goto("http://localhost:3000/today", { waitUntil: "networkidle" });
    await page.getByRole("button", { name: "Add an event" }).click();
    await page.screenshot({ path: `${dir}/event-sheet-${scheme}.png` });
    await page.keyboard.press("Escape");
    await page.goto("http://localhost:3000/", { waitUntil: "networkidle" });
    await page.getByTestId("quick-add").click();
    await page.getByLabel("Quick add text").fill("every Tue 5:30 practice @Judah");
    await page.getByTestId("quick-preview").waitFor();
    await page.screenshot({ path: `${dir}/quick-add-${scheme}.png` });
    await context.close();
  }
} finally {
  await browser.close();
}
