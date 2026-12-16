import { expect, test } from "@playwright/test";
import AxeBuilder from "@axe-core/playwright";
import { addDaysYmd } from "@/lib/schedule";
import { localDate } from "@/lib/time";

test("home ranks overdue and a soon event above dinner", async ({ page }) => {
  await page.goto("/");
  const cards = page.locator("[data-testid^='card-']");
  const ids = await cards.evaluateAll((nodes) => nodes.map((node) => node.getAttribute("data-testid")));
  expect(ids.indexOf("card-overdue")).toBeGreaterThanOrEqual(0);
  expect(ids.indexOf("card-next_up")).toBeGreaterThanOrEqual(0);
  expect(ids.indexOf("card-overdue")).toBeLessThan(ids.indexOf("card-dinner"));
  expect(ids.indexOf("card-next_up")).toBeLessThan(ids.indexOf("card-dinner"));
  await expect(page.getByTestId("card-overdue")).toContainText("Electric");
});

test("hiding a card persists after refresh", async ({ page }) => {
  await page.goto("/");
  await page.getByRole("button", { name: "Edit" }).click();
  await page.getByRole("button", { name: "Hide Dinner" }).click();
  await expect(page.getByTestId("card-dinner")).toHaveCount(0);
  await page.reload();
  await expect(page.getByTestId("card-dinner")).toHaveCount(0);
  await page.goto("/");
});

test("money shortfall and paying a bill survive refresh", async ({ page }) => {
  await page.goto("/money?view=budget");
  await expect(page.getByTestId("shortfall")).toContainText("−$47");
  await expect(page.getByTestId("left-to-spend").first()).toBeVisible();
  await page.getByRole("link", { name: "Bills" }).click();
  await page.getByRole("button", { name: "Mark Electric paid" }).click();
  await expect(page.locator("#bills .row-open", { hasText: "Electric" })).toContainText(/paid/i);
  await page.goto("/money");
  await expect(page.getByTestId("register").getByText("Electric").first()).toBeVisible();
  await page.goto("/money?view=bills");
  await page.reload();
  await expect(page.getByRole("button", { name: "Mark Electric paid" })).toHaveCount(0);
  await page.goto("/");
  await expect(page.getByTestId("card-overdue")).not.toContainText("Electric");
});

test("quick add parses Tuesday practice for Judah", async ({ page }) => {
  await page.goto("/");
  await page.getByRole("button", { name: "Quick add" }).click();
  await page.getByRole("button",{name:"Type it",exact:true}).click();
  await page.getByLabel("Quick add text").fill("Tue 5:30 practice @Judah");
  await page.getByRole("button", { name: "Add", exact: true }).click();
  await page.waitForURL(/\/today/);
  await page.getByRole("link", { name: "agenda", exact: true }).click();
  await expect(page.locator(".group-row", { hasText: "Practice" }).first()).toBeVisible();
});

test("list syncs between two signed-in sessions", async ({ browser }) => {
  const seth = await browser.newContext({ storageState: "tests/e2e/.auth/seth.json", viewport: { width: 390, height: 844 } });
  const taylor = await browser.newContext({ viewport: { width: 390, height: 844 } });
  const sethPage = await seth.newPage();
  const taylorPage = await taylor.newPage();
  const { signIn } = await import("./account");
  await signIn(taylorPage, "taylor@example.test");
  await sethPage.goto("/family/lists");
  await sethPage.getByRole("link", { name: /Walmart/ }).click();
  await taylorPage.goto("/family/lists");
  await taylorPage.getByRole("link", { name: /Walmart/ }).click();
  await expect(sethPage.locator("html")).toHaveAttribute("data-list-sync", "subscribed", { timeout: 8000 });
  await expect(taylorPage.locator("html")).toHaveAttribute("data-list-sync", "subscribed", { timeout: 8000 });
  const item = `Oat milk ${Date.now().toString().slice(-4)}`;
  await taylorPage.getByLabel("New list item").fill(item);
  const added = taylorPage.waitForResponse(
    (response) => response.url().includes("/rest/v1/list_items") && response.request().method() === "POST",
  );
  await taylorPage.getByRole("button", { name: "Add item" }).click();
  expect((await added).ok()).toBeTruthy();
  await expect(sethPage.getByText(item)).toBeVisible({ timeout: 2000 });
  const checked = sethPage.waitForResponse(
    (response) => response.url().includes("/rest/v1/list_items") && response.request().method() === "PATCH",
  );
  await sethPage.getByRole("button", { name: `Check ${item}` }).click();
  expect((await checked).ok()).toBeTruthy();
  await expect(taylorPage.getByText(new RegExp(`Checked by Seth`)).first()).toBeVisible({ timeout: 2000 });
  await seth.close();
  await taylor.close();
});

test("shopping mode and usually buy", async ({ page }) => {
  await page.goto("/family/lists");
  await page.getByRole("link", { name: /Walmart/ }).click();
  await page.getByRole("link", { name: "Shopping mode" }).click();
  const box = page.getByRole("button", { name: "Check Milk" });
  const size = await box.boundingBox();
  expect(size?.width).toBeGreaterThanOrEqual(44);
  expect(size?.height).toBeGreaterThanOrEqual(44);
  await expect(page.getByText("Added by Taylor").first()).toBeVisible();
  await expect(page.getByRole("button", { name: "Bananas" })).toBeVisible();
});

test("piano stays on the right clock in another time zone", async ({ browser }) => {
  const context = await browser.newContext({
    storageState: "tests/e2e/.auth/seth.json",
    timezoneId: "America/New_York",
    viewport: { width: 390, height: 844 },
  });
  const page = await context.newPage();
  await page.goto("/today");
  await expect(page.getByTestId("piano")).toContainText("6:30");
  await context.close();
});

test("export zip is limited to the signed-in household", async ({ page }) => {
  const response = await page.request.get("/api/export");
  expect(response.ok()).toBeTruthy();
  const text = (await response.body()).toString("utf8");
  expect(text).toContain("household.json");
  expect(text).toContain("calendar.ics");
  expect(text).toContain("bills.csv");
  expect(text).toContain("Plan a surprise");
});

test("manifest and service worker are installable", async ({ page }) => {
  const manifest = await page.request.get("/manifest.webmanifest");
  expect(manifest.ok()).toBeTruthy();
  const body = await manifest.json();
  expect(body.display).toBe("standalone");
  expect(body.name).toBe("Taylor HQ");
  expect(body.icons.some((icon: { sizes: string }) => icon.sizes === "192x192")).toBeTruthy();
  expect(body.icons.some((icon: { sizes: string }) => icon.sizes === "512x512")).toBeTruthy();
  expect((await page.request.get("/sw.js")).ok()).toBeTruthy();
  expect((await page.request.get("/icons/icon-192.png")).ok()).toBeTruthy();
  await page.goto("/");
  await page.waitForFunction(() => navigator.serviceWorker.controller || navigator.serviceWorker.ready);
});

test("offline banner and a failed write rolls back", async ({ page }) => {
  await page.goto("/family/lists");
  await page.getByRole("link", { name: /Walmart/ }).click();
  await page.context().setOffline(true);
  await expect(page.getByTestId("offline-banner")).toBeVisible();
  await page.context().setOffline(false);
  await page.route("**/rest/v1/list_items*", (route) => {
    if (route.request().method() === "POST") return route.abort();
    return route.continue();
  });
  await page.getByLabel("New list item").fill("Unsaved crackers");
  await page.getByRole("button", { name: "Add item" }).click();
  await expect(page.getByTestId("toast")).toContainText("Nothing was changed");
  await expect(page.getByText("Unsaved crackers")).toHaveCount(0);
});

test("no horizontal scroll and axe is clean", async ({ page }) => {
  for (const path of ["/", "/today", "/money", "/family", "/profile"]) {
    await page.goto(path);
    const overflow = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
    expect(overflow).toBeLessThanOrEqual(1);
    const results = await new AxeBuilder({ page }).analyze();
    const serious = results.violations.filter((item) => item.impact === "serious" || item.impact === "critical");
    expect(serious, JSON.stringify(serious, null, 2)).toEqual([]);
  }
});

test("dates are friendly and edit controls stay tucked away", async ({ page }) => {
  for (const path of ["/", "/today", "/money", "/family"]) {
    await page.goto(path);
    const text = await page.locator("main").innerText();
    expect(text, path).not.toMatch(/\d{4}-\d{2}-\d{2}/);
  }
  await page.goto("/");
  await expect(page.getByRole("button", { name: "Hide Dinner" })).toHaveCount(0);
  await expect(page.getByRole("button", { name: "Move Dinner up" })).toHaveCount(0);
  await page.goto("/today");
  await expect(page.getByRole("button", { name: "Delete" })).toHaveCount(0);
  await expect(page.getByText("just this one")).toHaveCount(0);
  await expect(page.getByText("Change this event only")).toHaveCount(0);
  await page.goto("/money");
  await expect(page.getByRole("button", { name: /^Paid$/ })).toHaveCount(0);
  const header = page.getByTestId("month-totals").first();
  await expect(header).toContainText("In ");
  await expect(header).toContainText("Out ");
  const clear = await page.evaluate(() => {
    const dock = document.querySelector(".dock");
    const left = document.querySelector("[data-testid='left-to-spend']")?.closest("article");
    const register = document.querySelector("#register .group-row:last-child");
    if (!dock || !left || !register) return null;
    const dockTop = () => dock.getBoundingClientRect().top;
    left.scrollIntoView({ block: "end" });
    const leftClear = left.getBoundingClientRect().bottom <= dockTop() + 1;
    register.scrollIntoView({ block: "end" });
    const registerClear = register.getBoundingClientRect().bottom <= dockTop() + 1;
    return { leftClear, registerClear };
  });
  expect(clear).not.toBeNull();
  expect(clear!.leftClear).toBe(true);
  expect(clear!.registerClear).toBe(true);
  const overlap = await page.evaluate(() => {
    window.scrollTo(0, document.documentElement.scrollHeight);
    const rows = [...document.querySelectorAll(".group-row")];
    const last = rows.at(-1);
    const bar = document.querySelector(".dock");
    if (!last || !bar) return null;
    return { lastBottom: last.getBoundingClientRect().bottom, barTop: bar.getBoundingClientRect().top };
  });
  expect(overlap).not.toBeNull();
  expect(overlap!.lastBottom).toBeLessThanOrEqual(overlap!.barTop + 1);
});

test("opening a row can delete an event", async ({ page }) => {
  await page.goto("/today");
  const summary = page.locator(".swipe .row-open").first();
  const title = (await summary.locator("strong").innerText()).trim();
  await summary.click();
  await page.getByRole("button", { name: `Delete ${title}` }).click();
  await expect(page.getByRole("button", { name: title, exact: true })).toHaveCount(0);
});

test("marking a bill paid adds a register payment and unchecking removes it", async ({ page }) => {
  await page.goto("/money?view=bills");
  await page.getByRole("button", { name: "Mark Water paid" }).first().click();
  await page.goto("/money");
  const register = page.getByTestId("register");
  await expect(register.getByText("Water").first()).toBeVisible();
  await expect(register.getByText("Bill").first()).toBeVisible();
  await expect(register).toContainText("−$62.00");
  await page.goto("/money?view=bills");
  await page.getByRole("button", { name: "Mark Water unpaid" }).click();
  await page.getByRole("button", { name: "Remove Water" }).click();
  await expect(register.getByText("Water")).toHaveCount(0);
  await expect(page.getByRole("button", { name: "Mark Water paid" }).first()).toBeVisible();
});

test("quick add previews a deposit and a payment", async ({ page }) => {
  await page.goto("/");
  await page.getByTestId("quick-add").click();
  await page.getByRole("button",{name:"Type it",exact:true}).click();
  await page.getByLabel("Quick add text").fill("deposit 200");
  await expect(page.getByTestId("quick-preview")).toContainText("Deposit");
  await expect(page.getByTestId("quick-preview")).toContainText("$200");
  await page.getByLabel("Quick add text").fill("$45 gas");
  await expect(page.getByTestId("quick-preview")).toContainText("Payment");
  await expect(page.getByTestId("quick-preview")).toContainText("Gas");
  await page.getByLabel("Quick add text").fill("Water bill $62 Fri");
  await expect(page.getByTestId("quick-preview")).toContainText("Bill");
  await expect(page.getByTestId("quick-preview")).toContainText("Water");
});

test("adding a bill from the sheet shows it and lowers the forecast", async ({ page }) => {
  await page.goto("/money?view=bills");
  const before = Number(await page.getByTestId("forecast").getAttribute("data-lowest"));
  await page.getByRole("button", { name: "+ Add bill" }).click();
  const sheet = page.locator(".sheet:popover-open");
  await sheet.getByRole("button", { name: "Water", exact: true }).click();
  await sheet.getByLabel("Bill name").fill("Pond");
  await sheet.getByLabel("Bill amount").fill("62");
  await sheet.getByLabel("Next due").fill(addDaysYmd(localDate(new Date(), "America/Chicago"), 2));
  await sheet.getByRole("group", { name: "Repeat" }).getByRole("button", { name: "Monthly" }).click();
  await sheet.getByRole("button", { name: "Save bill" }).click();
  await expect(page.locator("#bills .row-open", { hasText: "Pond" })).toBeVisible();
  const after = Number(await page.getByTestId("forecast").getAttribute("data-lowest"));
  expect(before - after).toBe(6200);
});

test("editing a bill for all future updates the forecast", async ({ page }) => {
  await page.goto("/money?view=bills");
  const added = page.locator("#bills .row-open", { hasText: "Pond" }).last();
  await added.click();
  const sheet = page.locator(".sheet:popover-open");
  const before = Number(await page.getByTestId("forecast").getAttribute("data-lowest"));
  await sheet.getByLabel("Pond amount").fill("70");
  await sheet.getByRole("group", { name: "Pond scope" }).getByRole("button", { name: "All future" }).click();
  await sheet.getByRole("button", { name: "Save Pond" }).click();
  await expect(page.locator("#bills .group-row", { hasText: "Pond" })).toContainText("$70.00");
  const after = Number(await page.getByTestId("forecast").getAttribute("data-lowest"));
  expect(before - after).toBe(800);
});

test("home empty state renders without an error", async ({ page }) => {
  await page.goto("/?empty=1");
  await expect(page.getByRole("heading")).toBeVisible();
  await expect(page.getByText("Today at a glance")).toBeVisible();
  await expect(page.getByRole("link", { name: "Set up Taylor HQ" })).toBeVisible();
});

test("the add menu opens each kind", async ({ page }) => {
  await page.goto("/");
  await page.getByTestId("quick-add").click();
  const menu = page.getByRole("group", { name: "Add menu" });
  for (const name of ["Event", "Bill", "Payment", "Deposit", "Task", "Grocery", "Meal", "Prayer", "Note"]) {
    await expect(menu.getByRole("button", { name, exact: true })).toHaveCount(1);
    await menu.getByRole("button", { name, exact: true }).click();
    await expect(page.getByTestId("add-panel")).toHaveText(name);
    await page.getByLabel("Back to choices").click();
  }
  await expect(page.getByRole("button", { name: "List item" })).toHaveCount(0);
});

test("week view does not repeat an event on the same day", async ({ page }) => {
  await page.goto("/today?view=week");
  const keys = await page.locator("[data-occurrence]").evaluateAll((els) => els.map((el) => el.getAttribute("data-occurrence")));
  expect(new Set(keys).size).toBe(keys.length);
});

test("a meal can add ingredients to the grocery list", async ({ page }) => {
  await page.goto("/family/meals");
  await page.getByLabel("Plan a meal").click();
  const ingredient = `Masa ${Date.now()}`;
  await page.getByLabel("Meal title").fill("Tuesday tacos");
  await page.getByRole("textbox", { name: "Ingredients" }).fill(ingredient);
  await page.getByRole("checkbox", { name: "Add ingredients to the grocery list" }).check();
  await page.getByRole("button", { name: "Save meal" }).click();
  await page.goto("/family/lists");
  await page.getByRole("link", { name: /Walmart/ }).click();
  await expect(page.getByText(ingredient)).toBeVisible();
});

test("a prayer request can be added and marked answered", async ({ page }) => {
  await page.goto("/family/prayer");
  await page.getByLabel("Prayer request").fill("Safe travel");
  await page.getByRole("button", { name: "Add request" }).click();
  const request = page.locator(".group-row", { hasText: "Safe travel" }).first();
  await expect(request).toBeVisible();
  await request.getByRole("button", { name: "Mark answered" }).click();
  await expect(request).toContainText("Answered");
});

test("layouts do not scroll sideways on phone widths", async ({ page }) => {
  for (const width of [375, 393, 430]) {
    await page.setViewportSize({ width, height: 852 });
    for (const path of ["/", "/today", "/money", "/family", "/profile"]) {
      await page.goto(path);
      const overflow = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
      expect(overflow, `${path} at ${width}`).toBeLessThanOrEqual(1);
    }
  }
});

test("screenshots at phone sizes", async ({ browser }) => {
  for (const viewport of [
    { width: 390, height: 844 },
    { width: 430, height: 932 },
  ]) {
    for (const scheme of ["light", "dark"] as const) {
      const context = await browser.newContext({
        storageState: "tests/e2e/.auth/seth.json",
        viewport,
        colorScheme: scheme,
      });
      const page = await context.newPage();
      for (const path of ["/", "/today", "/money", "/family"]) {
        await page.goto(path);
        const overflow = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
        expect(overflow).toBeLessThanOrEqual(1);
        const name = `${path === "/" ? "home" : path.slice(1)}-${viewport.width}-${scheme}.png`;
        await page.screenshot({ path: `test-results/${name}`, fullPage: true });
      }
      await context.close();
    }
  }
});
