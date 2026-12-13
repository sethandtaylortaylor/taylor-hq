export async function latestMagicLink(email: string, since: number): Promise<string> {
  const deadline = Date.now() + 15_000;
  while (Date.now() < deadline) {
    const list = await fetch("http://127.0.0.1:54324/api/v1/messages").then((response) => response.json());
    const messages = (list.messages ?? []) as { ID: string; Created: string; To: { Address: string }[] }[];
    const match = messages.find((message) => {
      const created = Date.parse(message.Created);
      return created >= since - 2000 && message.To?.some((person) => person.Address.toLowerCase() === email.toLowerCase());
    });
    if (match) {
      const full = await fetch(`http://127.0.0.1:54324/api/v1/message/${match.ID}`).then((response) => response.json());
      const text = `${full.Text ?? ""}\n${full.HTML ?? ""}`;
      const url = text.match(/http:\/\/localhost:3000\/auth\/callback\?[^\s"'<>)]+/)?.[0]
        ?? text.match(/https?:\/\/127\.0\.0\.1:54321\/auth\/v1\/verify\?[^\s"'<>)]+/)?.[0];
      if (url) return url.replace(/&amp;/g, "&");
    }
    await new Promise((resolve) => setTimeout(resolve, 400));
  }
  throw new Error(`No magic link for ${email}`);
}

export async function signIn(page: import("@playwright/test").Page, email: string) {
  const since = Date.now();
  await page.goto("/sign-in");
  await page.getByLabel("Email").fill(email);
  await page.getByRole("button", { name: "Email me a link" }).click();
  const status = page.getByRole("status");
  await status.waitFor();
  const note = await status.innerText();
  if (!note.includes("Check your inbox")) throw new Error(note);
  const link = await latestMagicLink(email, since);
  await page.goto(link);
  await page.waitForURL((url) => !url.pathname.startsWith("/auth/") && url.pathname !== "/sign-in", { timeout: 20_000 });
}
