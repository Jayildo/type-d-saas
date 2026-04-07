/**
 * Type D 플랫폼 스트레스 테스트 스크립트
 *
 * 50명의 가상 고객이 동시 접속하여 각각 배송대행 50건 + 구매대행 50건을 순차 생성합니다.
 *
 * 사용법:
 *   npm run test:stress
 *   npm run test:stress -- --url=https://type-d-project.vercel.app
 *   npm run test:stress -- --users=10 --orders=10
 *   npm run test:stress -- --clean
 */

export {};

// ─── CLI 파싱 ─────────────────────────────────────────────────────────────────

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
const NUM_USERS: number = Number(args.users ?? 50);
const ORDERS_PER_USER: number = Number(args.orders ?? 50);
const CLEAN_UP: boolean = "clean" in args;

const ADMIN_EMAIL = "admin@test.com";
const ADMIN_PASSWORD = "Test1234!";
const STRESS_PASSWORD = "Test1234!";

// 허용된 카테고리 값 (validations.ts에는 enum 제약 없음, 임의 문자열 가능)
const CATEGORIES = ["의류", "전자제품", "생활용품", "화장품", "식품", "스포츠", "장난감", "도서"];
const SHIPPING_METHODS = ["AIR", "SEA"] as const;

// ─── 타입 정의 ───────────────────────────────────────────────────────────────

interface Metric {
  endpoint: string;
  method: string;
  status: number;
  duration: number;
  success: boolean;
  rateLimited: boolean;
}

interface UserResult {
  userIndex: number;
  email: string;
  loginSuccess: boolean;
  deliveryCreated: number;
  purchaseCreated: number;
  deliveryIds: string[];
  purchaseIds: string[];
  error?: string;
}

interface EndpointSummary {
  endpoint: string;
  method: string;
  count: number;
  successCount: number;
  avgDuration: number;
  p50: number;
  p95: number;
  p99: number;
  rateLimitCount: number;
}

// ─── 전역 상태 ───────────────────────────────────────────────────────────────

const metrics: Metric[] = [];
const createdDeliveryIds: string[] = [];
const createdPurchaseIds: string[] = [];

// ─── 유틸 함수 ───────────────────────────────────────────────────────────────

function sleep(ms: number): Promise<void> {
  return new Promise((r) => setTimeout(r, ms));
}

function percentile(sorted: number[], p: number): number {
  if (sorted.length === 0) return 0;
  const idx = Math.ceil((p / 100) * sorted.length) - 1;
  return sorted[Math.max(0, Math.min(idx, sorted.length - 1))];
}

function fmt(n: number): string {
  return Math.round(n).toLocaleString("ko-KR");
}

function pad(str: string, len: number, right = false): string {
  const s = String(str);
  if (right) return s.padStart(len);
  return s.padEnd(len);
}

function randomItem<T>(arr: readonly T[]): T {
  return arr[Math.floor(Math.random() * arr.length)];
}

function randomInt(min: number, max: number): number {
  return Math.floor(Math.random() * (max - min + 1)) + min;
}

// ─── HTTP 계층 ───────────────────────────────────────────────────────────────

async function timedFetch(
  endpoint: string,
  options: RequestInit = {},
  cookieString?: string
): Promise<Response> {
  const headers: Record<string, string> = {
    ...(options.headers as Record<string, string>),
  };
  if (cookieString) headers["Cookie"] = cookieString;

  const start = performance.now();
  let res: Response;
  try {
    res = await fetch(`${BASE_URL}${endpoint}`, {
      ...options,
      headers,
    });
  } catch (err) {
    const duration = performance.now() - start;
    metrics.push({
      endpoint,
      method: (options.method ?? "GET").toUpperCase(),
      status: 0,
      duration,
      success: false,
      rateLimited: false,
    });
    throw err;
  }

  const duration = performance.now() - start;
  metrics.push({
    endpoint,
    method: (options.method ?? "GET").toUpperCase(),
    status: res.status,
    duration,
    success: res.ok,
    rateLimited: res.status === 429,
  });

  return res;
}

// ─── 인증 ────────────────────────────────────────────────────────────────────

async function loginUser(email: string, password: string): Promise<string | null> {
  // Step 1: CSRF 토큰 취득
  let csrfToken: string;
  let csrfCookies: string[];

  try {
    const csrfRes = await fetch(`${BASE_URL}/api/auth/csrf`);
    if (!csrfRes.ok) {
      console.error(`  [login] CSRF 요청 실패 (${csrfRes.status}) — ${email}`);
      return null;
    }
    const body = await csrfRes.json() as { csrfToken: string };
    csrfToken = body.csrfToken;
    csrfCookies = csrfRes.headers.getSetCookie?.() ?? [];

    metrics.push({
      endpoint: "/api/auth/csrf",
      method: "GET",
      status: csrfRes.status,
      duration: 0,
      success: csrfRes.ok,
      rateLimited: csrfRes.status === 429,
    });
  } catch (err) {
    console.error(`  [login] CSRF 네트워크 오류 — ${email}: ${(err as Error).message}`);
    return null;
  }

  // Step 2: credentials POST
  const start = performance.now();
  let loginRes: Response;
  try {
    loginRes = await fetch(`${BASE_URL}/api/auth/callback/credentials`, {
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
  } catch (err) {
    const duration = performance.now() - start;
    metrics.push({
      endpoint: "/api/auth/callback/credentials",
      method: "POST",
      status: 0,
      duration,
      success: false,
      rateLimited: false,
    });
    console.error(`  [login] 네트워크 오류 — ${email}: ${(err as Error).message}`);
    return null;
  }

  const duration = performance.now() - start;
  const loginOk = loginRes.status >= 200 && loginRes.status < 400;
  metrics.push({
    endpoint: "/api/auth/callback/credentials",
    method: "POST",
    status: loginRes.status,
    duration,
    success: loginOk,
    rateLimited: loginRes.status === 429,
  });

  if (!loginOk) {
    console.error(`  [login] 로그인 실패 (${loginRes.status}) — ${email}`);
    return null;
  }

  // Step 3: 쿠키 수집
  const allCookies = [
    ...csrfCookies,
    ...(loginRes.headers.getSetCookie?.() ?? []),
  ];
  const cookieString = allCookies.map((c) => c.split(";")[0]).join("; ");

  if (!cookieString) {
    console.error(`  [login] 세션 쿠키 없음 — ${email}`);
    return null;
  }

  return cookieString;
}

// ─── 유저 등록 ───────────────────────────────────────────────────────────────

async function registerUser(userIndex: number): Promise<boolean> {
  const idx = String(userIndex).padStart(2, "0");
  const email = `stress${idx}@test.com`;

  const body = {
    email,
    password: STRESS_PASSWORD,
    confirmPassword: STRESS_PASSWORD,
    name: `스트레스유저${idx}`,
    phone: `010-${String(randomInt(1000, 9999))}-${String(randomInt(1000, 9999))}`,
  };

  try {
    const res = await timedFetch("/api/auth/register", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(body),
    });

    // 이미 존재하면 skip (409/400)
    if (res.status === 409 || res.status === 400) {
      return true; // 이미 존재 → OK
    }

    return res.ok;
  } catch {
    return false;
  }
}

// ─── 배송지 확보 ─────────────────────────────────────────────────────────────

async function ensureAddress(cookie: string, userIndex: number): Promise<string | null> {
  // 기존 배송지 조회
  try {
    const aRes = await timedFetch("/api/addresses", {}, cookie);
    if (aRes.ok) {
      const body = await aRes.json() as { data?: Array<{ id: string }> };
      const list = body.data ?? [];
      if (list.length > 0) return list[0].id;
    }
  } catch { /* 무시 */ }

  // 없으면 새로 생성
  // customsCode: P + 12자리 숫자 (/^P\d{12}$/)
  const ts = String(Date.now()).slice(-9);
  const ui = String(userIndex).padStart(3, "0");
  const customsCode = `P${ts}${ui}`;

  const addressBody = {
    recipientName: `스트레스${String(userIndex).padStart(2, "0")}`,
    phone: `010-${String(userIndex).padStart(4, "0")}-1234`,
    postalCode: "06292",
    address1: "서울특별시 강남구 테헤란로 123",
    address2: `${userIndex}호`,
    customsCode,
    isDefault: true,
  };

  try {
    const res = await timedFetch("/api/addresses", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(addressBody),
    }, cookie);

    if (res.ok) {
      const body = await res.json() as { data?: { id: string }; id?: string };
      return body.data?.id ?? (body as { id?: string }).id ?? null;
    }
  } catch { /* 무시 */ }

  return null;
}

// ─── 주문 body 빌더 ──────────────────────────────────────────────────────────

function buildDeliveryBody(
  userIndex: number,
  orderIndex: number,
  warehouseId: string,
  addressId: string
): Record<string, unknown> {
  const ts = Date.now();
  const ui = String(userIndex).padStart(3, "0");
  const oi = String(orderIndex).padStart(3, "0");
  // trackingNumber unique: ST + 타임스탬프 + 유저idx + 주문idx
  const trackingNumber = `ST${ts}${ui}${oi}`;

  const itemCount = randomInt(1, 3);
  const items = Array.from({ length: itemCount }, (_, i) => ({
    productNameKo: `스트레스 상품 ${userIndex}-${orderIndex}-${i + 1}`,
    productNameEn: `Stress Product ${userIndex}-${orderIndex}-${i + 1}`,
    category: randomItem(CATEGORIES),
    quantity: randomInt(1, 5),
    unitPrice: randomInt(100, 1000),
  }));

  return {
    trackingNumber,
    shippingMethod: randomItem(SHIPPING_METHODS),
    warehouseId,
    addressId,
    items,
    extraInspection: false,
    repackaging: false,
    extraPhotos: false,
    customerNote: `Stress U${userIndex}O${orderIndex}`,
  };
}

function buildPurchaseBody(
  userIndex: number,
  orderIndex: number,
  warehouseId: string
): Record<string, unknown> {
  const ts = Date.now();
  const itemCount = randomInt(1, 3);
  const items = Array.from({ length: itemCount }, (_, i) => ({
    productUrl: `https://item.taobao.com/item.htm?id=${ts}${userIndex}${orderIndex}${i}`,
    productName: `스트레스 구매상품 ${userIndex}-${orderIndex}-${i + 1}`,
    category: randomItem(CATEGORIES),
    quantity: randomInt(1, 10),
  }));

  return {
    items,
    destinationWarehouseId: warehouseId,
    customerNote: `Stress PO U${userIndex}O${orderIndex}`,
    includeShipping: false,
  };
}

// ─── 워밍업 ──────────────────────────────────────────────────────────────────

async function warmUp(cookie: string): Promise<void> {
  const warmupEndpoints = [
    "/api/warehouses",
    "/api/orders?page=1&limit=1",
    "/api/purchase-orders?page=1&limit=1",
    "/api/addresses",
    "/api/dashboard/stats",
  ];

  console.log("  [워밍업] 5개 GET 요청 전송...");
  for (const ep of warmupEndpoints) {
    try {
      await timedFetch(ep, {}, cookie);
    } catch { /* 무시 */ }
  }
  console.log("  [워밍업] 완료");
}

// ─── 유저 세션 ───────────────────────────────────────────────────────────────

async function runUserSession(
  userIndex: number,
  cookie: string,
  warehouseId: string,
  addressId: string | null
): Promise<UserResult> {
  const idx = String(userIndex).padStart(2, "0");
  const email = `stress${idx}@test.com`;
  const result: UserResult = {
    userIndex,
    email,
    loginSuccess: true,
    deliveryCreated: 0,
    purchaseCreated: 0,
    deliveryIds: [],
    purchaseIds: [],
  };

  const wid = warehouseId;

  // 3. 배송대행 ORDERS_PER_USER건 생성
  for (let i = 0; i < ORDERS_PER_USER; i++) {
    if (!wid || !addressId) {
      // 창고 또는 배송지 없으면 건너뜀
      break;
    }

    const orderBody = buildDeliveryBody(userIndex, i + 1, wid, addressId);

    try {
      const res = await timedFetch(
        "/api/orders",
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(orderBody),
        },
        cookie
      );

      if (res.ok || res.status === 201) {
        result.deliveryCreated++;
        try {
          const data = await res.json() as { data?: { id?: string }; id?: string };
          const id = data.data?.id ?? (data as { id?: string }).id;
          if (id) {
            result.deliveryIds.push(id);
            createdDeliveryIds.push(id);
          }
        } catch { /* JSON 파싱 실패 무시 */ }
      } else if (res.status === 429) {
        console.warn(`  [stress${idx}] 배송 ${i + 1}: 레이트 리밋 (429)`);
      } else {
        // 상태 기록만, crash 방지
        let errText = "";
        try { errText = await res.text(); } catch { /* 무시 */ }
        console.warn(`  [stress${idx}] 배송 ${i + 1} 실패 (${res.status}): ${errText.slice(0, 80)}`);
      }
    } catch (err) {
      console.warn(`  [stress${idx}] 배송 ${i + 1} 네트워크 오류: ${(err as Error).message}`);
    }
  }

  // 4. 구매대행 ORDERS_PER_USER건 생성
  for (let i = 0; i < ORDERS_PER_USER; i++) {
    if (!wid) break;

    const poBody = buildPurchaseBody(userIndex, i + 1, wid);

    try {
      const res = await timedFetch(
        "/api/purchase-orders",
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(poBody),
        },
        cookie
      );

      if (res.ok || res.status === 201) {
        result.purchaseCreated++;
        try {
          const data = await res.json() as { data?: { id?: string }; id?: string };
          const id = data.data?.id ?? (data as { id?: string }).id;
          if (id) {
            result.purchaseIds.push(id);
            createdPurchaseIds.push(id);
          }
        } catch { /* JSON 파싱 실패 무시 */ }
      } else if (res.status === 429) {
        console.warn(`  [stress${idx}] 구매 ${i + 1}: 레이트 리밋 (429)`);
      } else {
        let errText = "";
        try { errText = await res.text(); } catch { /* 무시 */ }
        console.warn(`  [stress${idx}] 구매 ${i + 1} 실패 (${res.status}): ${errText.slice(0, 80)}`);
      }
    } catch (err) {
      console.warn(`  [stress${idx}] 구매 ${i + 1} 네트워크 오류: ${(err as Error).message}`);
    }
  }

  console.log(
    `  [stress${idx}] 완료: 배송 ${result.deliveryCreated}/${ORDERS_PER_USER}건, ` +
    `구매 ${result.purchaseCreated}/${ORDERS_PER_USER}건`
  );

  return result;
}

// ─── 클린업 ──────────────────────────────────────────────────────────────────

async function cleanupData(): Promise<void> {
  const totalToDelete = createdDeliveryIds.length + createdPurchaseIds.length;
  if (totalToDelete === 0) {
    console.log("\n[정리] 삭제할 데이터 없음");
    return;
  }

  console.log(
    `\n[정리] Admin으로 로그인하여 배송 ${createdDeliveryIds.length}건, ` +
    `구매 ${createdPurchaseIds.length}건 삭제 시도...`
  );

  const adminCookie = await loginUser(ADMIN_EMAIL, ADMIN_PASSWORD);
  if (!adminCookie) {
    console.error("[정리] Admin 로그인 실패 — 정리를 건너뜁니다");
    return;
  }

  let deleted = 0;
  let failed = 0;

  for (const id of createdDeliveryIds) {
    try {
      const res = await fetch(`${BASE_URL}/api/orders/${id}`, {
        method: "DELETE",
        headers: { Cookie: adminCookie },
      });
      if (res.ok) deleted++;
      else failed++;
    } catch { failed++; }
  }

  for (const id of createdPurchaseIds) {
    try {
      const res = await fetch(`${BASE_URL}/api/purchase-orders/${id}`, {
        method: "DELETE",
        headers: { Cookie: adminCookie },
      });
      if (res.ok) deleted++;
      else failed++;
    } catch { failed++; }
  }

  console.log(`[정리] 삭제 완료: ${deleted}건 성공, ${failed}건 실패`);
}

// ─── 리포트 ──────────────────────────────────────────────────────────────────

function printReport(userResults: UserResult[], totalDurationMs: number): void {
  const totalDuration = totalDurationMs / 1000;

  const total = metrics.length;
  const successes = metrics.filter((m) => m.success).length;
  const failures = total - successes;
  const rateLimited = metrics.filter((m) => m.rateLimited).length;
  const rps = total / totalDuration;

  const allDurations = metrics.map((m) => m.duration).sort((a, b) => a - b);
  const avgDuration = allDurations.reduce((s, v) => s + v, 0) / (allDurations.length || 1);
  const p50 = percentile(allDurations, 50);
  const p95 = percentile(allDurations, 95);
  const p99 = percentile(allDurations, 99);

  const loggedIn = userResults.filter((r) => r.loginSuccess).length;
  const totalDelivery = userResults.reduce((s, r) => s + r.deliveryCreated, 0);
  const totalPurchase = userResults.reduce((s, r) => s + r.purchaseCreated, 0);
  const targetOrders = NUM_USERS * ORDERS_PER_USER;

  console.log("\n\n========================================");
  console.log("  Type D 스트레스 테스트 결과");
  console.log("========================================");
  console.log(`대상 URL:        ${BASE_URL}`);
  console.log(`총 소요 시간:    ${totalDuration.toFixed(1)}초`);
  console.log(`사용자:          ${loggedIn}/${NUM_USERS}명 로그인 성공`);
  console.log(`배송 주문 생성:  ${totalDelivery}건 (목표 ${targetOrders}건)`);
  console.log(`구매대행 생성:   ${totalPurchase}건 (목표 ${targetOrders}건)`);
  console.log(`총 주문 생성:    ${totalDelivery + totalPurchase}건 (목표 ${targetOrders * 2}건)`);
  console.log("");
  console.log(`총 요청 수:      ${fmt(total)}`);
  console.log(`성공:            ${fmt(successes)} (${total > 0 ? ((successes / total) * 100).toFixed(1) : 0}%)`);
  console.log(`실패:            ${fmt(failures)} (${total > 0 ? ((failures / total) * 100).toFixed(1) : 0}%)`);
  if (rateLimited > 0) {
    console.log(`레이트 리밋:     ${fmt(rateLimited)}건 (429)`);
  }
  console.log(`RPS:             ${rps.toFixed(1)} req/s`);
  console.log("");
  console.log("응답 시간:");
  console.log(`  평균:  ${fmt(avgDuration)}ms`);
  console.log(`  P50:   ${fmt(p50)}ms`);
  console.log(`  P95:   ${fmt(p95)}ms`);
  console.log(`  P99:   ${fmt(p99)}ms`);

  // 엔드포인트별 집계
  const endpointMap = new Map<string, Metric[]>();
  for (const m of metrics) {
    const key = `${m.method} ${m.endpoint.split("?")[0]}`;
    const existing = endpointMap.get(key) ?? [];
    existing.push(m);
    endpointMap.set(key, existing);
  }

  const summaries: EndpointSummary[] = [];
  for (const [key, mList] of endpointMap) {
    const [method, ...rest] = key.split(" ");
    const endpoint = rest.join(" ");
    const durations = mList.map((m) => m.duration).sort((a, b) => a - b);
    const avg = durations.reduce((s, v) => s + v, 0) / (durations.length || 1);
    summaries.push({
      endpoint,
      method,
      count: mList.length,
      successCount: mList.filter((m) => m.success).length,
      avgDuration: avg,
      p50: percentile(durations, 50),
      p95: percentile(durations, 95),
      p99: percentile(durations, 99),
      rateLimitCount: mList.filter((m) => m.rateLimited).length,
    });
  }

  summaries.sort((a, b) => b.count - a.count);

  const COL = {
    endpoint: 40,
    method: 6,
    count: 7,
    success: 8,
    avg: 9,
    p95: 9,
    p99: 9,
  };

  const HR = "─".repeat(
    COL.endpoint + COL.method + COL.count + COL.success + COL.avg + COL.p95 + COL.p99 + 6 * 3 + 2
  );

  console.log("\n엔드포인트별 상세:");
  console.log(`┌${HR}┐`);
  console.log(
    `│ ${pad("Endpoint", COL.endpoint)} │ ${pad("Method", COL.method)} │ ${pad("Count", COL.count, true)} │ ${pad("Success", COL.success, true)} │ ${pad("Avg(ms)", COL.avg, true)} │ ${pad("P95(ms)", COL.p95, true)} │ ${pad("P99(ms)", COL.p99, true)} │`
  );
  console.log(`├${HR}┤`);

  for (const s of summaries) {
    const successRate = s.count > 0 ? `${s.successCount}/${s.count}` : "-";
    const rl = s.rateLimitCount > 0 ? ` !${s.rateLimitCount}` : "";
    console.log(
      `│ ${pad(s.endpoint.slice(0, COL.endpoint), COL.endpoint)} │ ${pad(s.method, COL.method)} │ ${pad(fmt(s.count), COL.count, true)} │ ${pad(successRate + rl, COL.success, true)} │ ${pad(fmt(s.avgDuration), COL.avg, true)} │ ${pad(fmt(s.p95), COL.p95, true)} │ ${pad(fmt(s.p99), COL.p99, true)} │`
    );
  }

  console.log(`└${HR}┘`);

  // 실패한 사용자 세션 보고
  const failedUsers = userResults.filter((r) => !r.loginSuccess || r.error);
  if (failedUsers.length > 0) {
    console.log("\n실패한 사용자:");
    for (const u of failedUsers) {
      console.log(`  - ${u.email}: ${u.error ?? "로그인 실패"}`);
    }
  }

  console.log("");
}

// ─── 메인 ────────────────────────────────────────────────────────────────────

async function main(): Promise<void> {
  const BATCH_SIZE = 10;       // 등록/로그인 배치 크기 (rate limit: 10/min)
  const BATCH_COOLDOWN = 62000; // 62초 쿨다운

  console.log("========================================");
  console.log("  Type D 스트레스 테스트");
  console.log(`  대상:    ${BASE_URL}`);
  console.log(`  사용자:  ${NUM_USERS}명`);
  console.log(`  주문:    배송 ${ORDERS_PER_USER}건 + 구매 ${ORDERS_PER_USER}건 / 사용자`);
  console.log(`  총 목표: ${NUM_USERS * ORDERS_PER_USER * 2}건`);
  if (CLEAN_UP) console.log("  정리:    테스트 후 데이터 삭제 활성화");
  console.log("========================================\n");

  const globalStart = performance.now();

  // ── Phase 0: 유저 등록 ──────────────────────────────────────────────────────
  console.log("[Phase 0] 스트레스 유저 등록");
  const numBatches = Math.ceil(NUM_USERS / BATCH_SIZE);

  for (let batch = 0; batch < numBatches; batch++) {
    const startIdx = batch * BATCH_SIZE + 1;
    const endIdx = Math.min(startIdx + BATCH_SIZE - 1, NUM_USERS);

    if (batch > 0) {
      console.log(
        `\n  [등록] 레이트 리밋 대기 (${BATCH_COOLDOWN / 1000}초)... ` +
        `배치 ${batch + 1}/${numBatches}`
      );
      await sleep(BATCH_COOLDOWN);
    }

    console.log(`  [등록] 배치 ${batch + 1}/${numBatches}: 유저 ${startIdx}~${endIdx}`);

    await Promise.all(
      Array.from({ length: endIdx - startIdx + 1 }, (_, i) =>
        registerUser(startIdx + i)
      )
    );
  }

  console.log("[Phase 0] 완료\n");

  // ── Phase 1: 전체 로그인 (배치, 쿨다운) ─────────────────────────────────────
  console.log("[Phase 1] 전체 사용자 로그인");

  // rate limit 쿨다운 (Phase 0 등록과 분리)
  if (NUM_USERS > 0) {
    console.log(`  [로그인] 등록 후 레이트 리밋 쿨다운 (${BATCH_COOLDOWN / 1000}초)...`);
    await sleep(BATCH_COOLDOWN);
  }

  // admin 로그인으로 warehouseId 사전 취득
  let sharedWarehouseId: string | null = null;
  const adminCookie = await loginUser(ADMIN_EMAIL, ADMIN_PASSWORD);
  if (adminCookie) {
    try {
      const wRes = await fetch(`${BASE_URL}/api/warehouses`, {
        headers: { Cookie: adminCookie },
      });
      if (wRes.ok) {
        const body = await wRes.json() as { data?: Array<{ id: string }> };
        sharedWarehouseId = body.data?.[0]?.id ?? null;
        console.log(`  [준비] 창고 ID 획득: ${sharedWarehouseId ?? "없음"}`);
      }
    } catch { /* 무시 */ }
  } else {
    console.warn("  [준비] Admin 로그인 실패");
  }

  // 유저 로그인 배치
  const userCookies: Array<{ index: number; cookie: string | null }> = [];
  const loginBatches = Math.ceil(NUM_USERS / BATCH_SIZE);

  for (let batch = 0; batch < loginBatches; batch++) {
    const startIdx = batch * BATCH_SIZE + 1;
    const endIdx = Math.min(startIdx + BATCH_SIZE - 1, NUM_USERS);

    if (batch > 0) {
      console.log(`  [로그인] 레이트 리밋 대기 (${BATCH_COOLDOWN / 1000}초)... 배치 ${batch + 1}/${loginBatches}`);
      await sleep(BATCH_COOLDOWN);
    }

    console.log(`  [로그인] 배치 ${batch + 1}/${loginBatches}: 유저 ${startIdx}~${endIdx}`);

    const batchResults = await Promise.all(
      Array.from({ length: endIdx - startIdx + 1 }, (_, i) => {
        const idx = startIdx + i;
        const email = `stress${String(idx).padStart(2, "0")}@test.com`;
        return loginUser(email, STRESS_PASSWORD).then((cookie) => ({ index: idx, cookie }));
      })
    );
    userCookies.push(...batchResults);
  }

  const loggedIn = userCookies.filter((u) => u.cookie);
  console.log(`  [로그인] 완료: ${loggedIn.length}/${NUM_USERS}명 성공`);

  if (loggedIn.length === 0) {
    console.error("  로그인 성공 유저 없음 — 중단합니다.");
    return;
  }

  // 배송지 확보 (로그인 성공 유저만, 동시 실행)
  console.log("  [준비] 배송지 확보 중...");
  const userAddresses: Map<number, string | null> = new Map();
  await Promise.all(
    loggedIn.map(async (u) => {
      const addr = await ensureAddress(u.cookie!, u.index);
      userAddresses.set(u.index, addr);
    })
  );
  console.log(`  [준비] 배송지 확보 완료: ${[...userAddresses.values()].filter(Boolean).length}명`);

  // ── Phase 2: 워밍업 ────────────────────────────────────────────────────────
  console.log("\n[Phase 2] 워밍업");
  if (loggedIn[0]?.cookie) {
    await warmUp(loggedIn[0].cookie);
  }

  // ── Phase 3: 스트레스 본격 실행 ─────────────────────────────────────────────
  console.log(`\n[Phase 3] 스트레스 테스트 시작 — ${loggedIn.length}명 동시 접속`);
  const phaseStart = performance.now();

  // 로그인 성공 유저만 동시 실행 (쿠키 전달, Phase 3에서 로그인 안 함)
  const userResults = await Promise.all(
    loggedIn.map((u) =>
      runUserSession(u.index, u.cookie!, sharedWarehouseId ?? "", userAddresses.get(u.index) ?? null)
    )
  );
  // 로그인 실패 유저도 결과에 포함
  const failedLoginResults: UserResult[] = userCookies
    .filter((u) => !u.cookie)
    .map((u) => ({
      userIndex: u.index,
      email: `stress${String(u.index).padStart(2, "0")}@test.com`,
      loginSuccess: false,
      deliveryCreated: 0,
      purchaseCreated: 0,
      deliveryIds: [],
      purchaseIds: [],
      error: "로그인 실패",
    }));
  const allResults = [...userResults, ...failedLoginResults];

  const phaseDuration = (performance.now() - phaseStart) / 1000;
  console.log(`\n[Phase 3] 완료 — ${phaseDuration.toFixed(1)}초 소요`);

  // ── Phase 4: 검증 & 리포트 ───────────────────────────────────────────────────
  console.log("\n[Phase 4] 검증 및 리포트");

  // admin으로 총 주문 수 확인 (admin/orders API 사용)
  if (adminCookie) {
    try {
      const [ordersRes, poRes] = await Promise.all([
        fetch(`${BASE_URL}/api/admin/orders?tab=shipping&page=1&limit=1`, {
          headers: { Cookie: adminCookie },
        }),
        fetch(`${BASE_URL}/api/purchase-orders?page=1&limit=1`, {
          headers: { Cookie: adminCookie },
        }),
      ]);

      let orderTotal = "?";
      let poTotal = "?";

      if (ordersRes.ok) {
        const body = await ordersRes.json() as { pagination?: { total?: number } };
        orderTotal = String(body.pagination?.total ?? "?");
      }
      if (poRes.ok) {
        const body = await poRes.json() as { meta?: { total?: number } };
        poTotal = String(body.meta?.total ?? "?");
      }

      console.log(`  [검증] DB 총 배송 주문 수: ${orderTotal}건`);
      console.log(`  [검증] DB 총 구매대행 수:  ${poTotal}건`);
    } catch { /* 무시 */ }
  }

  const totalDuration = performance.now() - globalStart;
  printReport(allResults, totalDuration);

  // 정리
  if (CLEAN_UP) {
    await cleanupData();
  }
}

main().catch((err) => {
  console.error("스트레스 테스트 치명적 오류:", err);
  process.exit(1);
});
