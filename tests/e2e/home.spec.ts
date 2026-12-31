import { expect, test } from "@playwright/test";

test("start page shows the study's results in English", async ({ page }) => {
  await page.goto("/");
  await expect(page.locator("main")).toHaveAttribute("lang", "en");
  await expect(
    page.getByRole("heading", {
      name: "How students prompt generative AI in project work",
    }),
  ).toBeVisible();
  // No sign-in of any kind on the public page.
  await expect(page.getByLabel("Deltagarkod")).toHaveCount(0);
  await expect(page.locator('a[href^="/admin"]')).toHaveCount(0);
  await expect(page.locator('a[href^="/login"]')).toHaveCount(0);
});

test("the coding framework is public and in English", async ({ page }) => {
  await page.goto("/framework");
  await expect(page.locator("main")).toHaveAttribute("lang", "en");
  await expect(
    page.getByRole("heading", { level: 1, name: "Coding framework" }),
  ).toBeVisible();
  for (const name of [
    "Passive (P)",
    "Active (A)",
    "Constructive (C)",
    "Sequence codes",
  ]) {
    await expect(page.getByRole("table", { name })).toBeVisible();
  }
  await expect(
    page.getByRole("row", { name: /S1 Reclaiming agency/ }),
  ).toBeVisible();
  await expect(page.locator('a[href^="/admin"]')).toHaveCount(0);
  await page.getByRole("link", { name: "See the study results" }).click();
  await expect(page).toHaveURL(/\/$/);
});

test("student sign-in has its own page in Swedish", async ({ page }) => {
  await page.goto("/login");
  await expect(page.locator("html")).toHaveAttribute("lang", "sv");
  await expect(page.getByRole("heading", { name: "Logga in" })).toBeVisible();
  await expect(page.getByText(/Google/)).toHaveCount(0);
  await expect(page.locator('a[href^="/admin"]')).toHaveCount(0);
});
