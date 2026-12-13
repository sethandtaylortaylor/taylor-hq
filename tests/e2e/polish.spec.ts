import { expect, test } from "@playwright/test";

const SERIF = /^(times|times new roman|georgia|palatino|cambria|liberation serif|serif|-webkit-standard)$/i;

test("type is a sans face on body, headings, and fields", async ({ page }) => {
  await page.goto("/sign-in");
  for (const selector of ["body", "h1", "input"]) {
    const family = await page.locator(selector).first().evaluate((el) => getComputedStyle(el).fontFamily);
    const primary = family.split(",")[0]?.replace(/["']/g, "").trim() ?? "";
    expect(primary, family).not.toMatch(SERIF);
  }
});

test("service worker is network-first and drops old caches", async ({ page }) => {
  const body = await (await page.request.get("/sw.js")).text();
  expect(body).toContain("caches.delete");
  expect(body).toMatch(/fetch\(request\)/);
  expect(body).not.toContain("taylor-hq-shell-v1");
});

test("320px does not scroll sideways and main controls are 44px", async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 700 });
  for (const path of ["/", "/today", "/money", "/family", "/profile", "/sign-in"]) {
    await page.goto(path);
    const overflow = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
    expect(overflow, path).toBeLessThanOrEqual(1);
  }
  await page.goto("/");
  for (const testId of ["quick-add", "nav-home", "nav-today", "nav-money", "nav-family"]) {
    const box = await page.getByTestId(testId).boundingBox();
    expect(box?.width, testId).toBeGreaterThanOrEqual(44);
    expect(box?.height, testId).toBeGreaterThanOrEqual(44);
  }
  await page.goto("/sign-in");
  const button = await page.getByRole("button", { name: "Sign in", exact: true }).boundingBox();
  const field = await page.getByLabel("Email").boundingBox();
  expect(button?.height).toBeGreaterThanOrEqual(44);
  expect(field?.height).toBeGreaterThanOrEqual(44);
  const ratio = await page.getByRole("heading", { name: "Welcome home" }).evaluate((el) => {
    const style = getComputedStyle(el);
    const buttonStyle = getComputedStyle(document.querySelector("button.primary")!);
    const read = (color: string) => {
      const match = color.match(/rgba?\(([^)]+)\)/);
      if (!match) return 0;
      const [r, g, b] = match[1].split(",").map((part) => Number.parseFloat(part) / 255);
      const lin = (value: number) => (value <= 0.03928 ? value / 12.92 : ((value + 0.055) / 1.055) ** 2.4);
      return 0.2126 * lin(r) + 0.7152 * lin(g) + 0.0722 * lin(b);
    };
    const pair = (fg: string, bg: string) => {
      const lighter = Math.max(read(fg), read(bg));
      const darker = Math.min(read(fg), read(bg));
      return (lighter + 0.05) / (darker + 0.05);
    };
    return {
      title: pair(style.color, "rgb(244, 240, 232)"),
      button: pair(buttonStyle.color, buttonStyle.backgroundColor),
    };
  });
  expect(ratio.title).toBeGreaterThanOrEqual(4.5);
  expect(ratio.button).toBeGreaterThanOrEqual(4.5);
});
