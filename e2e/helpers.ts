import { expect, type Page } from "@playwright/test";

const MAILPIT = process.env.MAILPIT_URL ?? "http://127.0.0.1:54324";

export const uid = () => `${Date.now().toString(36)}${Math.random().toString(36).slice(2, 6)}`;
export const PASSWORD = "Correct-Horse-42";

/** Polls the local Mailpit inbox and returns the first link in the newest message to `to`. */
export async function latestEmailLink(to: string): Promise<string> {
  for (let i = 0; i < 30; i++) {
    const res = await fetch(`${MAILPIT}/api/v1/search?query=${encodeURIComponent(`to:${to}`)}`);
    const body = (await res.json()) as { messages?: { ID: string }[] };
    if (body.messages?.length) {
      const msg = (await (await fetch(`${MAILPIT}/api/v1/message/${body.messages[0].ID}`)).json()) as { HTML: string; Text: string };
      const match = (msg.HTML || msg.Text).match(/href="([^"]+)"/) ?? msg.Text.match(/(https?:\/\/\S+)/);
      if (match) return match[1].replace(/&amp;/g, "&");
    }
    await new Promise((r) => setTimeout(r, 1000));
  }
  throw new Error(`No email for ${to}`);
}

/** Signs up through the UI, confirms via the emailed link, and lands signed in. */
export async function signUpAndVerify(page: Page, opts: { name: string; email: string; next?: string }) {
  await page.goto(opts.next ? `/signup?next=${encodeURIComponent(opts.next)}` : "/signup");
  await page.getByLabel("שם מלא").fill(opts.name);
  await page.getByLabel("אימייל").fill(opts.email);
  await page.getByLabel("סיסמה").fill(PASSWORD);
  await page.getByRole("button", { name: "הרשמה" }).click();
  await expect(page.getByText("בדקו את תיבת הדואר")).toBeVisible();
  const link = await latestEmailLink(opts.email);
  await page.goto(link);
}

export async function createAgency(page: Page, name: string, slug: string) {
  await expect(page).toHaveURL(/\/onboarding/);
  await page.getByLabel("שם הסוכנות").fill(name);
  await page.getByLabel("מזהה בכתובת").fill(slug);
  await page.getByRole("button", { name: "יצירת הסוכנות" }).click();
  await expect(page).toHaveURL(new RegExp(`/a/${slug}$`));
}

/** Logs in through the UI and waits until the app has redirected away from /login. */
export async function login(page: Page, email: string) {
  await page.goto("/login");
  await page.getByLabel("אימייל").fill(email);
  await page.getByLabel("סיסמה").fill(PASSWORD);
  await page.getByRole("button", { name: "כניסה" }).click();
  await expect(page).toHaveURL(/\/a\//);
}
