import { expect, test } from "@playwright/test";
import { createAgency, signUpAndVerify, uid } from "./helpers";

test("mobile: shell works without horizontal scrolling", async ({ page }) => {
  const run = uid();
  await signUpAndVerify(page, { name: "Mobile User", email: `mobile-${run}@es.test` });
  await createAgency(page, "Mobile Agency", `m-${run}`.slice(0, 40));

  const overflow = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
  expect(overflow).toBeLessThanOrEqual(0);

  await page.getByRole("button", { name: "פתיחת תפריט" }).click();
  const drawer = page.getByRole("dialog");
  await expect(drawer.getByRole("link", { name: "ניהול צוות" })).toBeVisible();
  await drawer.getByRole("link", { name: "ניהול צוות" }).click();
  await expect(page).toHaveURL(/\/team$/);
  await expect(page.getByRole("dialog")).toHaveCount(0);
  const overflowTeam = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
  expect(overflowTeam).toBeLessThanOrEqual(0);
});
