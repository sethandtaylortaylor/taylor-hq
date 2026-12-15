import { mkdirSync } from "node:fs";
import { webkit } from "@playwright/test";

const dir = "docs/screenshots/v2";
mkdirSync(dir, { recursive: true });
const browser = await webkit.launch();

async function signedIn(scheme) {
  const context = await browser.newContext({
    viewport: { width: 393, height: 852 },
    deviceScaleFactor: 2,
    isMobile: true,
    hasTouch: true,
    colorScheme: scheme,
  });
  const page = await context.newPage();
  await page.goto("http://localhost:3000/sign-in", { waitUntil: "networkidle" });
  await page.getByLabel("Email").fill("seth@example.test");
  await page.getByLabel("Password").fill("local-test-pass");
  await page.getByRole("button", { name: "Sign in", exact: true }).click();
  await page.waitForURL("http://localhost:3000/");
  return { context, page };
}

async function shot(page, name) {
  await page.getByRole("heading", { level: 1 }).waitFor();
  await page.screenshot({ path: `${dir}/${name}.png` });
}

try {
  for (const scheme of ["light", "dark"]) {
    const { context, page } = await signedIn(scheme);
    for (const step of ["family", "pay", "bills", "rhythm", "chores", "list"]) {
      await page.goto(`http://localhost:3000/setup?step=${step}`, { waitUntil: "networkidle" });
      await shot(page, `setup-${step}-${scheme}`);
    }
    await page.goto("http://localhost:3000/?empty=1", { waitUntil: "networkidle" });
    await shot(page, `home-empty-${scheme}`);
    await page.goto("http://localhost:3000/", { waitUntil: "networkidle" });
    await shot(page, `home-${scheme}`);
    await page.goto("http://localhost:3000/today?view=week", { waitUntil: "networkidle" });
    await shot(page, `today-week-${scheme}`);
    await page.goto("http://localhost:3000/money", { waitUntil: "networkidle" });
    await page.getByTestId("balance-current").waitFor();
    await shot(page, `money-register-${scheme}`);
    await page.goto("http://localhost:3000/money?view=bills", { waitUntil: "networkidle" });
    await shot(page, `money-bills-${scheme}`);
    if (scheme === "light") {
      await page.getByRole("button", { name: "+ Add bill" }).click();
      await page.locator(".sheet:popover-open").waitFor();
      await page.screenshot({ path: "docs/screenshots/setup/add-bill-sheet-light.png" });
      await page.screenshot({ path: `${dir}/add-bill-${scheme}.png` });
      await page.keyboard.press("Escape");
    }
    if (scheme === "dark") {
      await page.getByRole("button", { name: "+ Add bill" }).click();
      await page.locator(".sheet:popover-open").waitFor();
      await page.screenshot({ path: "docs/screenshots/setup/add-bill-sheet-dark.png" });
      await page.screenshot({ path: `${dir}/add-bill-${scheme}.png` });
      await page.keyboard.press("Escape");
    }
    await page.goto("http://localhost:3000/money?view=paychecks", { waitUntil: "networkidle" });
    await shot(page, `money-paychecks-${scheme}`);
    await page.goto("http://localhost:3000/money", { waitUntil: "networkidle" });
    await page.getByTestId("forecast").click();
    await page.getByText("Coming up").waitFor();
    await page.screenshot({ path: `${dir}/coming-up-${scheme}.png` });
    await page.keyboard.press("Escape");
    await page.goto("http://localhost:3000/", { waitUntil: "networkidle" });
    await page.getByTestId("quick-add").click();
    await page.getByTestId("add-panel").waitFor();
    await page.screenshot({ path: `${dir}/add-menu-${scheme}.png` });
    await page.keyboard.press("Escape");
    await page.goto("http://localhost:3000/family", { waitUntil: "networkidle" });
    await shot(page, `family-${scheme}`);
    const chores = page.getByText("Chores", { exact: true });
    if (await chores.count()) {
      await chores.first().scrollIntoViewIfNeeded();
      await page.screenshot({ path: `${dir}/chores-${scheme}.png` });
    }
    await page.goto("http://localhost:3000/family", { waitUntil: "networkidle" });
    await page.getByRole("link", { name: /Walmart/ }).click();
    await page.waitForURL(/\/family\/lists\//);
    await shot(page, `grocery-${scheme}`);
    await page.goto("http://localhost:3000/family/meals", { waitUntil: "networkidle" });
    await shot(page, `meals-${scheme}`);
    await page.goto("http://localhost:3000/family/prayer", { waitUntil: "networkidle" });
    await shot(page, `prayer-${scheme}`);
    await page.goto("http://localhost:3000/profile", { waitUntil: "networkidle" });
    await shot(page, `profile-${scheme}`);
    await context.close();
  }
} finally {
  await browser.close();
}
