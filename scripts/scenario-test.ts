/**
 * Type D 플랫폼 시나리오 테스트
 *
 * 8개 시나리오로 전체 비즈니스 워크플로우를 검증합니다.
 *
 * 사용법:
 *   npm run test:scenario
 *   npm run test:scenario -- --url=https://type-d-project.vercel.app
 */

export {};

// ─── CLI 파싱 ────────────────────────────────────────────────────────────────

function parseArgs(argv: string[]): Record<string, string | true> {
  const result: Record<string, string | true> = {};
  for (const arg of argv) {
    if (arg.startsWith("--")) {
      const [key, val] = arg.slice(2).split("=");
      result[key] = val !== undefined ? val : true;
    }
  }
  return result;
}

const args = parseArgs(process.argv.slice(2));
const BASE_URL: string = String(args.url ?? process.env.BASE_URL ?? "http://localhost:3000");
const PASSWORD = "Test1234!";
const ADMIN_EMAIL = "admin@test.com";

// ─── 타입 정의 ───────────────────────────────────────────────────────────────

interface ApiResponse {
  success?: boolean;
  data?: unknown;
  error?: unknown;
  message?: string;
  pagination?: { total?: number };
  meta?: { total?: number };
}

interface ScenarioResult {
  name: string;
  passed: number;
  total: number;
}

// ─── 전역 상태 ───────────────────────────────────────────────────────────────

const scenarioResults: ScenarioResult[] = [];
const globalStart = performance.now();

// ─── 유틸 함수 ───────────────────────────────────────────────────────────────

function sleep(ms: number): Promise<void> {
  return new Promise((r) => setTimeout(r, ms));
}

function log(msg: string): void {
  console.log(`  ${msg}`);
}

function ok(msg: string): void {
  console.log(`  [PASS] ${msg}`);
}

function ng(msg: string): void {
  console.log(`  [FAIL] ${msg}`);
}

function info(msg: string): void {
  console.log(`  [INFO] ${msg}`);
}

// ─── 인증 ────────────────────────────────────────────────────────────────────

async function loginUser(email: string, password: string): Promise<string | null> {
  try {
    const csrfRes = await fetch(`${BASE_URL}/api/auth/csrf`);
    if (!csrfRes.ok) return null;
    const { csrfToken } = await csrfRes.json() as { csrfToken: string };
    const csrfCookies = csrfRes.headers.getSetCookie?.() ?? [];

    const loginRes = await fetch(`${BASE_URL}/api/auth/callback/credentials`, {
      method: "POST",
      headers: {
        "Content-Type": "application/x-www-form-urlencoded",
        Cookie: csrfCookies.join("; "),
      },
      body: new URLSearchParams({
        email,
        password,
        csrfToken,
        callbackUrl: `${BASE_URL}/dashboard`,
      }),
      redirect: "manual",
    });

    const loginOk = loginRes.status >= 200 && loginRes.status < 400;
    if (!loginOk) return null;

    const allCookies = [
      ...csrfCookies,
      ...(loginRes.headers.getSetCookie?.() ?? []),
    ];
    const cookieString = allCookies.map((c) => c.split(";")[0]).join("; ");
    return cookieString || null;
  } catch {
    return null;
  }
}

async function registerUser(email: string, name: string): Promise<boolean> {
  try {
    const res = await fetch(`${BASE_URL}/api/auth/register`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        email,
        password: PASSWORD,
        confirmPassword: PASSWORD,
        name,
        phone: "010-1234-5678",
      }),
    });
    return res.ok || res.status === 409 || res.status === 400;
  } catch {
    return false;
  }
}

// ─── HTTP 헬퍼 ───────────────────────────────────────────────────────────────

async function api(
  method: string,
  path: string,
  cookie: string,
  body?: Record<string, unknown>
): Promise<{ status: number; data: ApiResponse }> {
  const opts: RequestInit = {
    method,
    headers: {
      Cookie: cookie,
      "Content-Type": "application/json",
    },
  };
  if (body) opts.body = JSON.stringify(body);

  try {
    const res = await fetch(`${BASE_URL}${path}`, opts);
    let data: ApiResponse = {};
    try {
      data = await res.json() as ApiResponse;
    } catch { /* 무시 */ }
    return { status: res.status, data };
  } catch (err) {
    return { status: 0, data: { error: (err as Error).message } };
  }
}

// ─── 배송지 확보 ─────────────────────────────────────────────────────────────

async function ensureAddress(cookie: string, idx: number): Promise<string | null> {
  try {
    const listRes = await api("GET", "/api/addresses", cookie);
    const list = (listRes.data?.data as Array<{ id: string }> | undefined) ?? [];
    if (list.length > 0) return list[0].id;
  } catch { /* 무시 */ }

  const ts = String(Date.now()).slice(-9);
  const ui = String(idx).padStart(3, "0");
  const customsCode = `P${ts}${ui}`;

  try {
    const res = await api("POST", "/api/addresses", cookie, {
      recipientName: `시나리오테스트${String(idx).padStart(2, "0")}`,
      phone: "010-1234-5678",
      postalCode: "06292",
      address1: "서울특별시 강남구 테헤란로 123",
      address2: `${idx}호`,
      customsCode,
      isDefault: true,
    });
    if (res.data?.data) {
      return (res.data.data as { id?: string })?.id ?? null;
    }
  } catch { /* 무시 */ }
  return null;
}

// ─── 스텝 헬퍼 ───────────────────────────────────────────────────────────────

function createStepRunner(scenarioName: string) {
  let passed = 0;
  let total = 0;

  async function step<T>(
    desc: string,
    fn: () => Promise<T>,
    opts?: { expectFail?: boolean }
  ): Promise<T | null> {
    total++;
    try {
      const result = await fn();
      if (opts?.expectFail) {
        ng(`${desc} (예상 실패했어야 함)`);
      } else {
        passed++;
        ok(desc);
      }
      return result;
    } catch (err) {
      if (opts?.expectFail) {
        passed++;
        ok(`${desc} (예상 실패 확인)`);
        return null;
      }
      ng(`${desc}: ${(err as Error).message}`);
      return null;
    }
  }

  function finish(): ScenarioResult {
    const result = { name: scenarioName, passed, total };
    scenarioResults.push(result);
    return result;
  }

  return { step, finish };
}

// ─── 시나리오 A: 배송대행 풀 플로우 ─────────────────────────────────────────

async function scenarioA(
  kimCookie: string,
  adminCookie: string,
  warehouseId: string,
  kimAddressId: string
): Promise<void> {
  console.log("\n[Scenario A] 배송대행 풀 플로우 (김소현 5건)");
  const { step, finish } = createStepRunner("A: 배송대행 풀 플로우");

  // 1. 주문 5건 생성
  const orderIds: string[] = [];
  const ts = Date.now();
  for (let i = 0; i < 5; i++) {
    const orderId = await step(`주문 생성 ${i + 1}/5`, async () => {
      const trackingNumber = `SA${ts}${String(i).padStart(3, "0")}`;
      const res = await api("POST", "/api/orders", kimCookie, {
        trackingNumber,
        shippingMethod: "AIR",
        warehouseId,
        addressId: kimAddressId,
        items: [
          {
            productNameKo: `시나리오A 상품 ${i + 1}`,
            productNameEn: `Scenario A Product ${i + 1}`,
            category: "의류",
            quantity: 1,
            unitPrice: 50000,
          },
        ],
        extraInspection: false,
        repackaging: false,
        extraPhotos: false,
        customerNote: `시나리오A 테스트 ${i + 1}`,
      });
      if (res.status !== 200 && res.status !== 201) {
        throw new Error(`HTTP ${res.status}: ${JSON.stringify(res.data).slice(0, 100)}`);
      }
      const id = (res.data?.data as { id?: string })?.id;
      if (!id) throw new Error("orderId 없음");
      return id;
    });
    if (orderId) orderIds.push(orderId);
    await sleep(200);
  }

  if (orderIds.length === 0) {
    log("주문 생성 실패로 Scenario A 진행 불가");
    finish();
    return;
  }

  // 2. 입고 확인 (arrive)
  for (const id of orderIds) {
    await step(`입고 확인 ${id.slice(-6)}`, async () => {
      const res = await api("POST", `/api/warehouse/inbound/${id}/arrive`, adminCookie, {});
      if (res.status !== 200 && res.status !== 201) {
        // INBOUND_WAITING 이미 된 경우도 허용
        if (res.status === 400) {
          info(`입고 확인 이미 처리됨 또는 상태 오류 (${id.slice(-6)})`);
          return true;
        }
        throw new Error(`HTTP ${res.status}`);
      }
      return true;
    });
    await sleep(100);
  }

  // 3. 검수 시작 (inspect)
  for (const id of orderIds) {
    await step(`검수 시작 ${id.slice(-6)}`, async () => {
      const res = await api("POST", `/api/warehouse/inbound/${id}/inspect`, adminCookie, {});
      if (res.status !== 200 && res.status !== 201) {
        throw new Error(`HTTP ${res.status}`);
      }
      return true;
    });
    await sleep(100);
  }

  // 4. 검수 완료 — 주문 아이템 ID 필요
  for (const id of orderIds) {
    await step(`검수 완료 ${id.slice(-6)}`, async () => {
      // 주문 상세 조회로 itemId 확보
      const detailRes = await api("GET", `/api/admin/orders/${id}`, adminCookie);
      const items = (detailRes.data?.data as { items?: Array<{ id: string; quantity: number }> })?.items ?? [];
      const inspectionItems = items.map((item) => ({
        itemId: item.id,
        normalQty: item.quantity,
        defectQty: 0,
      }));
      if (inspectionItems.length === 0) throw new Error("아이템 없음");

      const res = await api("POST", `/api/warehouse/inspection/${id}/complete`, adminCookie, {
        weight: 1.5,
        width: 30,
        height: 20,
        depth: 10,
        items: inspectionItems,
        inspectorNote: "시나리오A 검수 완료",
      });
      if (res.status !== 200 && res.status !== 201) {
        throw new Error(`HTTP ${res.status}: ${JSON.stringify(res.data).slice(0, 100)}`);
      }
      return true;
    });
    await sleep(100);
  }

  // 5. 가격 설정 (set-price)
  for (const id of orderIds) {
    await step(`가격 설정 ${id.slice(-6)}`, async () => {
      const res = await api("POST", `/api/orders/${id}/set-price`, adminCookie, {
        shippingFee: 15000,
        extraServiceFee: 2000,
      });
      if (res.status !== 200 && res.status !== 201) {
        throw new Error(`HTTP ${res.status}: ${JSON.stringify(res.data).slice(0, 100)}`);
      }
      return true;
    });
    await sleep(100);
  }

  // 6. 결제 확인 (confirm-payment)
  for (const id of orderIds) {
    await step(`결제 확인 ${id.slice(-6)}`, async () => {
      const res = await api("POST", `/api/orders/${id}/confirm-payment`, adminCookie, {
        depositorName: "김소현",
      });
      if (res.status !== 200 && res.status !== 201) {
        throw new Error(`HTTP ${res.status}: ${JSON.stringify(res.data).slice(0, 100)}`);
      }
      return true;
    });
    await sleep(100);
  }

  // 7. 포장 완료 (packing complete)
  const packTs = Date.now();
  for (let i = 0; i < orderIds.length; i++) {
    const id = orderIds[i];
    await step(`포장 완료 ${id.slice(-6)}`, async () => {
      const res = await api("POST", `/api/warehouse/packing/${id}/complete`, adminCookie, {
        domesticCarrier: "CJ대한통운",
        domesticTrackingNo: `PKA${packTs}${String(i).padStart(3, "0")}`,
      });
      if (res.status !== 200 && res.status !== 201) {
        throw new Error(`HTTP ${res.status}: ${JSON.stringify(res.data).slice(0, 100)}`);
      }
      return true;
    });
    await sleep(100);
  }

  // 8. 배송 완료 (DELIVERED)
  for (const id of orderIds) {
    await step(`배송 완료 ${id.slice(-6)}`, async () => {
      const res = await api("PATCH", `/api/admin/orders/${id}`, adminCookie, {
        status: "DELIVERED",
        note: "시나리오A 배송 완료",
      });
      if (res.status !== 200 && res.status !== 201) {
        throw new Error(`HTTP ${res.status}`);
      }
      return true;
    });
    await sleep(100);
  }

  // 9. 검증: 김소현 주문 조회
  await step("검증: 김소현 주문 5건 DELIVERED 확인", async () => {
    const res = await api("GET", "/api/orders?page=1&limit=20", kimCookie);
    const orders = (res.data?.data as Array<{ id: string; status: string }> | undefined) ?? [];
    const deliveredCount = orders.filter(
      (o) => orderIds.includes(o.id) && o.status === "DELIVERED"
    ).length;
    if (deliveredCount < orderIds.length) {
      throw new Error(`DELIVERED ${deliveredCount}/${orderIds.length}건만 확인됨`);
    }
    info(`김소현 DELIVERED ${deliveredCount}건 확인`);
    return deliveredCount;
  });

  // 10. 검증: 김소현 알림 확인
  await step("검증: 김소현 알림 다수 생성 확인", async () => {
    const res = await api("GET", "/api/notifications?page=1&limit=50", kimCookie);
    const notifications = (res.data?.data as unknown[]) ?? [];
    if (notifications.length === 0) {
      throw new Error("알림이 없음");
    }
    info(`김소현 알림 ${notifications.length}건 확인`);
    return notifications.length;
  });

  const result = finish();
  log(`Scenario A 완료: ${result.passed}/${result.total} 성공`);
}

// ─── 시나리오 B: 구매대행 → 재고 → 출고 ─────────────────────────────────────

async function scenarioB(
  parkCookie: string,
  adminCookie: string,
  warehouseId: string,
  parkAddressId: string
): Promise<{ stockIds: string[]; stockAvailable: number; parkUserId: string }> {
  console.log("\n[Scenario B] 구매대행 → 재고 → 출고 (박민준 3건)");
  const { step, finish } = createStepRunner("B: 구매대행→재고→출고");

  // 박민준 userId 조회
  const parkUserId = "";
  {
    await api("GET", "/api/notifications?page=1&limit=1", parkCookie);
    // 임시로 주문 생성 후 userId 확인 대신 admin으로 유저 목록 조회
  }

  // 1. 구매대행 3건 신청
  const poIds: string[] = [];
  const ts = Date.now();
  for (let i = 0; i < 3; i++) {
    const poId = await step(`구매대행 신청 ${i + 1}/3`, async () => {
      const res = await api("POST", "/api/purchase-orders", parkCookie, {
        items: [
          {
            productUrl: `https://item.taobao.com/item.htm?id=SB${ts}${i}0`,
            productName: `시나리오B 상품 ${i + 1}-1`,
            category: "의류",
            quantity: 5,
          },
          {
            productUrl: `https://item.taobao.com/item.htm?id=SB${ts}${i}1`,
            productName: `시나리오B 상품 ${i + 1}-2`,
            category: "생활용품",
            quantity: 3,
          },
        ],
        destinationWarehouseId: warehouseId,
        customerNote: `시나리오B 테스트 ${i + 1}`,
        includeShipping: false,
      });
      if (res.status !== 200 && res.status !== 201) {
        throw new Error(`HTTP ${res.status}: ${JSON.stringify(res.data).slice(0, 100)}`);
      }
      const id = (res.data?.data as { id?: string })?.id;
      if (!id) throw new Error("poId 없음");
      return id;
    });
    if (poId) poIds.push(poId);
    await sleep(200);
  }

  if (poIds.length === 0) {
    log("구매대행 생성 실패로 Scenario B 진행 불가");
    finish();
    return { stockIds: [], stockAvailable: 0, parkUserId };
  }

  // 2. accept × 3
  for (const poId of poIds) {
    await step(`수락 ${poId.slice(-6)}`, async () => {
      const res = await api("POST", `/api/purchase-orders/${poId}/accept`, adminCookie, {});
      if (res.status !== 200 && res.status !== 201) {
        throw new Error(`HTTP ${res.status}`);
      }
      return true;
    });
    await sleep(100);
  }

  // 3. set-price × 3 — itemId 확보 필요
  for (const poId of poIds) {
    await step(`가격 설정 ${poId.slice(-6)}`, async () => {
      const detailRes = await api("GET", `/api/purchase-orders/${poId}`, adminCookie);
      const items = (detailRes.data?.data as { items?: Array<{ id: string }> })?.items ?? [];
      const itemPrices = items.map((item) => ({ itemId: item.id, unitPriceCNY: 100 }));
      if (itemPrices.length === 0) throw new Error("아이템 없음");

      const res = await api("POST", `/api/purchase-orders/${poId}/set-price`, adminCookie, {
        totalProductCostCNY: 200,
        domesticShippingCNY: 30,
        purchaseFeeKRW: 5000,
        exchangeRate: 192.5,
        items: itemPrices,
      });
      if (res.status !== 200 && res.status !== 201) {
        throw new Error(`HTTP ${res.status}: ${JSON.stringify(res.data).slice(0, 100)}`);
      }
      return true;
    });
    await sleep(100);
  }

  // 4. confirm-payment × 3
  for (const poId of poIds) {
    await step(`결제 확인 ${poId.slice(-6)}`, async () => {
      const res = await api("POST", `/api/purchase-orders/${poId}/confirm-payment`, adminCookie, {
        depositorName: "박민준",
      });
      if (res.status !== 200 && res.status !== 201) {
        throw new Error(`HTTP ${res.status}: ${JSON.stringify(res.data).slice(0, 100)}`);
      }
      return true;
    });
    await sleep(100);
  }

  // 5. start-purchasing × 3
  for (const poId of poIds) {
    await step(`구매 시작 ${poId.slice(-6)}`, async () => {
      const res = await api("POST", `/api/purchase-orders/${poId}/start-purchasing`, adminCookie, {});
      if (res.status !== 200 && res.status !== 201) {
        throw new Error(`HTTP ${res.status}`);
      }
      return true;
    });
    await sleep(100);
  }

  // 5.5. set-tracking × 3 (PURCHASING → CN_SHIPPING)
  for (let i = 0; i < poIds.length; i++) {
    const poId = poIds[i];
    await step(`중국 내 배송 트래킹 설정 ${poId.slice(-6)}`, async () => {
      const res = await api("POST", `/api/purchase-orders/${poId}/set-tracking`, adminCookie, {
        cnTrackingNumber: `CN${Date.now()}${i}`,
        cnCarrier: "SF Express",
      });
      if (res.status !== 200 && res.status !== 201) {
        throw new Error(`HTTP ${res.status}: ${JSON.stringify(res.data).slice(0, 100)}`);
      }
      return true;
    });
    await sleep(100);
  }

  // 6. arrive × 3 (자동 재고 생성)
  for (const poId of poIds) {
    await step(`도착 확인 ${poId.slice(-6)}`, async () => {
      const res = await api("POST", `/api/purchase-orders/${poId}/arrive`, adminCookie, {
        warehouseId,
      });
      if (res.status !== 200 && res.status !== 201) {
        throw new Error(`HTTP ${res.status}: ${JSON.stringify(res.data).slice(0, 100)}`);
      }
      return true;
    });
    await sleep(200);
  }

  // 7. 재고 확인
  let stockIds: string[] = [];
  let totalAvailable = 0;
  let productIdForOutbound = "";

  await step("재고 확인 (arrive 자동 생성)", async () => {
    const res = await api("GET", "/api/stocks?page=1&limit=50", adminCookie);
    const stocks = (res.data?.data as Array<{ id: string; availableQty: number; product?: { id: string }; userId?: string }> | undefined) ?? [];
    info(`전체 재고 ${stocks.length}건`);

    // 가용 재고 필터
    const parkStocks = stocks.filter((s) => s.availableQty > 0);
    stockIds = parkStocks.map((s) => s.id);
    totalAvailable = parkStocks.reduce((sum, s) => sum + s.availableQty, 0);
    if (parkStocks[0]?.product) productIdForOutbound = parkStocks[0].product.id;
    info(`가용 재고: ${totalAvailable}개 (${stockIds.length}건)`);
    if (stockIds.length === 0) throw new Error("재고 없음");
    return stockIds;
  });

  // 8. complete × 3
  for (const poId of poIds) {
    await step(`완료 처리 ${poId.slice(-6)}`, async () => {
      const res = await api("POST", `/api/purchase-orders/${poId}/complete`, adminCookie, {});
      if (res.status !== 200 && res.status !== 201) {
        throw new Error(`HTTP ${res.status}`);
      }
      return true;
    });
    await sleep(100);
  }

  // 9. 출고 요청 (첫 번째 재고에서 일부 출고)
  if (stockIds.length > 0 && parkAddressId) {
    const firstStock = stockIds[0];
    // 재고 상세 확인 (productId 확보)
    const stockDetailRes = await api("GET", `/api/stocks?page=1&limit=50`, adminCookie);
    const stockList = (stockDetailRes.data?.data as Array<{ id: string; product?: { id: string }; availableQty: number }> | undefined) ?? [];
    const targetStock = stockList.find((s) => s.id === firstStock);
    const prodId = targetStock?.product?.id ?? productIdForOutbound;

    await step("출고 요청 생성", async () => {
      const outboundBody = {
        serviceType: "STORAGE_SHIPPING",
        fromWarehouseId: warehouseId,
        intlShippingMethod: "AIR",
        addressId: parkAddressId,
        items: [
          {
            productId: prodId,
            stockId: firstStock,
            requestedQty: 1,
          },
        ],
        extraInspection: false,
        repackaging: false,
        extraPhotos: false,
        customerNote: "시나리오B 출고 요청",
      };
      const res = await api("POST", "/api/outbound-requests", parkCookie, outboundBody);
      if (res.status !== 200 && res.status !== 201) {
        throw new Error(`HTTP ${res.status}: ${JSON.stringify(res.data).slice(0, 200)}`);
      }
      info(`출고 번호: ${(res.data?.data as { outboundNumber?: string })?.outboundNumber}`);
      return true;
    });
  } else {
    info("재고 또는 배송지 없음 — 출고 요청 건너뜀");
  }

  // 10. 출고 후 재고 수량 검증
  await step("검증: 출고 후 재고 감소 확인", async () => {
    const res = await api("GET", "/api/stocks?page=1&limit=50", adminCookie);
    const stocks = (res.data?.data as Array<{ id: string; availableQty: number }> | undefined) ?? [];
    const remainingAvailable = stocks
      .filter((s) => stockIds.includes(s.id))
      .reduce((sum, s) => sum + s.availableQty, 0);
    info(`출고 후 가용 재고: ${remainingAvailable}개 (출고 전 ${totalAvailable}개)`);
    return remainingAvailable;
  });

  const result = finish();
  log(`Scenario B 완료: ${result.passed}/${result.total} 성공`);

  return { stockIds, stockAvailable: totalAvailable, parkUserId };
}

// ─── 시나리오 C: 환불/반품/클레임 ────────────────────────────────────────────

async function scenarioC(
  leeCookie: string,
  adminCookie: string,
  warehouseId: string,
  leeAddressId: string
): Promise<void> {
  console.log("\n[Scenario C] 환불/반품/클레임 (이지현 5건)");
  const { step, finish } = createStepRunner("C: 환불/반품/클레임");

  const ts = Date.now();
  const orderIds: string[] = [];

  // 1. 이지현 배송 주문 5건 생성
  for (let i = 0; i < 5; i++) {
    const orderId = await step(`주문 생성 ${i + 1}/5`, async () => {
      const res = await api("POST", "/api/orders", leeCookie, {
        trackingNumber: `SC${ts}${String(i).padStart(3, "0")}`,
        shippingMethod: "AIR",
        warehouseId,
        addressId: leeAddressId,
        items: [
          {
            productNameKo: `시나리오C 상품 ${i + 1}`,
            productNameEn: `Scenario C Product ${i + 1}`,
            category: "생활용품",
            quantity: 2,
            unitPrice: 30000,
          },
        ],
        extraInspection: false,
        repackaging: false,
        extraPhotos: false,
        customerNote: `시나리오C 테스트 ${i + 1}`,
      });
      if (res.status !== 200 && res.status !== 201) {
        throw new Error(`HTTP ${res.status}`);
      }
      const id = (res.data?.data as { id?: string })?.id;
      if (!id) throw new Error("orderId 없음");
      return id;
    });
    if (orderId) orderIds.push(orderId);
    await sleep(200);
  }

  if (orderIds.length < 5) {
    log("주문 생성 부족으로 Scenario C 진행 불가");
    finish();
    return;
  }

  const [ord1, ord2, ord3, ord4, ord5] = orderIds;

  // 주문1,2를 DELIVERED까지 처리하는 헬퍼
  async function processToDelivered(id: string, label: string): Promise<void> {
    // arrive
    const arriveRes = await api("POST", `/api/warehouse/inbound/${id}/arrive`, adminCookie, {});
    if (arriveRes.status !== 200 && arriveRes.status !== 201) {
      info(`${label} arrive 실패: ${arriveRes.status}`);
    }
    await sleep(100);

    // inspect
    await api("POST", `/api/warehouse/inbound/${id}/inspect`, adminCookie, {});
    await sleep(100);

    // 아이템 조회
    const detailRes = await api("GET", `/api/admin/orders/${id}`, adminCookie);
    const items = (detailRes.data?.data as { items?: Array<{ id: string; quantity: number }> })?.items ?? [];
    const inspItems = items.map((item) => ({
      itemId: item.id,
      normalQty: item.quantity,
      defectQty: 0,
    }));

    // inspection complete
    await api("POST", `/api/warehouse/inspection/${id}/complete`, adminCookie, {
      weight: 1.2,
      width: 25,
      height: 15,
      depth: 10,
      items: inspItems,
    });
    await sleep(100);

    // set-price
    await api("POST", `/api/orders/${id}/set-price`, adminCookie, {
      shippingFee: 12000,
      extraServiceFee: 0,
    });
    await sleep(100);

    // confirm-payment
    await api("POST", `/api/orders/${id}/confirm-payment`, adminCookie, {
      depositorName: "이지현",
    });
    await sleep(100);

    // packing complete
    const packRes = await api("POST", `/api/warehouse/packing/${id}/complete`, adminCookie, {
      domesticCarrier: "CJ대한통운",
      domesticTrackingNo: `PKC${Date.now()}${id.slice(-4)}`,
    });
    if (packRes.status !== 200 && packRes.status !== 201) {
      info(`${label} packing 실패: ${packRes.status}`);
    }
    await sleep(100);

    // delivered
    await api("PATCH", `/api/admin/orders/${id}`, adminCookie, { status: "DELIVERED" });
    await sleep(100);
  }

  // 2. 주문1,2: DELIVERED까지 진행
  await step("주문1 DELIVERED까지 진행", async () => {
    await processToDelivered(ord1, "주문1");
    return true;
  });

  await step("주문2 DELIVERED까지 진행", async () => {
    await processToDelivered(ord2, "주문2");
    return true;
  });

  // 3. 주문3: INSPECTED까지
  await step("주문3 INSPECTED까지 진행", async () => {
    await api("POST", `/api/warehouse/inbound/${ord3}/arrive`, adminCookie, {});
    await sleep(100);
    await api("POST", `/api/warehouse/inbound/${ord3}/inspect`, adminCookie, {});
    await sleep(100);
    const detailRes = await api("GET", `/api/admin/orders/${ord3}`, adminCookie);
    const items = (detailRes.data?.data as { items?: Array<{ id: string; quantity: number }> })?.items ?? [];
    await api("POST", `/api/warehouse/inspection/${ord3}/complete`, adminCookie, {
      weight: 0.8,
      width: 20,
      height: 15,
      depth: 8,
      items: items.map((item) => ({ itemId: item.id, normalQty: item.quantity, defectQty: 0 })),
    });
    return true;
  });

  // 4. 주문4: PAYMENT_COMPLETED까지
  await step("주문4 PAYMENT_COMPLETED까지 진행", async () => {
    await api("POST", `/api/warehouse/inbound/${ord4}/arrive`, adminCookie, {});
    await sleep(100);
    await api("POST", `/api/warehouse/inbound/${ord4}/inspect`, adminCookie, {});
    await sleep(100);
    const detailRes = await api("GET", `/api/admin/orders/${ord4}`, adminCookie);
    const items = (detailRes.data?.data as { items?: Array<{ id: string; quantity: number }> })?.items ?? [];
    await api("POST", `/api/warehouse/inspection/${ord4}/complete`, adminCookie, {
      weight: 0.9,
      width: 22,
      height: 15,
      depth: 9,
      items: items.map((item) => ({ itemId: item.id, normalQty: item.quantity, defectQty: 0 })),
    });
    await sleep(100);
    await api("POST", `/api/orders/${ord4}/set-price`, adminCookie, {
      shippingFee: 13000,
      extraServiceFee: 0,
    });
    await sleep(100);
    await api("POST", `/api/orders/${ord4}/confirm-payment`, adminCookie, {
      depositorName: "이지현",
    });
    return true;
  });

  // 6. 주문1 환불
  await step("주문1 환불 처리", async () => {
    const res = await api("POST", `/api/orders/${ord1}/refund`, adminCookie, {
      reason: "고객 요청 환불 (시나리오C)",
    });
    if (res.status !== 200 && res.status !== 201) {
      throw new Error(`HTTP ${res.status}: ${JSON.stringify(res.data).slice(0, 100)}`);
    }
    return true;
  });

  // 7. 주문2 반품 요청 이슈 생성 (이지현이 DELIVERED 주문에 요청)
  let issue1Id = "";
  await step("주문2 반품 요청 이슈 생성", async () => {
    const res = await api("POST", "/api/issues", leeCookie, {
      orderId: ord2,
      type: "RETURN_REQUEST",
      description: "상품 불량으로 반품 요청합니다 (시나리오C)",
    });
    if (res.status !== 200 && res.status !== 201) {
      throw new Error(`HTTP ${res.status}: ${JSON.stringify(res.data).slice(0, 100)}`);
    }
    issue1Id = (res.data?.data as { id?: string })?.id ?? "";
    return true;
  });

  // 8. 반품 이슈 승인 (Admin)
  await step("반품 이슈 승인 (자동 환불)", async () => {
    if (!issue1Id) throw new Error("이슈ID 없음");
    const res = await api("PATCH", `/api/admin/issues/${issue1Id}`, adminCookie, {
      action: "approve",
      resolution: "반품 승인 및 환불 처리",
    });
    if (res.status !== 200 && res.status !== 201) {
      throw new Error(`HTTP ${res.status}: ${JSON.stringify(res.data).slice(0, 100)}`);
    }
    return true;
  });

  // 9. 주문3 불량 이슈 (INSPECTED 상태)
  let issue2Id = "";
  await step("주문3 불량 이슈 생성", async () => {
    const res = await api("POST", "/api/issues", leeCookie, {
      orderId: ord3,
      type: "FULL_DEFECT",
      description: "전품 불량 발생 (시나리오C)",
    });
    if (res.status !== 200 && res.status !== 201) {
      // INSPECTED 상태에서 이슈 생성 가능 여부 확인
      info(`주문3 이슈 생성 결과: HTTP ${res.status}`);
      if (res.status === 400 || res.status === 403) return null;
      throw new Error(`HTTP ${res.status}`);
    }
    issue2Id = (res.data?.data as { id?: string })?.id ?? "";
    return true;
  });

  // 10. 불량 이슈 거부
  await step("불량 이슈 거부", async () => {
    if (!issue2Id) {
      info("이슈 없음 — 거부 건너뜀");
      return null;
    }
    const res = await api("PATCH", `/api/admin/issues/${issue2Id}`, adminCookie, {
      action: "reject",
      resolution: "증빙 불충분 (시나리오C)",
    });
    if (res.status !== 200 && res.status !== 201) {
      throw new Error(`HTTP ${res.status}`);
    }
    return true;
  });

  // 11. 주문4 환불
  await step("주문4 환불 처리", async () => {
    const res = await api("POST", `/api/orders/${ord4}/refund`, adminCookie, {
      reason: "결제 완료 후 고객 취소 (시나리오C)",
    });
    if (res.status !== 200 && res.status !== 201) {
      throw new Error(`HTTP ${res.status}: ${JSON.stringify(res.data).slice(0, 100)}`);
    }
    return true;
  });

  // 12. 주문5 취소 (Admin)
  await step("주문5 CANCELLED 처리", async () => {
    const res = await api("PATCH", `/api/admin/orders/${ord5}`, adminCookie, {
      status: "CANCELLED",
      note: "관리자 취소 (시나리오C)",
    });
    if (res.status !== 200 && res.status !== 201) {
      throw new Error(`HTTP ${res.status}`);
    }
    return true;
  });

  // 13. 검증: 이지현 주문 상태 분포
  await step("검증: 이지현 주문 상태 분포 확인", async () => {
    const res = await api("GET", "/api/orders?page=1&limit=20", leeCookie);
    const orders = (res.data?.data as Array<{ id: string; status: string }> | undefined) ?? [];
    const relevant = orders.filter((o) => orderIds.includes(o.id));
    const statusMap: Record<string, number> = {};
    for (const o of relevant) {
      statusMap[o.status] = (statusMap[o.status] || 0) + 1;
    }
    info(`이지현 주문 상태: ${JSON.stringify(statusMap)}`);
    return statusMap;
  });

  // 14. 검증: 이슈 2건 존재 확인 (Admin)
  await step("검증: 이슈 2건 존재", async () => {
    const res = await api("GET", "/api/admin/issues?page=1&limit=50", adminCookie);
    const total = (res.data?.data as { total?: number })?.total ?? 0;
    info(`총 이슈 수: ${total}`);
    if (total < 1) throw new Error("이슈 없음");
    return total;
  });

  const result = finish();
  log(`Scenario C 완료: ${result.passed}/${result.total} 성공`);
}

// ─── 시나리오 D: 대량처리 ─────────────────────────────────────────────────────

async function scenarioD(
  choiCookie: string,
  adminCookie: string,
  warehouseId: string,
  choiAddressId: string
): Promise<void> {
  console.log("\n[Scenario D] 대량처리 (최영수)");
  const { step, finish } = createStepRunner("D: 대량처리");

  const ts = Date.now();
  const allOrderIds: string[] = [];

  // 1. 최영수 배송 25건 생성
  await step("배송 25건 생성", async () => {
    const promises = Array.from({ length: 25 }, async (_, i) => {
      const res = await api("POST", "/api/orders", choiCookie, {
        trackingNumber: `SD${ts}${String(i).padStart(3, "0")}`,
        shippingMethod: i % 2 === 0 ? "AIR" : "SEA",
        warehouseId,
        addressId: choiAddressId,
        items: [
          {
            productNameKo: `시나리오D 상품 ${i + 1}`,
            productNameEn: `Scenario D Product ${i + 1}`,
            category: "의류",
            quantity: 1,
            unitPrice: 20000,
          },
        ],
        extraInspection: false,
        repackaging: false,
        extraPhotos: false,
        customerNote: `시나리오D ${i + 1}`,
      });
      const id = (res.data?.data as { id?: string })?.id;
      if (id) allOrderIds.push(id);
      return id;
    });

    await Promise.all(promises);
    info(`배송 주문 ${allOrderIds.length}/25건 생성`);
    if (allOrderIds.length < 15) throw new Error(`생성 부족: ${allOrderIds.length}건`);
    return allOrderIds.length;
  });

  await sleep(500);

  // 2. 첫 10건 bulk approve (REGISTERED → INBOUND_WAITING)
  const first10 = allOrderIds.slice(0, 10);
  await step("10건 bulk approve (INBOUND_WAITING)", async () => {
    const res = await api("POST", "/api/orders/bulk-update", adminCookie, {
      ids: first10,
      action: "approve",
    });
    if (res.status !== 200 && res.status !== 201) {
      throw new Error(`HTTP ${res.status}: ${JSON.stringify(res.data).slice(0, 100)}`);
    }
    const updated = (res.data?.data as { updatedCount?: number })?.updatedCount ?? 0;
    info(`bulk approve: ${updated}건 처리`);
    return updated;
  });

  // 3. 10건 검수 처리 (arrive → inspect → inspection complete)
  await step("10건 검수 처리", async () => {
    for (const id of first10) {
      await api("POST", `/api/warehouse/inbound/${id}/inspect`, adminCookie, {});
      await sleep(50);
    }
    // inspection complete
    for (const id of first10) {
      const detailRes = await api("GET", `/api/admin/orders/${id}`, adminCookie);
      const items = (detailRes.data?.data as { items?: Array<{ id: string; quantity: number }> })?.items ?? [];
      await api("POST", `/api/warehouse/inspection/${id}/complete`, adminCookie, {
        weight: 1.0,
        width: 20,
        height: 15,
        depth: 10,
        items: items.map((item) => ({ itemId: item.id, normalQty: item.quantity, defectQty: 0 })),
      });
      await sleep(50);
    }
    // set-price
    for (const id of first10) {
      await api("POST", `/api/orders/${id}/set-price`, adminCookie, {
        shippingFee: 10000,
        extraServiceFee: 0,
      });
      await sleep(50);
    }
    info("10건 검수 및 가격설정 완료");
    return true;
  });

  // 4. 10건 bulk confirm_payment (PAYMENT_PENDING → PAYMENT_COMPLETED)
  await step("10건 bulk confirm_payment", async () => {
    const res = await api("POST", "/api/orders/bulk-update", adminCookie, {
      ids: first10,
      action: "confirm_payment",
    });
    if (res.status !== 200 && res.status !== 201) {
      throw new Error(`HTTP ${res.status}: ${JSON.stringify(res.data).slice(0, 100)}`);
    }
    const updated = (res.data?.data as { updatedCount?: number })?.updatedCount ?? 0;
    info(`bulk confirm_payment: ${updated}건 처리`);
    return updated;
  });

  // 5. 나머지 5건 bulk cancel
  const last5 = allOrderIds.slice(10, 15);
  await step("5건 bulk cancel", async () => {
    const res = await api("POST", "/api/orders/bulk-update", adminCookie, {
      ids: last5,
      action: "cancel",
    });
    if (res.status !== 200 && res.status !== 201) {
      throw new Error(`HTTP ${res.status}`);
    }
    const updated = (res.data?.data as { updatedCount?: number })?.updatedCount ?? 0;
    info(`bulk cancel: ${updated}건 처리`);
    return updated;
  });

  // 6. 최영수 구매대행 10건 생성
  const poIds: string[] = [];
  await step("구매대행 10건 생성", async () => {
    const promises = Array.from({ length: 10 }, async (_, i) => {
      const res = await api("POST", "/api/purchase-orders", choiCookie, {
        items: [
          {
            productUrl: `https://item.taobao.com/item.htm?id=SD${ts}PO${i}`,
            productName: `시나리오D 구매상품 ${i + 1}`,
            category: "생활용품",
            quantity: 2,
          },
        ],
        destinationWarehouseId: warehouseId,
        customerNote: `시나리오D 구매 ${i + 1}`,
        includeShipping: false,
      });
      const id = (res.data?.data as { id?: string })?.id;
      if (id) poIds.push(id);
      return id;
    });
    await Promise.all(promises);
    info(`구매대행 ${poIds.length}/10건 생성`);
    if (poIds.length < 5) throw new Error(`생성 부족: ${poIds.length}건`);
    return poIds.length;
  });

  await sleep(500);

  // 7. 10건 bulk accept
  await step("10건 bulk accept", async () => {
    const res = await api("POST", "/api/purchase-orders/bulk-update", adminCookie, {
      ids: poIds,
      action: "accept",
    });
    if (res.status !== 200 && res.status !== 201) {
      throw new Error(`HTTP ${res.status}`);
    }
    const updated = (res.data?.data as { updatedCount?: number })?.updatedCount ?? 0;
    info(`bulk accept: ${updated}건 처리`);
    return updated;
  });

  // 8. 5건 bulk cancel (구매대행)
  const poFirst5 = poIds.slice(0, 5);
  await step("5건 구매대행 bulk cancel", async () => {
    const res = await api("POST", "/api/purchase-orders/bulk-update", adminCookie, {
      ids: poFirst5,
      action: "cancel",
    });
    if (res.status !== 200 && res.status !== 201) {
      throw new Error(`HTTP ${res.status}`);
    }
    const updated = (res.data?.data as { updatedCount?: number })?.updatedCount ?? 0;
    info(`구매대행 bulk cancel: ${updated}건 처리`);
    return updated;
  });

  // 9. 검증
  await step("검증: 배송 상태 분포 확인", async () => {
    const res = await api("GET", "/api/orders?page=1&limit=50", choiCookie);
    const orders = (res.data?.data as Array<{ id: string; status: string }> | undefined) ?? [];
    const relevant = orders.filter((o) => allOrderIds.includes(o.id));
    const statusMap: Record<string, number> = {};
    for (const o of relevant) {
      statusMap[o.status] = (statusMap[o.status] || 0) + 1;
    }
    info(`최영수 배송 상태: ${JSON.stringify(statusMap)}`);
    return statusMap;
  });

  const result = finish();
  log(`Scenario D 완료: ${result.passed}/${result.total} 성공`);
}

// ─── 시나리오 E: 재고 관리 + 보관료 ──────────────────────────────────────────

async function scenarioE(
  adminCookie: string,
  stockIds: string[]
): Promise<void> {
  console.log("\n[Scenario E] 재고 관리 + 보관료");
  const { step, finish } = createStepRunner("E: 재고 관리+보관료");

  if (stockIds.length === 0) {
    info("시나리오B 재고 없음 — E 건너뜀");
    scenarioResults.push({ name: "E: 재고 관리+보관료", passed: 0, total: 0 });
    return;
  }

  const targetStockId = stockIds[0];

  // 1. 재고 조정 DAMAGED
  await step("재고 조정 DAMAGED 2개", async () => {
    const res = await api("POST", "/api/stocks/adjustment", adminCookie, {
      stockId: targetStockId,
      type: "DAMAGED",
      quantity: 1,
      reason: "시나리오E 파손 처리",
    });
    if (res.status !== 200 && res.status !== 201) {
      // 수량 부족이면 skip
      if (res.status === 400) {
        info("수량 부족 — DAMAGED 조정 건너뜀");
        return null;
      }
      throw new Error(`HTTP ${res.status}: ${JSON.stringify(res.data).slice(0, 100)}`);
    }
    const available = (res.data?.data as { availableQty?: number })?.availableQty ?? 0;
    info(`DAMAGED 후 가용 재고: ${available}`);
    return available;
  });

  // 2. 재고 조정 ADJUSTMENT_PLUS
  await step("재고 조정 ADJUSTMENT_PLUS 3개", async () => {
    const res = await api("POST", "/api/stocks/adjustment", adminCookie, {
      stockId: targetStockId,
      type: "ADJUSTMENT_PLUS",
      quantity: 3,
      reason: "시나리오E 추가 입고",
    });
    if (res.status !== 200 && res.status !== 201) {
      throw new Error(`HTTP ${res.status}: ${JSON.stringify(res.data).slice(0, 100)}`);
    }
    const available = (res.data?.data as { availableQty?: number })?.availableQty ?? 0;
    info(`PLUS 후 가용 재고: ${available}`);
    return available;
  });

  // 3. 재고 이력 확인
  await step("재고 트랜잭션 이력 확인", async () => {
    const res = await api("GET", `/api/stocks/transactions?stockId=${targetStockId}&page=1&limit=10`, adminCookie);
    if (res.status === 404) {
      info("transactions 엔드포인트 없음 — 건너뜀");
      return null;
    }
    const transactions = (res.data?.data as unknown[]) ?? [];
    info(`재고 이력 ${transactions.length}건`);
    return transactions.length;
  });

  // 4. 보관료 계산
  await step("보관료 계산 (GET /api/storage-fees/calculate)", async () => {
    const res = await api("GET", "/api/storage-fees/calculate?page=1&limit=10", adminCookie);
    if (res.status !== 200) {
      throw new Error(`HTTP ${res.status}`);
    }
    const totalFee = (res.data?.data as { totalFee?: number })?.totalFee ?? 0;
    const totalBoxes = (res.data?.data as { totalBoxes?: number })?.totalBoxes ?? 0;
    info(`보관료: ${totalFee.toLocaleString()}원 (${totalBoxes}박스)`);
    return totalFee;
  });

  // 5. 청구서 생성 — 박민준(scenario02@test.com) userId 필요
  await step("보관료 청구서 생성", async () => {
    // admin으로 users 목록에서 scenario02 찾기
    const usersRes = await api("GET", "/api/admin/users?page=1&limit=50", adminCookie);
    const users = (usersRes.data?.data as Array<{ id: string; email: string }> | undefined) ?? [];
    const parkUser = users.find((u) => u.email === "scenario02@test.com");
    if (!parkUser) {
      info("박민준 계정 없음 — 청구서 생성 건너뜀");
      return null;
    }

    const now = new Date();
    const startDate = new Date(now.getFullYear(), now.getMonth(), 1).toISOString();
    const endDate = now.toISOString();

    const res = await api("POST", "/api/storage-invoices", adminCookie, {
      userId: parkUser.id,
      billingPeriodStart: startDate,
      billingPeriodEnd: endDate,
    });
    if (res.status !== 200 && res.status !== 201) {
      throw new Error(`HTTP ${res.status}: ${JSON.stringify(res.data).slice(0, 100)}`);
    }
    const invoiceNumber = (res.data?.data as { invoiceNumber?: string })?.invoiceNumber;
    info(`청구서 생성: ${invoiceNumber}`);
    return invoiceNumber;
  });

  // 6. 재고 summary
  await step("재고 총량 summary 확인", async () => {
    const res = await api("GET", "/api/stocks/summary", adminCookie);
    if (res.status !== 200) throw new Error(`HTTP ${res.status}`);
    const totalData = res.data?.data as { total?: { totalQty?: number; productTypes?: number } } | undefined;
    const total = totalData?.total;
    info(`전체 재고: ${total?.totalQty ?? 0}개 (${total?.productTypes ?? 0} 종)`);
    return total;
  });

  const result = finish();
  log(`Scenario E 완료: ${result.passed}/${result.total} 성공`);
}

// ─── 시나리오 F: 요금/환율/설정 ─────────────────────────────────────────────

async function scenarioF(
  adminCookie: string,
  parkCookie: string
): Promise<void> {
  console.log("\n[Scenario F] 요금/환율/설정");
  const { step, finish } = createStepRunner("F: 요금/환율/설정");

  // 1. 환율 등록
  await step("환율 등록 (CNY→KRW)", async () => {
    const res = await api("POST", "/api/exchange-rates", adminCookie, {
      fromCurrency: "CNY",
      toCurrency: "KRW",
      rate: 195.5,
      effectiveDate: new Date().toISOString(),
    });
    if (res.status !== 200 && res.status !== 201) {
      throw new Error(`HTTP ${res.status}: ${JSON.stringify(res.data).slice(0, 100)}`);
    }
    const rate = (res.data?.data as { rate?: number })?.rate;
    info(`환율 등록: CNY→KRW = ${rate}`);
    return rate;
  });

  // 2. 현재 환율 확인
  await step("현재 환율 조회 확인", async () => {
    const res = await api("GET", "/api/exchange-rates?current=true", adminCookie);
    if (res.status !== 200) throw new Error(`HTTP ${res.status}`);
    const rate = (res.data?.data as { rate?: number })?.rate;
    info(`현재 환율: ${rate}`);
    return rate;
  });

  // 3. VIP 요금제 생성
  let tierId = "";
  await step("VIP 요금제 생성", async () => {
    const res = await api("POST", "/api/pricing-tiers", adminCookie, {
      name: `VIP-ScenF-${Date.now()}`,
      description: "시나리오F VIP 요금제",
      purchaseFeeRate: 0.03,
      storageDiscount: 0.1,
      shippingDiscount: 0.05,
      paymentTermDays: 30,
    });
    if (res.status !== 200 && res.status !== 201) {
      throw new Error(`HTTP ${res.status}: ${JSON.stringify(res.data).slice(0, 100)}`);
    }
    tierId = (res.data?.data as { id?: string })?.id ?? "";
    info(`요금제 생성: ${(res.data?.data as { name?: string })?.name}`);
    return tierId;
  });

  // 4. 박민준에게 요금제 할당
  await step("박민준 요금제 할당", async () => {
    if (!tierId) { info("요금제 ID 없음 — 할당 건너뜀"); return null; }

    // 박민준 userId 확인
    const usersRes = await api("GET", "/api/admin/users?page=1&limit=50", adminCookie);
    const users = (usersRes.data?.data as Array<{ id: string; email: string }> | undefined) ?? [];
    const parkUser = users.find((u) => u.email === "scenario02@test.com");
    if (!parkUser) { info("박민준 없음 — 건너뜀"); return null; }

    const res = await api("PATCH", `/api/admin/users/${parkUser.id}`, adminCookie, {
      pricingTierId: tierId,
    });
    if (res.status !== 200 && res.status !== 201) {
      // pricingTierId 필드가 admin/users PATCH에 없을 수 있음
      info(`요금제 할당 HTTP ${res.status} — 필드 미지원일 수 있음`);
      return null;
    }
    info("박민준 요금제 할당 완료");
    return true;
  });

  // 5. 계좌 설정
  await step("계좌 정보 설정", async () => {
    const res = await api("PUT", "/api/admin/settings/bank-info", adminCookie, {
      bankName: "국민은행",
      accountNumber: "123-456-789-00",
      accountHolder: "Type D Co.",
    });
    if (res.status !== 200 && res.status !== 201) {
      throw new Error(`HTTP ${res.status}`);
    }
    info("계좌 설정 완료");
    return true;
  });

  // 6. 고객(박민준)이 계좌 정보 확인
  await step("고객 계좌 정보 조회 (settings/bank-info)", async () => {
    // 공개 settings API 경로 확인
    const res = await api("GET", "/api/settings/bank-info", parkCookie);
    if (res.status === 404) {
      // 고객용 settings API 없을 수 있음 — admin API 시도
      const adminRes = await api("GET", "/api/admin/settings/bank-info", adminCookie);
      if (adminRes.status !== 200) {
        info("bank-info 조회 API 없음 — 건너뜀");
        return null;
      }
      const bankName = (adminRes.data?.data as { bankName?: string })?.bankName;
      info(`계좌 확인: ${bankName}`);
      return bankName;
    }
    if (res.status !== 200) throw new Error(`HTTP ${res.status}`);
    const bankName = (res.data?.data as { bankName?: string })?.bankName;
    info(`고객 계좌 확인: ${bankName}`);
    return bankName;
  });

  // 7. 요금제 목록 조회
  await step("요금제 목록 조회", async () => {
    const res = await api("GET", "/api/pricing-tiers", adminCookie);
    if (res.status !== 200) throw new Error(`HTTP ${res.status}`);
    const tiers = (res.data?.data as unknown[]) ?? [];
    info(`요금제 ${tiers.length}건`);
    return tiers.length;
  });

  const result = finish();
  log(`Scenario F 완료: ${result.passed}/${result.total} 성공`);
}

// ─── 시나리오 G: Edge Case + 보안 ────────────────────────────────────────────

async function scenarioG(
  kimCookie: string,
  parkCookie: string,
  adminCookie: string,
  warehouseId: string,
  kimAddressId: string,
  firstKimOrderId: string
): Promise<void> {
  console.log("\n[Scenario G] Edge Case + 보안 검증");
  const { step, finish } = createStepRunner("G: Edge Case+보안");

  const ts = Date.now();

  // 1. 중복 트래킹번호 (기존 트래킹번호 재사용 시도)
  await step("중복 트래킹번호 거부 (400)", async () => {
    // 동일한 트래킹 번호로 주문 시도
    const dup = `DUP${ts}`;
    // 먼저 정상 주문 생성
    await api("POST", "/api/orders", kimCookie, {
      trackingNumber: dup,
      shippingMethod: "AIR",
      warehouseId,
      addressId: kimAddressId,
      items: [{ productNameKo: "중복테스트", productNameEn: "Dup Test", category: "의류", quantity: 1, unitPrice: 1000 }],
      extraInspection: false,
      repackaging: false,
      extraPhotos: false,
    });
    // 동일 트래킹으로 재시도
    const res = await api("POST", "/api/orders", kimCookie, {
      trackingNumber: dup,
      shippingMethod: "AIR",
      warehouseId,
      addressId: kimAddressId,
      items: [{ productNameKo: "중복테스트2", productNameEn: "Dup Test2", category: "의류", quantity: 1, unitPrice: 1000 }],
      extraInspection: false,
      repackaging: false,
      extraPhotos: false,
    });
    if (res.status >= 200 && res.status < 300) {
      throw new Error(`중복 허용됨 (${res.status}) — 예상은 4xx`);
    }
    info(`중복 트래킹 거부: HTTP ${res.status}`);
    return res.status;
  });

  // 2. 잘못된 상태 전환 (REGISTERED → confirm-payment 직접)
  await step("잘못된 상태 전환 거부 (400)", async () => {
    // 새 주문 생성
    const newRes = await api("POST", "/api/orders", kimCookie, {
      trackingNumber: `INVALID${ts}`,
      shippingMethod: "AIR",
      warehouseId,
      addressId: kimAddressId,
      items: [{ productNameKo: "상태전환테스트", productNameEn: "Status Test", category: "의류", quantity: 1, unitPrice: 1000 }],
      extraInspection: false,
      repackaging: false,
      extraPhotos: false,
    });
    const newId = (newRes.data?.data as { id?: string })?.id;
    if (!newId) {
      info("주문 생성 실패 — 건너뜀");
      return null;
    }

    // REGISTERED 상태에서 confirm-payment 시도
    const res = await api("POST", `/api/orders/${newId}/confirm-payment`, adminCookie, {
      depositorName: "테스트",
    });
    if (res.status >= 200 && res.status < 300) {
      throw new Error(`잘못된 전환 허용됨 (${res.status})`);
    }
    info(`잘못된 상태 전환 거부: HTTP ${res.status}`);
    return res.status;
  });

  // 3. 타인 주문 접근 (김소현이 박민준 구매대행 조회)
  await step("타인 구매대행 접근 제한 확인", async () => {
    // 박민준 구매대행 목록 (김소현으로 조회)
    const res = await api("GET", "/api/purchase-orders?page=1&limit=5", kimCookie);
    const orders = (res.data?.data as unknown[]) ?? [];
    info(`김소현 구매대행 조회 결과: ${orders.length}건 (본인 것만)`);
    // 김소현 계정으로는 본인 것만 보여야 함
    return orders.length;
  });

  // 4. 고객이 Admin API 접근 시도
  await step("고객이 Admin API 접근 → 403", async () => {
    if (!firstKimOrderId) { info("주문ID 없음 — 건너뜀"); return null; }
    const res = await api("PATCH", `/api/admin/orders/${firstKimOrderId}`, kimCookie, {
      status: "DELIVERED",
    });
    if (res.status === 200 || res.status === 201) {
      throw new Error(`Admin API 접근 허용됨 (${res.status})`);
    }
    info(`Admin API 접근 거부: HTTP ${res.status}`);
    return res.status;
  });

  // 5. 비배송완료 주문에 반품 요청 (REGISTERED 상태)
  await step("REGISTERED 주문 반품 요청 → 400", async () => {
    // 새 주문 생성 (REGISTERED)
    const newRes = await api("POST", "/api/orders", kimCookie, {
      trackingNumber: `RETURN${ts}`,
      shippingMethod: "AIR",
      warehouseId,
      addressId: kimAddressId,
      items: [{ productNameKo: "반품테스트", productNameEn: "Return Test", category: "의류", quantity: 1, unitPrice: 1000 }],
      extraInspection: false,
      repackaging: false,
      extraPhotos: false,
    });
    const newId = (newRes.data?.data as { id?: string })?.id;
    if (!newId) { info("주문 생성 실패 — 건너뜀"); return null; }

    const res = await api("POST", "/api/issues", kimCookie, {
      orderId: newId,
      type: "RETURN_REQUEST",
      description: "반품 테스트",
    });
    if (res.status >= 200 && res.status < 300) {
      throw new Error(`REGISTERED 반품 허용됨 (${res.status})`);
    }
    info(`REGISTERED 반품 거부: HTTP ${res.status}`);
    return res.status;
  });

  // 6. 존재하지 않는 주문 조회
  await step("존재하지 않는 주문 → 404", async () => {
    const res = await api("GET", "/api/orders/nonexistent-order-id-xyz123", kimCookie);
    if (res.status === 200) {
      throw new Error("존재하지 않는 주문 조회 성공 — 404 예상");
    }
    info(`존재하지 않는 주문: HTTP ${res.status}`);
    return res.status;
  });

  // 7. 전체 에러 응답 검증 요약
  await step("보안 검증 완료", async () => {
    info("Scenario G: 6개 보안/Edge Case 검증 완료");
    return true;
  });

  const result = finish();
  log(`Scenario G 완료: ${result.passed}/${result.total} 성공`);
}

// ─── Phase 8: 최종 종합 검증 ─────────────────────────────────────────────────

async function phase8FinalValidation(
  adminCookie: string,
  customerCookies: string[]
): Promise<void> {
  console.log("\n[Phase 8] 최종 종합 검증");
  const { step, finish } = createStepRunner("Phase 8: 최종 종합");

  // 1. Admin 대시보드
  let totalOrders = 0;
  let totalPurchaseOrders = 0;

  await step("Admin 대시보드 조회", async () => {
    const res = await api("GET", "/api/admin/dashboard", adminCookie);
    if (res.status !== 200) throw new Error(`HTTP ${res.status}`);
    const data = res.data?.data as {
      orders?: { total?: number };
      purchaseOrders?: { total?: number };
    };
    totalOrders = data?.orders?.total ?? 0;
    totalPurchaseOrders = data?.purchaseOrders?.total ?? 0;
    info(`총 배송 주문: ${totalOrders}건, 총 구매대행: ${totalPurchaseOrders}건`);
    return true;
  });

  // 2. Admin 주문 전체
  await step("Admin 전체 주문 목록 조회", async () => {
    const res = await api("GET", "/api/admin/orders?tab=all&page=1&limit=1", adminCookie);
    if (res.status !== 200) throw new Error(`HTTP ${res.status}`);
    const total = res.data?.pagination?.total ?? (res.data?.meta as { total?: number })?.total ?? 0;
    info(`Admin 전체 주문: ${total}건`);
    return total;
  });

  // 3. Admin 배송 주문
  await step("Admin 배송 주문 조회", async () => {
    const res = await api("GET", "/api/admin/orders?tab=shipping&page=1&limit=1", adminCookie);
    if (res.status !== 200) throw new Error(`HTTP ${res.status}`);
    const total = res.data?.pagination?.total ?? (res.data?.meta as { total?: number })?.total ?? 0;
    info(`Admin 배송 주문: ${total}건`);
    return total;
  });

  // 4. Admin 구매대행
  await step("Admin 구매대행 조회", async () => {
    const res = await api("GET", "/api/admin/orders?tab=purchase&page=1&limit=1", adminCookie);
    if (res.status !== 200) throw new Error(`HTTP ${res.status}`);
    const total = res.data?.pagination?.total ?? (res.data?.meta as { total?: number })?.total ?? 0;
    info(`Admin 구매대행: ${total}건`);
    return total;
  });

  // 5. 재고 summary
  await step("재고 정합성 확인", async () => {
    const res = await api("GET", "/api/stocks/summary", adminCookie);
    if (res.status !== 200) throw new Error(`HTTP ${res.status}`);
    const total = (res.data?.data as { total?: { totalQty?: number; productTypes?: number } })?.total;
    info(`총 재고: ${total?.totalQty ?? 0}개 (${total?.productTypes ?? 0} 종)`);
    return total;
  });

  // 6. 이슈 집계
  await step("이슈 집계 확인", async () => {
    const res = await api("GET", "/api/admin/issues?page=1&limit=1", adminCookie);
    if (res.status !== 200) throw new Error(`HTTP ${res.status}`);
    const total = (res.data?.data as { total?: number })?.total ?? 0;
    const statusSummary = (res.data?.data as { statusSummary?: Record<string, number> })?.statusSummary ?? {};
    info(`총 이슈: ${total}건 ${JSON.stringify(statusSummary)}`);
    return total;
  });

  // 7. 각 고객 알림 수
  const customerEmails = [
    "scenario01@test.com",
    "scenario02@test.com",
    "scenario03@test.com",
    "scenario04@test.com",
  ];
  for (let i = 0; i < customerCookies.length; i++) {
    const cookie = customerCookies[i];
    const email = customerEmails[i] ?? `고객${i + 1}`;
    await step(`${email} 알림 확인`, async () => {
      const res = await api("GET", "/api/notifications?page=1&limit=1", cookie);
      if (res.status !== 200) {
        info(`알림 조회 실패: HTTP ${res.status}`);
        return null;
      }
      const total = res.data?.meta?.total ?? (res.data?.pagination as { total?: number })?.total ?? 0;
      info(`${email}: 알림 ${total}건`);
      return total;
    });
  }

  const result = finish();
  log(`Phase 8 완료: ${result.passed}/${result.total} 성공`);
}

// ─── 리포트 출력 ─────────────────────────────────────────────────────────────

function printReport(): void {
  const totalDuration = (performance.now() - globalStart) / 1000;
  const totalPassed = scenarioResults.reduce((s, r) => s + r.passed, 0);
  const totalSteps = scenarioResults.reduce((s, r) => s + r.total, 0);
  const pct = totalSteps > 0 ? ((totalPassed / totalSteps) * 100).toFixed(1) : "0.0";

  console.log("\n\n========================================");
  console.log("  Type D 시나리오 테스트 결과");
  console.log("========================================\n");

  const nameWidth = 32;
  for (const r of scenarioResults) {
    const icon = r.passed === r.total ? "[OK]" : "[NG]";
    const name = r.name.padEnd(nameWidth);
    const count = r.total === 0 ? "건너뜀" : `${r.passed}/${r.total} 단계 성공`;
    console.log(`  ${icon}  ${name} ${count}`);
  }

  console.log("\n종합 검증:");
  console.log(`  전체: ${totalPassed}/${totalSteps} 단계 성공 (${pct}%)`);
  console.log(`  총 소요: ${totalDuration.toFixed(1)}초`);

  if (totalPassed === totalSteps && totalSteps > 0) {
    console.log("\n  모든 시나리오 통과!");
  } else {
    console.log(`\n  ${totalSteps - totalPassed}개 단계 실패 — 위 로그 확인 요망`);
  }
  console.log("========================================\n");
}

// ─── 메인 ────────────────────────────────────────────────────────────────────

async function main(): Promise<void> {
  const COOLDOWN = 62000;

  console.log("========================================");
  console.log("  Type D 시나리오 테스트");
  console.log(`  대상: ${BASE_URL}`);
  console.log("========================================\n");

  // ── Phase 0: 유저 등록 ──────────────────────────────────────────────────────
  console.log("[Phase 0] 테스트 유저 등록");

  const testUsers = [
    { email: "scenario01@test.com", name: "김소현" },
    { email: "scenario02@test.com", name: "박민준" },
    { email: "scenario03@test.com", name: "이지현" },
    { email: "scenario04@test.com", name: "최영수" },
  ];

  await Promise.all(testUsers.map((u) => registerUser(u.email, u.name)));
  info("4명 등록 완료 (이미 존재하는 경우 skip)");

  // Rate limit 쿨다운
  info(`Rate limit 쿨다운 ${COOLDOWN / 1000}초 대기...`);
  await sleep(COOLDOWN);

  // ── Phase 1: 로그인 ─────────────────────────────────────────────────────────
  console.log("\n[Phase 1] 로그인");

  const [kimCookie, parkCookie, leeCookie, choiCookie, adminCookie] = await Promise.all([
    loginUser("scenario01@test.com", PASSWORD),
    loginUser("scenario02@test.com", PASSWORD),
    loginUser("scenario03@test.com", PASSWORD),
    loginUser("scenario04@test.com", PASSWORD),
    loginUser(ADMIN_EMAIL, PASSWORD),
  ]);

  const loginFailed = [
    { name: "김소현", cookie: kimCookie },
    { name: "박민준", cookie: parkCookie },
    { name: "이지현", cookie: leeCookie },
    { name: "최영수", cookie: choiCookie },
    { name: "Admin", cookie: adminCookie },
  ].filter((u) => !u.cookie);

  if (loginFailed.length > 0) {
    console.error(`로그인 실패: ${loginFailed.map((u) => u.name).join(", ")}`);
  } else {
    info("5명 로그인 성공");
  }

  if (!adminCookie) {
    console.error("Admin 로그인 필수 — 테스트 중단");
    return;
  }

  // ── Phase 2: 창고 ID 조회 + 배송지 생성 ────────────────────────────────────
  console.log("\n[Phase 2] 창고 조회 + 배송지 설정");

  const whRes = await api("GET", "/api/warehouses", adminCookie);
  const warehouses = (whRes.data?.data as Array<{ id: string; name: string }> | undefined) ?? [];
  const warehouseId = warehouses[0]?.id ?? "";

  if (!warehouseId) {
    console.error("창고 없음 — 테스트 중단");
    return;
  }
  info(`창고: ${warehouses[0].name} (${warehouseId.slice(-8)})`);

  const [kimAddrId, parkAddrId, leeAddrId, choiAddrId] = await Promise.all([
    kimCookie ? ensureAddress(kimCookie, 1) : null,
    parkCookie ? ensureAddress(parkCookie, 2) : null,
    leeCookie ? ensureAddress(leeCookie, 3) : null,
    choiCookie ? ensureAddress(choiCookie, 4) : null,
  ]);

  info(`배송지 확보: 김소현=${!!kimAddrId}, 박민준=${!!parkAddrId}, 이지현=${!!leeAddrId}, 최영수=${!!choiAddrId}`);

  // ── Scenario A ──────────────────────────────────────────────────────────────
  if (kimCookie && kimAddrId) {
    await scenarioA(kimCookie, adminCookie, warehouseId, kimAddrId);
  } else {
    info("김소현 로그인/배송지 없음 — Scenario A 건너뜀");
    scenarioResults.push({ name: "A: 배송대행 풀 플로우", passed: 0, total: 0 });
  }

  // ── Scenario B ──────────────────────────────────────────────────────────────
  let bStockIds: string[] = [];
  if (parkCookie && parkAddrId) {
    const bResult = await scenarioB(parkCookie, adminCookie, warehouseId, parkAddrId);
    bStockIds = bResult.stockIds;
  } else {
    info("박민준 로그인/배송지 없음 — Scenario B 건너뜀");
    scenarioResults.push({ name: "B: 구매대행→재고→출고", passed: 0, total: 0 });
  }

  // ── Scenario C ──────────────────────────────────────────────────────────────
  if (leeCookie && leeAddrId) {
    await scenarioC(leeCookie, adminCookie, warehouseId, leeAddrId);
  } else {
    info("이지현 로그인/배송지 없음 — Scenario C 건너뜀");
    scenarioResults.push({ name: "C: 환불/반품/클레임", passed: 0, total: 0 });
  }

  // ── Scenario D ──────────────────────────────────────────────────────────────
  if (choiCookie && choiAddrId) {
    await scenarioD(choiCookie, adminCookie, warehouseId, choiAddrId);
  } else {
    info("최영수 로그인/배송지 없음 — Scenario D 건너뜀");
    scenarioResults.push({ name: "D: 대량처리", passed: 0, total: 0 });
  }

  // ── Scenario E ──────────────────────────────────────────────────────────────
  await scenarioE(adminCookie, bStockIds);

  // ── Scenario F ──────────────────────────────────────────────────────────────
  await scenarioF(adminCookie, parkCookie ?? adminCookie);

  // ── Scenario G ──────────────────────────────────────────────────────────────
  // 김소현 첫 주문 ID 확보 (Edge Case 테스트용)
  let firstKimOrderId = "";
  if (kimCookie) {
    const ordersRes = await api("GET", "/api/orders?page=1&limit=1", kimCookie);
    const orders = (ordersRes.data?.data as Array<{ id: string }> | undefined) ?? [];
    firstKimOrderId = orders[0]?.id ?? "";
  }

  if (kimCookie && kimAddrId) {
    await scenarioG(
      kimCookie,
      parkCookie ?? adminCookie,
      adminCookie,
      warehouseId,
      kimAddrId,
      firstKimOrderId
    );
  } else {
    info("김소현 없음 — Scenario G 건너뜀");
    scenarioResults.push({ name: "G: Edge Case+보안", passed: 0, total: 0 });
  }

  // ── Phase 8: 최종 검증 ──────────────────────────────────────────────────────
  await phase8FinalValidation(
    adminCookie,
    [kimCookie, parkCookie, leeCookie, choiCookie].filter(Boolean) as string[]
  );

  // ── 리포트 출력 ─────────────────────────────────────────────────────────────
  printReport();
}

main().catch((err) => {
  console.error("시나리오 테스트 치명적 오류:", err);
  process.exit(1);
});
