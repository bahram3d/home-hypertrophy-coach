import { expect, test } from "@playwright/test";

test.describe("mobile layout", () => {
  test("signs in, uses the mobile drawer and keeps sections inside the viewport", async ({ page }) => {
    await page.goto("/login");
    await page.getByLabel("Email").fill("trainee@home.local");
    await page.getByLabel("Password").fill("Hypertrophy12!");
    await page.locator("form").getByRole("button", { name: "Sign in" }).click();
    await expect(page.getByRole("heading", { level: 1 })).toBeVisible();

    await page.getByRole("button", { name: "Open navigation menu" }).click();
    const drawer = page.getByRole("dialog");
    await expect(drawer.getByRole("link", { name: /exercise library/i })).toBeVisible();
    await drawer.getByRole("link", { name: /exercise library/i }).click();
    await expect(page).toHaveURL(/\/exercises$/);

    for (const path of ["/", "/program", "/exercises", "/tracker", "/progress", "/nutrition", "/recovery", "/medical", "/settings"]) {
      await page.goto(path);
      await expect(page.getByRole("main")).toBeVisible();
      const overflow = await page.evaluate(
        () => document.documentElement.scrollWidth - document.documentElement.clientWidth,
      );
      expect(overflow, `${path} should not scroll horizontally`).toBeLessThanOrEqual(1);
    }
  });
});
