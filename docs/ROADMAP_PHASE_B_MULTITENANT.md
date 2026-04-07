# Phase B: 멀티테넌트 전환 로드맵

> **전제조건**: Phase A (화이트라벨 기초) 완료 후 실행
> **예상 규모**: ~100 파일 변경, 4-6주 소요
> **난이도**: ★★★★☆

---

## 개요

단일 테넌트 → 멀티테넌트 SaaS 전환. 하나의 코드베이스로 여러 독립 사이트 운영.
각 테넌트는 고유한 서브도메인(또는 커스텀 도메인), 브랜딩, 결제 설정을 가짐.

---

## B-1: Tenant 모델 추가

### 스키마
```prisma
model Tenant {
  id              String   @id @default(cuid())
  slug            String   @unique  // subdomain: {slug}.typed.com
  customDomain    String?  @unique  // 커스텀 도메인
  name            String
  description     String?
  logoUrl         String?
  logoInitial     String   @default("T")
  themePreset     String   @default("blue")
  contactEmail    String?
  contactPhone    String?
  copyright       String?

  // 결제 설정
  portoneApiSecret    String?
  portoneStoreId      String?
  portoneChannelKey   String?
  bankName            String?
  bankAccountNumber   String?
  bankAccountHolder   String?

  // 운영 설정
  isActive        Boolean  @default(true)
  plan            TenantPlan @default(STARTER)
  maxUsers        Int      @default(100)
  maxOrders       Int      @default(1000)  // 월간

  createdAt       DateTime @default(now())
  updatedAt       DateTime @updatedAt

  // Relations
  users           User[]
  orders          Order[]
  warehouses      Warehouse[]
  products        Product[]
  stocks          Stock[]
  purchaseOrders  PurchaseOrder[]
  systemSettings  SystemSetting[]
  notifications   Notification[]
}

enum TenantPlan {
  STARTER    // 무료/체험
  BASIC      // 소규모
  PRO        // 중규모
  ENTERPRISE // 대규모/커스텀
}
```

### 작업 내용
- [ ] schema.prisma에 Tenant 모델 + TenantPlan enum 추가
- [ ] 마이그레이션 파일 생성
- [ ] Tenant CRUD API 기본 구현

---

## B-2: tenantId 추가 (15+ 모델)

### 영향 모델
| 모델 | 변경 | 비고 |
|------|------|------|
| User | `tenantId String` FK 추가 | 사용자는 하나의 테넌트에 소속 |
| Order | `tenantId String` FK 추가 | 주문은 테넌트별 격리 |
| Warehouse | `tenantId String` FK 추가 | 창고도 테넌트별 |
| Product | `tenantId String` FK 추가 | |
| Stock | `tenantId String` FK 추가 | |
| PurchaseOrder | `tenantId String` FK 추가 | |
| OutboundRequest | `tenantId String` FK 추가 | |
| StorageInvoice | `tenantId String` FK 추가 | |
| Address | `tenantId String` FK 추가 | |
| Notification | `tenantId String` FK 추가 | |
| Issue | `tenantId String` FK 추가 | |
| SystemSetting | `tenantId String?` FK 추가 | null = 글로벌 설정 |
| PricingTier | `tenantId String` FK 추가 | |
| ExchangeRate | `tenantId String?` FK 추가 | null = 글로벌 기본값 |
| OrderStatusHistory | 간접 (order.tenantId) | 직접 추가 불필요 |

### 인덱스 추가
```prisma
@@index([tenantId, status])     // Order
@@index([tenantId, email])      // User
@@index([tenantId, createdAt])  // 대부분 모델
```

---

## B-3: 기존 데이터 마이그레이션

### 스크립트
```typescript
// prisma/migrate-to-multitenant.ts
// 1. 기본 테넌트 생성 (slug: "default")
// 2. 모든 기존 데이터에 tenantId = defaultTenant.id 할당
// 3. 검증: 모든 레코드에 tenantId 존재 확인
```

### 주의사항
- 다운타임 최소화: 마이그레이션은 `tenantId` nullable로 추가 → 백필 → NOT NULL 변경 순서
- 트랜잭션 사용하되 배치 처리 (1000건 단위)

---

## B-4: 미들웨어 테넌트 해석

### 로직
```
요청 → middleware.ts → 도메인/서브도메인에서 tenantId 추출 → 세션에 주입
```

### 구현
```typescript
// middleware.ts (확장)
function resolveTenant(hostname: string): string | null {
  // 1. 커스텀 도메인 매칭 (DB 조회, 캐시 5분)
  // 2. 서브도메인 매칭: {slug}.typed.com → slug로 Tenant 조회
  // 3. localhost/기본 도메인 → default 테넌트
}
```

### Edge 제약
- middleware는 Edge Runtime → Prisma 직접 사용 불가
- 해결: `/api/internal/resolve-tenant?host=xxx` 내부 API 또는 KV 캐시 사용

---

## B-5: Prisma 쿼리 자동 필터링

### Prisma Client Extension
```typescript
// src/lib/prisma.ts 확장
const prisma = new PrismaClient().$extends({
  query: {
    $allOperations({ model, operation, args, query }) {
      // tenantId가 있는 모델에 자동으로 where.tenantId 주입
      if (hasTenantField(model) && needsFilter(operation)) {
        args.where = { ...args.where, tenantId: getCurrentTenantId() };
      }
      return query(args);
    }
  }
});
```

### 테넌트 컨텍스트
```typescript
// AsyncLocalStorage 또는 React Context로 현재 tenantId 전달
import { AsyncLocalStorage } from "async_hooks";
const tenantStore = new AsyncLocalStorage<string>();
```

---

## B-6: 테넌트 온보딩 마법사

### 플로우
1. 회사명 + 슬러그 입력 (자동 검증)
2. 관리자 계정 생성 (이메일 + 비밀번호)
3. 브랜딩 설정 (로고, 테마 프리셋 선택)
4. 결제 설정 (은행 계좌 또는 PG 연동)
5. 완료 → 테넌트 활성화

### 파일
- `src/app/(onboarding)/onboarding/page.tsx` — 스텝 위저드
- `src/app/api/tenants/route.ts` — POST (생성)
- `src/app/api/tenants/[slug]/route.ts` — GET/PATCH/DELETE

---

## B-7: 테넌트별 결제 설정

### 구현
- Tenant 모델에 PG 자격증명 필드 (암호화 저장)
- PaymentButton에서 현재 테넌트의 storeId/channelKey 사용
- 정산은 테넌트별 별도 집계

---

## 예상 파일 변경 목록

| 영역 | 신규 | 수정 | 합계 |
|------|------|------|------|
| Schema + Migration | 3 | 1 | 4 |
| Middleware + Auth | 2 | 3 | 5 |
| Prisma Extension | 1 | 1 | 2 |
| Tenant CRUD API | 4 | 0 | 4 |
| 온보딩 UI | 3 | 0 | 3 |
| 기존 API 수정 (tenantId 필터) | 0 | ~60 | 60 |
| 기존 페이지 수정 | 0 | ~20 | 20 |
| **합계** | **~13** | **~85** | **~98** |
