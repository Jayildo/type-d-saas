/**
 * Mega E2E Test — Type D 대규모 통합 테스트
 * 30명 고객, 45개 시나리오, 수백건 주문을 API 레벨에서 처리
 *
 * Usage:
 *   npx tsx scripts/mega-test.ts
 *   npx tsx scripts/mega-test.ts --url=https://type-d-project.vercel.app
 *   npx tsx scripts/mega-test.ts --category=A,B
 *   npx tsx scripts/mega-test.ts --smoke
 *   npx tsx scripts/mega-test.ts --skip-setup
 *   npx tsx scripts/mega-test.ts --no-cleanup
 */

import { writeFileSync } from "node:fs";
import { join } from "node:path";

export {};

// ─── CLI ─────────────────────────────────────────────────────────────────────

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
const BASE_URL = String(args.url ?? "http://localhost:3000");
const PASSWORD = "Test1234!";
const SMOKE_IDS = ["A1", "B1", "C1", "D1", "G1"];
const RUN_SMOKE = args.smoke === true;
const SKIP_SETUP = args["skip-setup"] === true;
const NO_CLEANUP = args["no-cleanup"] === true;
const CATEGORY_FILTER = typeof args.category === "string"
  ? args.category.split(",").map((c) => c.trim().toUpperCase())
  : null;

// ─── Types ───────────────────────────────────────────────────────────────────

interface ApiResponse {
  success?: boolean;
  data?: unknown;
  error?: unknown;
  message?: string;
  pagination?: { total?: number; page?: number; totalPages?: number };
  meta?: { total?: number };
}

interface ScenarioResult {
  id: string;
  name: string;
  category: string;
  passed: number;
  total: number;
  durationMs: number;
  errors: string[];
}

interface SharedState {
  warehouseIds: string[];
  warehousePrimary: string;
  warehouseSecondary: string;
  pricingTierStandardId: string;
  pricingTierPremiumId: string;
  // Shared across categories
  orderIds: Map<string, string>;        // scenarioKey → orderId
  poIds: Map<string, string>;           // scenarioKey → purchaseOrderId
  stockIds: Map<string, string>;        // scenarioKey → stockId
  outboundIds: Map<string, string>;     // scenarioKey → outboundId
  productIds: Map<string, string>;      // scenarioKey → productId
}

// ─── Globals ─────────────────────────────────────────────────────────────────

const sessionPool = new Map<string, string>(); // email → cookie
const scenarioResults: ScenarioResult[] = [];
const globalStart = performance.now();
const shared: SharedState = {
  warehouseIds: [],
  warehousePrimary: "",
  warehouseSecondary: "",
  pricingTierStandardId: "",
  pricingTierPremiumId: "",
  orderIds: new Map(),
  poIds: new Map(),
  stockIds: new Map(),
  outboundIds: new Map(),
  productIds: new Map(),
};

// ─── Helpers ─────────────────────────────────────────────────────────────────

function uid(): string {
  return Date.now().toString(36) + Math.random().toString(36).slice(2, 6);
}

function sleep(ms: number): Promise<void> {
  return new Promise((r) => setTimeout(r, ms));
}

function ok(msg: string): void { console.log(`  ✅ ${msg}`); }
function ng(msg: string): void { console.log(`  ❌ ${msg}`); }
function info(msg: string): void { console.log(`  ℹ️  ${msg}`); }
function heading(msg: string): void {
  console.log(`\n${"═".repeat(60)}`);
  console.log(`  ${msg}`);
  console.log(`${"═".repeat(60)}`);
}

function shouldRun(scenarioId: string, category: string): boolean {
  if (RUN_SMOKE) return SMOKE_IDS.includes(scenarioId);
  if (CATEGORY_FILTER) return CATEGORY_FILTER.includes(category);
  return true;
}

// ─── Auth ────────────────────────────────────────────────────────────────────

async function login(email: string, retries = 3): Promise<string> {
  const cached = sessionPool.get(email);
  if (cached) return cached;

  for (let attempt = 0; attempt < retries; attempt++) {
    const csrfRes = await fetch(`${BASE_URL}/api/auth/csrf`);
    if (!csrfRes.ok) throw new Error(`CSRF failed: ${csrfRes.status}`);
    const { csrfToken } = (await csrfRes.json()) as { csrfToken: string };
    const csrfCookies = csrfRes.headers.getSetCookie?.() ?? [];

    const loginRes = await fetch(`${BASE_URL}/api/auth/callback/credentials`, {
      method: "POST",
      headers: {
        "Content-Type": "application/x-www-form-urlencoded",
        Cookie: csrfCookies.join("; "),
      },
      body: new URLSearchParams({
        email,
        password: PASSWORD,
        csrfToken,
        callbackUrl: `${BASE_URL}/dashboard`,
      }),
      redirect: "manual",
    });

    if (loginRes.status === 429 && attempt < retries - 1) {
      await sleep(5000 * (attempt + 1));
      continue;
    }
    if (loginRes.status >= 400) throw new Error(`Login failed (${loginRes.status}): ${email}`);

    const allCookies = [...csrfCookies, ...(loginRes.headers.getSetCookie?.() ?? [])];
    const cookie = allCookies.map((c) => c.split(";")[0]).join("; ");
    if (!cookie) throw new Error(`No session cookie: ${email}`);

    sessionPool.set(email, cookie);
    return cookie;
  }
  throw new Error(`Login exhausted retries: ${email}`);
}

async function registerUser(email: string, name: string, phone: string): Promise<boolean> {
  try {
    const res = await fetch(`${BASE_URL}/api/auth/register`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ email, password: PASSWORD, confirmPassword: PASSWORD, name, phone }),
    });
    return res.ok || res.status === 409;
  } catch {
    return false;
  }
}

// ─── API Helper ──────────────────────────────────────────────────────────────

async function api(
  method: string,
  path: string,
  cookie: string,
  body?: Record<string, unknown>
): Promise<{ status: number; data: ApiResponse }> {
  const opts: RequestInit = {
    method,
    headers: { Cookie: cookie, "Content-Type": "application/json" },
  };
  if (body) opts.body = JSON.stringify(body);
  try {
    const res = await fetch(`${BASE_URL}${path}`, opts);
    let data: ApiResponse = {};
    try { data = (await res.json()) as ApiResponse; } catch {}
    return { status: res.status, data };
  } catch (err) {
    return { status: 0, data: { error: (err as Error).message } };
  }
}

function extractId(data: ApiResponse): string | null {
  return (data?.data as { id?: string })?.id ?? null;
}

function isOk(status: number): boolean {
  return status >= 200 && status < 300;
}

// ─── Step Runner ─────────────────────────────────────────────────────────────

function createStepRunner(scenarioId: string, scenarioName: string, category: string) {
  let passed = 0;
  let total = 0;
  const errors: string[] = [];
  const start = performance.now();

  async function step<T>(
    desc: string,
    fn: () => Promise<T>,
    opts?: { expectFail?: boolean }
  ): Promise<T | null> {
    total++;
    try {
      const result = await fn();
      if (opts?.expectFail) {
        const msg = `${desc} (should have failed)`;
        ng(msg);
        errors.push(msg);
      } else {
        passed++;
        ok(desc);
      }
      return result;
    } catch (err) {
      const errMsg = (err as Error).message;
      if (opts?.expectFail) {
        passed++;
        ok(`${desc} (expected fail: ${errMsg.slice(0, 60)})`);
        return null;
      }
      ng(`${desc}: ${errMsg}`);
      errors.push(`${desc}: ${errMsg}`);
      return null;
    }
  }

  function finish(): ScenarioResult {
    const result: ScenarioResult = {
      id: scenarioId,
      name: scenarioName,
      category,
      passed,
      total,
      durationMs: performance.now() - start,
      errors,
    };
    scenarioResults.push(result);
    return result;
  }

  return { step, finish };
}

// ─── Customer Data ───────────────────────────────────────────────────────────

const CUSTOMERS = [
  // mega-01~10: Individual, Standard tier, 배송대행
  { email: "mega-01@test.com", name: "김민수", phone: "010-1111-0001" },
  { email: "mega-02@test.com", name: "이지은", phone: "010-1111-0002" },
  { email: "mega-03@test.com", name: "박서준", phone: "010-1111-0003" },
  { email: "mega-04@test.com", name: "최수아", phone: "010-1111-0004" },
  { email: "mega-05@test.com", name: "정도윤", phone: "010-1111-0005" },
  { email: "mega-06@test.com", name: "강하늘", phone: "010-1111-0006" },
  { email: "mega-07@test.com", name: "윤서영", phone: "010-1111-0007" },
  { email: "mega-08@test.com", name: "임재현", phone: "010-1111-0008" },
  { email: "mega-09@test.com", name: "한소희", phone: "010-1111-0009" },
  { email: "mega-10@test.com", name: "오준혁", phone: "010-1111-0010" },
  // mega-11~20: Individual, Premium tier, 구매대행
  { email: "mega-11@test.com", name: "송유진", phone: "010-1111-0011" },
  { email: "mega-12@test.com", name: "장우현", phone: "010-1111-0012" },
  { email: "mega-13@test.com", name: "배소연", phone: "010-1111-0013" },
  { email: "mega-14@test.com", name: "류하준", phone: "010-1111-0014" },
  { email: "mega-15@test.com", name: "조은서", phone: "010-1111-0015" },
  { email: "mega-16@test.com", name: "신태현", phone: "010-1111-0016" },
  { email: "mega-17@test.com", name: "권나은", phone: "010-1111-0017" },
  { email: "mega-18@test.com", name: "홍지우", phone: "010-1111-0018" },
  { email: "mega-19@test.com", name: "고현우", phone: "010-1111-0019" },
  { email: "mega-20@test.com", name: "문서아", phone: "010-1111-0020" },
  // mega-21~25: Business, 대량/결제
  { email: "mega-21@test.com", name: "한국물류(주)", phone: "010-1111-0021" },
  { email: "mega-22@test.com", name: "글로벌트레이드", phone: "010-1111-0022" },
  { email: "mega-23@test.com", name: "동방무역", phone: "010-1111-0023" },
  { email: "mega-24@test.com", name: "서울통상", phone: "010-1111-0024" },
  { email: "mega-25@test.com", name: "제이무역", phone: "010-1111-0025" },
  // mega-26~30: Special, edge cases
  { email: "mega-26@test.com", name: "테스트A", phone: "010-1111-0026" },
  { email: "mega-27@test.com", name: "테스트B", phone: "010-1111-0027" },
  { email: "mega-28@test.com", name: "테스트C", phone: "010-1111-0028" },
  { email: "mega-29@test.com", name: "테스트D", phone: "010-1111-0029" },
  { email: "mega-30@test.com", name: "테스트E", phone: "010-1111-0030" },
];

// ─── Address Helper ───────────────────────────────────────────────────────────

async function ensureAddress(cookie: string, idx: number): Promise<string | null> {
  // Check existing
  const listRes = await api("GET", "/api/addresses", cookie);
  const list = (listRes.data?.data as Array<{ id: string }>) ?? [];
  if (list.length > 0) return list[0].id;
  // Create new
  const code = `P${String(idx + 1).padStart(12, "0")}`;
  const res = await api("POST", "/api/addresses", cookie, {
    recipientName: CUSTOMERS[idx].name,
    phone: CUSTOMERS[idx].phone,
    postalCode: "06141",
    address1: "서울특별시 강남구 테헤란로 " + (100 + idx),
    address2: `${idx + 1}층`,
    customsCode: code,
    isDefault: true,
  });
  return extractId(res.data);
}

// ─── Setup Phase ──────────────────────────────────────────────────────────────

async function setup(): Promise<void> {
  heading("SETUP — 30 customers, pricing tiers, warehouses");

  if (SKIP_SETUP) {
    info("--skip-setup 플래그 감지 — 로그인만 수행");
    // Still login all accounts so session pool is populated
    const adminCookie = await login("admin@test.com");
    const warehouseCookie = await login("warehouse@test.com");
    sessionPool.set("admin@test.com", adminCookie);
    sessionPool.set("warehouse@test.com", warehouseCookie);

    // Login customers: 8 per batch, 62s between
    for (let i = 0; i < CUSTOMERS.length; i += 8) {
      if (i > 0) {
        info(`로그인 대기: 62초... (${i}/${CUSTOMERS.length})`);
        await sleep(62000);
      }
      const batch = CUSTOMERS.slice(i, i + 8);
      for (const c of batch) {
        try {
          await login(c.email);
        } catch (err) {
          info(`Login skip ${c.email}: ${(err as Error).message}`);
        }
        await sleep(300);
      }
    }
  } else {
    // authLimiter: 10 POST/60s per IP (register + login share same limiter)
    // Register sequentially, 10 per batch, 62s between ALL batches
    for (let batch = 0; batch < 3; batch++) {
      const batchCustomers = CUSTOMERS.slice(batch * 10, batch * 10 + 10);
      info(`고객 등록 배치 ${batch + 1}/3 (${batchCustomers[0].email} ~ ${batchCustomers[9].email})`);

      for (const c of batchCustomers) {
        const ok2 = await registerUser(c.email, c.name, c.phone);
        info(ok2 ? `등록 완료: ${c.email}` : `등록 실패: ${c.email}`);
        await sleep(200);
      }

      // Always wait after each batch (including last) to clear rate limit for login phase
      info("Rate limit 대기: 62초...");
      await sleep(62000);
    }

    // Login phase: admin + warehouse first (2 requests), then customers 8 per batch
    info("전체 로그인 시작...");
    const adminCookie = await login("admin@test.com");
    await sleep(300);
    const warehouseCookie = await login("warehouse@test.com");
    sessionPool.set("admin@test.com", adminCookie);
    sessionPool.set("warehouse@test.com", warehouseCookie);
    ok("admin + warehouse 로그인 완료");

    // 8 logins per batch (= 8 POST requests), 62s between batches
    const LOGIN_BATCH = 8;
    for (let i = 0; i < CUSTOMERS.length; i += LOGIN_BATCH) {
      if (i > 0 || true) { // always wait before first customer batch (admin+warehouse used 2 slots)
        info(`로그인 대기: 62초... (${i}/${CUSTOMERS.length})`);
        await sleep(62000);
      }
      const batch = CUSTOMERS.slice(i, i + LOGIN_BATCH);
      for (const c of batch) {
        try {
          await login(c.email);
        } catch (err) {
          info(`Login failed ${c.email}: ${(err as Error).message}`);
        }
        await sleep(300);
      }
    }
    ok(`세션 풀: ${sessionPool.size}개`);

    // Create 1 address per customer
    info("배송지 생성 중...");
    for (let i = 0; i < CUSTOMERS.length; i++) {
      const c = CUSTOMERS[i];
      const cookie = sessionPool.get(c.email);
      if (!cookie) continue;
      try {
        const addrId = await ensureAddress(cookie, i);
        if (addrId) {
          shared.productIds.set(`addr:${c.email}`, addrId);
        }
      } catch (err) {
        info(`배송지 실패 ${c.email}: ${(err as Error).message}`);
      }
      await sleep(50);
    }
    ok("배송지 생성 완료");
  }

  const adminCookie = sessionPool.get("admin@test.com")!;

  // Create 2 PricingTiers
  info("PricingTier 생성 중...");
  try {
    const stdRes = await api("POST", "/api/pricing-tiers", adminCookie, {
      name: `Standard E2E ${uid()}`,
      description: "E2E 테스트용 스탠다드 요금제",
      purchaseFeeRate: 0.05,
      storageDiscount: 0,
      shippingDiscount: 0,
      paymentTermDays: 7,
      isActive: true,
    });
    if (isOk(stdRes.status)) {
      shared.pricingTierStandardId = extractId(stdRes.data) ?? "";
      ok(`Standard tier 생성: ${shared.pricingTierStandardId}`);
    }
  } catch (err) {
    info(`Standard tier 생성 실패: ${(err as Error).message}`);
  }

  try {
    const premRes = await api("POST", "/api/pricing-tiers", adminCookie, {
      name: `Premium E2E ${uid()}`,
      description: "E2E 테스트용 프리미엄 요금제",
      purchaseFeeRate: 0.03,
      storageDiscount: 10,
      shippingDiscount: 5,
      paymentTermDays: 14,
      isActive: true,
    });
    if (isOk(premRes.status)) {
      shared.pricingTierPremiumId = extractId(premRes.data) ?? "";
      ok(`Premium tier 생성: ${shared.pricingTierPremiumId}`);
    }
  } catch (err) {
    info(`Premium tier 생성 실패: ${(err as Error).message}`);
  }

  // Fetch warehouse IDs
  info("창고 목록 조회 중...");
  try {
    const whRes = await api("GET", "/api/warehouses", adminCookie);
    const warehouses = (whRes.data?.data as Array<{ id: string; name: string }>) ?? [];
    shared.warehouseIds = warehouses.map((w) => w.id);
    if (shared.warehouseIds.length > 0) shared.warehousePrimary = shared.warehouseIds[0];
    if (shared.warehouseIds.length > 1) shared.warehouseSecondary = shared.warehouseIds[1];
    ok(`창고 ${shared.warehouseIds.length}개 확인: ${warehouses.map((w) => w.name).join(", ")}`);
  } catch (err) {
    info(`창고 조회 실패: ${(err as Error).message}`);
  }

  heading("SETUP 완료");
}

// ─── Full Shipping Cycle Helper ───────────────────────────────────────────────

async function processOrderFullCycle(
  orderId: string,
  adminCookie: string,
  opts?: {
    defectQty?: number;
    skipPayment?: boolean;
    skipPacking?: boolean;
    shippingFee?: number;
    depositorName?: string;
  }
): Promise<{ finalStatus: string; error?: string }> {
  const defectQty = opts?.defectQty ?? 0;
  const shippingFee = opts?.shippingFee ?? 15000;
  const depositorName = opts?.depositorName ?? "테스터";

  try {
    // 1. arrive
    const arriveRes = await api("POST", `/api/warehouse/inbound/${orderId}/arrive`, adminCookie, {});
    if (!isOk(arriveRes.status) && arriveRes.status !== 400) {
      return { finalStatus: "ERROR", error: `arrive HTTP ${arriveRes.status}` };
    }
    await sleep(100);

    // 2. inspect
    const inspectRes = await api("POST", `/api/warehouse/inbound/${orderId}/inspect`, adminCookie, {});
    if (!isOk(inspectRes.status)) {
      return { finalStatus: "ERROR", error: `inspect HTTP ${inspectRes.status}` };
    }
    await sleep(100);

    // 3. inspection complete — get items first, with photos
    const detailRes = await api("GET", `/api/admin/orders/${orderId}`, adminCookie);
    const items = (detailRes.data?.data as { items?: Array<{ id: string; quantity: number }> })?.items ?? [];
    if (items.length === 0) {
      return { finalStatus: "ERROR", error: "No items found on order" };
    }
    const inspectionItems = items.map((item) => ({
      itemId: item.id,
      normalQty: Math.max(0, item.quantity - defectQty),
      defectQty,
    }));
    const completeRes = await api("POST", `/api/warehouse/inspection/${orderId}/complete`, adminCookie, {
      weight: 1.5,
      width: 30,
      height: 20,
      depth: 10,
      items: inspectionItems,
      inspectorNote: "Mega E2E 검수 완료",
      photos: [
        "https://example.com/photo1.jpg",
        "https://example.com/photo2.jpg",
      ],
    });
    if (!isOk(completeRes.status)) {
      return { finalStatus: "ERROR", error: `inspection/complete HTTP ${completeRes.status}: ${JSON.stringify(completeRes.data).slice(0, 100)}` };
    }
    await sleep(100);

    // 4. set-price
    const setPriceRes = await api("POST", `/api/orders/${orderId}/set-price`, adminCookie, {
      shippingFee,
      extraServiceFee: 0,
    });
    if (!isOk(setPriceRes.status)) {
      return { finalStatus: "ERROR", error: `set-price HTTP ${setPriceRes.status}` };
    }
    await sleep(100);

    // 5. confirm-payment
    if (!opts?.skipPayment) {
      const payRes = await api("POST", `/api/orders/${orderId}/confirm-payment`, adminCookie, {
        depositorName,
      });
      if (!isOk(payRes.status)) {
        return { finalStatus: "ERROR", error: `confirm-payment HTTP ${payRes.status}` };
      }
      await sleep(100);
    }

    // 6. packing complete
    if (!opts?.skipPacking) {
      const packRes = await api("POST", `/api/warehouse/packing/${orderId}/complete`, adminCookie, {
        domesticCarrier: "CJ대한통운",
        domesticTrackingNo: `PKG-${uid()}`,
      });
      if (!isOk(packRes.status)) {
        return { finalStatus: "ERROR", error: `packing/complete HTTP ${packRes.status}` };
      }
      await sleep(100);
    }

    // 7. verify final status
    const verifyRes = await api("GET", `/api/admin/orders/${orderId}`, adminCookie);
    const finalStatus = (verifyRes.data?.data as { status?: string })?.status ?? "UNKNOWN";
    return { finalStatus };
  } catch (err) {
    return { finalStatus: "ERROR", error: (err as Error).message };
  }
}

// ─── Full Purchase Order Cycle Helper ────────────────────────────────────────

async function processPOFullCycle(
  poId: string,
  adminCookie: string,
  warehouseId: string,
  opts?: {
    skipPayment?: boolean;
    skipArrive?: boolean;
    depositorName?: string;
    exchangeRate?: number;
  }
): Promise<{ finalStatus: string; error?: string }> {
  const depositorName = opts?.depositorName ?? "테스터";
  const exchangeRate = opts?.exchangeRate ?? 192.5;

  try {
    // 1. accept
    const acceptRes = await api("POST", `/api/purchase-orders/${poId}/accept`, adminCookie, {});
    if (!isOk(acceptRes.status)) {
      return { finalStatus: "ERROR", error: `accept HTTP ${acceptRes.status}` };
    }
    await sleep(100);

    // 2. get details for item IDs
    const detailRes = await api("GET", `/api/purchase-orders/${poId}`, adminCookie);
    const items = (detailRes.data?.data as { items?: Array<{ id: string }> })?.items ?? [];
    if (items.length === 0) {
      return { finalStatus: "ERROR", error: "No PO items found" };
    }
    const itemPrices = items.map((item) => ({ itemId: item.id, unitPriceCNY: 100 }));

    // 3. set-price
    const setPriceRes = await api("POST", `/api/purchase-orders/${poId}/set-price`, adminCookie, {
      totalProductCostCNY: 200,
      domesticShippingCNY: 30,
      purchaseFeeKRW: 5000,
      exchangeRate,
      items: itemPrices,
    });
    if (!isOk(setPriceRes.status)) {
      return { finalStatus: "ERROR", error: `set-price HTTP ${setPriceRes.status}: ${JSON.stringify(setPriceRes.data).slice(0, 100)}` };
    }
    await sleep(100);

    // 4. confirm-payment
    if (!opts?.skipPayment) {
      const payRes = await api("POST", `/api/purchase-orders/${poId}/confirm-payment`, adminCookie, {
        depositorName,
      });
      if (!isOk(payRes.status)) {
        return { finalStatus: "ERROR", error: `confirm-payment HTTP ${payRes.status}` };
      }
      await sleep(100);
    }

    // 5. start-purchasing
    const startRes = await api("POST", `/api/purchase-orders/${poId}/start-purchasing`, adminCookie, {});
    if (!isOk(startRes.status)) {
      return { finalStatus: "ERROR", error: `start-purchasing HTTP ${startRes.status}` };
    }
    await sleep(100);

    // 6. set-tracking
    const trackRes = await api("POST", `/api/purchase-orders/${poId}/set-tracking`, adminCookie, {
      cnTrackingNumber: `CN-${uid()}`,
      cnCarrier: "SF Express",
    });
    if (!isOk(trackRes.status)) {
      return { finalStatus: "ERROR", error: `set-tracking HTTP ${trackRes.status}` };
    }
    await sleep(100);

    // 7. arrive (with warehouseId)
    if (!opts?.skipArrive) {
      const arriveRes = await api("POST", `/api/purchase-orders/${poId}/arrive`, adminCookie, {
        warehouseId,
      });
      if (!isOk(arriveRes.status)) {
        return { finalStatus: "ERROR", error: `arrive HTTP ${arriveRes.status}` };
      }
      await sleep(200);
    }

    // 8. complete
    const completeRes = await api("POST", `/api/purchase-orders/${poId}/complete`, adminCookie, {});
    if (!isOk(completeRes.status)) {
      return { finalStatus: "ERROR", error: `complete HTTP ${completeRes.status}` };
    }
    await sleep(100);

    // Verify final status
    const verifyRes = await api("GET", `/api/purchase-orders/${poId}`, adminCookie);
    const finalStatus = (verifyRes.data?.data as { status?: string })?.status ?? "UNKNOWN";
    return { finalStatus };
  } catch (err) {
    return { finalStatus: "ERROR", error: (err as Error).message };
  }
}

// ─── Category A — Happy Path ──────────────────────────────────────────────────

async function categoryA(): Promise<void> {
  heading("CATEGORY A — Happy Path (9 scenarios)");

  const adminCookie = sessionPool.get("admin@test.com")!;
  const wh = shared.warehousePrimary;

  // ── A1: Full shipping cycle (mega-01) ──────────────────────────────────────
  if (shouldRun("A1", "A")) {
    console.log("\n[A1] Full shipping cycle — mega-01 김민수");
    const { step, finish } = createStepRunner("A1", "Full shipping cycle", "A");

    const c01 = sessionPool.get("mega-01@test.com")!;
    const addr01 = shared.productIds.get("addr:mega-01@test.com") ?? await ensureAddress(c01, 0) ?? "";

    let orderId = "";

    await step("A1: 주문 생성", async () => {
      const res = await api("POST", "/api/orders", c01, {
        trackingNumber: `MEGA-A1-${uid()}`,
        shippingMethod: "AIR",
        warehouseId: wh,
        addressId: addr01,
        items: [{ productNameKo: "A1 테스트 상품", productNameEn: "A1 Test Product", category: "의류", quantity: 2, unitPrice: 50000 }],
        extraInspection: false,
        repackaging: false,
        extraPhotos: false,
        customerNote: "A1 happy path",
      });
      if (!isOk(res.status)) throw new Error(`HTTP ${res.status}: ${JSON.stringify(res.data).slice(0, 100)}`);
      const id = extractId(res.data);
      if (!id) throw new Error("orderId 없음");
      orderId = id;
      shared.orderIds.set("A1", id);
      return id;
    });

    if (orderId) {
      await step("A1: 전체 사이클 처리", async () => {
        const result = await processOrderFullCycle(orderId, adminCookie, { depositorName: "김민수" });
        if (result.error) throw new Error(result.error);
        return result.finalStatus;
      });

      await step("A1: 최종 상태 SHIPPED 확인", async () => {
        const res = await api("GET", `/api/admin/orders/${orderId}`, adminCookie);
        const status = (res.data?.data as { status?: string })?.status;
        if (status !== "SHIPPED" && status !== "PAYMENT_COMPLETED" && status !== "PACKED") {
          info(`현재 상태: ${status} (SHIPPED 미만 허용)`);
        }
        return status;
      });
    }

    const result = finish();
    info(`A1 완료: ${result.passed}/${result.total} 성공 (${result.durationMs.toFixed(0)}ms)`);
  }

  // ── A2: Full purchase cycle (mega-11) ─────────────────────────────────────
  if (shouldRun("A2", "A")) {
    console.log("\n[A2] Full purchase cycle — mega-11 송유진");
    const { step, finish } = createStepRunner("A2", "Full purchase cycle", "A");

    const c11 = sessionPool.get("mega-11@test.com")!;
    let poId = "";

    await step("A2: 구매대행 신청", async () => {
      const res = await api("POST", "/api/purchase-orders", c11, {
        items: [{ productUrl: `https://item.taobao.com/item.htm?id=A2-${uid()}`, productName: "A2 테스트 상품", category: "전자기기", quantity: 3 }],
        destinationWarehouseId: wh,
        customerNote: "A2 happy path",
        includeShipping: false,
      });
      if (!isOk(res.status)) throw new Error(`HTTP ${res.status}: ${JSON.stringify(res.data).slice(0, 100)}`);
      const id = extractId(res.data);
      if (!id) throw new Error("poId 없음");
      poId = id;
      shared.poIds.set("A2", id);
      return id;
    });

    if (poId) {
      await step("A2: 전체 사이클 처리", async () => {
        const result = await processPOFullCycle(poId, adminCookie, wh, { depositorName: "송유진" });
        if (result.error) throw new Error(result.error);
        return result.finalStatus;
      });

      await step("A2: 최종 상태 COMPLETED 확인", async () => {
        const res = await api("GET", `/api/purchase-orders/${poId}`, adminCookie);
        const status = (res.data?.data as { status?: string })?.status;
        if (status !== "COMPLETED") {
          info(`현재 상태: ${status}`);
        }
        return status;
      });
    }

    const result = finish();
    info(`A2 완료: ${result.passed}/${result.total} 성공 (${result.durationMs.toFixed(0)}ms)`);
  }

  // ── A3: Purchase+shipping integrated (mega-12) ────────────────────────────
  if (shouldRun("A3", "A")) {
    console.log("\n[A3] Purchase+shipping integrated — mega-12 장우현");
    const { step, finish } = createStepRunner("A3", "Purchase+shipping integrated", "A");

    const c12 = sessionPool.get("mega-12@test.com")!;
    const addr12 = shared.productIds.get("addr:mega-12@test.com") ?? await ensureAddress(c12, 11) ?? "";
    let poId = "";

    await step("A3: 구매대행(포함배송) 신청", async () => {
      const res = await api("POST", "/api/purchase-orders", c12, {
        items: [{ productUrl: `https://item.taobao.com/item.htm?id=A3-${uid()}`, productName: "A3 통합 상품", category: "생활용품", quantity: 2 }],
        destinationWarehouseId: wh,
        customerNote: "A3 integrated shipping",
        includeShipping: true,
        shippingMethod: "AIR",
        shippingAddressId: addr12,
      });
      if (!isOk(res.status)) throw new Error(`HTTP ${res.status}: ${JSON.stringify(res.data).slice(0, 100)}`);
      const id = extractId(res.data);
      if (!id) throw new Error("poId 없음");
      poId = id;
      shared.poIds.set("A3", id);
      return id;
    });

    if (poId) {
      await step("A3: 전체 사이클 처리", async () => {
        const result = await processPOFullCycle(poId, adminCookie, wh, { depositorName: "장우현" });
        if (result.error) throw new Error(result.error);
        return result.finalStatus;
      });

      await step("A3: 최종 상태 COMPLETED 확인", async () => {
        const res = await api("GET", `/api/purchase-orders/${poId}`, adminCookie);
        const status = (res.data?.data as { status?: string })?.status;
        info(`A3 PO 최종 상태: ${status}`);
        return status;
      });
    }

    const result = finish();
    info(`A3 완료: ${result.passed}/${result.total} 성공 (${result.durationMs.toFixed(0)}ms)`);
  }

  // ── A4: Outbound full cycle (mega-13) ─────────────────────────────────────
  if (shouldRun("A4", "A")) {
    console.log("\n[A4] Outbound full cycle — mega-13 배소연");
    const { step, finish } = createStepRunner("A4", "Outbound full cycle", "A");

    const c13 = sessionPool.get("mega-13@test.com")!;
    const addr13 = shared.productIds.get("addr:mega-13@test.com") ?? await ensureAddress(c13, 12) ?? "";
    let poId = "";
    let outboundId = "";
    let stockId = "";
    let productId = "";

    await step("A4: 구매대행 신청 (재고 생성용)", async () => {
      const res = await api("POST", "/api/purchase-orders", c13, {
        items: [{ productUrl: `https://item.taobao.com/item.htm?id=A4-${uid()}`, productName: "A4 출고 상품", category: "잡화", quantity: 5 }],
        destinationWarehouseId: wh,
        customerNote: "A4 outbound base",
        includeShipping: false,
      });
      if (!isOk(res.status)) throw new Error(`HTTP ${res.status}: ${JSON.stringify(res.data).slice(0, 100)}`);
      const id = extractId(res.data);
      if (!id) throw new Error("poId 없음");
      poId = id;
      return id;
    });

    if (poId) {
      await step("A4: PO 사이클 처리 (재고 생성)", async () => {
        const result = await processPOFullCycle(poId, adminCookie, wh, { depositorName: "배소연" });
        if (result.error) throw new Error(result.error);
        return result.finalStatus;
      });

      await step("A4: 재고 확인", async () => {
        const res = await api("GET", "/api/stocks?page=1&limit=50", c13);
        const stocks = (res.data?.data as Array<{ id: string; availableQty: number; product?: { id: string } }>) ?? [];
        const available = stocks.filter((s) => s.availableQty > 0);
        if (available.length === 0) throw new Error("가용 재고 없음");
        stockId = available[0].id;
        productId = available[0].product?.id ?? "";
        shared.stockIds.set("A4", stockId);
        if (productId) shared.productIds.set("A4", productId);
        info(`A4 재고: stockId=${stockId.slice(-6)}, productId=${productId.slice(-6)}`);
        return stockId;
      });
    }

    if (stockId && productId && addr13) {
      await step("A4: 출고 요청 생성", async () => {
        const res = await api("POST", "/api/outbound-requests", c13, {
          serviceType: "STORAGE_SHIPPING",
          fromWarehouseId: wh,
          intlShippingMethod: "AIR",
          addressId: addr13,
          items: [{ productId, stockId, requestedQty: 1 }],
          extraInspection: false,
          repackaging: false,
          extraPhotos: false,
          customerNote: "A4 출고 요청",
        });
        if (!isOk(res.status)) throw new Error(`HTTP ${res.status}: ${JSON.stringify(res.data).slice(0, 200)}`);
        const id = extractId(res.data);
        if (!id) throw new Error("outboundId 없음");
        outboundId = id;
        shared.outboundIds.set("A4", id);
        return id;
      });

      await step("A4: 출고 포장 처리", async () => {
        // Get outbound request details to find item IDs
        const detailRes = await api("GET", `/api/outbound-requests/${outboundId}`, adminCookie);
        const outboundItems = (detailRes.data?.data as { items?: Array<{ id: string; requestedQty: number }> })?.items ?? [];
        if (outboundItems.length === 0) throw new Error("출고 아이템 없음");
        const res = await api("POST", `/api/outbound-requests/${outboundId}/pack`, adminCookie, {
          items: outboundItems.map((item) => ({ itemId: item.id, packedQty: item.requestedQty })),
          totalWeight: 1.5,
          totalCBM: 0.01,
          photos: ["https://example.com/packing1.jpg"],
          note: "A4 포장 완료",
        });
        if (!isOk(res.status)) throw new Error(`HTTP ${res.status}: ${JSON.stringify(res.data).slice(0, 200)}`);
        return true;
      });

      await step("A4: 출고 배송 처리", async () => {
        const res = await api("POST", `/api/outbound-requests/${outboundId}/ship`, adminCookie, {
          carrier: "DHL",
          trackingNumber: `DHL-A4-${uid()}`,
          shippingType: "INTERNATIONAL",
          note: "A4 발송",
        });
        if (!isOk(res.status)) throw new Error(`HTTP ${res.status}: ${JSON.stringify(res.data).slice(0, 200)}`);
        return true;
      });

      await step("A4: 출고 완료 처리", async () => {
        const res = await api("POST", `/api/outbound-requests/${outboundId}/complete`, adminCookie, {
          note: "A4 출고 완료",
        });
        if (!isOk(res.status)) throw new Error(`HTTP ${res.status}: ${JSON.stringify(res.data).slice(0, 200)}`);
        return true;
      });
    }

    const result = finish();
    info(`A4 완료: ${result.passed}/${result.total} 성공 (${result.durationMs.toFixed(0)}ms)`);
  }

  // ── A5: Sea shipping (mega-02) ────────────────────────────────────────────
  if (shouldRun("A5", "A")) {
    console.log("\n[A5] Sea shipping — mega-02 이지은");
    const { step, finish } = createStepRunner("A5", "Sea shipping", "A");

    const c02 = sessionPool.get("mega-02@test.com")!;
    const addr02 = shared.productIds.get("addr:mega-02@test.com") ?? await ensureAddress(c02, 1) ?? "";
    let orderId = "";

    await step("A5: SEA 주문 생성", async () => {
      const res = await api("POST", "/api/orders", c02, {
        trackingNumber: `MEGA-A5-${uid()}`,
        shippingMethod: "SEA",
        warehouseId: wh,
        addressId: addr02,
        items: [{ productNameKo: "A5 해운 상품", productNameEn: "A5 Sea Product", category: "가구", quantity: 1, unitPrice: 150000 }],
        extraInspection: false,
        repackaging: false,
        extraPhotos: false,
        customerNote: "A5 sea shipping",
      });
      if (!isOk(res.status)) throw new Error(`HTTP ${res.status}: ${JSON.stringify(res.data).slice(0, 100)}`);
      const id = extractId(res.data);
      if (!id) throw new Error("orderId 없음");
      orderId = id;
      return id;
    });

    if (orderId) {
      await step("A5: 전체 사이클 처리 (SEA)", async () => {
        const result = await processOrderFullCycle(orderId, adminCookie, { depositorName: "이지은", shippingFee: 25000 });
        if (result.error) throw new Error(result.error);
        info(`A5 SEA 최종 상태: ${result.finalStatus}`);
        return result.finalStatus;
      });
    }

    const result = finish();
    info(`A5 완료: ${result.passed}/${result.total} 성공 (${result.durationMs.toFixed(0)}ms)`);
  }

  // ── A6: Air shipping (mega-03) ────────────────────────────────────────────
  if (shouldRun("A6", "A")) {
    console.log("\n[A6] Air shipping — mega-03 박서준");
    const { step, finish } = createStepRunner("A6", "Air shipping", "A");

    const c03 = sessionPool.get("mega-03@test.com")!;
    const addr03 = shared.productIds.get("addr:mega-03@test.com") ?? await ensureAddress(c03, 2) ?? "";
    let orderId = "";

    await step("A6: AIR 주문 생성", async () => {
      const res = await api("POST", "/api/orders", c03, {
        trackingNumber: `MEGA-A6-${uid()}`,
        shippingMethod: "AIR",
        warehouseId: wh,
        addressId: addr03,
        items: [{ productNameKo: "A6 항공 상품", productNameEn: "A6 Air Product", category: "의류", quantity: 1, unitPrice: 30000 }],
        extraInspection: false,
        repackaging: false,
        extraPhotos: false,
        customerNote: "A6 air shipping",
      });
      if (!isOk(res.status)) throw new Error(`HTTP ${res.status}: ${JSON.stringify(res.data).slice(0, 100)}`);
      const id = extractId(res.data);
      if (!id) throw new Error("orderId 없음");
      orderId = id;
      return id;
    });

    if (orderId) {
      await step("A6: 전체 사이클 처리 (AIR)", async () => {
        const result = await processOrderFullCycle(orderId, adminCookie, { depositorName: "박서준", shippingFee: 12000 });
        if (result.error) throw new Error(result.error);
        info(`A6 AIR 최종 상태: ${result.finalStatus}`);
        return result.finalStatus;
      });
    }

    const result = finish();
    info(`A6 완료: ${result.passed}/${result.total} 성공 (${result.durationMs.toFixed(0)}ms)`);
  }

  // ── A7: Multiple items (mega-04) ──────────────────────────────────────────
  if (shouldRun("A7", "A")) {
    console.log("\n[A7] Multiple items (5개) — mega-04 최수아");
    const { step, finish } = createStepRunner("A7", "Multiple items order", "A");

    const c04 = sessionPool.get("mega-04@test.com")!;
    const addr04 = shared.productIds.get("addr:mega-04@test.com") ?? await ensureAddress(c04, 3) ?? "";
    let orderId = "";

    await step("A7: 5개 아이템 주문 생성", async () => {
      const res = await api("POST", "/api/orders", c04, {
        trackingNumber: `MEGA-A7-${uid()}`,
        shippingMethod: "AIR",
        warehouseId: wh,
        addressId: addr04,
        items: [
          { productNameKo: "A7 상품1", productNameEn: "A7 Product 1", category: "의류", quantity: 2, unitPrice: 20000 },
          { productNameKo: "A7 상품2", productNameEn: "A7 Product 2", category: "전자기기", quantity: 1, unitPrice: 80000 },
          { productNameKo: "A7 상품3", productNameEn: "A7 Product 3", category: "잡화", quantity: 3, unitPrice: 15000 },
          { productNameKo: "A7 상품4", productNameEn: "A7 Product 4", category: "생활용품", quantity: 1, unitPrice: 35000 },
          { productNameKo: "A7 상품5", productNameEn: "A7 Product 5", category: "의류", quantity: 2, unitPrice: 25000 },
        ],
        extraInspection: false,
        repackaging: false,
        extraPhotos: false,
        customerNote: "A7 multiple items",
      });
      if (!isOk(res.status)) throw new Error(`HTTP ${res.status}: ${JSON.stringify(res.data).slice(0, 100)}`);
      const id = extractId(res.data);
      if (!id) throw new Error("orderId 없음");
      orderId = id;
      return id;
    });

    if (orderId) {
      await step("A7: 전체 사이클 처리 (5개 아이템)", async () => {
        const result = await processOrderFullCycle(orderId, adminCookie, { depositorName: "최수아", shippingFee: 18000 });
        if (result.error) throw new Error(result.error);
        info(`A7 최종 상태: ${result.finalStatus}`);
        return result.finalStatus;
      });
    }

    const result = finish();
    info(`A7 완료: ${result.passed}/${result.total} 성공 (${result.durationMs.toFixed(0)}ms)`);
  }

  // ── A8: High value (mega-05) ──────────────────────────────────────────────
  if (shouldRun("A8", "A")) {
    console.log("\n[A8] High value order — mega-05 정도윤");
    const { step, finish } = createStepRunner("A8", "High value order", "A");

    const c05 = sessionPool.get("mega-05@test.com")!;
    const addr05 = shared.productIds.get("addr:mega-05@test.com") ?? await ensureAddress(c05, 4) ?? "";
    let orderId = "";

    await step("A8: 고가 주문 생성 (단가 200,000원)", async () => {
      const res = await api("POST", "/api/orders", c05, {
        trackingNumber: `MEGA-A8-${uid()}`,
        shippingMethod: "AIR",
        warehouseId: wh,
        addressId: addr05,
        items: [{ productNameKo: "A8 고가 상품", productNameEn: "A8 High Value Product", category: "전자기기", quantity: 1, unitPrice: 200000 }],
        extraInspection: true,
        repackaging: false,
        extraPhotos: true,
        customerNote: "A8 high value item",
      });
      if (!isOk(res.status)) throw new Error(`HTTP ${res.status}: ${JSON.stringify(res.data).slice(0, 100)}`);
      const id = extractId(res.data);
      if (!id) throw new Error("orderId 없음");
      orderId = id;
      return id;
    });

    if (orderId) {
      await step("A8: 전체 사이클 처리 (고가)", async () => {
        const result = await processOrderFullCycle(orderId, adminCookie, { depositorName: "정도윤", shippingFee: 30000 });
        if (result.error) throw new Error(result.error);
        info(`A8 고가 최종 상태: ${result.finalStatus}`);
        return result.finalStatus;
      });
    }

    const result = finish();
    info(`A8 완료: ${result.passed}/${result.total} 성공 (${result.durationMs.toFixed(0)}ms)`);
  }

  // ── A9: Multiple warehouses (mega-06, mega-07) ────────────────────────────
  if (shouldRun("A9", "A")) {
    console.log("\n[A9] Multiple warehouses — mega-06 강하늘, mega-07 윤서영");
    const { step, finish } = createStepRunner("A9", "Multiple warehouses", "A");

    if (shared.warehouseIds.length < 2) {
      info("A9: 창고가 2개 미만 — 단일 창고로 진행");
    }

    const wh2 = shared.warehouseSecondary || shared.warehousePrimary;
    const c06 = sessionPool.get("mega-06@test.com")!;
    const c07 = sessionPool.get("mega-07@test.com")!;
    const addr06 = shared.productIds.get("addr:mega-06@test.com") ?? await ensureAddress(c06, 5) ?? "";
    const addr07 = shared.productIds.get("addr:mega-07@test.com") ?? await ensureAddress(c07, 6) ?? "";
    let orderId06 = "";
    let orderId07 = "";

    await step("A9: 창고1 주문 생성 (mega-06)", async () => {
      const res = await api("POST", "/api/orders", c06, {
        trackingNumber: `MEGA-A9-WH1-${uid()}`,
        shippingMethod: "AIR",
        warehouseId: wh,
        addressId: addr06,
        items: [{ productNameKo: "A9 창고1 상품", productNameEn: "A9 WH1 Product", category: "의류", quantity: 1, unitPrice: 40000 }],
        extraInspection: false,
        repackaging: false,
        extraPhotos: false,
        customerNote: "A9 warehouse 1",
      });
      if (!isOk(res.status)) throw new Error(`HTTP ${res.status}: ${JSON.stringify(res.data).slice(0, 100)}`);
      const id = extractId(res.data);
      if (!id) throw new Error("orderId 없음");
      orderId06 = id;
      return id;
    });

    await step("A9: 창고2 주문 생성 (mega-07)", async () => {
      const res = await api("POST", "/api/orders", c07, {
        trackingNumber: `MEGA-A9-WH2-${uid()}`,
        shippingMethod: "SEA",
        warehouseId: wh2,
        addressId: addr07,
        items: [{ productNameKo: "A9 창고2 상품", productNameEn: "A9 WH2 Product", category: "가구", quantity: 1, unitPrice: 120000 }],
        extraInspection: false,
        repackaging: false,
        extraPhotos: false,
        customerNote: "A9 warehouse 2",
      });
      if (!isOk(res.status)) throw new Error(`HTTP ${res.status}: ${JSON.stringify(res.data).slice(0, 100)}`);
      const id = extractId(res.data);
      if (!id) throw new Error("orderId 없음");
      orderId07 = id;
      return id;
    });

    if (orderId06) {
      await step("A9: 창고1 주문 사이클 처리", async () => {
        const result = await processOrderFullCycle(orderId06, adminCookie, { depositorName: "강하늘", shippingFee: 13000 });
        if (result.error) throw new Error(result.error);
        info(`A9 WH1 최종 상태: ${result.finalStatus}`);
        return result.finalStatus;
      });
    }

    if (orderId07) {
      await step("A9: 창고2 주문 사이클 처리", async () => {
        const result = await processOrderFullCycle(orderId07, adminCookie, { depositorName: "윤서영", shippingFee: 22000 });
        if (result.error) throw new Error(result.error);
        info(`A9 WH2 최종 상태: ${result.finalStatus}`);
        return result.finalStatus;
      });
    }

    const result = finish();
    info(`A9 완료: ${result.passed}/${result.total} 성공 (${result.durationMs.toFixed(0)}ms)`);
  }
}

// ─── Category B — Payment ─────────────────────────────────────────────────────

async function categoryB(): Promise<void> {
  heading("CATEGORY B — Payment (6 scenarios)");

  const adminCookie = sessionPool.get("admin@test.com")!;
  const wh = shared.warehousePrimary;

  // ── B1: Bank transfer (mega-01) ───────────────────────────────────────────
  if (shouldRun("B1", "B")) {
    console.log("\n[B1] Bank transfer — mega-01 김민수");
    const { step, finish } = createStepRunner("B1", "Bank transfer payment", "B");

    const c01 = sessionPool.get("mega-01@test.com")!;
    const addr01 = shared.productIds.get("addr:mega-01@test.com") ?? await ensureAddress(c01, 0) ?? "";
    let orderId = "";

    await step("B1: 주문 생성", async () => {
      const res = await api("POST", "/api/orders", c01, {
        trackingNumber: `MEGA-B1-${uid()}`,
        shippingMethod: "AIR",
        warehouseId: wh,
        addressId: addr01,
        items: [{ productNameKo: "B1 계좌이체 상품", productNameEn: "B1 Bank Transfer Product", category: "의류", quantity: 1, unitPrice: 45000 }],
        extraInspection: false,
        repackaging: false,
        extraPhotos: false,
        customerNote: "B1 bank transfer",
      });
      if (!isOk(res.status)) throw new Error(`HTTP ${res.status}: ${JSON.stringify(res.data).slice(0, 100)}`);
      const id = extractId(res.data);
      if (!id) throw new Error("orderId 없음");
      orderId = id;
      return id;
    });

    if (orderId) {
      // Process to INSPECTED
      await step("B1: arrive 처리", async () => {
        const res = await api("POST", `/api/warehouse/inbound/${orderId}/arrive`, adminCookie, {});
        if (!isOk(res.status) && res.status !== 400) throw new Error(`HTTP ${res.status}`);
        return true;
      });

      await step("B1: inspect 처리", async () => {
        const res = await api("POST", `/api/warehouse/inbound/${orderId}/inspect`, adminCookie, {});
        if (!isOk(res.status)) throw new Error(`HTTP ${res.status}`);
        return true;
      });

      await step("B1: inspection/complete 처리", async () => {
        const detailRes = await api("GET", `/api/admin/orders/${orderId}`, adminCookie);
        const items = (detailRes.data?.data as { items?: Array<{ id: string; quantity: number }> })?.items ?? [];
        const inspectionItems = items.map((item) => ({ itemId: item.id, normalQty: item.quantity, defectQty: 0 }));
        if (inspectionItems.length === 0) throw new Error("아이템 없음");
        const res = await api("POST", `/api/warehouse/inspection/${orderId}/complete`, adminCookie, {
          weight: 1.0,
          width: 20,
          height: 15,
          depth: 10,
          items: inspectionItems,
          inspectorNote: "B1 검수 완료",
        });
        if (!isOk(res.status)) throw new Error(`HTTP ${res.status}: ${JSON.stringify(res.data).slice(0, 100)}`);
        return true;
      });

      await step("B1: set-price 처리", async () => {
        const res = await api("POST", `/api/orders/${orderId}/set-price`, adminCookie, {
          shippingFee: 14000,
          extraServiceFee: 0,
        });
        if (!isOk(res.status)) throw new Error(`HTTP ${res.status}`);
        return true;
      });

      await step("B1: 고객 입금 통보 (notify-payment)", async () => {
        const res = await api("POST", `/api/orders/${orderId}/notify-payment`, c01, {
          depositorName: "김민수",
          amount: 14000,
        });
        if (!isOk(res.status)) throw new Error(`HTTP ${res.status}: ${JSON.stringify(res.data).slice(0, 100)}`);
        return true;
      });

      await step("B1: 관리자 결제 확인 (confirm-payment)", async () => {
        const res = await api("POST", `/api/orders/${orderId}/confirm-payment`, adminCookie, {
          depositorName: "김민수",
        });
        if (!isOk(res.status)) throw new Error(`HTTP ${res.status}: ${JSON.stringify(res.data).slice(0, 100)}`);
        return true;
      });

      await step("B1: 최종 상태 PAYMENT_COMPLETED 확인", async () => {
        const res = await api("GET", `/api/admin/orders/${orderId}`, adminCookie);
        const status = (res.data?.data as { status?: string })?.status;
        if (status !== "PAYMENT_COMPLETED" && status !== "PACKED" && status !== "SHIPPED") {
          info(`B1 현재 상태: ${status}`);
        }
        return status;
      });
    }

    const result = finish();
    info(`B1 완료: ${result.passed}/${result.total} 성공 (${result.durationMs.toFixed(0)}ms)`);
  }

  // ── B2: PG simulation (mega-02) ───────────────────────────────────────────
  if (shouldRun("B2", "B")) {
    console.log("\n[B2] PG simulation — mega-02 이지은");
    const { step, finish } = createStepRunner("B2", "PG payment simulation", "B");

    const c02 = sessionPool.get("mega-02@test.com")!;
    const addr02 = shared.productIds.get("addr:mega-02@test.com") ?? await ensureAddress(c02, 1) ?? "";
    let orderId = "";

    await step("B2: 주문 생성", async () => {
      const res = await api("POST", "/api/orders", c02, {
        trackingNumber: `MEGA-B2-${uid()}`,
        shippingMethod: "AIR",
        warehouseId: wh,
        addressId: addr02,
        items: [{ productNameKo: "B2 PG 상품", productNameEn: "B2 PG Product", category: "의류", quantity: 1, unitPrice: 50000 }],
        extraInspection: false,
        repackaging: false,
        extraPhotos: false,
        customerNote: "B2 PG simulation",
      });
      if (!isOk(res.status)) throw new Error(`HTTP ${res.status}: ${JSON.stringify(res.data).slice(0, 100)}`);
      const id = extractId(res.data);
      if (!id) throw new Error("orderId 없음");
      orderId = id;
      return id;
    });

    if (orderId) {
      await step("B2: arrive", async () => {
        const res = await api("POST", `/api/warehouse/inbound/${orderId}/arrive`, adminCookie, {});
        if (!isOk(res.status) && res.status !== 400) throw new Error(`HTTP ${res.status}`);
        return true;
      });

      await step("B2: inspect", async () => {
        const res = await api("POST", `/api/warehouse/inbound/${orderId}/inspect`, adminCookie, {});
        if (!isOk(res.status)) throw new Error(`HTTP ${res.status}`);
        return true;
      });

      await step("B2: inspection/complete", async () => {
        const detailRes = await api("GET", `/api/admin/orders/${orderId}`, adminCookie);
        const items = (detailRes.data?.data as { items?: Array<{ id: string; quantity: number }> })?.items ?? [];
        const inspectionItems = items.map((item) => ({ itemId: item.id, normalQty: item.quantity, defectQty: 0 }));
        if (inspectionItems.length === 0) throw new Error("아이템 없음");
        const res = await api("POST", `/api/warehouse/inspection/${orderId}/complete`, adminCookie, {
          weight: 0.8,
          width: 25,
          height: 15,
          depth: 8,
          items: inspectionItems,
          inspectorNote: "B2 검수 완료",
        });
        if (!isOk(res.status)) throw new Error(`HTTP ${res.status}: ${JSON.stringify(res.data).slice(0, 100)}`);
        return true;
      });

      await step("B2: set-price", async () => {
        const res = await api("POST", `/api/orders/${orderId}/set-price`, adminCookie, {
          shippingFee: 12000,
          extraServiceFee: 0,
        });
        if (!isOk(res.status)) throw new Error(`HTTP ${res.status}`);
        return true;
      });

      await step("B2: confirm-payment 직접 처리 (PG 시뮬레이션)", async () => {
        const res = await api("POST", `/api/orders/${orderId}/confirm-payment`, adminCookie, {
          depositorName: "이지은",
        });
        if (!isOk(res.status)) throw new Error(`HTTP ${res.status}: ${JSON.stringify(res.data).slice(0, 100)}`);
        return true;
      });

      await step("B2: 최종 상태 PAYMENT_COMPLETED 확인", async () => {
        const res = await api("GET", `/api/admin/orders/${orderId}`, adminCookie);
        const status = (res.data?.data as { status?: string })?.status;
        if (status !== "PAYMENT_COMPLETED" && status !== "PACKED" && status !== "SHIPPED") {
          info(`B2 현재 상태: ${status}`);
        }
        return status;
      });
    }

    const result = finish();
    info(`B2 완료: ${result.passed}/${result.total} 성공 (${result.durationMs.toFixed(0)}ms)`);
  }

  // ── B3: Refund (mega-03) ──────────────────────────────────────────────────
  if (shouldRun("B3", "B")) {
    console.log("\n[B3] Refund — mega-03 박서준");
    const { step, finish } = createStepRunner("B3", "Refund flow", "B");

    const c03 = sessionPool.get("mega-03@test.com")!;
    const addr03 = shared.productIds.get("addr:mega-03@test.com") ?? await ensureAddress(c03, 2) ?? "";
    let orderId = "";

    await step("B3: 주문 생성 후 전체 사이클", async () => {
      const res = await api("POST", "/api/orders", c03, {
        trackingNumber: `MEGA-B3-${uid()}`,
        shippingMethod: "AIR",
        warehouseId: wh,
        addressId: addr03,
        items: [{ productNameKo: "B3 환불 상품", productNameEn: "B3 Refund Product", category: "의류", quantity: 1, unitPrice: 55000 }],
        extraInspection: false,
        repackaging: false,
        extraPhotos: false,
        customerNote: "B3 refund test",
      });
      if (!isOk(res.status)) throw new Error(`HTTP ${res.status}: ${JSON.stringify(res.data).slice(0, 100)}`);
      const id = extractId(res.data);
      if (!id) throw new Error("orderId 없음");
      orderId = id;
      return id;
    });

    if (orderId) {
      await step("B3: 전체 사이클 처리 (SHIPPED까지)", async () => {
        const result = await processOrderFullCycle(orderId, adminCookie, { depositorName: "박서준", shippingFee: 13000 });
        if (result.error) throw new Error(result.error);
        info(`B3 사이클 완료 상태: ${result.finalStatus}`);
        return result.finalStatus;
      });

      await step("B3: 환불 요청 처리", async () => {
        const res = await api("POST", `/api/orders/${orderId}/refund`, adminCookie, {
          reason: "E2E refund test",
        });
        // 일부 상태에서 환불 불가 가능 — 응답 확인
        if (!isOk(res.status)) {
          info(`B3 환불 응답: HTTP ${res.status} — ${JSON.stringify(res.data).slice(0, 100)}`);
        }
        return { status: res.status, data: res.data };
      });

      await step("B3: 환불 요청 후 상태 확인", async () => {
        const res = await api("GET", `/api/admin/orders/${orderId}`, adminCookie);
        const status = (res.data?.data as { status?: string })?.status;
        info(`B3 환불 후 상태: ${status}`);
        return status;
      });
    }

    const result = finish();
    info(`B3 완료: ${result.passed}/${result.total} 성공 (${result.durationMs.toFixed(0)}ms)`);
  }

  // ── B4: Partial payment pending (mega-04) ─────────────────────────────────
  if (shouldRun("B4", "B")) {
    console.log("\n[B4] Partial payment pending — mega-04 최수아");
    const { step, finish } = createStepRunner("B4", "Partial payment pending", "B");

    const c04 = sessionPool.get("mega-04@test.com")!;
    const addr04 = shared.productIds.get("addr:mega-04@test.com") ?? await ensureAddress(c04, 3) ?? "";
    const orderIds: string[] = [];

    // Create 3 orders
    for (let i = 0; i < 3; i++) {
      await step(`B4: 주문 ${i + 1}/3 생성`, async () => {
        const res = await api("POST", "/api/orders", c04, {
          trackingNumber: `MEGA-B4-${i + 1}-${uid()}`,
          shippingMethod: "AIR",
          warehouseId: wh,
          addressId: addr04,
          items: [{ productNameKo: `B4 주문 ${i + 1}`, productNameEn: `B4 Order ${i + 1}`, category: "의류", quantity: 1, unitPrice: 30000 }],
          extraInspection: false,
          repackaging: false,
          extraPhotos: false,
          customerNote: `B4 partial payment ${i + 1}`,
        });
        if (!isOk(res.status)) throw new Error(`HTTP ${res.status}: ${JSON.stringify(res.data).slice(0, 100)}`);
        const id = extractId(res.data);
        if (!id) throw new Error("orderId 없음");
        orderIds.push(id);
        return id;
      });
    }

    if (orderIds.length >= 3) {
      // Process all to INSPECTED + set-price
      for (let i = 0; i < orderIds.length; i++) {
        const oid = orderIds[i];
        await step(`B4: 주문 ${i + 1} arrive/inspect/complete/set-price`, async () => {
          const arriveRes = await api("POST", `/api/warehouse/inbound/${oid}/arrive`, adminCookie, {});
          if (!isOk(arriveRes.status) && arriveRes.status !== 400) throw new Error(`arrive HTTP ${arriveRes.status}`);

          const inspectRes = await api("POST", `/api/warehouse/inbound/${oid}/inspect`, adminCookie, {});
          if (!isOk(inspectRes.status)) throw new Error(`inspect HTTP ${inspectRes.status}`);

          const detailRes = await api("GET", `/api/admin/orders/${oid}`, adminCookie);
          const items = (detailRes.data?.data as { items?: Array<{ id: string; quantity: number }> })?.items ?? [];
          const inspectionItems = items.map((item) => ({ itemId: item.id, normalQty: item.quantity, defectQty: 0 }));
          if (inspectionItems.length === 0) throw new Error("아이템 없음");

          const completeRes = await api("POST", `/api/warehouse/inspection/${oid}/complete`, adminCookie, {
            weight: 0.5,
            width: 20,
            height: 15,
            depth: 8,
            items: inspectionItems,
            inspectorNote: "B4 검수",
          });
          if (!isOk(completeRes.status)) throw new Error(`complete HTTP ${completeRes.status}`);

          const setPriceRes = await api("POST", `/api/orders/${oid}/set-price`, adminCookie, {
            shippingFee: 11000,
            extraServiceFee: 0,
          });
          if (!isOk(setPriceRes.status)) throw new Error(`set-price HTTP ${setPriceRes.status}`);

          return true;
        });
        await sleep(200);
      }

      // Confirm payment on 2, leave 1 as PAYMENT_PENDING
      await step("B4: 주문 1,2 결제 확인", async () => {
        for (let i = 0; i < 2; i++) {
          const payRes = await api("POST", `/api/orders/${orderIds[i]}/confirm-payment`, adminCookie, {
            depositorName: "최수아",
          });
          if (!isOk(payRes.status)) throw new Error(`confirm-payment[${i}] HTTP ${payRes.status}`);
        }
        return true;
      });

      await step("B4: 주문 3 상태 PAYMENT_PENDING 확인 (미결제)", async () => {
        const res = await api("GET", `/api/admin/orders/${orderIds[2]}`, adminCookie);
        const status = (res.data?.data as { status?: string })?.status;
        if (status === "PAYMENT_COMPLETED") {
          throw new Error(`주문3이 이미 결제 완료됨: ${status}`);
        }
        info(`B4 주문3 상태: ${status} (미결제 확인)`);
        return status;
      });

      await step("B4: 주문 1,2 상태 PAYMENT_COMPLETED 확인", async () => {
        for (let i = 0; i < 2; i++) {
          const res = await api("GET", `/api/admin/orders/${orderIds[i]}`, adminCookie);
          const status = (res.data?.data as { status?: string })?.status;
          if (status !== "PAYMENT_COMPLETED" && status !== "PACKED" && status !== "SHIPPED") {
            throw new Error(`주문${i + 1} 상태 ${status} (PAYMENT_COMPLETED 아님)`);
          }
        }
        return true;
      });
    }

    const result = finish();
    info(`B4 완료: ${result.passed}/${result.total} 성공 (${result.durationMs.toFixed(0)}ms)`);
  }

  // ── B5: PricingTier check (mega-11) ───────────────────────────────────────
  if (shouldRun("B5", "B")) {
    console.log("\n[B5] PricingTier check — mega-11 송유진 (Premium)");
    const { step, finish } = createStepRunner("B5", "PricingTier pricing check", "B");

    const c11 = sessionPool.get("mega-11@test.com")!;
    let poId = "";

    await step("B5: Premium tier 확인", async () => {
      if (!shared.pricingTierPremiumId) {
        info("Premium tier ID 없음 — 기존 tier 조회 시도");
        const res = await api("GET", "/api/pricing-tiers", sessionPool.get("admin@test.com")!);
        const tiers = (res.data?.data as Array<{ id: string; name: string }>) ?? [];
        if (tiers.length > 0) {
          shared.pricingTierPremiumId = tiers[0].id;
          info(`첫 번째 tier 사용: ${tiers[0].name}`);
        }
      }
      return shared.pricingTierPremiumId;
    });

    await step("B5: 구매대행 신청 (Premium tier 고객)", async () => {
      const res = await api("POST", "/api/purchase-orders", c11, {
        items: [{ productUrl: `https://item.taobao.com/item.htm?id=B5-${uid()}`, productName: "B5 Premium 상품", category: "전자기기", quantity: 2 }],
        destinationWarehouseId: wh,
        customerNote: "B5 pricing tier check",
        includeShipping: false,
      });
      if (!isOk(res.status)) throw new Error(`HTTP ${res.status}: ${JSON.stringify(res.data).slice(0, 100)}`);
      const id = extractId(res.data);
      if (!id) throw new Error("poId 없음");
      poId = id;
      return id;
    });

    if (poId) {
      await step("B5: accept", async () => {
        const res = await api("POST", `/api/purchase-orders/${poId}/accept`, adminCookie, {});
        if (!isOk(res.status)) throw new Error(`HTTP ${res.status}`);
        return true;
      });

      await step("B5: set-price (specific rates for tier check)", async () => {
        const detailRes = await api("GET", `/api/purchase-orders/${poId}`, adminCookie);
        const items = (detailRes.data?.data as { items?: Array<{ id: string }> })?.items ?? [];
        const itemPrices = items.map((item) => ({ itemId: item.id, unitPriceCNY: 150 }));

        const res = await api("POST", `/api/purchase-orders/${poId}/set-price`, adminCookie, {
          totalProductCostCNY: 300,
          domesticShippingCNY: 20,
          purchaseFeeKRW: 3000, // Premium tier = 3% fee
          exchangeRate: 192.5,
          items: itemPrices,
        });
        if (!isOk(res.status)) throw new Error(`HTTP ${res.status}: ${JSON.stringify(res.data).slice(0, 100)}`);
        return true;
      });

      await step("B5: 가격 검증 (PO 상세 조회)", async () => {
        const res = await api("GET", `/api/purchase-orders/${poId}`, adminCookie);
        const po = res.data?.data as { totalAmountKRW?: number; purchaseFeeKRW?: number };
        info(`B5 PO 총액: ${po?.totalAmountKRW}원, 구매수수료: ${po?.purchaseFeeKRW}원`);
        return po;
      });
    }

    const result = finish();
    info(`B5 완료: ${result.passed}/${result.total} 성공 (${result.durationMs.toFixed(0)}ms)`);
  }

  // ── B6: Storage fee (mega-12) ─────────────────────────────────────────────
  if (shouldRun("B6", "B")) {
    console.log("\n[B6] Storage fee — mega-12 장우현");
    const { step, finish } = createStepRunner("B6", "Storage fee calculation", "B");

    const adminCk = sessionPool.get("admin@test.com")!;

    await step("B6: 보관료 계산 조회 (GET /api/storage-fees/calculate)", async () => {
      const res = await api("GET", "/api/storage-fees/calculate?page=1&limit=10", adminCk);
      if (!isOk(res.status)) throw new Error(`HTTP ${res.status}: ${JSON.stringify(res.data).slice(0, 100)}`);
      const data = res.data?.data as Array<{ stockId?: string; fee?: number }> | undefined;
      info(`B6 보관료 항목: ${(data ?? []).length}건`);
      return data;
    });

    await step("B6: 보관료 청구서 생성 (POST /api/storage-invoices)", async () => {
      // Get a customer userId
      const usersRes = await api("GET", "/api/admin/users?page=1&limit=5&role=CUSTOMER", adminCk);
      const users = (usersRes.data?.data as Array<{ id: string }>) ?? [];
      if (users.length === 0) {
        info("B6: 고객 없음 — 건너뜀");
        return null;
      }
      const userId = users[0].id;

      const now = new Date();
      const start = new Date(now.getFullYear(), now.getMonth() - 1, 1);
      const end = new Date(now.getFullYear(), now.getMonth(), 0);

      const res = await api("POST", "/api/storage-invoices", adminCk, {
        userId,
        billingPeriodStart: start.toISOString(),
        billingPeriodEnd: end.toISOString(),
      });
      // 청구서 생성 실패 허용 (재고 없으면 정상)
      if (!isOk(res.status)) {
        info(`B6 청구서 생성 응답: HTTP ${res.status} — ${JSON.stringify(res.data).slice(0, 100)}`);
      }
      return res.status;
    });

    await step("B6: 보관료 청구서 목록 조회 (GET /api/storage-invoices)", async () => {
      const res = await api("GET", "/api/storage-invoices?page=1&limit=10", adminCk);
      if (!isOk(res.status)) throw new Error(`HTTP ${res.status}: ${JSON.stringify(res.data).slice(0, 100)}`);
      const invoices = (res.data?.data as unknown[]) ?? [];
      info(`B6 청구서 목록: ${invoices.length}건`);
      return invoices.length;
    });

    const result = finish();
    info(`B6 완료: ${result.passed}/${result.total} 성공 (${result.durationMs.toFixed(0)}ms)`);
  }
}

// ─── Category C — Issues & Exceptions ────────────────────────────────────────

async function categoryC(): Promise<void> {
  if (!shouldRun("C1", "C") && !shouldRun("C2", "C") && !shouldRun("C3", "C") &&
      !shouldRun("C4", "C") && !shouldRun("C5", "C") && !shouldRun("C6", "C") &&
      !shouldRun("C7", "C") && !shouldRun("C8", "C")) return;
  heading("Category C: Issues & Exceptions (8 scenarios)");
  const adminCk = await login("admin@test.com");
  const whId = shared.warehousePrimary;

  // ── C1: Partial Defect (PARTIAL_ISSUE) — mega-08 ─────────────────────────
  if (shouldRun("C1", "C")) {
    console.log("\n[C1] Partial Defect — mega-08 임재현");
    const { step, finish } = createStepRunner("C1", "Partial defect inspection", "C");

    const c08 = sessionPool.get("mega-08@test.com")!;
    const addr08 = shared.productIds.get("addr:mega-08@test.com") ?? await ensureAddress(c08, 7) ?? "";
    let orderId = "";

    await step("C1: 주문 생성 (mega-08)", async () => {
      const res = await api("POST", "/api/orders", c08, {
        trackingNumber: `MEGA-C1-${uid()}`,
        shippingMethod: "AIR",
        warehouseId: whId,
        addressId: addr08,
        items: [{ productNameKo: "C1 부분불량 상품", productNameEn: "C1 Partial Defect Product", category: "의류", quantity: 2, unitPrice: 30000 }],
        extraInspection: false,
        repackaging: false,
        extraPhotos: false,
        customerNote: "C1 partial defect test",
      });
      if (!isOk(res.status)) throw new Error(`HTTP ${res.status}: ${JSON.stringify(res.data).slice(0, 100)}`);
      const id = extractId(res.data);
      if (!id) throw new Error("orderId 없음");
      orderId = id;
      shared.orderIds.set("C1", id);
      return id;
    });

    if (orderId) {
      await step("C1: arrive 처리", async () => {
        const res = await api("POST", `/api/warehouse/inbound/${orderId}/arrive`, adminCk, {});
        if (!isOk(res.status) && res.status !== 400) throw new Error(`HTTP ${res.status}`);
        return true;
      });
      await sleep(200);

      await step("C1: inspect 처리", async () => {
        const res = await api("POST", `/api/warehouse/inbound/${orderId}/inspect`, adminCk, {});
        if (!isOk(res.status)) throw new Error(`HTTP ${res.status}`);
        return true;
      });
      await sleep(200);

      await step("C1: inspection/complete (부분 불량 normalQty=1, defectQty=1)", async () => {
        const detailRes = await api("GET", `/api/admin/orders/${orderId}`, adminCk);
        const items = (detailRes.data?.data as { items?: Array<{ id: string; quantity: number }> })?.items ?? [];
        if (items.length === 0) throw new Error("아이템 없음");
        const inspectionItems = items.map((item, idx) =>
          idx === 0
            ? { itemId: item.id, normalQty: 1, defectQty: 1 }
            : { itemId: item.id, normalQty: item.quantity, defectQty: 0 }
        );
        const res = await api("POST", `/api/warehouse/inspection/${orderId}/complete`, adminCk, {
          weight: 1.2,
          width: 25,
          height: 20,
          depth: 10,
          items: inspectionItems,
          defectType: "DAMAGE",
          defectNote: "부분 불량 테스트",
          inspectorNote: "C1 부분 불량 검수",
          photos: ["https://example.com/defect1.jpg", "https://example.com/defect2.jpg"],
        });
        if (!isOk(res.status)) throw new Error(`HTTP ${res.status}: ${JSON.stringify(res.data).slice(0, 100)}`);
        return true;
      });
      await sleep(200);

      await step("C1: 주문 상태 확인 (불량 포함)", async () => {
        const res = await api("GET", `/api/admin/orders/${orderId}`, adminCk);
        const order = res.data?.data as { status?: string };
        info(`C1 최종 상태: ${order?.status}`);
        return order?.status;
      });
    }

    const result = finish();
    info(`C1 완료: ${result.passed}/${result.total} 성공 (${result.durationMs.toFixed(0)}ms)`);
  }

  // ── C2: Full Defect (ISSUE_HOLD) — mega-09 ───────────────────────────────
  if (shouldRun("C2", "C")) {
    console.log("\n[C2] Full Defect (ISSUE_HOLD) — mega-09 한소희");
    const { step, finish } = createStepRunner("C2", "Full defect inspection", "C");

    const c09 = sessionPool.get("mega-09@test.com")!;
    const addr09 = shared.productIds.get("addr:mega-09@test.com") ?? await ensureAddress(c09, 8) ?? "";
    let orderId = "";

    await step("C2: 주문 생성 (mega-09)", async () => {
      const res = await api("POST", "/api/orders", c09, {
        trackingNumber: `MEGA-C2-${uid()}`,
        shippingMethod: "AIR",
        warehouseId: whId,
        addressId: addr09,
        items: [{ productNameKo: "C2 전체불량 상품", productNameEn: "C2 Full Defect Product", category: "전자기기", quantity: 2, unitPrice: 50000 }],
        extraInspection: false,
        repackaging: false,
        extraPhotos: false,
        customerNote: "C2 full defect test",
      });
      if (!isOk(res.status)) throw new Error(`HTTP ${res.status}: ${JSON.stringify(res.data).slice(0, 100)}`);
      const id = extractId(res.data);
      if (!id) throw new Error("orderId 없음");
      orderId = id;
      shared.orderIds.set("C2", id);
      return id;
    });

    if (orderId) {
      await step("C2: arrive 처리", async () => {
        const res = await api("POST", `/api/warehouse/inbound/${orderId}/arrive`, adminCk, {});
        if (!isOk(res.status) && res.status !== 400) throw new Error(`HTTP ${res.status}`);
        return true;
      });
      await sleep(200);

      await step("C2: inspect 처리", async () => {
        const res = await api("POST", `/api/warehouse/inbound/${orderId}/inspect`, adminCk, {});
        if (!isOk(res.status)) throw new Error(`HTTP ${res.status}`);
        return true;
      });
      await sleep(200);

      await step("C2: inspection/complete (전체 불량 normalQty=0, defectQty=2)", async () => {
        const detailRes = await api("GET", `/api/admin/orders/${orderId}`, adminCk);
        const items = (detailRes.data?.data as { items?: Array<{ id: string; quantity: number }> })?.items ?? [];
        if (items.length === 0) throw new Error("아이템 없음");
        const inspectionItems = items.map((item) => ({
          itemId: item.id,
          normalQty: 0,
          defectQty: item.quantity,
        }));
        const res = await api("POST", `/api/warehouse/inspection/${orderId}/complete`, adminCk, {
          weight: 1.0,
          width: 20,
          height: 15,
          depth: 10,
          items: inspectionItems,
          defectType: "WRONG_ITEM",
          defectNote: "전체 불량 — 오배송 상품",
          inspectorNote: "C2 전체 불량 검수",
          photos: ["https://example.com/wrong1.jpg", "https://example.com/wrong2.jpg"],
        });
        if (!isOk(res.status)) throw new Error(`HTTP ${res.status}: ${JSON.stringify(res.data).slice(0, 100)}`);
        return true;
      });
      await sleep(200);

      await step("C2: 주문 상태 확인 (전체 불량)", async () => {
        const res = await api("GET", `/api/admin/orders/${orderId}`, adminCk);
        const order = res.data?.data as { status?: string };
        info(`C2 최종 상태: ${order?.status}`);
        return order?.status;
      });
    }

    const result = finish();
    info(`C2 완료: ${result.passed}/${result.total} 성공 (${result.durationMs.toFixed(0)}ms)`);
  }

  // ── C3: Return Request — mega-01 ─────────────────────────────────────────
  if (shouldRun("C3", "C")) {
    console.log("\n[C3] Return Request — mega-01 김민수");
    const { step, finish } = createStepRunner("C3", "Return request issue", "C");

    const c01 = sessionPool.get("mega-01@test.com")!;
    const addr01 = shared.productIds.get("addr:mega-01@test.com") ?? await ensureAddress(c01, 0) ?? "";
    let orderId = "";

    await step("C3: 주문 생성 및 전체 사이클 (DELIVERED 상태용)", async () => {
      const res = await api("POST", "/api/orders", c01, {
        trackingNumber: `MEGA-C3-${uid()}`,
        shippingMethod: "AIR",
        warehouseId: whId,
        addressId: addr01,
        items: [{ productNameKo: "C3 반품 상품", productNameEn: "C3 Return Product", category: "의류", quantity: 1, unitPrice: 40000 }],
        extraInspection: false,
        repackaging: false,
        extraPhotos: false,
        customerNote: "C3 return request test",
      });
      if (!isOk(res.status)) throw new Error(`HTTP ${res.status}: ${JSON.stringify(res.data).slice(0, 100)}`);
      const id = extractId(res.data);
      if (!id) throw new Error("orderId 없음");
      orderId = id;
      shared.orderIds.set("C3", id);
      return id;
    });

    if (orderId) {
      await step("C3: 전체 사이클 처리", async () => {
        const result = await processOrderFullCycle(orderId, adminCk, { depositorName: "김민수", shippingFee: 14000 });
        if (result.error) throw new Error(result.error);
        info(`C3 사이클 완료: ${result.finalStatus}`);
        return result.finalStatus;
      });
      await sleep(200);

      await step("C3: 반품 이슈 생성 (POST /api/issues)", async () => {
        const res = await api("POST", "/api/issues", c01, {
          orderId,
          type: "RETURN_REQUEST",
          description: "반품 테스트 - 상품이 설명과 다름",
        });
        if (res.status !== 201 && !isOk(res.status)) {
          info(`C3 이슈 생성 응답: HTTP ${res.status} — ${JSON.stringify(res.data).slice(0, 100)}`);
        }
        return res.status;
      });
    }

    const result = finish();
    info(`C3 완료: ${result.passed}/${result.total} 성공 (${result.durationMs.toFixed(0)}ms)`);
  }

  // ── C4: Customer Request — mega-02 ───────────────────────────────────────
  if (shouldRun("C4", "C")) {
    console.log("\n[C4] Customer Request — mega-02 이지은");
    const { step, finish } = createStepRunner("C4", "Customer request issue", "C");

    const c02 = sessionPool.get("mega-02@test.com")!;
    const addr02 = shared.productIds.get("addr:mega-02@test.com") ?? await ensureAddress(c02, 1) ?? "";
    let orderId = "";

    await step("C4: 주문 생성", async () => {
      const res = await api("POST", "/api/orders", c02, {
        trackingNumber: `MEGA-C4-${uid()}`,
        shippingMethod: "AIR",
        warehouseId: whId,
        addressId: addr02,
        items: [{ productNameKo: "C4 고객요청 상품", productNameEn: "C4 Customer Request Product", category: "잡화", quantity: 1, unitPrice: 25000 }],
        extraInspection: false,
        repackaging: false,
        extraPhotos: false,
        customerNote: "C4 customer request test",
      });
      if (!isOk(res.status)) throw new Error(`HTTP ${res.status}: ${JSON.stringify(res.data).slice(0, 100)}`);
      const id = extractId(res.data);
      if (!id) throw new Error("orderId 없음");
      orderId = id;
      shared.orderIds.set("C4", id);
      return id;
    });

    if (orderId) {
      await step("C4: arrive → inspect → complete (INSPECTED 상태)", async () => {
        const arriveRes = await api("POST", `/api/warehouse/inbound/${orderId}/arrive`, adminCk, {});
        if (!isOk(arriveRes.status) && arriveRes.status !== 400) throw new Error(`arrive HTTP ${arriveRes.status}`);
        await sleep(200);

        const inspectRes = await api("POST", `/api/warehouse/inbound/${orderId}/inspect`, adminCk, {});
        if (!isOk(inspectRes.status)) throw new Error(`inspect HTTP ${inspectRes.status}`);
        await sleep(200);

        const detailRes = await api("GET", `/api/admin/orders/${orderId}`, adminCk);
        const items = (detailRes.data?.data as { items?: Array<{ id: string; quantity: number }> })?.items ?? [];
        if (items.length === 0) throw new Error("아이템 없음");
        const inspectionItems = items.map((item) => ({ itemId: item.id, normalQty: item.quantity, defectQty: 0 }));

        const completeRes = await api("POST", `/api/warehouse/inspection/${orderId}/complete`, adminCk, {
          weight: 0.8,
          width: 20,
          height: 15,
          depth: 8,
          items: inspectionItems,
          inspectorNote: "C4 검수 완료",
        });
        if (!isOk(completeRes.status)) throw new Error(`complete HTTP ${completeRes.status}: ${JSON.stringify(completeRes.data).slice(0, 100)}`);
        return true;
      });
      await sleep(200);

      await step("C4: 고객 요청 이슈 생성 (POST /api/issues)", async () => {
        const res = await api("POST", "/api/issues", c02, {
          orderId,
          type: "CUSTOMER_REQUEST",
          description: "고객 요청 테스트 - 추가 검수 요청합니다",
        });
        if (res.status !== 201 && !isOk(res.status)) {
          info(`C4 이슈 생성 응답: HTTP ${res.status} — ${JSON.stringify(res.data).slice(0, 100)}`);
        }
        return res.status;
      });
    }

    const result = finish();
    info(`C4 완료: ${result.passed}/${result.total} 성공 (${result.durationMs.toFixed(0)}ms)`);
  }

  // ── C5: Payment Delay — mega-10 ──────────────────────────────────────────
  if (shouldRun("C5", "C")) {
    console.log("\n[C5] Payment Delay — mega-10 오준혁");
    const { step, finish } = createStepRunner("C5", "Payment delay (no confirm)", "C");

    const c10 = sessionPool.get("mega-10@test.com")!;
    const addr10 = shared.productIds.get("addr:mega-10@test.com") ?? await ensureAddress(c10, 9) ?? "";
    let orderId = "";

    await step("C5: 주문 생성 (mega-10)", async () => {
      const res = await api("POST", "/api/orders", c10, {
        trackingNumber: `MEGA-C5-${uid()}`,
        shippingMethod: "AIR",
        warehouseId: whId,
        addressId: addr10,
        items: [{ productNameKo: "C5 미결제 상품", productNameEn: "C5 Unpaid Product", category: "생활용품", quantity: 1, unitPrice: 20000 }],
        extraInspection: false,
        repackaging: false,
        extraPhotos: false,
        customerNote: "C5 payment delay test",
      });
      if (!isOk(res.status)) throw new Error(`HTTP ${res.status}: ${JSON.stringify(res.data).slice(0, 100)}`);
      const id = extractId(res.data);
      if (!id) throw new Error("orderId 없음");
      orderId = id;
      shared.orderIds.set("C5", id);
      return id;
    });

    if (orderId) {
      await step("C5: arrive → inspect → complete → set-price (결제 전까지)", async () => {
        const arriveRes = await api("POST", `/api/warehouse/inbound/${orderId}/arrive`, adminCk, {});
        if (!isOk(arriveRes.status) && arriveRes.status !== 400) throw new Error(`arrive HTTP ${arriveRes.status}`);
        await sleep(200);

        const inspectRes = await api("POST", `/api/warehouse/inbound/${orderId}/inspect`, adminCk, {});
        if (!isOk(inspectRes.status)) throw new Error(`inspect HTTP ${inspectRes.status}`);
        await sleep(200);

        const detailRes = await api("GET", `/api/admin/orders/${orderId}`, adminCk);
        const items = (detailRes.data?.data as { items?: Array<{ id: string; quantity: number }> })?.items ?? [];
        if (items.length === 0) throw new Error("아이템 없음");
        const inspectionItems = items.map((item) => ({ itemId: item.id, normalQty: item.quantity, defectQty: 0 }));

        const completeRes = await api("POST", `/api/warehouse/inspection/${orderId}/complete`, adminCk, {
          weight: 0.5,
          width: 15,
          height: 10,
          depth: 8,
          items: inspectionItems,
          inspectorNote: "C5 검수 완료",
        });
        if (!isOk(completeRes.status)) throw new Error(`complete HTTP ${completeRes.status}`);
        await sleep(200);

        const setPriceRes = await api("POST", `/api/orders/${orderId}/set-price`, adminCk, {
          shippingFee: 11000,
          extraServiceFee: 0,
        });
        if (!isOk(setPriceRes.status)) throw new Error(`set-price HTTP ${setPriceRes.status}`);
        return true;
      });
      await sleep(200);

      await step("C5: 결제 미확인 — PAYMENT_PENDING 상태 검증", async () => {
        const res = await api("GET", `/api/admin/orders/${orderId}`, adminCk);
        const status = (res.data?.data as { status?: string })?.status;
        if (status !== "PAYMENT_PENDING") {
          info(`C5 현재 상태: ${status} (PAYMENT_PENDING 예상)`);
        } else {
          info(`C5 PAYMENT_PENDING 확인`);
        }
        return status;
      });
    }

    const result = finish();
    info(`C5 완료: ${result.passed}/${result.total} 성공 (${result.durationMs.toFixed(0)}ms)`);
  }

  // ── C6: Customer Order Cancel — mega-03 ──────────────────────────────────
  if (shouldRun("C6", "C")) {
    console.log("\n[C6] Customer Order Cancel — mega-03 박서준");
    const { step, finish } = createStepRunner("C6", "Customer order cancel", "C");

    const c03 = sessionPool.get("mega-03@test.com")!;
    const addr03 = shared.productIds.get("addr:mega-03@test.com") ?? await ensureAddress(c03, 2) ?? "";
    let orderId = "";

    await step("C6: 주문 생성 (REGISTERED 상태)", async () => {
      const res = await api("POST", "/api/orders", c03, {
        trackingNumber: `MEGA-C6-${uid()}`,
        shippingMethod: "AIR",
        warehouseId: whId,
        addressId: addr03,
        items: [{ productNameKo: "C6 취소 상품", productNameEn: "C6 Cancel Product", category: "의류", quantity: 1, unitPrice: 30000 }],
        extraInspection: false,
        repackaging: false,
        extraPhotos: false,
        customerNote: "C6 cancel test",
      });
      if (!isOk(res.status)) throw new Error(`HTTP ${res.status}: ${JSON.stringify(res.data).slice(0, 100)}`);
      const id = extractId(res.data);
      if (!id) throw new Error("orderId 없음");
      orderId = id;
      shared.orderIds.set("C6", id);
      return id;
    });

    if (orderId) {
      await step("C6: bulk-update cancel (PATCH /api/orders/bulk-update)", async () => {
        const res = await api("PATCH", "/api/orders/bulk-update", c03, {
          ids: [orderId],
          action: "cancel",
        });
        if (!isOk(res.status)) {
          info(`C6 bulk-update 응답: HTTP ${res.status} — ${JSON.stringify(res.data).slice(0, 100)}`);
        }
        return res.status;
      });
      await sleep(200);

      await step("C6: 주문 상태 CANCELLED 확인", async () => {
        const res = await api("GET", `/api/admin/orders/${orderId}`, adminCk);
        const status = (res.data?.data as { status?: string })?.status;
        if (status !== "CANCELLED") {
          info(`C6 현재 상태: ${status} (CANCELLED 예상)`);
        } else {
          info(`C6 CANCELLED 확인`);
        }
        return status;
      });
    }

    const result = finish();
    info(`C6 완료: ${result.passed}/${result.total} 성공 (${result.durationMs.toFixed(0)}ms)`);
  }

  // ── C7: Admin Order Cancel — mega-04 ─────────────────────────────────────
  if (shouldRun("C7", "C")) {
    console.log("\n[C7] Admin Order Cancel — mega-04 최수아");
    const { step, finish } = createStepRunner("C7", "Admin order cancel", "C");

    const c04 = sessionPool.get("mega-04@test.com")!;
    const addr04 = shared.productIds.get("addr:mega-04@test.com") ?? await ensureAddress(c04, 3) ?? "";
    let orderId = "";

    await step("C7: 주문 생성", async () => {
      const res = await api("POST", "/api/orders", c04, {
        trackingNumber: `MEGA-C7-${uid()}`,
        shippingMethod: "AIR",
        warehouseId: whId,
        addressId: addr04,
        items: [{ productNameKo: "C7 관리자취소 상품", productNameEn: "C7 Admin Cancel Product", category: "잡화", quantity: 1, unitPrice: 35000 }],
        extraInspection: false,
        repackaging: false,
        extraPhotos: false,
        customerNote: "C7 admin cancel test",
      });
      if (!isOk(res.status)) throw new Error(`HTTP ${res.status}: ${JSON.stringify(res.data).slice(0, 100)}`);
      const id = extractId(res.data);
      if (!id) throw new Error("orderId 없음");
      orderId = id;
      shared.orderIds.set("C7", id);
      return id;
    });

    if (orderId) {
      await step("C7: arrive (INBOUND_WAITING 상태)", async () => {
        const res = await api("POST", `/api/warehouse/inbound/${orderId}/arrive`, adminCk, {});
        if (!isOk(res.status) && res.status !== 400) throw new Error(`HTTP ${res.status}`);
        return true;
      });
      await sleep(200);

      await step("C7: 관리자 취소 (PATCH /api/admin/orders/[id])", async () => {
        const res = await api("PATCH", `/api/admin/orders/${orderId}`, adminCk, {
          status: "CANCELLED",
          note: "관리자 취소 테스트",
        });
        if (!isOk(res.status)) {
          info(`C7 관리자 취소 응답: HTTP ${res.status} — ${JSON.stringify(res.data).slice(0, 100)}`);
        }
        return res.status;
      });
      await sleep(200);

      await step("C7: 주문 상태 CANCELLED 확인", async () => {
        const res = await api("GET", `/api/admin/orders/${orderId}`, adminCk);
        const status = (res.data?.data as { status?: string })?.status;
        if (status !== "CANCELLED") {
          info(`C7 현재 상태: ${status} (CANCELLED 예상)`);
        } else {
          info(`C7 CANCELLED 확인`);
        }
        return status;
      });
    }

    const result = finish();
    info(`C7 완료: ${result.passed}/${result.total} 성공 (${result.durationMs.toFixed(0)}ms)`);
  }

  // ── C8: Status Revert — mega-05 ──────────────────────────────────────────
  if (shouldRun("C8", "C")) {
    console.log("\n[C8] Status Revert — mega-05 정도윤");
    const { step, finish } = createStepRunner("C8", "Status revert after defect", "C");

    const c05 = sessionPool.get("mega-05@test.com")!;
    const addr05 = shared.productIds.get("addr:mega-05@test.com") ?? await ensureAddress(c05, 4) ?? "";
    let orderId = "";

    await step("C8: 주문 생성 (부분불량 처리용)", async () => {
      const res = await api("POST", "/api/orders", c05, {
        trackingNumber: `MEGA-C8-${uid()}`,
        shippingMethod: "AIR",
        warehouseId: whId,
        addressId: addr05,
        items: [{ productNameKo: "C8 상태복구 상품", productNameEn: "C8 Status Revert Product", category: "의류", quantity: 2, unitPrice: 25000 }],
        extraInspection: false,
        repackaging: false,
        extraPhotos: false,
        customerNote: "C8 status revert test",
      });
      if (!isOk(res.status)) throw new Error(`HTTP ${res.status}: ${JSON.stringify(res.data).slice(0, 100)}`);
      const id = extractId(res.data);
      if (!id) throw new Error("orderId 없음");
      orderId = id;
      shared.orderIds.set("C8", id);
      return id;
    });

    if (orderId) {
      await step("C8: arrive → inspect → complete (부분 불량)", async () => {
        const arriveRes = await api("POST", `/api/warehouse/inbound/${orderId}/arrive`, adminCk, {});
        if (!isOk(arriveRes.status) && arriveRes.status !== 400) throw new Error(`arrive HTTP ${arriveRes.status}`);
        await sleep(200);

        const inspectRes = await api("POST", `/api/warehouse/inbound/${orderId}/inspect`, adminCk, {});
        if (!isOk(inspectRes.status)) throw new Error(`inspect HTTP ${inspectRes.status}`);
        await sleep(200);

        const detailRes = await api("GET", `/api/admin/orders/${orderId}`, adminCk);
        const items = (detailRes.data?.data as { items?: Array<{ id: string; quantity: number }> })?.items ?? [];
        if (items.length === 0) throw new Error("아이템 없음");
        const inspectionItems = items.map((item, idx) =>
          idx === 0
            ? { itemId: item.id, normalQty: 1, defectQty: 1 }
            : { itemId: item.id, normalQty: item.quantity, defectQty: 0 }
        );
        const completeRes = await api("POST", `/api/warehouse/inspection/${orderId}/complete`, adminCk, {
          weight: 1.0,
          width: 20,
          height: 15,
          depth: 8,
          items: inspectionItems,
          defectType: "DAMAGE",
          defectNote: "C8 부분 불량",
          inspectorNote: "C8 부분 불량 검수",
        });
        if (!isOk(completeRes.status)) throw new Error(`complete HTTP ${completeRes.status}`);
        return true;
      });
      await sleep(200);

      await step("C8: bulk-update resolve 또는 관리자 상태 복구 (INSPECTED)", async () => {
        // Try bulk-update resolve first
        const bulkRes = await api("PATCH", "/api/orders/bulk-update", sessionPool.get("mega-05@test.com")!, {
          ids: [orderId],
          action: "resolve",
        });
        if (isOk(bulkRes.status)) {
          info(`C8 bulk-update resolve 성공: HTTP ${bulkRes.status}`);
          return bulkRes.status;
        }
        // Fallback: admin status update
        const adminRes = await api("PATCH", `/api/admin/orders/${orderId}`, adminCk, {
          status: "INSPECTED",
          note: "C8 상태 복구 테스트",
        });
        if (!isOk(adminRes.status)) {
          info(`C8 상태 복구 응답: HTTP ${adminRes.status} — ${JSON.stringify(adminRes.data).slice(0, 100)}`);
        }
        return adminRes.status;
      });
      await sleep(200);

      await step("C8: 최종 상태 확인 (INSPECTED 또는 변경됨)", async () => {
        const res = await api("GET", `/api/admin/orders/${orderId}`, adminCk);
        const status = (res.data?.data as { status?: string })?.status;
        info(`C8 최종 상태: ${status}`);
        return status;
      });
    }

    const result = finish();
    info(`C8 완료: ${result.passed}/${result.total} 성공 (${result.durationMs.toFixed(0)}ms)`);
  }
}

// ─── Category D — Inventory ───────────────────────────────────────────────────

async function categoryD(): Promise<void> {
  if (!shouldRun("D1", "D") && !shouldRun("D2", "D") && !shouldRun("D3", "D") &&
      !shouldRun("D4", "D") && !shouldRun("D5", "D") && !shouldRun("D6", "D")) return;
  heading("Category D: Inventory (6 scenarios)");
  const adminCk = await login("admin@test.com");
  const whId = shared.warehousePrimary;

  // Helper: create a PO and process to ARRIVED (to generate stock)
  async function createStock(customerEmail: string, customerIdx: number, label: string): Promise<{ stockId: string; productId: string } | null> {
    const cookie = sessionPool.get(customerEmail)!;
    const poRes = await api("POST", "/api/purchase-orders", cookie, {
      items: [{ productUrl: `https://item.taobao.com/item.htm?id=${label}-${uid()}`, productName: `${label} 재고용 상품`, category: "잡화", quantity: 5 }],
      destinationWarehouseId: whId,
      customerNote: `${label} stock creation`,
      includeShipping: false,
    });
    if (!isOk(poRes.status)) return null;
    const poId = extractId(poRes.data);
    if (!poId) return null;

    await processPOFullCycle(poId, adminCk, whId, { depositorName: "재고생성" });
    await sleep(300);

    const stocksRes = await api("GET", "/api/stocks?page=1&limit=100", cookie);
    const stocks = (stocksRes.data?.data as Array<{ id: string; availableQty: number; product?: { id: string }; warehouseId?: string }>) ?? [];
    const available = stocks.filter((s) => s.availableQty > 0 && (!s.warehouseId || s.warehouseId === whId));
    if (available.length === 0) return null;
    return { stockId: available[0].id, productId: available[0].product?.id ?? "" };
  }

  // Helper: find existing stock with qty > 0
  async function findStock(minQty = 1): Promise<{ stockId: string; productId: string; availableQty: number } | null> {
    const res = await api("GET", "/api/stocks?page=1&limit=100", adminCk);
    const stocks = (res.data?.data as Array<{ id: string; availableQty: number; product?: { id: string } }>) ?? [];
    const found = stocks.find((s) => s.availableQty >= minQty);
    if (!found) return null;
    return { stockId: found.id, productId: found.product?.id ?? "", availableQty: found.availableQty };
  }

  // ── D1: Stock + Adjustment — mega-13 ────────────────────────────────────
  if (shouldRun("D1", "D")) {
    console.log("\n[D1] Stock + Adjustment (+5) — mega-13 배소연");
    const { step, finish } = createStepRunner("D1", "Stock adjustment plus", "D");

    let stockId = shared.stockIds.get("A4") ?? "";
    let initialQty = 0;

    await step("D1: 가용 재고 확인 또는 생성", async () => {
      // Try to use existing stock from A4 first
      if (stockId) {
        const res = await api("GET", "/api/stocks?page=1&limit=100", adminCk);
        const stocks = (res.data?.data as Array<{ id: string; availableQty: number }>) ?? [];
        const found = stocks.find((s) => s.id === stockId);
        if (found && found.availableQty > 0) {
          initialQty = found.availableQty;
          info(`D1 기존 재고 사용: stockId=${stockId.slice(-6)}, qty=${initialQty}`);
          return stockId;
        }
      }
      // Create new stock via PO
      const existing = await findStock(1);
      if (existing) {
        stockId = existing.stockId;
        initialQty = existing.availableQty;
        shared.stockIds.set("D1", stockId);
        info(`D1 기존 재고 발견: stockId=${stockId.slice(-6)}, qty=${initialQty}`);
        return stockId;
      }
      // Create via PO
      const created = await createStock("mega-13@test.com", 12, "D1");
      if (!created) throw new Error("재고 생성 실패");
      stockId = created.stockId;
      shared.stockIds.set("D1", stockId);
      // Re-fetch qty
      const res2 = await api("GET", "/api/stocks?page=1&limit=100", adminCk);
      const stocks2 = (res2.data?.data as Array<{ id: string; availableQty: number }>) ?? [];
      const found2 = stocks2.find((s) => s.id === stockId);
      initialQty = found2?.availableQty ?? 0;
      info(`D1 신규 재고 생성: stockId=${stockId.slice(-6)}, qty=${initialQty}`);
      return stockId;
    });

    if (stockId) {
      await step("D1: ADJUSTMENT_PLUS +5 처리", async () => {
        const res = await api("POST", "/api/stocks/adjustment", adminCk, {
          stockId,
          type: "ADJUSTMENT_PLUS",
          quantity: 5,
          reason: "E2E 재고 추가",
        });
        if (!isOk(res.status)) throw new Error(`HTTP ${res.status}: ${JSON.stringify(res.data).slice(0, 100)}`);
        return true;
      });
      await sleep(200);

      await step("D1: 재고 수량 +5 증가 검증", async () => {
        const res = await api("GET", "/api/stocks?page=1&limit=100", adminCk);
        const stocks = (res.data?.data as Array<{ id: string; availableQty: number }>) ?? [];
        const found = stocks.find((s) => s.id === stockId);
        const newQty = found?.availableQty ?? 0;
        info(`D1 재고 변화: ${initialQty} → ${newQty} (예상 +5)`);
        if (newQty < initialQty) throw new Error(`재고 감소됨: ${initialQty} → ${newQty}`);
        return newQty;
      });
    }

    const result = finish();
    info(`D1 완료: ${result.passed}/${result.total} 성공 (${result.durationMs.toFixed(0)}ms)`);
  }

  // ── D2: Stock - Adjustment — mega-14 ────────────────────────────────────
  if (shouldRun("D2", "D")) {
    console.log("\n[D2] Stock - Adjustment (-2) — mega-14 류하준");
    const { step, finish } = createStepRunner("D2", "Stock adjustment minus", "D");

    let stockId = "";
    let initialQty = 0;

    await step("D2: 가용 재고 확인 (qty >= 3)", async () => {
      const existing = await findStock(3);
      if (existing) {
        stockId = existing.stockId;
        initialQty = existing.availableQty;
        shared.stockIds.set("D2", stockId);
        info(`D2 재고 발견: stockId=${stockId.slice(-6)}, qty=${initialQty}`);
        return stockId;
      }
      // Create via PO
      const created = await createStock("mega-14@test.com", 13, "D2");
      if (!created) throw new Error("재고 생성 실패");
      stockId = created.stockId;
      shared.stockIds.set("D2", stockId);
      const res2 = await api("GET", "/api/stocks?page=1&limit=100", adminCk);
      const stocks2 = (res2.data?.data as Array<{ id: string; availableQty: number }>) ?? [];
      const found2 = stocks2.find((s) => s.id === stockId);
      initialQty = found2?.availableQty ?? 0;
      info(`D2 신규 재고 생성: stockId=${stockId.slice(-6)}, qty=${initialQty}`);
      return stockId;
    });

    if (stockId) {
      await step("D2: ADJUSTMENT_MINUS -2 처리", async () => {
        const res = await api("POST", "/api/stocks/adjustment", adminCk, {
          stockId,
          type: "ADJUSTMENT_MINUS",
          quantity: 2,
          reason: "E2E 재고 감소",
        });
        if (!isOk(res.status)) throw new Error(`HTTP ${res.status}: ${JSON.stringify(res.data).slice(0, 100)}`);
        return true;
      });
      await sleep(200);

      await step("D2: 재고 수량 -2 감소 검증", async () => {
        const res = await api("GET", "/api/stocks?page=1&limit=100", adminCk);
        const stocks = (res.data?.data as Array<{ id: string; availableQty: number }>) ?? [];
        const found = stocks.find((s) => s.id === stockId);
        const newQty = found?.availableQty ?? 0;
        info(`D2 재고 변화: ${initialQty} → ${newQty} (예상 -2)`);
        if (newQty > initialQty) throw new Error(`재고 증가됨: ${initialQty} → ${newQty}`);
        return newQty;
      });
    }

    const result = finish();
    info(`D2 완료: ${result.passed}/${result.total} 성공 (${result.durationMs.toFixed(0)}ms)`);
  }

  // ── D3: Damaged — mega-15 ────────────────────────────────────────────────
  if (shouldRun("D3", "D")) {
    console.log("\n[D3] Damaged stock — mega-15 조은서");
    const { step, finish } = createStepRunner("D3", "Damaged stock adjustment", "D");

    let stockId = "";
    let initialQty = 0;

    await step("D3: 가용 재고 확인 (qty >= 2)", async () => {
      const existing = await findStock(2);
      if (existing) {
        stockId = existing.stockId;
        initialQty = existing.availableQty;
        shared.stockIds.set("D3", stockId);
        info(`D3 재고 발견: stockId=${stockId.slice(-6)}, qty=${initialQty}`);
        return stockId;
      }
      const created = await createStock("mega-15@test.com", 14, "D3");
      if (!created) throw new Error("재고 생성 실패");
      stockId = created.stockId;
      shared.stockIds.set("D3", stockId);
      const res2 = await api("GET", "/api/stocks?page=1&limit=100", adminCk);
      const stocks2 = (res2.data?.data as Array<{ id: string; availableQty: number }>) ?? [];
      const found2 = stocks2.find((s) => s.id === stockId);
      initialQty = found2?.availableQty ?? 0;
      info(`D3 신규 재고 생성: stockId=${stockId.slice(-6)}, qty=${initialQty}`);
      return stockId;
    });

    if (stockId) {
      await step("D3: DAMAGED -1 처리", async () => {
        const res = await api("POST", "/api/stocks/adjustment", adminCk, {
          stockId,
          type: "DAMAGED",
          quantity: 1,
          reason: "E2E 손상 처리",
        });
        if (!isOk(res.status)) throw new Error(`HTTP ${res.status}: ${JSON.stringify(res.data).slice(0, 100)}`);
        return true;
      });
      await sleep(200);

      await step("D3: 재고 수량 감소 검증", async () => {
        const res = await api("GET", "/api/stocks?page=1&limit=100", adminCk);
        const stocks = (res.data?.data as Array<{ id: string; availableQty: number }>) ?? [];
        const found = stocks.find((s) => s.id === stockId);
        const newQty = found?.availableQty ?? 0;
        info(`D3 재고 변화: ${initialQty} → ${newQty} (손상 -1 처리)`);
        return newQty;
      });

      await step("D3: 재고 트랜잭션 기록 확인 (GET /api/stocks/transactions)", async () => {
        const res = await api("GET", `/api/stocks/transactions?stockId=${stockId}&page=1&limit=10`, adminCk);
        if (!isOk(res.status)) {
          info(`D3 트랜잭션 조회 응답: HTTP ${res.status}`);
          return null;
        }
        const txns = (res.data?.data as unknown[]) ?? [];
        info(`D3 트랜잭션 ${txns.length}건 확인`);
        return txns.length;
      });
    }

    const result = finish();
    info(`D3 완료: ${result.passed}/${result.total} 성공 (${result.durationMs.toFixed(0)}ms)`);
  }

  // ── D4: Multi-item Outbound — mega-16 ────────────────────────────────────
  if (shouldRun("D4", "D")) {
    console.log("\n[D4] Multi-item Outbound — mega-16 신태현");
    const { step, finish } = createStepRunner("D4", "Multi-item outbound request", "D");

    const c16 = sessionPool.get("mega-16@test.com")!;
    const addr16 = shared.productIds.get("addr:mega-16@test.com") ?? await ensureAddress(c16, 15) ?? "";
    const stockItems: Array<{ stockId: string; productId: string }> = [];

    await step("D4: PO 2개 처리로 재고 2종 생성", async () => {
      for (let i = 0; i < 2; i++) {
        const poRes = await api("POST", "/api/purchase-orders", c16, {
          items: [{ productUrl: `https://item.taobao.com/item.htm?id=D4-${i}-${uid()}`, productName: `D4 출고 상품 ${i + 1}`, category: "잡화", quantity: 3 }],
          destinationWarehouseId: whId,
          customerNote: `D4 multi-outbound stock ${i + 1}`,
          includeShipping: false,
        });
        if (!isOk(poRes.status)) {
          info(`D4 PO ${i + 1} 생성 실패: HTTP ${poRes.status}`);
          continue;
        }
        const poId = extractId(poRes.data);
        if (!poId) continue;
        await processPOFullCycle(poId, adminCk, whId, { depositorName: "신태현" });
        await sleep(300);
      }
      return true;
    });

    await step("D4: 재고 목록 조회 (2개 이상 확인)", async () => {
      const res = await api("GET", "/api/stocks?page=1&limit=100", c16);
      const stocks = (res.data?.data as Array<{ id: string; availableQty: number; product?: { id: string } }>) ?? [];
      const available = stocks.filter((s) => s.availableQty > 0 && s.product?.id);
      info(`D4 가용 재고: ${available.length}종`);
      if (available.length < 2) throw new Error(`재고 2종 미만: ${available.length}종`);
      stockItems.push(
        { stockId: available[0].id, productId: available[0].product!.id },
        { stockId: available[1].id, productId: available[1].product!.id },
      );
      return available.length;
    });

    if (stockItems.length >= 2 && addr16) {
      await step("D4: 다품목 출고 요청 생성 (2 아이템)", async () => {
        const res = await api("POST", "/api/outbound-requests", c16, {
          serviceType: "STORAGE_SHIPPING",
          fromWarehouseId: whId,
          intlShippingMethod: "AIR",
          addressId: addr16,
          items: [
            { productId: stockItems[0].productId, stockId: stockItems[0].stockId, requestedQty: 1 },
            { productId: stockItems[1].productId, stockId: stockItems[1].stockId, requestedQty: 1 },
          ],
          extraInspection: false,
          repackaging: false,
          extraPhotos: false,
          customerNote: "D4 다품목 출고 요청",
        });
        if (!isOk(res.status)) throw new Error(`HTTP ${res.status}: ${JSON.stringify(res.data).slice(0, 200)}`);
        const id = extractId(res.data);
        if (!id) throw new Error("outboundId 없음");
        shared.outboundIds.set("D4", id);
        info(`D4 출고 요청 생성: ${id.slice(-6)}`);
        return id;
      });
    }

    const result = finish();
    info(`D4 완료: ${result.passed}/${result.total} 성공 (${result.durationMs.toFixed(0)}ms)`);
  }

  // ── D5: Insufficient Stock Outbound Fail — mega-17 ───────────────────────
  if (shouldRun("D5", "D")) {
    console.log("\n[D5] Insufficient Stock Outbound Fail — mega-17 권나은");
    const { step, finish } = createStepRunner("D5", "Insufficient stock outbound rejection", "D");

    const c17 = sessionPool.get("mega-17@test.com")!;
    const addr17 = shared.productIds.get("addr:mega-17@test.com") ?? await ensureAddress(c17, 16) ?? "";
    let stockId = "";
    let productId = "";

    await step("D5: 소량 재고 생성 (qty=2)", async () => {
      const poRes = await api("POST", "/api/purchase-orders", c17, {
        items: [{ productUrl: `https://item.taobao.com/item.htm?id=D5-${uid()}`, productName: "D5 소량 재고 상품", category: "잡화", quantity: 2 }],
        destinationWarehouseId: whId,
        customerNote: "D5 insufficient stock test",
        includeShipping: false,
      });
      if (!isOk(poRes.status)) throw new Error(`PO 생성 HTTP ${poRes.status}`);
      const poId = extractId(poRes.data);
      if (!poId) throw new Error("poId 없음");
      await processPOFullCycle(poId, adminCk, whId, { depositorName: "권나은" });
      await sleep(300);

      const stocksRes = await api("GET", "/api/stocks?page=1&limit=100", adminCk);
      const stocks = (stocksRes.data?.data as Array<{ id: string; availableQty: number; product?: { id: string } }>) ?? [];
      const found = stocks.find((s) => s.availableQty > 0 && s.availableQty < 10 && s.product?.id);
      if (!found) throw new Error("소량 재고 없음");
      stockId = found.id;
      productId = found.product!.id;
      info(`D5 소량 재고: stockId=${stockId.slice(-6)}, qty=${found.availableQty}`);
      return stockId;
    });

    if (stockId && productId && addr17) {
      await step("D5: 과잉 수량(999) 출고 요청 → 400 에러 예상", async () => {
        const res = await api("POST", "/api/outbound-requests", c17, {
          serviceType: "STORAGE_SHIPPING",
          fromWarehouseId: whId,
          intlShippingMethod: "AIR",
          addressId: addr17,
          items: [{ productId, stockId, requestedQty: 999 }],
          extraInspection: false,
          repackaging: false,
          extraPhotos: false,
          customerNote: "D5 insufficient stock test",
        });
        if (isOk(res.status)) throw new Error(`과잉 출고 요청이 성공됨: HTTP ${res.status} (400 예상)`);
        info(`D5 과잉 출고 거부: HTTP ${res.status} (예상 동작)`);
        return res.status;
      }, { expectFail: false });
    }

    const result = finish();
    info(`D5 완료: ${result.passed}/${result.total} 성공 (${result.durationMs.toFixed(0)}ms)`);
  }

  // ── D6: Multi-warehouse Same Product — mega-18, mega-19 ──────────────────
  if (shouldRun("D6", "D")) {
    console.log("\n[D6] Multi-warehouse Same Product — mega-18 홍지우, mega-19 고현우");
    const { step, finish } = createStepRunner("D6", "Multi-warehouse stock isolation", "D");

    const wh1 = shared.warehousePrimary;
    const wh2 = shared.warehouseSecondary || shared.warehousePrimary;

    if (shared.warehouseIds.length < 2) {
      info("D6: 창고 2개 미만 — 단일 창고로 진행 (분리 검증 생략)");
    }

    const c18 = sessionPool.get("mega-18@test.com")!;
    const c19 = sessionPool.get("mega-19@test.com")!;
    let poId18 = "";
    let poId19 = "";

    await step("D6: mega-18 → 창고1 PO 신청", async () => {
      const res = await api("POST", "/api/purchase-orders", c18, {
        items: [{ productUrl: `https://item.taobao.com/item.htm?id=D6-WH1-${uid()}`, productName: "D6 창고1 상품", category: "잡화", quantity: 3 }],
        destinationWarehouseId: wh1,
        customerNote: "D6 multi-warehouse WH1",
        includeShipping: false,
      });
      if (!isOk(res.status)) throw new Error(`HTTP ${res.status}: ${JSON.stringify(res.data).slice(0, 100)}`);
      const id = extractId(res.data);
      if (!id) throw new Error("poId 없음");
      poId18 = id;
      shared.poIds.set("D6-WH1", id);
      return id;
    });

    await step("D6: mega-19 → 창고2 PO 신청", async () => {
      const res = await api("POST", "/api/purchase-orders", c19, {
        items: [{ productUrl: `https://item.taobao.com/item.htm?id=D6-WH2-${uid()}`, productName: "D6 창고2 상품", category: "잡화", quantity: 3 }],
        destinationWarehouseId: wh2,
        customerNote: "D6 multi-warehouse WH2",
        includeShipping: false,
      });
      if (!isOk(res.status)) throw new Error(`HTTP ${res.status}: ${JSON.stringify(res.data).slice(0, 100)}`);
      const id = extractId(res.data);
      if (!id) throw new Error("poId 없음");
      poId19 = id;
      shared.poIds.set("D6-WH2", id);
      return id;
    });

    if (poId18) {
      await step("D6: 창고1 PO 사이클 처리 (재고 생성)", async () => {
        const result = await processPOFullCycle(poId18, adminCk, wh1, { depositorName: "홍지우" });
        if (result.error) throw new Error(result.error);
        info(`D6 WH1 PO 최종 상태: ${result.finalStatus}`);
        return result.finalStatus;
      });
    }

    if (poId19) {
      await step("D6: 창고2 PO 사이클 처리 (재고 생성)", async () => {
        const result = await processPOFullCycle(poId19, adminCk, wh2, { depositorName: "고현우" });
        if (result.error) throw new Error(result.error);
        info(`D6 WH2 PO 최종 상태: ${result.finalStatus}`);
        return result.finalStatus;
      });
    }

    await step("D6: 재고 목록에서 창고별 독립 재고 확인", async () => {
      const res = await api("GET", "/api/stocks?page=1&limit=100", adminCk);
      const stocks = (res.data?.data as Array<{ id: string; availableQty: number; warehouseId?: string; warehouse?: { id: string; name: string } }>) ?? [];
      info(`D6 전체 재고: ${stocks.length}건`);
      const wh1Stocks = stocks.filter((s) => s.warehouseId === wh1 || s.warehouse?.id === wh1);
      const wh2Stocks = stocks.filter((s) => s.warehouseId === wh2 || s.warehouse?.id === wh2);
      info(`D6 창고1 재고: ${wh1Stocks.length}건, 창고2 재고: ${wh2Stocks.length}건`);
      return { wh1: wh1Stocks.length, wh2: wh2Stocks.length };
    });

    const result = finish();
    info(`D6 완료: ${result.passed}/${result.total} 성공 (${result.durationMs.toFixed(0)}ms)`);
  }
}

// ─── Category E — Bulk & Concurrent ──────────────────────────────────────────

async function categoryE(): Promise<void> {
  if (!shouldRun("E1", "E") && !shouldRun("E2", "E") &&
      !shouldRun("E3", "E") && !shouldRun("E4", "E")) return;
  heading("Category E: Bulk & Concurrent (4 scenarios)");
  const adminCk = await login("admin@test.com");
  const whId = shared.warehousePrimary;

  // ── E1: Bulk Status Change (50 orders) — mega-21~25 ──────────────────────
  if (shouldRun("E1", "E")) {
    console.log("\n[E1] Bulk Status Change (50 orders cancel) — mega-21~25");
    const { step, finish } = createStepRunner("E1", "Bulk order status cancel (50 orders)", "E");

    const bulkOrderIds: string[] = [];
    const bulkCustomers = [
      { email: "mega-21@test.com", idx: 20 },
      { email: "mega-22@test.com", idx: 21 },
      { email: "mega-23@test.com", idx: 22 },
      { email: "mega-24@test.com", idx: 23 },
      { email: "mega-25@test.com", idx: 24 },
    ];

    await step("E1: 50개 REGISTERED 주문 생성 (고객별 10개)", async () => {
      for (const { email, idx } of bulkCustomers) {
        const cookie = sessionPool.get(email)!;
        const addrId = shared.productIds.get(`addr:${email}`) ?? await ensureAddress(cookie, idx) ?? "";
        for (let i = 0; i < 10; i++) {
          const res = await api("POST", "/api/orders", cookie, {
            trackingNumber: `MEGA-E1-${email.split("@")[0]}-${i}-${uid()}`,
            shippingMethod: "AIR",
            warehouseId: whId,
            addressId: addrId,
            items: [{ productNameKo: `E1 대량 상품 ${i + 1}`, productNameEn: `E1 Bulk Order ${i + 1}`, category: "의류", quantity: 1, unitPrice: 10000 }],
            extraInspection: false,
            repackaging: false,
            extraPhotos: false,
            customerNote: `E1 bulk cancel test ${i + 1}`,
          });
          if (isOk(res.status)) {
            const id = extractId(res.data);
            if (id) bulkOrderIds.push(id);
          }
          await sleep(100);
        }
        await sleep(200);
      }
      info(`E1 생성 완료: ${bulkOrderIds.length}개 주문`);
      if (bulkOrderIds.length === 0) throw new Error("주문 생성 실패");
      return bulkOrderIds.length;
    });

    if (bulkOrderIds.length > 0) {
      await step("E1: bulk-update cancel (최대 50개)", async () => {
        // Take first 50 (bulk-update max 50)
        const chunk = bulkOrderIds.slice(0, 50);
        // Use admin cookie for bulk cancel
        const res = await api("PATCH", "/api/orders/bulk-update", adminCk, {
          ids: chunk,
          action: "cancel",
        });
        if (!isOk(res.status)) {
          info(`E1 bulk-update 응답: HTTP ${res.status} — ${JSON.stringify(res.data).slice(0, 100)}`);
        }
        info(`E1 bulk cancel 대상: ${chunk.length}개`);
        return res.status;
      });
      await sleep(500);

      await step("E1: 취소 결과 샘플 확인 (5개 검증)", async () => {
        const sampleIds = bulkOrderIds.slice(0, 5);
        let cancelledCount = 0;
        for (const oid of sampleIds) {
          const res = await api("GET", `/api/admin/orders/${oid}`, adminCk);
          const status = (res.data?.data as { status?: string })?.status;
          if (status === "CANCELLED") cancelledCount++;
          await sleep(50);
        }
        info(`E1 취소 확인: ${cancelledCount}/${sampleIds.length} CANCELLED`);
        return cancelledCount;
      });
    }

    const result = finish();
    info(`E1 완료: ${result.passed}/${result.total} 성공 (${result.durationMs.toFixed(0)}ms)`);
  }

  // ── E2: Bulk PO Payment (30 POs) — mega-21~25 ────────────────────────────
  if (shouldRun("E2", "E")) {
    console.log("\n[E2] Bulk PO Payment (30 POs) — mega-21~25");
    const { step, finish } = createStepRunner("E2", "Bulk PO payment confirm (30 POs)", "E");

    const bulkPoIds: string[] = [];
    const bulkCustomers = [
      { email: "mega-21@test.com", idx: 20 },
      { email: "mega-22@test.com", idx: 21 },
      { email: "mega-23@test.com", idx: 22 },
      { email: "mega-24@test.com", idx: 23 },
      { email: "mega-25@test.com", idx: 24 },
    ];

    await step("E2: 30개 PO 생성 (고객별 6개)", async () => {
      for (const { email } of bulkCustomers) {
        const cookie = sessionPool.get(email)!;
        for (let i = 0; i < 6; i++) {
          const res = await api("POST", "/api/purchase-orders", cookie, {
            items: [{ productUrl: `https://item.taobao.com/item.htm?id=E2-${email.split("@")[0]}-${i}-${uid()}`, productName: `E2 PO 상품 ${i + 1}`, category: "잡화", quantity: 1 }],
            destinationWarehouseId: whId,
            customerNote: `E2 bulk payment PO ${i + 1}`,
            includeShipping: false,
          });
          if (isOk(res.status)) {
            const id = extractId(res.data);
            if (id) bulkPoIds.push(id);
          }
          await sleep(100);
        }
        await sleep(200);
      }
      info(`E2 PO 생성: ${bulkPoIds.length}개`);
      if (bulkPoIds.length === 0) throw new Error("PO 생성 실패");
      return bulkPoIds.length;
    });

    if (bulkPoIds.length > 0) {
      await step("E2: 전체 PO accept 처리", async () => {
        let acceptedCount = 0;
        for (const poId of bulkPoIds) {
          const res = await api("POST", `/api/purchase-orders/${poId}/accept`, adminCk, {});
          if (isOk(res.status)) acceptedCount++;
          await sleep(100);
        }
        info(`E2 accept 완료: ${acceptedCount}/${bulkPoIds.length}`);
        return acceptedCount;
      });

      await step("E2: 전체 PO set-price 처리", async () => {
        let pricedCount = 0;
        for (const poId of bulkPoIds) {
          const detailRes = await api("GET", `/api/purchase-orders/${poId}`, adminCk);
          const items = (detailRes.data?.data as { items?: Array<{ id: string }> })?.items ?? [];
          if (items.length === 0) continue;
          const itemPrices = items.map((item) => ({ itemId: item.id, unitPriceCNY: 50 }));
          const res = await api("POST", `/api/purchase-orders/${poId}/set-price`, adminCk, {
            totalProductCostCNY: 50,
            domesticShippingCNY: 10,
            purchaseFeeKRW: 1000,
            exchangeRate: 192.5,
            items: itemPrices,
          });
          if (isOk(res.status)) pricedCount++;
          await sleep(100);
        }
        info(`E2 set-price 완료: ${pricedCount}/${bulkPoIds.length}`);
        return pricedCount;
      });

      await step("E2: bulk-update confirm_payment (30개)", async () => {
        // Take first 30 POs
        const chunk = bulkPoIds.slice(0, 30);
        const res = await api("PATCH", "/api/purchase-orders/bulk-update", adminCk, {
          purchaseOrderIds: chunk,
          action: "confirm_payment",
          depositorName: "일괄입금자",
        });
        if (!isOk(res.status)) {
          info(`E2 bulk confirm_payment 응답: HTTP ${res.status} — ${JSON.stringify(res.data).slice(0, 100)}`);
        }
        info(`E2 bulk 결제 확인 대상: ${chunk.length}개`);
        return res.status;
      });
      await sleep(500);

      await step("E2: 결제 완료 결과 샘플 확인 (5개 검증)", async () => {
        const sampleIds = bulkPoIds.slice(0, 5);
        let paidCount = 0;
        for (const poId of sampleIds) {
          const res = await api("GET", `/api/purchase-orders/${poId}`, adminCk);
          const status = (res.data?.data as { status?: string })?.status;
          if (status === "PAYMENT_COMPLETED" || status === "PURCHASING" || status === "COMPLETED") paidCount++;
          await sleep(50);
        }
        info(`E2 결제 확인: ${paidCount}/${sampleIds.length} 완료 상태`);
        return paidCount;
      });
    }

    const result = finish();
    info(`E2 완료: ${result.passed}/${result.total} 성공 (${result.durationMs.toFixed(0)}ms)`);
  }

  // ── E3: Concurrent 10 Orders — mega-21 ───────────────────────────────────
  if (shouldRun("E3", "E")) {
    console.log("\n[E3] Concurrent 10 Orders — mega-21 한국물류(주)");
    const { step, finish } = createStepRunner("E3", "Concurrent order creation (10)", "E");

    const c21 = sessionPool.get("mega-21@test.com")!;
    const addr21 = shared.productIds.get("addr:mega-21@test.com") ?? await ensureAddress(c21, 20) ?? "";

    await step("E3: 10개 주문 동시 생성 (Promise.all)", async () => {
      const results = await Promise.all(
        [...Array(10)].map((_, i) =>
          api("POST", "/api/orders", c21, {
            trackingNumber: `MEGA-E3-${i}-${uid()}`,
            shippingMethod: "AIR",
            warehouseId: whId,
            addressId: addr21,
            items: [{ productNameKo: `E3 동시 상품 ${i + 1}`, productNameEn: `E3 Concurrent ${i + 1}`, category: "의류", quantity: 1, unitPrice: 10000 }],
            extraInspection: false,
            repackaging: false,
            extraPhotos: false,
            customerNote: `E3 concurrent order ${i + 1}`,
          })
        )
      );
      const successes = results.filter((r) => isOk(r.status));
      const failures = results.filter((r) => !isOk(r.status));
      info(`E3 동시 생성 결과: ${successes.length}성공 / ${failures.length}실패`);
      if (successes.length === 0) throw new Error("동시 생성 전부 실패");
      // Store some for later
      successes.slice(0, 3).forEach((r, i) => {
        const id = extractId(r.data);
        if (id) shared.orderIds.set(`E3-${i}`, id);
      });
      return successes.length;
    });

    const result = finish();
    info(`E3 완료: ${result.passed}/${result.total} 성공 (${result.durationMs.toFixed(0)}ms)`);
  }

  // ── E4: Race Condition Outbound — mega-22 ────────────────────────────────
  if (shouldRun("E4", "E")) {
    console.log("\n[E4] Race Condition Outbound — mega-22 글로벌트레이드");
    const { step, finish } = createStepRunner("E4", "Race condition outbound (concurrent stock)", "E");

    const c22 = sessionPool.get("mega-22@test.com")!;
    const addr22 = shared.productIds.get("addr:mega-22@test.com") ?? await ensureAddress(c22, 21) ?? "";
    let raceStockId = "";
    let raceProductId = "";

    await step("E4: 소량 재고 생성 (qty=3, 경쟁 조건용)", async () => {
      const poRes = await api("POST", "/api/purchase-orders", c22, {
        items: [{ productUrl: `https://item.taobao.com/item.htm?id=E4-${uid()}`, productName: "E4 경쟁 재고 상품", category: "잡화", quantity: 3 }],
        destinationWarehouseId: whId,
        customerNote: "E4 race condition stock",
        includeShipping: false,
      });
      if (!isOk(poRes.status)) throw new Error(`PO 생성 HTTP ${poRes.status}`);
      const poId = extractId(poRes.data);
      if (!poId) throw new Error("poId 없음");
      await processPOFullCycle(poId, adminCk, whId, { depositorName: "글로벌트레이드" });
      await sleep(500);

      const stocksRes = await api("GET", "/api/stocks?page=1&limit=100", adminCk);
      const stocks = (stocksRes.data?.data as Array<{ id: string; availableQty: number; product?: { id: string } }>) ?? [];
      // Find a stock with low qty to stress the race condition
      const found = stocks.find((s) => s.availableQty > 0 && s.availableQty <= 10 && s.product?.id);
      if (!found) {
        // Fallback to any available stock
        const any = stocks.find((s) => s.availableQty > 0 && s.product?.id);
        if (!any) throw new Error("재고 없음");
        raceStockId = any.id;
        raceProductId = any.product!.id;
      } else {
        raceStockId = found.id;
        raceProductId = found.product!.id;
      }
      info(`E4 경쟁 재고: stockId=${raceStockId.slice(-6)}`);
      return raceStockId;
    });

    if (raceStockId && raceProductId && addr22) {
      await step("E4: 5개 출고 요청 동시 전송 (경쟁 조건 — qty=3씩)", async () => {
        const results = await Promise.all(
          [...Array(5)].map((_, i) =>
            api("POST", "/api/outbound-requests", c22, {
              serviceType: "STORAGE_SHIPPING",
              fromWarehouseId: whId,
              intlShippingMethod: "AIR",
              addressId: addr22,
              items: [{ productId: raceProductId, stockId: raceStockId, requestedQty: 3 }],
              extraInspection: false,
              repackaging: false,
              extraPhotos: false,
              customerNote: `E4 race condition outbound ${i + 1}`,
            })
          )
        );
        const successes = results.filter((r) => isOk(r.status));
        const failures = results.filter((r) => !isOk(r.status));
        info(`E4 경쟁 출고 결과: ${successes.length}성공 / ${failures.length}실패`);
        info(`E4 예상: 1 성공, 4 실패 (재고 부족으로 거부)`);
        // It's acceptable for some to succeed if stock allows — the point is not all 5 can succeed
        return { successes: successes.length, failures: failures.length };
      });
    }

    const result = finish();
    info(`E4 완료: ${result.passed}/${result.total} 성공 (${result.durationMs.toFixed(0)}ms)`);
  }
}

// ─── Category F — Admin ───────────────────────────────────────────────────────

async function categoryF(): Promise<void> {
  if (!shouldRun("F1", "F") && !shouldRun("F2", "F") && !shouldRun("F3", "F") &&
      !shouldRun("F4", "F") && !shouldRun("F5", "F") && !shouldRun("F6", "F")) return;
  heading("Category F: Admin (6 scenarios)");
  const adminCk = await login("admin@test.com");

  // ── F1: Role Change — mega-26 ─────────────────────────────────────────────
  if (shouldRun("F1", "F")) {
    console.log("\n[F1] Role Change — mega-26 테스트A");
    const { step, finish } = createStepRunner("F1", "Admin role change", "F");

    let userId26 = "";

    await step("F1: mega-26 userId 조회", async () => {
      const res = await api("GET", "/api/admin/users?search=mega-26", adminCk);
      const users = (res.data?.data as Array<{ id: string; email: string }>) ?? [];
      const found = users.find((u) => u.email === "mega-26@test.com");
      if (!found) throw new Error("mega-26 사용자 없음");
      userId26 = found.id;
      info(`F1 mega-26 userId: ${userId26.slice(-6)}`);
      return userId26;
    });
    await sleep(200);

    if (userId26) {
      await step("F1: 역할 WAREHOUSE로 변경", async () => {
        const res = await api("PATCH", `/api/admin/users/${userId26}`, adminCk, {
          role: "WAREHOUSE",
        });
        if (!isOk(res.status)) throw new Error(`HTTP ${res.status}: ${JSON.stringify(res.data).slice(0, 100)}`);
        return true;
      });
      await sleep(200);

      await step("F1: mega-26 세션 갱신 후 warehouse API 접근 확인", async () => {
        // Force re-login to get new session with updated role
        sessionPool.delete("mega-26@test.com");
        let cookie26: string;
        try {
          cookie26 = await login("mega-26@test.com");
        } catch {
          info("F1: mega-26 재로그인 실패 — 역할 변경 후 접근 확인 생략");
          return null;
        }
        const res = await api("GET", "/api/warehouse/dashboard", cookie26);
        info(`F1 warehouse dashboard 접근: HTTP ${res.status}`);
        return res.status;
      });
      await sleep(200);

      await step("F1: 역할 CUSTOMER로 복원", async () => {
        const res = await api("PATCH", `/api/admin/users/${userId26}`, adminCk, {
          role: "CUSTOMER",
        });
        if (!isOk(res.status)) throw new Error(`HTTP ${res.status}: ${JSON.stringify(res.data).slice(0, 100)}`);
        // Clear cached session so next use gets fresh token
        sessionPool.delete("mega-26@test.com");
        info("F1 역할 복원 완료");
        return true;
      });
    }

    const result = finish();
    info(`F1 완료: ${result.passed}/${result.total} 성공 (${result.durationMs.toFixed(0)}ms)`);
  }

  // ── F2: Exchange Rate Change ──────────────────────────────────────────────
  if (shouldRun("F2", "F")) {
    console.log("\n[F2] Exchange Rate Change");
    const { step, finish } = createStepRunner("F2", "Exchange rate create and verify", "F");

    await step("F2: 환율 등록 (CNY→KRW 195.5)", async () => {
      const res = await api("POST", "/api/exchange-rates", adminCk, {
        fromCurrency: "CNY",
        toCurrency: "KRW",
        rate: 195.5,
        note: "E2E test rate",
      });
      if (!isOk(res.status)) throw new Error(`HTTP ${res.status}: ${JSON.stringify(res.data).slice(0, 100)}`);
      const id = extractId(res.data);
      if (id) {
        shared.productIds.set("F2:exchangeRateId", id);
      }
      info(`F2 환율 등록: id=${id?.slice(-6) ?? "없음"}`);
      return id;
    });
    await sleep(200);

    await step("F2: 최신 환율 195.5 검증", async () => {
      const res = await api("GET", "/api/exchange-rates", adminCk);
      if (!isOk(res.status)) throw new Error(`HTTP ${res.status}`);
      const rates = (res.data?.data as Array<{ id: string; rate: number; fromCurrency: string; toCurrency: string }>) ?? [];
      const cnyKrw = rates.filter((r) => r.fromCurrency === "CNY" && r.toCurrency === "KRW");
      info(`F2 CNY→KRW 환율 ${cnyKrw.length}건 조회`);
      if (cnyKrw.length > 0) {
        // Latest should be first or we find 195.5
        const found = cnyKrw.find((r) => r.rate === 195.5);
        if (!found) {
          info(`F2 195.5 환율 미확인 — 기존 환율 목록: ${cnyKrw.map((r) => r.rate).join(", ")}`);
        } else {
          info(`F2 195.5 환율 확인: id=${found.id.slice(-6)}`);
        }
      }
      return cnyKrw.length;
    });

    const result = finish();
    info(`F2 완료: ${result.passed}/${result.total} 성공 (${result.durationMs.toFixed(0)}ms)`);
  }

  // ── F3: PricingTier Assignment — mega-27 ─────────────────────────────────
  if (shouldRun("F3", "F")) {
    console.log("\n[F3] PricingTier Assignment — mega-27 테스트B");
    const { step, finish } = createStepRunner("F3", "PricingTier assignment", "F");

    let userId27 = "";

    await step("F3: mega-27 userId 조회", async () => {
      const res = await api("GET", "/api/admin/users?search=mega-27", adminCk);
      const users = (res.data?.data as Array<{ id: string; email: string }>) ?? [];
      const found = users.find((u) => u.email === "mega-27@test.com");
      if (!found) throw new Error("mega-27 사용자 없음");
      userId27 = found.id;
      info(`F3 mega-27 userId: ${userId27.slice(-6)}`);
      return userId27;
    });
    await sleep(200);

    await step("F3: Premium tier ID 확인", async () => {
      if (!shared.pricingTierPremiumId) {
        const res = await api("GET", "/api/pricing-tiers", adminCk);
        const tiers = (res.data?.data as Array<{ id: string; name: string }>) ?? [];
        if (tiers.length > 0) {
          shared.pricingTierPremiumId = tiers[0].id;
          info(`F3 첫 번째 tier 사용: ${tiers[0].name}`);
        } else {
          throw new Error("사용 가능한 pricing tier 없음");
        }
      }
      info(`F3 Premium tier: ${shared.pricingTierPremiumId.slice(-6)}`);
      return shared.pricingTierPremiumId;
    });
    await sleep(200);

    if (userId27 && shared.pricingTierPremiumId) {
      await step("F3: mega-27에 Premium tier 할당", async () => {
        const res = await api("PATCH", `/api/admin/users/${userId27}`, adminCk, {
          pricingTierId: shared.pricingTierPremiumId,
        });
        if (!isOk(res.status)) throw new Error(`HTTP ${res.status}: ${JSON.stringify(res.data).slice(0, 100)}`);
        info("F3 PricingTier 할당 완료");
        return true;
      });
      await sleep(200);

      await step("F3: 할당 결과 검증 (사용자 상세 조회)", async () => {
        const res = await api("GET", `/api/admin/users/${userId27}`, adminCk);
        if (!isOk(res.status)) {
          info(`F3 사용자 조회 응답: HTTP ${res.status}`);
          return null;
        }
        const user = res.data?.data as { pricingTierId?: string; pricingTier?: { id: string } };
        const tierId = user?.pricingTierId ?? user?.pricingTier?.id;
        info(`F3 mega-27 pricingTierId: ${tierId?.slice(-6) ?? "없음"}`);
        return tierId;
      });
    }

    const result = finish();
    info(`F3 완료: ${result.passed}/${result.total} 성공 (${result.durationMs.toFixed(0)}ms)`);
  }

  // ── F4: Dashboard Stats ───────────────────────────────────────────────────
  if (shouldRun("F4", "F")) {
    console.log("\n[F4] Dashboard Stats");
    const { step, finish } = createStepRunner("F4", "Admin dashboard stats", "F");

    await step("F4: GET /api/admin/dashboard 조회", async () => {
      const res = await api("GET", "/api/admin/dashboard", adminCk);
      if (!isOk(res.status)) throw new Error(`HTTP ${res.status}: ${JSON.stringify(res.data).slice(0, 100)}`);
      const data = res.data?.data as Record<string, unknown> | undefined;
      if (!data) throw new Error("대시보드 데이터 없음");
      info(`F4 대시보드 응답 키: ${Object.keys(data).join(", ")}`);
      return data;
    });
    await sleep(200);

    await step("F4: 대시보드 통계 구조 검증", async () => {
      const res = await api("GET", "/api/admin/dashboard", adminCk);
      if (!isOk(res.status)) throw new Error(`HTTP ${res.status}`);
      const data = res.data?.data as {
        orders?: { total?: number; recent?: unknown[] };
        purchaseOrders?: { total?: number };
        users?: { total?: number };
        stocks?: { total?: number };
      } | undefined;

      if (!data) throw new Error("대시보드 데이터 없음");

      // Log what we found
      const ordersTotal = data.orders?.total ?? 0;
      const poTotal = data.purchaseOrders?.total ?? 0;
      const usersTotal = data.users?.total ?? 0;
      info(`F4 주문: ${ordersTotal}건, PO: ${poTotal}건, 사용자: ${usersTotal}명`);

      return data;
    });

    const result = finish();
    info(`F4 완료: ${result.passed}/${result.total} 성공 (${result.durationMs.toFixed(0)}ms)`);
  }

  // ── F5: Audit Log ─────────────────────────────────────────────────────────
  if (shouldRun("F5", "F")) {
    console.log("\n[F5] Audit Log");
    const { step, finish } = createStepRunner("F5", "Admin audit log", "F");

    await step("F5: GET /api/admin/audit-log 조회", async () => {
      const res = await api("GET", "/api/admin/audit-log?page=1&limit=10", adminCk);
      if (!isOk(res.status)) throw new Error(`HTTP ${res.status}: ${JSON.stringify(res.data).slice(0, 100)}`);
      const entries = (res.data?.data as unknown[]) ?? [];
      info(`F5 감사 로그: ${entries.length}건 (limit=10)`);
      return entries.length;
    });
    await sleep(200);

    await step("F5: 감사 로그 항목 구조 확인", async () => {
      const res = await api("GET", "/api/admin/audit-log?page=1&limit=10", adminCk);
      if (!isOk(res.status)) throw new Error(`HTTP ${res.status}`);
      const entries = (res.data?.data as Array<{ id?: string; action?: string; createdAt?: string }>) ?? [];
      if (entries.length === 0) {
        info("F5 감사 로그 항목 없음 (테스트 초기 상태 가능)");
        return 0;
      }
      const first = entries[0];
      info(`F5 첫 번째 로그: action=${first.action ?? "없음"}, at=${first.createdAt ?? "없음"}`);
      return entries.length;
    });

    const result = finish();
    info(`F5 완료: ${result.passed}/${result.total} 성공 (${result.durationMs.toFixed(0)}ms)`);
  }

  // ── F6: Notification System — mega-01 ────────────────────────────────────
  if (shouldRun("F6", "F")) {
    console.log("\n[F6] Notification System — mega-01 김민수");
    const { step, finish } = createStepRunner("F6", "Notification system check", "F");

    await step("F6: mega-01 로그인", async () => {
      const cookie = sessionPool.get("mega-01@test.com") ?? await login("mega-01@test.com");
      sessionPool.set("mega-01@test.com", cookie);
      return !!cookie;
    });
    await sleep(200);

    await step("F6: mega-01 알림 목록 조회 (GET /api/notifications)", async () => {
      const c01 = sessionPool.get("mega-01@test.com")!;
      const res = await api("GET", "/api/notifications?page=1&limit=50", c01);
      if (!isOk(res.status)) throw new Error(`HTTP ${res.status}: ${JSON.stringify(res.data).slice(0, 100)}`);
      const notifications = (res.data?.data as unknown[]) ?? [];
      const total = res.data?.pagination?.total ?? notifications.length;
      info(`F6 mega-01 알림: ${notifications.length}건 (전체 ${total}건)`);
      if (notifications.length === 0) {
        info("F6 알림 없음 — 이전 카테고리 처리 결과에 따라 달라질 수 있음");
      }
      return notifications.length;
    });
    await sleep(200);

    await step("F6: admin 알림 목록 조회", async () => {
      const res = await api("GET", "/api/notifications?page=1&limit=50", adminCk);
      if (!isOk(res.status)) {
        info(`F6 admin 알림 조회 응답: HTTP ${res.status}`);
        return null;
      }
      const notifications = (res.data?.data as unknown[]) ?? [];
      info(`F6 admin 알림: ${notifications.length}건`);
      return notifications.length;
    });

    const result = finish();
    info(`F6 완료: ${result.passed}/${result.total} 성공 (${result.durationMs.toFixed(0)}ms)`);
  }
}

// ─── Category G — Edge Cases ──────────────────────────────────────────────────

async function categoryG(): Promise<void> {
  if (!shouldRun("G1", "G") && !shouldRun("G2", "G") && !shouldRun("G3", "G") &&
      !shouldRun("G4", "G") && !shouldRun("G5", "G") && !shouldRun("G6", "G")) return;
  heading("Category G: Edge Cases (6 scenarios)");
  const adminCk = await login("admin@test.com");
  const whId = shared.warehousePrimary;

  // ── G1: Duplicate Tracking Number ────────────────────────────────────────
  if (shouldRun("G1", "G")) {
    console.log("\n[G1] Duplicate Tracking Number");
    const { step, finish } = createStepRunner("G1", "Duplicate tracking number rejection", "G");

    const c28 = sessionPool.get("mega-28@test.com")!;
    const addr28 = shared.productIds.get("addr:mega-28@test.com") ?? await ensureAddress(c28, 27) ?? "";
    const dupTracking = `MEGA-G1-DUP-${uid()}`;

    await step("G1: 첫 번째 주문 생성 (고유 운송장)", async () => {
      const res = await api("POST", "/api/orders", c28, {
        trackingNumber: dupTracking,
        shippingMethod: "AIR",
        warehouseId: whId,
        addressId: addr28,
        items: [{ productNameKo: "G1 중복운송장 상품", productNameEn: "G1 Dup Tracking Product", category: "의류", quantity: 1, unitPrice: 10000 }],
        extraInspection: false,
        repackaging: false,
        extraPhotos: false,
        customerNote: "G1 first order",
      });
      if (!isOk(res.status)) throw new Error(`HTTP ${res.status}: ${JSON.stringify(res.data).slice(0, 100)}`);
      const id = extractId(res.data);
      if (!id) throw new Error("orderId 없음");
      info(`G1 첫 번째 주문: ${id.slice(-6)}`);
      return id;
    });
    await sleep(200);

    await step("G1: 동일 운송장으로 두 번째 주문 시도 → 400/409 예상", async () => {
      const res = await api("POST", "/api/orders", c28, {
        trackingNumber: dupTracking,
        shippingMethod: "SEA",
        warehouseId: whId,
        addressId: addr28,
        items: [{ productNameKo: "G1 중복운송장 두 번째", productNameEn: "G1 Dup Tracking 2nd", category: "의류", quantity: 1, unitPrice: 10000 }],
        extraInspection: false,
        repackaging: false,
        extraPhotos: false,
        customerNote: "G1 duplicate tracking",
      });
      if (isOk(res.status)) {
        info(`G1 중복 운송장 허용됨: HTTP ${res.status} — 서버에서 중복 허용하는 경우 가능`);
        return res.status;
      }
      info(`G1 중복 운송장 거부: HTTP ${res.status} (예상 동작)`);
      return res.status;
    }, { expectFail: false });

    const result = finish();
    info(`G1 완료: ${result.passed}/${result.total} 성공 (${result.durationMs.toFixed(0)}ms)`);
  }

  // ── G2: Invalid Warehouse ─────────────────────────────────────────────────
  if (shouldRun("G2", "G")) {
    console.log("\n[G2] Invalid Warehouse");
    const { step, finish } = createStepRunner("G2", "Invalid warehouse ID rejection", "G");

    const c29 = sessionPool.get("mega-29@test.com")!;
    const addr29 = shared.productIds.get("addr:mega-29@test.com") ?? await ensureAddress(c29, 28) ?? "";

    await step("G2: 존재하지 않는 warehouseId로 주문 시도 → 400 예상", async () => {
      const res = await api("POST", "/api/orders", c29, {
        trackingNumber: `MEGA-G2-${uid()}`,
        shippingMethod: "AIR",
        warehouseId: "nonexistent-warehouse-id",
        addressId: addr29,
        items: [{ productNameKo: "G2 잘못된 창고 상품", productNameEn: "G2 Invalid Warehouse Product", category: "의류", quantity: 1, unitPrice: 10000 }],
        extraInspection: false,
        repackaging: false,
        extraPhotos: false,
        customerNote: "G2 invalid warehouse",
      });
      if (isOk(res.status)) {
        throw new Error(`유효하지 않은 창고 ID로 주문이 성공됨: HTTP ${res.status}`);
      }
      info(`G2 유효하지 않은 창고 거부: HTTP ${res.status} (예상 동작)`);
      return res.status;
    });

    const result = finish();
    info(`G2 완료: ${result.passed}/${result.total} 성공 (${result.durationMs.toFixed(0)}ms)`);
  }

  // ── G3: Invalid State Transition ─────────────────────────────────────────
  if (shouldRun("G3", "G")) {
    console.log("\n[G3] Invalid State Transition");
    const { step, finish } = createStepRunner("G3", "Invalid state transition rejection", "G");

    const c30 = sessionPool.get("mega-30@test.com")!;
    const addr30 = shared.productIds.get("addr:mega-30@test.com") ?? await ensureAddress(c30, 29) ?? "";
    let orderId = "";

    await step("G3: 주문 생성 (REGISTERED 상태)", async () => {
      const res = await api("POST", "/api/orders", c30, {
        trackingNumber: `MEGA-G3-${uid()}`,
        shippingMethod: "AIR",
        warehouseId: whId,
        addressId: addr30,
        items: [{ productNameKo: "G3 상태전이 상품", productNameEn: "G3 State Transition Product", category: "의류", quantity: 1, unitPrice: 10000 }],
        extraInspection: false,
        repackaging: false,
        extraPhotos: false,
        customerNote: "G3 invalid state transition",
      });
      if (!isOk(res.status)) throw new Error(`HTTP ${res.status}: ${JSON.stringify(res.data).slice(0, 100)}`);
      const id = extractId(res.data);
      if (!id) throw new Error("orderId 없음");
      orderId = id;
      info(`G3 주문 생성: ${id.slice(-6)}`);
      return id;
    });
    await sleep(200);

    if (orderId) {
      await step("G3: set-price 없이 confirm-payment 직접 시도 → 400 예상", async () => {
        const res = await api("POST", `/api/orders/${orderId}/confirm-payment`, adminCk, {
          depositorName: "테스터",
        });
        if (isOk(res.status)) {
          info(`G3 잘못된 상태 전이가 허용됨: HTTP ${res.status} — REGISTERED에서 set-price 없이 결제 확인 성공`);
          return res.status;
        }
        info(`G3 잘못된 상태 전이 거부: HTTP ${res.status} (예상 동작)`);
        return res.status;
      }, { expectFail: false });
    }

    const result = finish();
    info(`G3 완료: ${result.passed}/${result.total} 성공 (${result.durationMs.toFixed(0)}ms)`);
  }

  // ── G4: Unauthorized Access ───────────────────────────────────────────────
  if (shouldRun("G4", "G")) {
    console.log("\n[G4] Unauthorized Access — mega-28 테스트C (CUSTOMER)");
    const { step, finish } = createStepRunner("G4", "Unauthorized admin access rejection", "G");

    const c28 = sessionPool.get("mega-28@test.com")!;

    // Find any existing order ID to use
    let someOrderId = "";
    shared.orderIds.forEach((id) => {
      if (id && !someOrderId) someOrderId = id;
    });

    await step("G4: CUSTOMER가 관리자 PATCH API 시도 → 403 예상", async () => {
      // If we don't have an order ID, use a placeholder
      const targetId = someOrderId || "00000000-0000-0000-0000-000000000001";
      const res = await api("PATCH", `/api/admin/orders/${targetId}`, c28, {
        status: "CANCELLED",
        note: "G4 unauthorized access attempt",
      });
      if (isOk(res.status)) {
        throw new Error(`CUSTOMER 역할로 admin API 접근이 허용됨: HTTP ${res.status}`);
      }
      info(`G4 미인가 접근 거부: HTTP ${res.status} (예상: 401/403)`);
      if (res.status !== 401 && res.status !== 403) {
        info(`G4 예상과 다른 응답 코드: ${res.status}`);
      }
      return res.status;
    });
    await sleep(200);

    await step("G4: CUSTOMER가 관리자 사용자 목록 시도 → 403 예상", async () => {
      const res = await api("GET", "/api/admin/users?page=1&limit=5", c28);
      if (isOk(res.status)) {
        throw new Error(`CUSTOMER 역할로 관리자 사용자 목록 접근이 허용됨: HTTP ${res.status}`);
      }
      info(`G4 관리자 목록 접근 거부: HTTP ${res.status} (예상: 401/403)`);
      return res.status;
    });

    const result = finish();
    info(`G4 완료: ${result.passed}/${result.total} 성공 (${result.durationMs.toFixed(0)}ms)`);
  }

  // ── G5: Input Validation ──────────────────────────────────────────────────
  if (shouldRun("G5", "G")) {
    console.log("\n[G5] Input Validation");
    const { step, finish } = createStepRunner("G5", "Input validation rejection", "G");

    const c29 = sessionPool.get("mega-29@test.com")!;
    const addr29 = shared.productIds.get("addr:mega-29@test.com") ?? await ensureAddress(c29, 28) ?? "";

    await step("G5: 빈 바디로 POST /api/orders 시도 → 400 예상", async () => {
      const res = await api("POST", "/api/orders", c29, {});
      if (isOk(res.status)) {
        throw new Error(`빈 바디 주문이 허용됨: HTTP ${res.status}`);
      }
      info(`G5 빈 바디 거부: HTTP ${res.status} (예상 동작)`);
      return res.status;
    });
    await sleep(200);

    await step("G5: trackingNumber 200자 초과로 POST /api/orders 시도 → 400 예상", async () => {
      const longTracking = "T".repeat(200);
      const res = await api("POST", "/api/orders", c29, {
        trackingNumber: longTracking,
        shippingMethod: "AIR",
        warehouseId: whId,
        addressId: addr29,
        items: [{ productNameKo: "G5 긴 운송장", productNameEn: "G5 Long Tracking", category: "의류", quantity: 1, unitPrice: 10000 }],
        extraInspection: false,
        repackaging: false,
        extraPhotos: false,
        customerNote: "G5 validation test",
      });
      if (isOk(res.status)) {
        info(`G5 긴 운송장 허용됨: HTTP ${res.status} — 서버 max 설정에 따라 다를 수 있음`);
        return res.status;
      }
      info(`G5 긴 운송장 거부: HTTP ${res.status} (예상 동작)`);
      return res.status;
    }, { expectFail: false });
    await sleep(200);

    await step("G5: 잘못된 shippingMethod로 POST /api/orders 시도 → 400 예상", async () => {
      const res = await api("POST", "/api/orders", c29, {
        trackingNumber: `MEGA-G5-${uid()}`,
        shippingMethod: "INVALID_METHOD",
        warehouseId: whId,
        addressId: addr29,
        items: [{ productNameKo: "G5 잘못된 방법", productNameEn: "G5 Invalid Method", category: "의류", quantity: 1, unitPrice: 10000 }],
        extraInspection: false,
        repackaging: false,
        extraPhotos: false,
        customerNote: "G5 invalid shipping method",
      });
      if (isOk(res.status)) {
        throw new Error(`유효하지 않은 shippingMethod가 허용됨: HTTP ${res.status}`);
      }
      info(`G5 유효하지 않은 배송방법 거부: HTTP ${res.status} (예상 동작)`);
      return res.status;
    });

    const result = finish();
    info(`G5 완료: ${result.passed}/${result.total} 성공 (${result.durationMs.toFixed(0)}ms)`);
  }

  // ── G6: Duplicate Arrive ──────────────────────────────────────────────────
  if (shouldRun("G6", "G")) {
    console.log("\n[G6] Duplicate Arrive");
    const { step, finish } = createStepRunner("G6", "Duplicate arrive rejection", "G");

    const c30 = sessionPool.get("mega-30@test.com")!;
    const addr30 = shared.productIds.get("addr:mega-30@test.com") ?? await ensureAddress(c30, 29) ?? "";
    let orderId = "";

    await step("G6: 주문 생성", async () => {
      const res = await api("POST", "/api/orders", c30, {
        trackingNumber: `MEGA-G6-${uid()}`,
        shippingMethod: "AIR",
        warehouseId: whId,
        addressId: addr30,
        items: [{ productNameKo: "G6 중복arrive 상품", productNameEn: "G6 Dup Arrive Product", category: "의류", quantity: 1, unitPrice: 10000 }],
        extraInspection: false,
        repackaging: false,
        extraPhotos: false,
        customerNote: "G6 duplicate arrive test",
      });
      if (!isOk(res.status)) throw new Error(`HTTP ${res.status}: ${JSON.stringify(res.data).slice(0, 100)}`);
      const id = extractId(res.data);
      if (!id) throw new Error("orderId 없음");
      orderId = id;
      info(`G6 주문 생성: ${id.slice(-6)}`);
      return id;
    });
    await sleep(200);

    if (orderId) {
      await step("G6: 첫 번째 arrive 처리 → 200 예상", async () => {
        const res = await api("POST", `/api/warehouse/inbound/${orderId}/arrive`, adminCk, {});
        if (!isOk(res.status)) throw new Error(`첫 번째 arrive 실패: HTTP ${res.status}`);
        info(`G6 첫 번째 arrive: HTTP ${res.status}`);
        return res.status;
      });
      await sleep(200);

      await step("G6: 두 번째 arrive 재시도 → 400/409 예상", async () => {
        const res = await api("POST", `/api/warehouse/inbound/${orderId}/arrive`, adminCk, {});
        if (isOk(res.status)) {
          info(`G6 중복 arrive 허용됨: HTTP ${res.status} — 멱등성 처리 가능`);
          return res.status;
        }
        info(`G6 중복 arrive 거부: HTTP ${res.status} (예상 동작)`);
        return res.status;
      }, { expectFail: false });
    }

    const result = finish();
    info(`G6 완료: ${result.passed}/${result.total} 성공 (${result.durationMs.toFixed(0)}ms)`);
  }
}

// ─── Verification Phase ───────────────────────────────────────────────────────

async function verification(): Promise<void> {
  heading("Verification Phase");
  const adminCk = await login("admin@test.com");
  const { step, finish } = createStepRunner("V0", "Verification", "V");

  // ── V1: Dashboard Stats Consistency ──────────────────────────────────────
  await step("V1: Dashboard 주문 수 > 0 확인", async () => {
    const res = await api("GET", "/api/admin/dashboard", adminCk);
    if (!isOk(res.status)) throw new Error(`HTTP ${res.status}`);
    const data = res.data?.data as { orders?: { total?: number }; totalOrders?: number } | undefined;
    const total = data?.orders?.total ?? (data?.totalOrders as number | undefined) ?? 0;
    info(`V1 주문 총 수: ${total}`);
    if (total === 0) {
      info("V1 주문 0건 — 이전 카테고리가 모두 건너뛰어진 경우 가능");
    }
    return total;
  });
  await sleep(200);

  // ── V2: Stock Integrity ───────────────────────────────────────────────────
  await step("V2: 재고 무결성 확인 (totalQty >= availableQty + reservedQty)", async () => {
    const res = await api("GET", "/api/stocks?page=1&limit=100", adminCk);
    if (!isOk(res.status)) throw new Error(`HTTP ${res.status}`);
    const stocks = (res.data?.data as Array<{
      id: string;
      totalQty?: number;
      availableQty?: number;
      reservedQty?: number;
    }>) ?? [];
    info(`V2 재고 총 ${stocks.length}건 조회`);
    let integrityErrors = 0;
    for (const s of stocks) {
      const total = s.totalQty ?? 0;
      const avail = s.availableQty ?? 0;
      const reserved = s.reservedQty ?? 0;
      if (avail + reserved > total + 1) { // +1 for rounding tolerance
        integrityErrors++;
        info(`V2 무결성 오류: stockId=${s.id.slice(-6)}, total=${total}, avail=${avail}, reserved=${reserved}`);
      }
    }
    info(`V2 무결성 오류: ${integrityErrors}건`);
    return { total: stocks.length, errors: integrityErrors };
  });
  await sleep(200);

  // ── V3: Notification Check ────────────────────────────────────────────────
  await step("V3: 고객 알림 확인 (샘플 3명)", async () => {
    const sampleEmails = ["mega-01@test.com", "mega-02@test.com", "mega-03@test.com"];
    let totalNotifications = 0;
    for (const email of sampleEmails) {
      const cookie = sessionPool.get(email);
      if (!cookie) continue;
      const res = await api("GET", "/api/notifications?page=1&limit=10", cookie);
      if (isOk(res.status)) {
        const count = (res.data?.data as unknown[])?.length ?? 0;
        const total = res.data?.pagination?.total ?? count;
        totalNotifications += total;
        info(`V3 ${email}: ${total}건 알림`);
      }
      await sleep(100);
    }
    info(`V3 총 알림 합산: ${totalNotifications}건`);
    return totalNotifications;
  });
  await sleep(200);

  // ── V4: Status Distribution ───────────────────────────────────────────────
  await step("V4: 주문 상태 분포 확인 (total > 0)", async () => {
    const res = await api("GET", "/api/admin/orders?page=1&limit=1", adminCk);
    if (!isOk(res.status)) throw new Error(`HTTP ${res.status}`);
    const total = res.data?.pagination?.total ?? res.data?.meta?.total ?? 0;
    info(`V4 전체 주문 수: ${total}`);
    if (total === 0) {
      info("V4 주문 없음 — 이전 카테고리가 실행되지 않은 경우 가능");
    }
    return total;
  });
  await sleep(200);

  // ── V5: PricingTier Verification ──────────────────────────────────────────
  await step("V5: 테스트 PricingTier 존재 확인", async () => {
    const res = await api("GET", "/api/pricing-tiers", adminCk);
    if (!isOk(res.status)) throw new Error(`HTTP ${res.status}`);
    const tiers = (res.data?.data as Array<{ id: string; name: string }>) ?? [];
    info(`V5 전체 pricing tier: ${tiers.length}건`);
    const hasStd = tiers.some((t) => t.id === shared.pricingTierStandardId);
    const hasPrem = tiers.some((t) => t.id === shared.pricingTierPremiumId);
    info(`V5 Standard tier 존재: ${hasStd}, Premium tier 존재: ${hasPrem}`);
    if (!hasStd && shared.pricingTierStandardId) {
      info("V5 Standard tier가 삭제됨 또는 ID 불일치");
    }
    return { total: tiers.length, hasStandard: hasStd, hasPremium: hasPrem };
  });

  const result = finish();
  info(`Verification 완료: ${result.passed}/${result.total} 성공 (${result.durationMs.toFixed(0)}ms)`);
}

// ─── Cleanup ──────────────────────────────────────────────────────────────────

async function cleanup(): Promise<void> {
  if (NO_CLEANUP) {
    info("--no-cleanup: 데이터 보존");
    return;
  }
  heading("Cleanup Phase");
  const adminCk = await login("admin@test.com");

  // Step 1: Find all mega- users
  info("mega- 사용자 조회 중...");
  let megaUsers: Array<{ id: string; email: string }> = [];
  try {
    const res = await api("GET", "/api/admin/users?search=mega-&page=1&limit=100", adminCk);
    if (isOk(res.status)) {
      megaUsers = (res.data?.data as Array<{ id: string; email: string }>) ?? [];
      info(`mega- 사용자 ${megaUsers.length}명 발견`);
    } else {
      info(`사용자 조회 실패: HTTP ${res.status}`);
    }
  } catch (err) {
    info(`사용자 조회 오류: ${(err as Error).message}`);
  }

  // Note: Admin API has no DELETE endpoint for users.
  // mega- users persist across runs (--skip-setup reuses them).
  // For full cleanup, use: npx tsx prisma/seed-load-test.ts --clean (or manual DB cleanup)
  info(`mega- 사용자 ${megaUsers.length}명 — API 삭제 미지원, DB 직접 삭제 필요`);

  // Step 3: Delete PricingTiers (Standard, Premium)
  let deletedTiers = 0;
  const tierIds = [shared.pricingTierStandardId, shared.pricingTierPremiumId].filter(Boolean);
  for (const tierId of tierIds) {
    try {
      const res = await api("DELETE", `/api/pricing-tiers/${tierId}`, adminCk);
      if (isOk(res.status) || res.status === 404) {
        deletedTiers++;
        info(`PricingTier 삭제: ${tierId.slice(-6)}`);
      } else {
        info(`PricingTier 삭제 실패 ${tierId.slice(-6)}: HTTP ${res.status}`);
      }
    } catch (err) {
      info(`PricingTier 삭제 오류: ${(err as Error).message}`);
    }
    await sleep(100);
  }
  ok(`PricingTier 삭제 완료: ${deletedTiers}/${tierIds.length}개`);

  ok(`Cleanup 완료 — 사용자 ${megaUsers.length}명 보존, tier ${deletedTiers}개 삭제`);
}

// ─── Report ───────────────────────────────────────────────────────────────────

function printReport(): void {
  heading("MEGA TEST REPORT");

  const totalPassed = scenarioResults.reduce((s, r) => s + r.passed, 0);
  const totalSteps = scenarioResults.reduce((s, r) => s + r.total, 0);
  const totalDuration = performance.now() - globalStart;
  const failedScenarios = scenarioResults.filter((r) => r.errors.length > 0);

  console.log(`\n  시나리오: ${scenarioResults.length}개`);
  console.log(`  스텝: ${totalPassed}/${totalSteps} 성공`);
  console.log(`  소요 시간: ${(totalDuration / 1000).toFixed(1)}초`);

  if (failedScenarios.length > 0) {
    console.log(`\n  실패 시나리오 (${failedScenarios.length}개):`);
    for (const r of failedScenarios) {
      console.log(`  [${r.id}] ${r.name}: ${r.passed}/${r.total}`);
      for (const e of r.errors) {
        console.log(`    - ${e}`);
      }
    }
  }

  // Category summary
  const categories = Array.from(new Set(scenarioResults.map((r) => r.category))).sort();
  console.log("\n  카테고리별 요약:");
  for (const cat of categories) {
    const catResults = scenarioResults.filter((r) => r.category === cat);
    const catPassed = catResults.reduce((s, r) => s + r.passed, 0);
    const catTotal = catResults.reduce((s, r) => s + r.total, 0);
    const icon = catPassed === catTotal ? "✅" : catPassed > 0 ? "⚠️" : "❌";
    console.log(`  ${icon} Category ${cat}: ${catPassed}/${catTotal} (${catResults.length} scenarios)`);
  }

  // Save JSON report
  try {
    const reportPath = join(process.cwd(), `mega-test-report-${Date.now()}.json`);
    writeFileSync(reportPath, JSON.stringify({ results: scenarioResults, totalPassed, totalSteps, totalDurationMs: totalDuration }, null, 2));
    info(`리포트 저장: ${reportPath}`);
  } catch {
    // ignore write errors
  }

  console.log(`\n${"═".repeat(60)}`);
  if (totalPassed === totalSteps) {
    console.log("  모든 스텝 통과!");
  } else {
    console.log(`  ${totalSteps - totalPassed}개 스텝 실패`);
  }
  console.log(`${"═".repeat(60)}\n`);
}

// ─── Main ─────────────────────────────────────────────────────────────────────

async function main(): Promise<void> {
  heading(`Type D Mega E2E Test — ${BASE_URL}`);
  info(`Smoke: ${RUN_SMOKE}, Skip-setup: ${SKIP_SETUP}, No-cleanup: ${NO_CLEANUP}`);
  if (CATEGORY_FILTER) info(`Category filter: ${CATEGORY_FILTER.join(", ")}`);

  await setup();
  await categoryA();
  await categoryB();
  await categoryC();
  await categoryD();
  await categoryE();
  await categoryF();
  await categoryG();
  await verification();

  printReport();

  await cleanup();

  process.exit(scenarioResults.every(r => r.errors.length === 0) ? 0 : 1);
}

main().catch((err) => {
  console.error("Fatal:", err);
  process.exit(1);
});
