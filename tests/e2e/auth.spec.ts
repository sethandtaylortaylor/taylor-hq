import { expect, test } from "@playwright/test";
import { TEST_PASSWORD, signIn } from "./account";

test("correct password opens home", async ({ page }) => {
  await signIn(page, "seth@example.test");
  await expect(page).toHaveURL("http://localhost:3000/");
  await expect(page.getByRole("heading", { name: /day|Sunday|Monday|Tuesday|Wednesday|Thursday|Friday|Saturday/ })).toBeVisible();
});

test("a first sign-in with no household opens onboarding", async ({ page }) => {
  const email = `new.${Date.now()}@example.test`;
  await signIn(page, email);
  await expect(page).toHaveURL(/\/onboarding/);
  await expect(page.getByRole("heading", { name: "Your household" })).toBeVisible();
});

test("wrong password shows one message and does not sign in", async ({ page }) => {
  await page.goto("/sign-in");
  await expect(page.getByRole("button", { name: /create account|sign up/i })).toHaveCount(0);
  await expect(page.getByRole("link", { name: /create account|sign up/i })).toHaveCount(0);
  await page.getByLabel("Email").fill("seth@example.test");
  await page.getByLabel("Password").fill("not-the-password");
  await page.getByRole("button", { name: "Sign in", exact: true }).click();
  await expect(page.getByTestId("sign-in-error")).toHaveText("That email or password doesn't match.");
  await page.goto("/");
  await expect(page).toHaveURL(/\/sign-in/);
  await page.goto("/today");
  await expect(page).toHaveURL(/\/sign-in/);
  await page.goto("/money");
  await expect(page).toHaveURL(/\/sign-in/);
});

test("five failures disable sign-in for a growing delay", async ({ page }) => {
  await page.goto("/sign-in");
  for (let attempt = 0; attempt < 5; attempt += 1) {
    await page.getByLabel("Email").fill("seth@example.test");
    await page.getByLabel("Password").fill(`wrong-password-${attempt}`);
    const posted = page.waitForResponse((response) => response.url().includes("/auth/v1/token") && response.request().method() === "POST");
    await page.getByRole("button", { name: "Sign in", exact: true }).click();
    expect((await posted).ok()).toBeFalsy();
    await expect(page.getByTestId("sign-in-error")).toHaveText("That email or password doesn't match.");
  }
  await expect(page.getByRole("button", { name: "Sign in", exact: true })).toBeDisabled();
  await expect(page.getByText(/Try again in \d+ seconds/)).toBeVisible();
});

test("session stays after reload and a new tab", async ({ page }) => {
  await signIn(page, "seth@example.test");
  await page.reload();
  await expect(page).toHaveURL("http://localhost:3000/");
  const again = await page.context().newPage();
  await again.goto("/");
  await expect(again).toHaveURL("http://localhost:3000/");
  await expect(again.getByRole("heading", { name: /day|Sunday|Monday|Tuesday|Wednesday|Thursday|Friday|Saturday/ })).toBeVisible();
  const cookies = await page.context().cookies();
  const session = cookies.find((cookie) => cookie.name.includes("auth-token"));
  expect(session).toBeTruthy();
  expect(session!.expires).toBeGreaterThan(Date.now() / 1000 + 24 * 60 * 60);
});

test("change password, then only the new one works", async ({ page }) => {
  const email = `reset.${Date.now()}@example.test`;
  const updated = "newer-pass-10";
  await signIn(page, email);
  await page.getByRole("button", { name: "Create household" }).click();
  await page.waitForURL("http://localhost:3000/");
  await page.goto("/profile");
  await page.getByLabel("New password").fill("short");
  await page.getByLabel("Confirm password").fill("short");
  await page.getByRole("button", { name: "Change password" }).click();
  await expect(page.getByTestId("password-status")).toHaveText("Use at least 10 characters.");
  await page.getByLabel("New password").fill(updated);
  await page.getByLabel("Confirm password").fill("newer-pass-99");
  await page.getByRole("button", { name: "Change password" }).click();
  await expect(page.getByTestId("password-status")).toHaveText("Those passwords don't match.");
  await page.getByLabel("New password").fill(updated);
  await page.getByLabel("Confirm password").fill(updated);
  await page.getByRole("button", { name: "Change password" }).click();
  await expect(page.getByTestId("password-status")).toHaveText("Password updated.");
  await page.getByRole("button", { name: "Sign out" }).click();
  await page.waitForURL(/\/sign-in/);
  await page.getByLabel("Email").fill(email);
  await page.getByLabel("Password").fill(TEST_PASSWORD);
  await page.getByRole("button", { name: "Sign in", exact: true }).click();
  await expect(page.getByTestId("sign-in-error")).toHaveText("That email or password doesn't match.");
  await page.getByLabel("Email").fill(email);
  await page.getByLabel("Password").fill(updated);
  await page.getByRole("button", { name: "Sign in", exact: true }).click();
  await page.waitForURL("http://localhost:3000/");
});

test("an old sign-in link does not crash", async ({ page }) => {
  await page.goto("/auth/callback");
  await page.waitForURL(/\/sign-in\?error=/);
  await expect(page.getByText("That link did not work")).toBeVisible();
});
