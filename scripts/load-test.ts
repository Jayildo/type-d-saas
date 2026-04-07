/**
 * Type D 플랫폼 부하 테스트 스크립트
 *
 * 사용법:
 *   npm run test:load
 *   npm run test:load -- --url=https://type-d-project.vercel.app
 *   npm run test:load -- --users=5 --orders=5
 *   npm run test:load -- --clean
 */

export {};

// ─── 설정 ────────────────────────────────────────────────────────────────────

const args = parseArgs(process.argv.slice(2));

const BASE_URL: string = String(args.url ?? process.env.BASE_URL ?? "http://localhost:3000");
const NUM_USERS: number = Number(args.users ?? 10);
const ORDERS_PER_USER: number = Number(args.orders ?? 10);
const CLEAN_UP: boolean = "clean" in args;

const ADMIN_EMAIL = "admin@test.com";
const ADMIN_PASSWORD = "Test1234!";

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
  ordersCreated: number;
  orderIds: string[];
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
const createdOrderIds: string[] = [];

// ─── 유틸 함수 ───────────────────────────────────────────────────────────────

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

/** 고유한 운송장 번호 생성 (SF + 12자리) */
function generateTrackingNumber(): string {
  const digits = String(Date.now()).slice(-10) + String(Math.floor(Math.random() * 100)).padStart(2, "0");
  return `SF${digits}`;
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
      // redirect: "manual" 은 로그인 단계에서만 사용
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

    // metrics에 CSRF 요청 기록
    metrics.push({
      endpoint: "/api/auth/csrf",
      method: "GET",
      status: csrfRes.status,
      duration: 0, // 별도 타이머 없음 — 로그인 흐름의 일부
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
        "Cookie": csrfCookies.join("; "),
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
  // 리다이렉트(3xx) 또는 200은 성공으로 간주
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

// ─── 사용자 세션 ─────────────────────────────────────────────────────────────

async function runUserSession(userIndex: number): Promise<UserResult> {
  const email = `loadtest${String(userIndex).padStart(2, "0")}@test.com`;
  const result: UserResult = {
    userIndex,
    email,
    loginSuccess: false,
    ordersCreated: 0,
    orderIds: [],
  };

  // 1. 로그인
  let cookie: string | null;
  try {
    cookie = await loginUser(email, "Test1234!");
  } catch (err) {
    result.error = `로그인 예외: ${(err as Error).message}`;
    return result;
  }

  if (!cookie) {
    result.error = "로그인 실패";
    return result;
  }
  result.loginSuccess = true;

  // 2. 창고 목록 조회 (응답: { success, data: [...], meta })
  let warehouseId: string | null = null;
  try {
    const wRes = await timedFetch("/api/warehouses", {}, cookie);
    if (wRes.ok) {
      const body = await wRes.json() as { data?: Array<{ id: string }> };
      const list = body.data ?? [];
      if (list.length > 0) {
        warehouseId = list[0].id;
      }
    }
  } catch {
    // 창고 조회 실패는 치명적이지 않음 — null로 계속
  }

  // 3. 배송지 목록 조회 (응답: { success, data: [...] })
  let addressId: string | null = null;
  try {
    const aRes = await timedFetch("/api/addresses", {}, cookie);
    if (aRes.ok) {
      const body = await aRes.json() as { data?: Array<{ id: string }> };
      const list = body.data ?? [];
      if (list.length > 0) {
        addressId = list[0].id;
      }
    }
  } catch {
    // 배송지 없어도 계속
  }

  // 4. 주문 10건 생성 (순차 — 동일 사용자의 요청은 직렬로)
  for (let i = 0; i < ORDERS_PER_USER; i++) {
    const orderBody = {
      trackingNumber: generateTrackingNumber(),
      shippingMethod: "AIR",
      warehouseId: warehouseId ?? undefined,
      addressId: addressId ?? undefined,
      items: [
        {
          productNameKo: "테스트 상품",
          productNameEn: "Test Product",
          category: "General",
          quantity: 1,
          unitPrice: 100,
        },
      ],
      extraInspection: false,
      repackaging: false,
      extraPhotos: false,
      customerNote: "Load test order",
    };

    try {
      const oRes = await timedFetch(
        "/api/orders",
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(orderBody),
        },
        cookie
      );

      if (oRes.ok) {
        result.ordersCreated++;
        try {
          const orderData = await oRes.json() as { id?: string };
          if (orderData.id) {
            result.orderIds.push(orderData.id);
            createdOrderIds.push(orderData.id);
          }
        } catch {
          // JSON 파싱 실패 무시
        }
      } else if (oRes.status === 429) {
        // 레이트 리밋 — 잠시 대기 후 재시도하지 않음, 기록만
        console.warn(`  [user${userIndex}] 주문 ${i + 1}: 레이트 리밋 (429)`);
      } else {
        let errBody = "";
        try { errBody = await oRes.text(); } catch { /* ignore */ }
        console.warn(`  [user${userIndex}] 주문 ${i + 1} 실패 (${oRes.status}): ${errBody.slice(0, 100)}`);
      }
    } catch (err) {
      console.warn(`  [user${userIndex}] 주문 ${i + 1} 네트워크 오류: ${(err as Error).message}`);
    }
  }

  // 5. 대시보드 통계 조회
  try {
    await timedFetch("/api/dashboard/stats", {}, cookie);
  } catch { /* 무시 */ }

  // 6. 진행상황 (주문 목록) 조회
  try {
    await timedFetch("/api/orders?page=1&limit=20", {}, cookie);
  } catch { /* 무시 */ }

  // 7. 생성한 주문 상세 조회 (최대 5건 — 과도한 요청 방지)
  const detailTargets = result.orderIds.slice(0, 5);
  for (const orderId of detailTargets) {
    try {
      await timedFetch(`/api/orders/${orderId}`, {}, cookie);
    } catch { /* 무시 */ }
  }

  return result;
}

// ─── 클린업 ──────────────────────────────────────────────────────────────────

async function cleanupOrders(): Promise<void> {
  if (createdOrderIds.length === 0) {
    console.log("\n[정리] 삭제할 주문 없음");
    return;
  }

  console.log(`\n[정리] Admin으로 로그인하여 주문 ${createdOrderIds.length}건 삭제 시도...`);

  const adminCookie = await loginUser(ADMIN_EMAIL, ADMIN_PASSWORD);
  if (!adminCookie) {
    console.error("[정리] Admin 로그인 실패 — 정리를 건너뜁니다");
    return;
  }

  let deleted = 0;
  let failed = 0;

  for (const orderId of createdOrderIds) {
    try {
      const res = await fetch(`${BASE_URL}/api/orders/${orderId}`, {
        method: "DELETE",
        headers: { Cookie: adminCookie },
      });
      if (res.ok) {
        deleted++;
      } else {
        failed++;
      }
    } catch {
      failed++;
    }
  }

  console.log(`[정리] 삭제 완료: ${deleted}건 성공, ${failed}건 실패`);
}

// ─── 리포트 ──────────────────────────────────────────────────────────────────

function printReport(userResults: UserResult[], totalDurationMs: number): void {
  const totalDuration = totalDurationMs / 1000;

  // 전체 집계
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

  // 로그인 결과
  const loggedIn = userResults.filter((r) => r.loginSuccess).length;
  const totalOrders = userResults.reduce((s, r) => s + r.ordersCreated, 0);

  console.log("\n\n========================================");
  console.log("  Type D 부하 테스트 결과");
  console.log("========================================");
  console.log(`대상 URL:      ${BASE_URL}`);
  console.log(`총 소요 시간:  ${totalDuration.toFixed(1)}초`);
  console.log(`사용자:        ${loggedIn}/${NUM_USERS}명 로그인 성공`);
  console.log(`생성된 주문:   ${totalOrders}건 (목표 ${NUM_USERS * ORDERS_PER_USER}건)`);
  console.log("");
  console.log(`총 요청 수:    ${fmt(total)}`);
  console.log(`성공:          ${fmt(successes)} (${total > 0 ? ((successes / total) * 100).toFixed(1) : 0}%)`);
  console.log(`실패:          ${fmt(failures)} (${total > 0 ? ((failures / total) * 100).toFixed(1) : 0}%)`);
  if (rateLimited > 0) {
    console.log(`레이트 리밋:   ${fmt(rateLimited)}건 (429)`);
  }
  console.log(`RPS:           ${rps.toFixed(1)} req/s`);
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

  // 카운트 내림차순 정렬
  summaries.sort((a, b) => b.count - a.count);

  // 테이블 출력
  const COL = {
    endpoint: 38,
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
    const rl = s.rateLimitCount > 0 ? ` ⚠${s.rateLimitCount}` : "";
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

// ─── 진입점 ──────────────────────────────────────────────────────────────────

async function main(): Promise<void> {
  console.log("========================================");
  console.log("  Type D 부하 테스트");
  console.log(`  대상:    ${BASE_URL}`);
  console.log(`  사용자:  ${NUM_USERS}명`);
  console.log(`  주문:    ${ORDERS_PER_USER}건/사용자 (총 ${NUM_USERS * ORDERS_PER_USER}건)`);
  if (CLEAN_UP) console.log("  정리:    테스트 후 주문 삭제 활성화");
  console.log("========================================\n");

  const start = performance.now();

  // IP 기반 레이트 리밋 회피: 5명씩 배치 로그인 (5/min 제한)
  const BATCH_SIZE = 4; // 안전 마진: 5/min 중 4명씩
  const userResults: UserResult[] = [];

  for (let batch = 0; batch < Math.ceil(NUM_USERS / BATCH_SIZE); batch++) {
    const start = batch * BATCH_SIZE;
    const end = Math.min(start + BATCH_SIZE, NUM_USERS);

    if (batch > 0) {
      const waitSec = 62;
      console.log(`\n  ⏳ 레이트 리밋 대기 (${waitSec}초)... 배치 ${batch + 1}/${Math.ceil(NUM_USERS / BATCH_SIZE)}\n`);
      await new Promise((r) => setTimeout(r, waitSec * 1000));
    }

    const batchResults = await Promise.all(
      Array.from({ length: end - start }, (_, i) => runUserSession(start + i + 1))
    );
    userResults.push(...batchResults);
  }

  const totalDuration = performance.now() - start;

  printReport(userResults, totalDuration);

  // 정리
  if (CLEAN_UP) {
    await cleanupOrders();
  }
}

main().catch((err) => {
  console.error("부하 테스트 치명적 오류:", err);
  process.exit(1);
});
