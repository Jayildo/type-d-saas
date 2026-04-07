/**
 * Shared test helpers for Type D E2E tests.
 * Uses Playwright's APIRequestContext so cookies from the page context
 * are automatically forwarded — no manual auth header needed.
 */

import { APIRequestContext, expect } from "@playwright/test";

export interface OrderItem {
  itemId: string;
  normalQty: number;
  defectQty: number;
}

export interface CreatedOrder {
  id: string;
  orderNumber: string;
  status: string;
}

// ---------------------------------------------------------------------------
// Auth helpers
// ---------------------------------------------------------------------------

/**
 * Gets the first warehouse from the API. Requires an authenticated request context.
 */
export async function getFirstWarehouseId(request: APIRequestContext): Promise<string> {
  const res = await request.get("/api/warehouses");
  const body = await res.json();
  expect(res.ok(), `GET /api/warehouses failed: ${JSON.stringify(body)}`).toBeTruthy();
  const warehouses: Array<{ id: string }> = body.data ?? body;
  expect(warehouses.length, "No warehouses found").toBeGreaterThan(0);
  return warehouses[0].id;
}

/**
 * Gets the first address for the authenticated customer.
 */
export async function getFirstAddressId(request: APIRequestContext): Promise<string> {
  const res = await request.get("/api/addresses");
  const body = await res.json();
  expect(res.ok(), `GET /api/addresses failed: ${JSON.stringify(body)}`).toBeTruthy();
  const addresses: Array<{ id: string }> = body.data ?? body;
  expect(addresses.length, "No addresses found — seed the DB first").toBeGreaterThan(0);
  return addresses[0].id;
}

// ---------------------------------------------------------------------------
// Order lifecycle helpers
// ---------------------------------------------------------------------------

/**
 * Creates a shipping order via API and returns the order id + number.
 * Call this with the *customer* request context.
 *
 * Order number format: YYMMDD-WAREHOUSECODE-D-XXXX  (e.g. 260225-W-D-0042)
 */
export async function createShippingOrder(
  request: APIRequestContext,
  warehouseId: string,
  addressId: string,
  trackingSuffix?: string
): Promise<CreatedOrder> {
  const trackingNumber = "TEST" + (trackingSuffix ?? Date.now().toString().slice(-10));

  const res = await request.post("/api/orders", {
    data: {
      trackingNumber,
      shippingMethod: "AIR",
      warehouseId,
      addressId,
      extraInspection: false,
      repackaging: false,
      extraPhotos: false,
      customerNote: "Playwright E2E test order",
      items: [
        {
          productNameKo: "테스트 상품",
          productNameEn: "Test Product",
          category: "의류",
          quantity: 1,
          // unitPrice is in CNY — keep it a reasonable value
          unitPrice: 100,
        },
      ],
    },
  });

  const body = await res.json();
  expect(res.ok(), `POST /api/orders failed: ${JSON.stringify(body)}`).toBeTruthy();
  expect(body.success).toBe(true);

  return {
    id: body.data.id,
    orderNumber: body.data.orderNumber,
    status: body.data.status,
  };
}

/**
 * Marks an order as arrived at the warehouse (REGISTERED → INBOUND_WAITING).
 * Call this with the *warehouse* request context.
 */
export async function markOrderArrived(
  request: APIRequestContext,
  orderId: string
): Promise<void> {
  const res = await request.post(`/api/warehouse/inbound/${orderId}/arrive`);
  const body = await res.json();
  expect(
    res.ok(),
    `POST /api/warehouse/inbound/${orderId}/arrive failed: ${JSON.stringify(body)}`
  ).toBeTruthy();
  expect(body.success).toBe(true);
}

/**
 * Registers an order for inspection (INBOUND_WAITING → INSPECTION_WAITING).
 * Call this with the *warehouse* request context.
 */
export async function sendToInspection(
  request: APIRequestContext,
  orderId: string
): Promise<void> {
  const res = await request.post(`/api/warehouse/inbound/${orderId}/inspect`);
  const body = await res.json();
  expect(
    res.ok(),
    `POST /api/warehouse/inbound/${orderId}/inspect failed: ${JSON.stringify(body)}`
  ).toBeTruthy();
  expect(body.success).toBe(true);
}

/**
 * Completes inspection for an order (→ INSPECTED).
 * Requires the order item IDs. Call this with the *warehouse* request context.
 */
export async function completeInspection(
  request: APIRequestContext,
  orderId: string,
  items: OrderItem[]
): Promise<void> {
  const res = await request.post(`/api/warehouse/inspection/${orderId}/complete`, {
    data: {
      weight: 1.5,
      width: 30,
      height: 20,
      depth: 15,
      items,
    },
  });
  const body = await res.json();
  expect(
    res.ok(),
    `POST /api/warehouse/inspection/${orderId}/complete failed: ${JSON.stringify(body)}`
  ).toBeTruthy();
  expect(body.success).toBe(true);
}

/**
 * Sets the shipping price (INSPECTED → PAYMENT_PENDING).
 * Call this with the *admin* request context.
 */
export async function setOrderPrice(
  request: APIRequestContext,
  orderId: string,
  shippingFee = 15000,
  extraServiceFee = 0
): Promise<void> {
  const res = await request.post(`/api/orders/${orderId}/set-price`, {
    data: { shippingFee, extraServiceFee },
  });
  const body = await res.json();
  expect(
    res.ok(),
    `POST /api/orders/${orderId}/set-price failed: ${JSON.stringify(body)}`
  ).toBeTruthy();
  expect(body.success).toBe(true);
}

/**
 * Notifies admin of payment (customer action — stays in PAYMENT_PENDING).
 * Call this with the *customer* request context.
 */
export async function notifyPayment(
  request: APIRequestContext,
  orderId: string
): Promise<void> {
  const res = await request.post(`/api/orders/${orderId}/notify-payment`);
  const body = await res.json();
  // This endpoint just sends a notification; 200/201 are both acceptable.
  expect(
    res.status() < 500,
    `POST /api/orders/${orderId}/notify-payment failed: ${JSON.stringify(body)}`
  ).toBeTruthy();
}

/**
 * Confirms payment receipt (PAYMENT_PENDING → PAYMENT_COMPLETED).
 * Call this with the *admin* request context.
 */
export async function confirmPayment(
  request: APIRequestContext,
  orderId: string,
  depositorName = "홍길동"
): Promise<void> {
  const res = await request.post(`/api/orders/${orderId}/confirm-payment`, {
    data: { depositorName },
  });
  const body = await res.json();
  expect(
    res.ok(),
    `POST /api/orders/${orderId}/confirm-payment failed: ${JSON.stringify(body)}`
  ).toBeTruthy();
  expect(body.success).toBe(true);
}

/**
 * Starts packing (PAYMENT_COMPLETED → PACKING).
 * Call this with the *warehouse* request context.
 */
export async function startPacking(
  request: APIRequestContext,
  orderId: string
): Promise<void> {
  const res = await request.post(`/api/warehouse/packing/${orderId}/start`);
  const body = await res.json();
  expect(
    res.ok(),
    `POST /api/warehouse/packing/${orderId}/start failed: ${JSON.stringify(body)}`
  ).toBeTruthy();
  expect(body.success).toBe(true);
}

/**
 * Completes packing and ships (PACKING → SHIPPED).
 * Call this with the *warehouse* request context.
 */
export async function completePacking(
  request: APIRequestContext,
  orderId: string
): Promise<void> {
  const res = await request.post(`/api/warehouse/packing/${orderId}/complete`, {
    data: {
      domesticCarrier: "CJ대한통운",
      domesticTrackingNo: "TEST" + Date.now().toString().slice(-10),
    },
  });
  const body = await res.json();
  expect(
    res.ok(),
    `POST /api/warehouse/packing/${orderId}/complete failed: ${JSON.stringify(body)}`
  ).toBeTruthy();
  expect(body.success).toBe(true);
}

/**
 * Fetches the current status of an order via the customer orders API.
 */
export async function getOrderStatus(
  request: APIRequestContext,
  orderId: string
): Promise<string> {
  const res = await request.get(`/api/orders/${orderId}`);
  const body = await res.json();
  expect(res.ok(), `GET /api/orders/${orderId} failed: ${JSON.stringify(body)}`).toBeTruthy();
  return body.data?.status ?? body.status;
}

/**
 * Fetches the order item IDs for a given order.
 * Used to supply item IDs to completeInspection.
 */
export async function getOrderItemIds(
  request: APIRequestContext,
  orderId: string
): Promise<string[]> {
  const res = await request.get(`/api/orders/${orderId}`);
  const body = await res.json();
  expect(res.ok(), `GET /api/orders/${orderId} failed`).toBeTruthy();
  const items: Array<{ id: string }> = body.data?.items ?? [];
  return items.map((i) => i.id);
}
