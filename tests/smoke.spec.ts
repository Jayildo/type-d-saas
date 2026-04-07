import { test, expect } from "@playwright/test";

test.describe("Smoke Tests", () => {
  test("public pages return 200", async ({ page }) => {
    const publicPages = ["/login", "/register", "/forgot-password"];

    for (const path of publicPages) {
      const response = await page.goto(path);
      expect(response?.status()).toBe(200);
    }
  });

  test("authenticated pages redirect to login when not authenticated", async ({ browser }) => {
    // Create a fresh context with no storageState so the user is unauthenticated
    const context = await browser.newContext({ storageState: undefined });
    const page = await context.newPage();

    await page.goto("/dashboard");
    await page.waitForURL(/\/login/, { timeout: 15000 });
    await expect(page).toHaveURL(/\/login/);

    await context.close();
  });

  test("customer can access dashboard", async ({ page }) => {
    await page.goto("/dashboard");
    await expect(page).toHaveURL(/\/dashboard/, { timeout: 10000 });
    await expect(page.getByRole("heading", { name: "대시보드" })).toBeVisible({ timeout: 15000 });
  });
});
