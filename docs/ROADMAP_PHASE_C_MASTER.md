# Phase C: Master 통합 관리 시스템 로드맵

> **전제조건**: Phase B (멀티테넌트) 완료 후 실행
> **예상 규모**: ~45 파일 신규, ~15 파일 수정
> **난이도**: ★★★★★

---

## 개요

모든 테넌트를 관리하는 **Master(슈퍼어드민)** 계층 추가.
SaaS 운영자가 모든 하위 시스템을 통합 모니터링, 관리, 과금.

---

## C-1: MASTER 역할 추가

### 스키마 변경
```prisma
enum UserRole {
  CUSTOMER
  WAREHOUSE
  ADMIN
  MASTER      // 신규
}
```

### 권한 구조
```
MASTER
├── 모든 테넌트 CRUD
├── 테넌트 Admin 대리 접속 (Impersonation)
├── 전체 통계 조회
├── 과금/청구서 관리
├── 시스템 설정 (글로벌)
└── ADMIN의 모든 권한 (테넌트 내)

ADMIN (테넌트별)
├── 해당 테넌트 내 모든 권한
└── 다른 테넌트 접근 불가
```

### 파일 변경
- `src/types/index.ts` — UserRole enum에 MASTER 추가
- `src/lib/permissions.ts` — MASTER 역할 권한 매핑 추가
- `src/lib/auth.config.ts` — MASTER 경로 허용 (/master/*)
- `prisma/schema.prisma` — UserRole enum 확장

---

## C-2: Master 대시보드

### 페이지: `/master`
```
┌─────────────────────────────────────────┐
│  Master Dashboard                        │
├──────────┬──────────┬──────────┬────────┤
│ 활성      │ 총 주문   │ 총 사용자 │ 월 매출 │
│ 테넌트 12 │ 45,230   │ 8,540   │ ₩12.5M │
├──────────┴──────────┴──────────┴────────┤
│  테넌트별 주문 추이 차트 (Recharts)       │
├─────────────────────────────────────────┤
│  최근 알림 / 시스템 이벤트                │
└─────────────────────────────────────────┘
```

### API
- `GET /api/master/stats` — 전체 테넌트 통합 통계
- `GET /api/master/tenants/stats` — 테넌트별 통계 비교

### 파일
- `src/app/(master)/master/page.tsx`
- `src/app/(master)/master-layout.tsx`
- `src/app/api/master/stats/route.ts`

---

## C-3: 테넌트 관리 CRUD

### 페이지: `/master/tenants`
- 테넌트 목록 (검색, 필터, 페이지네이션)
- 테넌트 상세 (설정 확인/수정)
- 테넌트 생성 (온보딩 마법사 호출)
- 테넌트 비활성화/삭제 (소프트 삭제)

### API
- `GET /api/master/tenants` — 목록 (page, search, status)
- `POST /api/master/tenants` — 생성
- `GET /api/master/tenants/[id]` — 상세
- `PATCH /api/master/tenants/[id]` — 수정
- `DELETE /api/master/tenants/[id]` — 비활성화

### 파일 (~8개)
- `src/app/(master)/master/tenants/page.tsx`
- `src/app/(master)/master/tenants/[id]/page.tsx`
- `src/app/(master)/master/tenants/new/page.tsx`
- API 라우트 5개

---

## C-4: 대리 접속 (Impersonation)

### 플로우
```
Master → 테넌트 선택 → "대리 접속" 클릭
→ 세션에 impersonatedTenantId + originalUserId 저장
→ 해당 테넌트의 Admin 화면으로 이동
→ 상단 배너: "🔒 {테넌트명} 대리 접속 중 [원래 계정으로 돌아가기]"
```

### 구현
```typescript
// POST /api/master/impersonate
// body: { tenantId: string }
// → JWT에 impersonation 정보 추가
// → 세션 갱신

// 대리 접속 해제
// POST /api/master/impersonate/exit
// → JWT에서 impersonation 정보 제거
```

### 보안
- Master만 사용 가능 (역할 검증)
- 감사 로그에 대리 접속 시작/종료 기록
- 대리 접속 중 비밀번호 변경/역할 변경 불가 (위험 작업 차단)
- JWT에 `iat` (issued at) 포함하여 오래된 impersonation 자동 만료 (1시간)

### 파일 (~6개)
- `src/app/api/master/impersonate/route.ts`
- `src/app/api/master/impersonate/exit/route.ts`
- `src/components/ui/ImpersonationBanner.tsx`
- JWT 확장 로직

---

## C-5: 사용량 기반 과금

### 요금 모델
| 항목 | STARTER | BASIC | PRO | ENTERPRISE |
|------|---------|-------|-----|-----------|
| 월간 주문 | 50건 | 500건 | 5,000건 | 무제한 |
| 사용자 수 | 5명 | 20명 | 100명 | 무제한 |
| 보관 물품 | 100개 | 1,000개 | 10,000개 | 무제한 |
| 월 요금 | ₩0 | ₩99,000 | ₩299,000 | 협의 |
| 초과 주문 | ₩500/건 | ₩300/건 | ₩200/건 | 협의 |

### 스키마 추가
```prisma
model TenantUsage {
  id         String   @id @default(cuid())
  tenantId   String
  tenant     Tenant   @relation(fields: [tenantId], references: [id])
  month      String   // "2026-02" 형식
  orderCount Int      @default(0)
  userCount  Int      @default(0)
  stockCount Int      @default(0)
  createdAt  DateTime @default(now())
  updatedAt  DateTime @updatedAt

  @@unique([tenantId, month])
}

model TenantInvoice {
  id           String   @id @default(cuid())
  tenantId     String
  tenant       Tenant   @relation(fields: [tenantId], references: [id])
  month        String
  baseAmount   Float    // 기본 요금
  overageAmount Float   // 초과 요금
  totalAmount  Float
  status       InvoiceStatus @default(PENDING)
  paidAt       DateTime?
  createdAt    DateTime @default(now())

  @@index([tenantId, month])
}

enum InvoiceStatus {
  PENDING
  PAID
  OVERDUE
  CANCELLED
}
```

### 구현
- 월초 CRON: 전월 사용량 집계 → 청구서 자동 생성
- 실시간 사용량 카운터: 주문 생성 시 Redis INCR
- 한도 초과 시 경고 알림 (80%, 100%)
- 100% 초과 후 추가 주문 차단 또는 초과 과금 (plan 설정에 따라)

### 파일 (~12개)
- `src/app/(master)/master/billing/page.tsx` — 전체 과금 현황
- `src/app/(master)/master/billing/[tenantId]/page.tsx` — 테넌트별 상세
- `src/app/api/master/billing/route.ts` — 청구서 목록
- `src/app/api/master/billing/generate/route.ts` — 월별 청구서 생성
- `src/app/api/master/usage/route.ts` — 사용량 조회
- CRON job 설정 (Vercel Cron 또는 별도 서버)

---

## Master 레이아웃 + 네비게이션

### Sidebar 메뉴
```
Master
├── 대시보드        /master
├── 테넌트 관리     /master/tenants
├── 과금 관리       /master/billing
├── 시스템 설정     /master/settings
├── 감사 로그       /master/audit-log
└── 시스템 상태     /master/health
```

### 파일
- `src/app/(master)/layout.tsx`
- `src/app/(master)/master-layout.tsx`
- `src/components/layout/MasterSidebar.tsx`

---

## 예상 파일 변경 목록

| 영역 | 신규 | 수정 | 합계 |
|------|------|------|------|
| Schema + Migration | 2 | 1 | 3 |
| Master Layout + Sidebar | 3 | 0 | 3 |
| Master Dashboard | 3 | 0 | 3 |
| Tenant CRUD | 8 | 0 | 8 |
| Impersonation | 6 | 3 | 9 |
| Billing/Usage | 12 | 2 | 14 |
| Auth/Permissions 확장 | 0 | 5 | 5 |
| **합계** | **~34** | **~11** | **~45** |
