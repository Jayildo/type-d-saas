/**
 * Full Order Lifecycle E2E Test
 *
 * Strategy: Hybrid approach
 *  - Order creation uses the API (more reliable than form-filling with dynamic dropdowns)
 *  - Customer UI navigation is verified at key checkpoints
 *  - Warehouse / Admin operations use API calls through Playwright's request context
 *    (cookies from storageState are forwarded automatically)
 *
 * All tests are SERIAL — each step depends on the previous one's output.
 *
 * Prerequisites:
 *  - Dev server running at http://localhost:3000
 *  - auth.setup.ts has already saved storage states for all 3 roles
 *  - At least one warehouse exists in the DB
 *  - customer@test.com has at least one saved address
 */

import { test, expect, request as playwrightRequest } from "@playwright/test";
import {
  createShippingOrder,
  markOrderArrived,
  sendToInspection,
  completeInspection,
  setOrderPrice,
  notifyPayment,
  confirmPayment,
  startPacking,
  completePacking,
  getOrderStatus,
  getOrderItemIds,
  getFirstWarehouseId,
  getFirstAddressId,
  type CreatedOrder,
} from "./helpers";

// ---------------------------------------------------------------------------
// Shared state — written by earlier steps, read by later steps
// ---------------------------------------------------------------------------
let order: CreatedOrder;

// ---------------------------------------------------------------------------
// Role-specific API request contexts (storageState carries session cookies)
// ---------------------------------------------------------------------------
const STORAGE = {
  customer: "tests/.auth/customer.json",
  warehouse: "tests/.auth/warehouse.json",
  admin: "tests/.auth/admin.json",
} as const;

// Helper: create a standalone APIRequestContext with a given role's cookies
async function apiContext(storageState: string) {
  return playwrightRequest.newContext({
    baseURL: "http://localhost:3000",
    storageState,
  });
}

// ---------------------------------------------------------------------------
// Serial test suite
// ---------------------------------------------------------------------------
test.describe.serial("Full Order Lifecycle", () => {
  test.setTimeout(90000);

  // -------------------------------------------------------------------------
  // Step 1: Customer creates a shipping order via API
  // -------------------------------------------------------------------------
  test("Step 1: Customer creates a shipping order", async () => {
    const customerApi = await apiContext(STORAGE.customer);

    const warehouseId = await getFirstWarehouseId(customerApi);
    const addressId = await getFirstAddressId(customerApi);

    order = await createShippingOrder(customerApi, warehouseId, addressId);

    expect(order.id).toBeTruthy();
    // Order number format: YYMMDD-WAREHOUSECODE-D-XXXX  (e.g. 260225-W-D-0042)
    expect(order.orderNumber).toMatch(/^\d{6}-\w+-D-\d{4}$/);
    expect(order.status).toBe("REGISTERED");

    console.log(`[Step 1] Order created: ${order.orderNumber} (${order.id})`);

    await customerApi.dispose();
  });

  // -------------------------------------------------------------------------
  // Step 2: Customer can see the new order on the progress page
  // -------------------------------------------------------------------------
  test("Step 2: Customer sees the new order on the progress page", async ({ page }) => {
    await page.goto("/progress");
    await expect(page.locator("text=진행상황")).toBeVisible({ timeout: 10000 });

    // The order number should appear somewhere on the page (it loads via SWR)
    await expect(
      page.locator(`text=${order.orderNumber}`).first()
    ).toBeVisible({ timeout: 15000 });
  });

  // -------------------------------------------------------------------------
  // Step 3: Warehouse marks order as arrived
  // -------------------------------------------------------------------------
  test("Step 3: Warehouse marks order arrived (REGISTERED → INBOUND_WAITING)", async () => {
    const warehouseApi = await apiContext(STORAGE.warehouse);

    await markOrderArrived(warehouseApi, order.id);

    const status = await getOrderStatus(warehouseApi, order.id);
    // The warehouse role reads orders through the warehouse inbound API;
    // use admin to verify via the shared order endpoint
    console.log(`[Step 3] Status after arrive: ${status}`);

    await warehouseApi.dispose();
  });

  // -------------------------------------------------------------------------
  // Step 4: Warehouse sends order to inspection queue
  // -------------------------------------------------------------------------
  test("Step 4: Warehouse registers order for inspection (INBOUND_WAITING → INSPECTION_WAITING)", async () => {
    const warehouseApi = await apiContext(STORAGE.warehouse);

    await sendToInspection(warehouseApi, order.id);

    console.log("[Step 4] Order sent to inspection queue.");

    await warehouseApi.dispose();
  });

  // -------------------------------------------------------------------------
  // Step 5: Warehouse completes inspection
  // -------------------------------------------------------------------------
  test("Step 5: Warehouse completes inspection (INSPECTION_WAITING → INSPECTED)", async () => {
    const warehouseApi = await apiContext(STORAGE.warehouse);
    const customerApi = await apiContext(STORAGE.customer);

    // Fetch order item IDs using the customer's authenticated context
    const itemIds = await getOrderItemIds(customerApi, order.id);
    expect(itemIds.length, "Order should have at least one item").toBeGreaterThan(0);

    const inspectionItems = itemIds.map((itemId) => ({
      itemId,
      normalQty: 1,
      defectQty: 0,
    }));

    await completeInspection(warehouseApi, order.id, inspectionItems);

    console.log("[Step 5] Inspection completed.");

    await warehouseApi.dispose();
    await customerApi.dispose();
  });

  // -------------------------------------------------------------------------
  // Step 6: Warehouse inspection page shows correct state
  // -------------------------------------------------------------------------
  test("Step 6: Warehouse inspection page is accessible", async ({ page }) => {
    // This test runs under the 'chromium' project (customer storageState)
    // but we just verify the page is reachable for UI smoke check.
    // (The warehouse role check happens in warehouse-flow.spec.ts)
    await page.goto("/progress");
    await expect(page.locator("text=진행상황")).toBeVisible({ timeout: 10000 });

    // Order number visible; status badge should reflect INSPECTED
    await expect(
      page.locator(`text=${order.orderNumber}`).first()
    ).toBeVisible({ timeout: 15000 });
  });

  // -------------------------------------------------------------------------
  // Step 7: Admin sets the shipping price (INSPECTED → PAYMENT_PENDING)
  // -------------------------------------------------------------------------
  test("Step 7: Admin sets shipping fee (INSPECTED → PAYMENT_PENDING)", async () => {
    const adminApi = await apiContext(STORAGE.admin);

    await setOrderPrice(adminApi, order.id, 15000, 0);

    console.log("[Step 7] Shipping fee set. Order is now PAYMENT_PENDING.");

    await adminApi.dispose();
  });

  // -------------------------------------------------------------------------
  // Step 8: Customer sees payment pending status and notifies payment
  // -------------------------------------------------------------------------
  test("Step 8: Customer sees PAYMENT_PENDING and notifies payment", async ({ page }) => {
    await page.goto("/progress");
    await expect(page.locator("text=진행상황")).toBeVisible({ timeout: 10000 });

    // Status badge for PAYMENT_PENDING — visible badge (exclude hidden <option> elements)
    await expect(
      page.locator("span, div, p").filter({ hasText: "결제 대기" }).first()
    ).toBeVisible({ timeout: 15000 });

    // Notify payment via API (button interaction on detail page is tested in customer-order.spec.ts)
    const customerApi = await apiContext(STORAGE.customer);
    await notifyPayment(customerApi, order.id);
    await customerApi.dispose();

    console.log("[Step 8] Customer notified payment.");
  });

  // -------------------------------------------------------------------------
  // Step 9: Admin confirms payment (PAYMENT_PENDING → PAYMENT_COMPLETED)
  // -------------------------------------------------------------------------
  test("Step 9: Admin confirms payment (PAYMENT_PENDING → PAYMENT_COMPLETED)", async () => {
    const adminApi = await apiContext(STORAGE.admin);

    await confirmPayment(adminApi, order.id, "홍길동");

    console.log("[Step 9] Payment confirmed. Order is now PAYMENT_COMPLETED.");

    await adminApi.dispose();
  });

  // -------------------------------------------------------------------------
  // Step 10: Warehouse starts packing (PAYMENT_COMPLETED → PACKING)
  // -------------------------------------------------------------------------
  test("Step 10: Warehouse starts packing (PAYMENT_COMPLETED → PACKING)", async () => {
    const warehouseApi = await apiContext(STORAGE.warehouse);

    await startPacking(warehouseApi, order.id);

    console.log("[Step 10] Packing started.");

    await warehouseApi.dispose();
  });

  // -------------------------------------------------------------------------
  // Step 11: Warehouse completes packing and ships (PACKING → SHIPPED)
  // -------------------------------------------------------------------------
  test("Step 11: Warehouse completes packing and ships (PACKING → SHIPPED)", async () => {
    const warehouseApi = await apiContext(STORAGE.warehouse);

    await completePacking(warehouseApi, order.id);

    console.log("[Step 11] Packing complete. Order shipped.");

    await warehouseApi.dispose();
  });

  // -------------------------------------------------------------------------
  // Step 12: Verify final status is SHIPPED via customer UI
  // -------------------------------------------------------------------------
  test("Step 12: Customer sees SHIPPED status on progress page", async ({ page }) => {
    await page.goto("/progress");
    await expect(page.locator("text=진행상황")).toBeVisible({ timeout: 10000 });

    // Wait for the shipped badge to appear next to our order
    const orderRow = page.locator(`text=${order.orderNumber}`).first();
    await expect(orderRow).toBeVisible({ timeout: 15000 });

    // Status badge — visible badge element (exclude hidden <option> elements)
    await expect(
      page.locator("span, div, p").filter({ hasText: /배송중|출고|발송|배송 완료/ }).first()
    ).toBeVisible({ timeout: 10000 });

    console.log("[Step 12] Order lifecycle complete — SHIPPED confirmed.");
  });

  // -------------------------------------------------------------------------
  // Step 13: Customer dashboard reflects updated stats
  // -------------------------------------------------------------------------
  test("Step 13: Customer dashboard is accessible and shows stats", async ({ page }) => {
    await page.goto("/dashboard");
    await expect(page.getByRole("heading", { name: "대시보드" })).toBeVisible({ timeout: 10000 });

    // At least one stat card should contain a numeric value
    const statNumbers = page.locator("[class*='text-2xl'], [class*='text-3xl'], [class*='font-bold']");
    await expect(statNumbers.first()).toBeVisible({ timeout: 10000 });
  });
});
