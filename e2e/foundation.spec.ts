import { expect, test } from "@playwright/test";
import { createAgency, login, signUpAndVerify, uid } from "./helpers";

test.describe.configure({ mode: "serial" });

const run = uid();
const owner = { name: "דנה כהן", email: `owner-${run}@es.test` };
const agent = { name: "Avi Levi", email: `agent-${run}@es.test` };
const outsider = { name: "Other Owner", email: `other-${run}@es.test` };
const slug = `es-${run}`.slice(0, 40);
const otherSlug = `other-${run}`.slice(0, 40);
let inviteLink = "";

test("unauthenticated users are redirected to login (Hebrew, RTL)", async ({ page }) => {
  await page.goto(`/a/${slug}`);
  await expect(page).toHaveURL(/\/login\?next=/);
  await expect(page.locator("html")).toHaveAttribute("dir", "rtl");
  await expect(page.locator("html")).toHaveAttribute("lang", "he");
  await expect(page.getByRole("heading", { name: "כניסה ל-ES TRAVELS" })).toBeVisible();
});

test("login shows a translated error for wrong credentials", async ({ page }) => {
  await page.goto("/login");
  await page.getByLabel("אימייל").fill(`nobody-${run}@es.test`);
  await page.getByLabel("סיסמה").fill("wrong-password-123");
  await page.getByRole("button", { name: "כניסה" }).click();
  await expect(page.getByText("האימייל או הסיסמה שגויים.")).toBeVisible();
});

test("signup validates input on the server", async ({ page }) => {
  await page.goto("/signup");
  await page.getByLabel("שם מלא").fill("A");
  await page.getByLabel("אימייל").fill("not-an-email");
  await page.getByLabel("סיסמה").fill("short");
  await page.getByRole("button", { name: "הרשמה" }).click();
  await expect(page.getByText("כתובת אימייל לא תקינה")).toBeVisible();
  await expect(page.getByText("הסיסמה חייבת להכיל לפחות 10 תווים")).toBeVisible();
});

test("agency onboarding: signup → email verification → create workspace", async ({ page }) => {
  // Styles must actually be generated (Tailwind pipeline guard).
  await page.goto("/login");
  const bg = await page.getByRole("button", { name: "כניסה" }).evaluate((el) => getComputedStyle(el).backgroundColor);
  expect(bg).not.toBe("rgba(0, 0, 0, 0)");
  await signUpAndVerify(page, owner);
  await createAgency(page, "ES TRAVELS בדיקה", slug);
  await expect(page.getByRole("heading", { name: "שלום, דנה" })).toBeVisible();
  await expect(page.getByText("חבר צוות פעיל אחד")).toBeVisible();
  await expect(page.getByRole("navigation", { name: "ניווט ראשי" }).first()).toBeVisible();
});

test("owner updates agency settings (persisted)", async ({ page }) => {
  await login(page, owner.email);
  await page.goto(`/a/${slug}/settings`);
  await page.getByLabel("אימייל ליצירת קשר").fill("bad-email");
  await page.getByRole("button", { name: "שמירה" }).click();
  await expect(page.getByText("כתובת אימייל לא תקינה")).toBeVisible();
  await page.getByLabel("אימייל ליצירת קשר").fill("info@es-travels.test");
  await page.getByLabel("טלפון").fill("+972 3 555 0100");
  await page.getByRole("button", { name: "שמירה" }).click();
  await expect(page.getByText("השינויים נשמרו")).toBeVisible();
  await page.reload();
  await expect(page.getByLabel("אימייל ליצירת קשר")).toHaveValue("info@es-travels.test");
});

test("owner invites an agent", async ({ page }) => {
  await login(page, owner.email);
  await page.goto(`/a/${slug}/team`);
  await page.getByLabel("אימייל של המוזמן/ת").fill(agent.email);
  await page.getByLabel("תפקיד", { exact: true }).selectOption({ label: "סוכן/ת" });
  await page.getByRole("button", { name: "יצירת הזמנה" }).click();
  await expect(page.getByText("ההזמנה נוצרה")).toBeVisible();
  inviteLink = (await page.getByLabel("קישור הזמנה").textContent())!.trim();
  expect(inviteLink).toMatch(/\/invite\/[0-9a-f]{64}$/);
  await page.reload();
  await expect(page.getByText(agent.email)).toBeVisible(); // pending list
});

test("invited agent signs up, accepts and gets agent-level access", async ({ page }) => {
  const invitePath = new URL(inviteLink).pathname;
  await signUpAndVerify(page, { ...agent, next: invitePath });
  await expect(page).toHaveURL(new RegExp(invitePath));
  await page.getByRole("button", { name: "הצטרפות לסוכנות" }).click();
  await expect(page).toHaveURL(new RegExp(`/a/${slug}$`));

  // Agent: no invite form, settings read-only, finance module hidden.
  await page.goto(`/a/${slug}/team`);
  await expect(page.getByText("אין לך הרשאה לנהל את הצוות.")).toBeVisible();
  await page.goto(`/a/${slug}/settings`);
  await expect(page.getByText(/ההגדרות מוצגות לקריאה בלבד/)).toBeVisible();
  await expect(page.getByRole("button", { name: "שמירה" })).toHaveCount(0);
  const nav = page.getByRole("navigation", { name: "ניווט ראשי" }).first();
  await expect(nav.getByRole("link", { name: "תשלומים" })).toHaveCount(0);
  await expect(nav.getByRole("link", { name: "הצעות מחיר" })).toBeVisible();
});

test("a used invitation cannot be accepted again", async ({ page }) => {
  await login(page, agent.email);
  await page.goto(new URL(inviteLink).pathname);
  await page.getByRole("button", { name: "הצטרפות לסוכנות" }).click();
  await expect(page.getByText("ההזמנה אינה תקפה, בוטלה או שפג תוקפה.")).toBeVisible();
});

test("tenant isolation: another agency's owner gets 404", async ({ page }) => {
  await signUpAndVerify(page, outsider);
  await createAgency(page, "Other Agency", otherSlug);
  const res = await page.goto(`/a/${slug}`);
  expect(res?.status()).toBe(404);
  await expect(page.getByText("הדף לא נמצא")).toBeVisible();
  const res2 = await page.goto(`/a/${slug}/team`);
  expect(res2?.status()).toBe(404);
});

test("language switch to English flips direction to LTR and persists", async ({ page }) => {
  await login(page, owner.email);
  await expect(page).toHaveURL(new RegExp(`/a/${slug}$`));
  await page.getByRole("banner").getByRole("button", { name: "שפה" }).click();
  await expect(page.locator("html")).toHaveAttribute("dir", "ltr");
  await expect(page.getByRole("heading", { name: "Hello, דנה" })).toBeVisible();
  await page.reload();
  await expect(page.locator("html")).toHaveAttribute("lang", "en");
  await page.getByRole("banner").getByRole("button", { name: "Language" }).click();
  await expect(page.locator("html")).toHaveAttribute("dir", "rtl");
});

test("planned modules are labeled honestly, not faked", async ({ page }) => {
  await login(page, owner.email);
  await page.goto(`/a/${slug}/quotations`);
  await expect(page.getByRole("heading", { name: "המודול הצעות מחיר עדיין לא נבנה" })).toBeVisible();
  expect((await page.goto(`/a/${slug}/not-a-module`))?.status()).toBe(404);
});

test("permission-gated modules are hidden from agents and not reachable", async ({ page }) => {
  await login(page, agent.email);
  await page.goto(`/a/${slug}/payments`);
  await expect(page.getByText("הדף לא נמצא")).toBeVisible();
});

test("sign out ends the session", async ({ page }) => {
  await login(page, owner.email);
  await page.getByRole("button", { name: "החשבון שלי" }).click();
  await page.getByRole("menuitem", { name: "התנתקות" }).click();
  await expect(page).toHaveURL(/\/login/);
  await page.goto(`/a/${slug}`);
  await expect(page).toHaveURL(/\/login/);
});
