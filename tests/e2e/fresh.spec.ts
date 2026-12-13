import { expect, test } from "@playwright/test";
import { signIn } from "./account";

test("a new adult creates a household and children cannot sign in", async ({ page }) => {
  const email = `parent.${Date.now()}@example.test`;
  await signIn(page, email);
  await page.waitForURL(/onboarding/);
  await page.getByLabel("Household name").fill("New Family");
  await page.getByLabel("Your name").fill("Seth");
  await page.getByRole("button", { name: "Create household" }).click();
  await page.waitForURL("http://localhost:3000/");
  await page.goto("/family/profiles");
  await expect(page.getByText("No login")).toHaveCount(4);
  await expect(page.getByRole("heading", { name: "Zayn" })).toBeVisible();
});

test("passkey can be added and used", async ({ page }) => {
  test.setTimeout(90_000);
  const email = `passkey.${Date.now()}@example.test`;
  await signIn(page, email);
  await page.getByLabel("Your name").fill("Taylor");
  await page.getByLabel("Household name").fill("Passkey Family");
  await page.getByRole("button", { name: "Create household" }).click();
  await page.waitForURL(/localhost:3000\/?$/);
  const client = await page.context().newCDPSession(page);
  await client.send("WebAuthn.enable");
  await client.send("WebAuthn.addVirtualAuthenticator", {
    options: {
      protocol: "ctap2",
      transport: "internal",
      hasResidentKey: true,
      hasUserVerification: true,
      isUserVerified: true,
      automaticPresenceSimulation: true,
    },
  });
  await page.goto("/profile");
  await page.getByTestId("passkey-register").click();
  await expect(page.getByText("Passkey saved")).toBeVisible();
  await page.getByRole("button", { name: "Sign out" }).click();
  await page.getByTestId("passkey-signin").click();
  await page.waitForURL("http://localhost:3000/");
});

test("an invite works once", async ({ browser }) => {
  test.setTimeout(120_000);
  const seth = await browser.newContext({ storageState: "tests/e2e/.auth/seth.json" });
  const sethPage = await seth.newPage();
  await sethPage.goto("/profile");
  const email = `guest.${Date.now()}@example.test`;
  await sethPage.getByLabel("Invite email").fill(email);
  await sethPage.getByRole("button", { name: "Invite" }).click();
  const link = sethPage.getByTestId("invite-link");
  await expect(link).toBeVisible();
  const text = await link.innerText();
  const token = text.split("/invite/")[1]?.trim();
  expect(token).toBeTruthy();
  const guest = await browser.newContext();
  const guestPage = await guest.newPage();
  await guestPage.goto(`/invite/${token}`);
  const { signIn } = await import("./account");
  await signIn(guestPage, email);
  if (!guestPage.url().includes("/invite/")) await guestPage.goto(`/invite/${token}`);
  await guestPage.getByLabel("Your name").fill("Riley");
  await guestPage.getByRole("button", { name: "Accept invite" }).click();
  await guestPage.waitForURL("http://localhost:3000/");
  await guestPage.goto(`/invite/${token}`);
  await guestPage.getByRole("button", { name: "Accept invite" }).click();
  await expect(guestPage.getByRole("status")).toContainText(/invalid|expired|already/i);
  await seth.close();
  await guest.close();
});
