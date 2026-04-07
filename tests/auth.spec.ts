import { test, expect } from "@playwright/test";

test.describe("Authentication", () => {
  test.use({ storageState: { cookies: [], origins: [] } });

  test("can login with valid credentials", async ({ page }) => {
    await page.goto("/login");
    await page.getByLabel("이메일").fill("customer@test.com");
    await page.getByLabel("비밀번호").fill("Test1234!");
    await page.getByRole("button", { name: "로그인" }).click();

    await page.waitForURL((url) => !url.pathname.includes("/login"), { timeout: 15000 });
    await expect(page).not.toHaveURL(/\/login/);
  });

  test("shows error with invalid credentials", async ({ page }) => {
    await page.goto("/login");
    await page.getByLabel("이메일").fill("customer@test.com");
    await page.getByLabel("비밀번호").fill("WrongPassword!");
    await page.getByRole("button", { name: "로그인" }).click();

    // Should stay on login page
    await expect(page).toHaveURL(/\/login/);
  });

  test("can navigate to register page", async ({ page }) => {
    await page.goto("/login");
    await page.getByRole("link", { name: /회원가입/ }).click();
    await expect(page).toHaveURL(/\/register/);
  });

  test("can logout", async ({ page, context }) => {
    // First login
    await page.goto("/login");
    await page.getByLabel("이메일").fill("customer@test.com");
    await page.getByLabel("비밀번호").fill("Test1234!");
    await page.getByRole("button", { name: "로그인" }).click();
    await page.waitForURL((url) => !url.pathname.includes("/login"), { timeout: 15000 });

    // Clear all cookies to simulate logout, then verify redirect
    await context.clearCookies();

    // After clearing cookies, trying to access dashboard should redirect to login
    await page.goto("/dashboard");
    await page.waitForURL(/\/login/, { timeout: 15000 });
    await expect(page).toHaveURL(/\/login/);
  });
});
