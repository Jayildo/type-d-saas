# Type D — White-Label SaaS Platform

> 단일 코드베이스로 여러 입점사를 운영할 수 있는 멀티테넌트 창고관리 SaaS.
> Phase A(화이트라벨) → Phase B(멀티테넌트) → Phase C(마스터 콘솔)의 3단계 로드맵으로 설계.

## Problem

창고/물류 도메인의 중소 입점사들은 ① 자체 시스템 구축 비용을 감당하지 못하고
② 기존 SaaS는 브랜딩·정산 룰을 자기 사업에 맞게 바꿀 수 없다는 두 가지 문제를
동시에 갖고 있었다. "각자 별도 인스턴스를 띄우는" 흔한 방식은 운영 비용이
입점사 수에 비례해 폭발한다.

## Hypothesis

- 코드는 한 벌로 유지하되, **사이트명/로고/색상/정산 룰을 DB에서 동적 로드**
  하면 신규 입점사 온보딩이 *코드 배포 없이* 가능해진다.
- 멀티테넌트 분리는 처음부터 하지 말고, **화이트라벨(Phase A) → 테넌트 분리(Phase B)
  → 마스터 콘솔(Phase C)** 순서로 점진 도입해야 리스크가 작다.

## Decision

| 결정 | 채택안 | 버린 안 | 이유 |
|---|---|---|---|
| 테넌트 격리 | Phase A는 단일 DB + SystemSetting 행, Phase B에서 schema-per-tenant로 전환 | 처음부터 schema-per-tenant | 검증 안 된 시점에 분리 비용 부담 ↑ |
| 테마 시스템 | CSS 변수 런타임 교체 (5개 프리셋 × light/dark) | 빌드타임 테마 | 입점사 추가 시 재배포 불필요 |
| 설정 캐싱 | SWR + Redis 5분 TTL | 매 요청마다 DB 조회 | TTFB +10ms 이내로 유지 |
| 인증 | 이메일 토큰 검증 (자체) | 외부 IdP | 입점사별 도메인 분리 시 외부 IdP 비용 ↑ |

## Outcome (Phase A 기준)

- 신규 입점사 온보딩: **코드 배포 0회**로 완료 가능 (사이트명 하드코딩 18곳 → 0곳)
- 첫 방문 TTFB 영향: **+50~100ms** (캐시 hit 시 +10ms)
- 감사 로그 미존재 → 주문/출고 상태 전이 100% 추적
- 테마 전환 0ms (CSS 변수 런타임 교체, 리렌더링 없음)

## Tradeoffs

- **번들 +3~5KB**를 감수했다. 동적 테마/설정 로드가 정적 빌드보다 느리지만,
  운영 인력 1명이 입점사 N개를 관리하려면 이 trade는 무조건 유리하다고 판단.
- Phase B 전까지는 한 DB에 모든 입점사 데이터가 공존 → **격리 수준이 낮다**.
  대신 마이그레이션·백업 단순성을 선택. Phase B 전환 트리거는
  "동시 입점사 5개 또는 데이터 충돌 1건" 중 먼저 도달하는 시점으로 사전 정의.

## Roadmap Documents

- [`docs/IMPACT_ANALYSIS.md`](./docs/IMPACT_ANALYSIS.md) — 각 Phase 적용 시 시스템/속도/운영 영향
- [`docs/ROADMAP_PHASE_B_MULTITENANT.md`](./docs/ROADMAP_PHASE_B_MULTITENANT.md) — 멀티테넌트 전환 단계별 작업
- [`docs/ROADMAP_PHASE_C_MASTER.md`](./docs/ROADMAP_PHASE_C_MASTER.md) — 마스터 콘솔 / 입점사 셀프서비스

## Stack

Next.js 15 (App Router) · Prisma · PostgreSQL · Redis · Sentry · Playwright

## Status

Phase A 진행 중. 본 README는 의사결정 기록 목적이며, seed/test 데이터는
전부 더미입니다 (`prisma/seed*.ts`, `scripts/*-test.ts`).
