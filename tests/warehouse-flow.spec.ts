import { test, expect } from "@playwright/test";

test.describe("Warehouse Flow", () => {
  test("can access inbound page", async ({ page }) => {
    await page.goto("/warehouse/inbound");
    await expect(page.getByRole("heading", { name: "입고 관리" })).toBeVisible({ timeout: 10000 });
  });

  test("can access inspection page", async ({ page }) => {
    await page.goto("/warehouse/inspection");
    await expect(page.getByRole("heading", { name: /검수 대기/ })).toBeVisible({ timeout: 10000 });
  });
});
