/**
 * Customer Order Flow Tests
 *
 * Runs under the 'chromium' Playwright project which uses
 * tests/.auth/customer.json (customer@test.com is pre-authenticated).
 *
 * Covers:
 *  - Order form page structure and visibility
 *  - Creating a new shipping order via the UI form
 *  - Viewing orders on the progress page
 *  - Navigating into an order detail
 *  - Dashboard stat cards
 */

import { test, expect, request as playwrightRequest } from "@playwright/test";
import {
  getFirstWarehouseId,
  getFirstAddressId,
  createShippingOrder,
  type CreatedOrder,
} from "./helpers";

test.setTimeout(60000);

// ---------------------------------------------------------------------------
// Page structure — no data dependency
// ---------------------------------------------------------------------------
test.describe("Customer Order Flow", () => {
  test("can view and navigate order form", async ({ page }) => {
    await page.goto("/orders/new");
    await expect(page).toHaveURL(/\/orders\/new/, { timeout: 10000 });

    // Page heading — actual UI text is "새 주문 등록"
    await expect(page.getByRole("heading", { name: "새 주문 등록" })).toBeVisible({ timeout: 10000 });

    // Service type cards should be visible (구매대행, 배송대행)
    await expect(page.getByText("배송대행").first()).toBeVisible();
    await expect(page.getByText("구매대행").first()).toBeVisible();
  });

  test("order form has required service type tabs or sections", async ({ page }) => {
    await page.goto("/orders/new");
    await expect(page.getByRole("heading", { name: "새 주문 등록" })).toBeVisible({ timeout: 10000 });

    // Service type checkboxes: "배송대행" and "구매대행"
    await expect(page.getByText("배송대행").first()).toBeVisible();
    await expect(page.getByText("구매대행").first()).toBeVisible();
  });

  // ---------------------------------------------------------------------------
  // Create order via UI form
  // ---------------------------------------------------------------------------
  test("can create a shipping order via the UI form", async ({ page }) => {
    // Pre-fetch warehouse + address so form can be filled programmatically
    const customerApi = await playwrightRequest.newContext({
      baseURL: "http://localhost:3000",
      storageState: "tests/.auth/customer.json",
    });

    let warehouseId: string;

    try {
      warehouseId = await getFirstWarehouseId(customerApi);
      await getFirstAddressId(customerApi);
    } catch {
      // If no address exists yet, skip the full UI submission test
      test.skip(true, "No address found for customer — seed the DB first.");
      return;
    } finally {
      await customerApi.dispose();
    }

    await page.goto("/orders/new");
    await expect(page.getByRole("heading", { name: "새 주문 등록" })).toBeVisible({ timeout: 10000 });

    // Click "배송대행" checkbox/option first so shipping fields appear
    const shippingCheckbox = page.getByText("배송대행").first();
    if (await shippingCheckbox.isVisible()) {
      await shippingCheckbox.click();
    }

    // Fill tracking number
    const trackingInput = page.getByLabel("운송장 번호");
    if (await trackingInput.isVisible()) {
      await trackingInput.fill("SFTEST" + Date.now().toString().slice(-8));
    }

    // Select shipping method — prefer "항공(AIR)" radio
    const airRadio = page.locator("input[type='radio'][value='AIR']");
    if (await airRadio.count() > 0) {
      await airRadio.first().check();
    }

    // Select warehouse from dropdown
    const warehouseSelect = page.locator("select[name='warehouseId'], [data-testid='warehouse-select']");
    if (await warehouseSelect.count() > 0) {
      await warehouseSelect.first().selectOption(warehouseId);
    }

    // Fill item fields (section 1 minimum)
    const koNameInput = page.getByLabel("상품명(한글)").first();
    if (await koNameInput.count() > 0) {
      await koNameInput.fill("테스트 의류 상품");
    }

    const enNameInput = page.getByLabel("상품명(영문)").first();
    if (await enNameInput.count() > 0) {
      await enNameInput.fill("Test Clothing Item");
    }

    const qtyInput = page.getByLabel("수량").first();
    if (await qtyInput.count() > 0) {
      await qtyInput.fill("1");
    }

    const priceInput = page.getByLabel("단가").first();
    if (await priceInput.count() > 0) {
      await priceInput.fill("100");
    }

    // Submit the form
    const submitButton = page.getByRole("button", { name: /신청|제출|확인|주문/ });
    await submitButton.last().click();

    // After a successful submission the page should navigate away from /orders/new
    // (to a detail page or /progress)
    await page.waitForURL((url) => !url.pathname.includes("/orders/new"), {
      timeout: 20000,
    }).catch(() => {
      // If URL didn't change, check for a success toast/message instead
    });

    // Either URL changed OR a success message is visible
    const successIndicator = page.getByText(/접수 완료|신청 완료|주문이 접수|성공/).first();
    const urlChanged = !(await page.url()).includes("/orders/new");

    expect(
      urlChanged || (await successIndicator.isVisible({ timeout: 5000 }).catch(() => false)),
      "Expected either navigation away from /orders/new or a success message"
    ).toBeTruthy();
  });

  // ---------------------------------------------------------------------------
  // Progress page
  // ---------------------------------------------------------------------------
  test("can view order in progress list", async ({ page }) => {
    await page.goto("/progress");
    await expect(page).toHaveURL(/\/progress/, { timeout: 10000 });
    await expect(page.locator("text=진행상황")).toBeVisible({ timeout: 10000 });

    // Tab bar should have at least 전체 / 배송대행 tabs
    await expect(page.locator("text=전체").first()).toBeVisible();
    await expect(page.locator("text=배송대행").first()).toBeVisible();
  });

  test("progress page shows order list (may be empty)", async ({ page }) => {
    await page.goto("/progress");
    await expect(page.locator("text=진행상황")).toBeVisible({ timeout: 10000 });

    // Wait for SWR to finish loading — stat cards show numbers (전체 주문, 진행 중, etc.)
    // or order rows appear with order numbers like "260225-W-D-XXXX"
    await expect(
      page.getByText("전체 주문").first()
    ).toBeVisible({ timeout: 15000 });
  });

  // ---------------------------------------------------------------------------
  // Order detail navigation
  // ---------------------------------------------------------------------------
  test("can view order detail by clicking on order row", async ({ page }) => {
    // First seed at least one order so we can click into it
    const customerApi = await playwrightRequest.newContext({
      baseURL: "http://localhost:3000",
      storageState: "tests/.auth/customer.json",
    });

    let seededOrder: CreatedOrder | null = null;

    try {
      const warehouseId = await getFirstWarehouseId(customerApi);
      const addressId = await getFirstAddressId(customerApi);
      seededOrder = await createShippingOrder(customerApi, warehouseId, addressId, "DETAIL");
    } catch {
      // No address — skip
      test.skip(true, "Skipping detail test — could not seed order.");
      return;
    } finally {
      await customerApi.dispose();
    }

    await page.goto("/progress");
    await expect(page.locator("text=진행상황")).toBeVisible({ timeout: 10000 });

    // Click the order row
    const orderRow = page.locator(`text=${seededOrder.orderNumber}`).first();
    await expect(orderRow).toBeVisible({ timeout: 15000 });
    await orderRow.click();

    // Should navigate to a detail page
    await page.waitForURL((url) => url.pathname !== "/progress", { timeout: 10000 });

    // Detail page should show the order number
    await expect(page.locator(`text=${seededOrder.orderNumber}`).first()).toBeVisible({
      timeout: 10000,
    });
  });

  // ---------------------------------------------------------------------------
  // Dashboard
  // ---------------------------------------------------------------------------
  test("can view dashboard with stats", async ({ page }) => {
    await page.goto("/dashboard");
    await expect(page).toHaveURL(/\/dashboard/, { timeout: 10000 });
    await expect(page.getByRole("heading", { name: "대시보드" })).toBeVisible({ timeout: 15000 });

    // Dashboard has "최근 주문" and "빠른 메뉴" sections — wait for either
    const dashboardContent = page.locator("text=최근 주문").or(page.locator("text=빠른 메뉴"));
    await expect(dashboardContent.first()).toBeVisible({ timeout: 15000 });
  });

  test("dashboard stat cards contain numeric values", async ({ page }) => {
    await page.goto("/dashboard");
    await expect(page.getByRole("heading", { name: "대시보드" })).toBeVisible({ timeout: 15000 });

    // Wait for the "최근 주문" section to confirm data has loaded past the skeleton state
    await expect(page.locator("text=최근 주문")).toBeVisible({ timeout: 15000 });

    // Look for any numeric text inside heading/large text elements
    const numericValue = page.locator(
      "[class*='text-2xl'], [class*='text-3xl'], [class*='font-bold']"
    ).filter({ hasText: /\d/ });

    await expect(numericValue.first()).toBeVisible({ timeout: 10000 });
  });
});
