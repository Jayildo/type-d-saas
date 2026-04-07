/**
 * Edge-safe role constants.
 *
 * This file must remain free of Node.js-only imports (no fs, crypto, @prisma/client, etc.)
 * because it is consumed by auth.config.ts which runs in the Edge runtime (middleware).
 *
 * permissions.ts also re-imports from here to avoid duplication.
 */

// Mirror of Prisma's UserRole — defined as a const object (same pattern Prisma uses)
// so that the type is a string literal union, structurally compatible with
// Prisma's $Enums.UserRole. Values MUST stay in sync with prisma/schema.prisma.
export const UserRole = {
  CUSTOMER: "CUSTOMER",
  WAREHOUSE: "WAREHOUSE",
  ADMIN: "ADMIN",
} as const;

export type UserRole = (typeof UserRole)[keyof typeof UserRole];

// ==================== 역할별 접근 가능 페이지 ====================

/**
 * 각 역할이 접근할 수 있는 기본 페이지 경로.
 * auth.config.ts (Edge 미들웨어)와 permissions.ts 양쪽에서 사용되는 단일 소스.
 */
export const ROLE_ALLOWED_PATHS: Record<UserRole, string[]> = {
  [UserRole.CUSTOMER]: [
    "/dashboard",
    "/progress",
    "/orders",
    "/addresses",
    "/profile",
    // v2.0 고객 페이지
    "/purchase-orders",
    "/products",
    "/inventory",
    "/outbound",
    "/storage-invoices",
  ],

  [UserRole.WAREHOUSE]: [
    "/warehouse",
    "/warehouse/inbound",
    "/warehouse/inspection",
    "/warehouse/packing",
    "/warehouse/pricing",
    "/profile",
    // v2.0 창고 페이지
    "/warehouse/purchase-orders",
    "/warehouse/inventory",
    "/warehouse/locations",
    "/warehouse/outbound",
  ],

  [UserRole.ADMIN]: [
    // 관리자는 모든 페이지 접근 가능
    "/dashboard",
    "/progress",
    "/orders",
    "/addresses",
    "/profile",
    "/warehouse",
    "/warehouse/inbound",
    "/warehouse/inspection",
    "/warehouse/packing",
    "/admin",
    "/admin/orders",
    "/admin/users",
    "/admin/shipping",
    "/admin/stats",
    "/admin/settings",
    // v2.0 고객 페이지 (관리자도 접근 가능)
    "/purchase-orders",
    "/products",
    "/inventory",
    "/outbound",
    "/storage-invoices",
    // v2.0 창고 페이지 (관리자도 접근 가능)
    "/warehouse/pricing",
    "/warehouse/purchase-orders",
    "/warehouse/inventory",
    "/warehouse/locations",
    "/warehouse/outbound",
    // v2.0 관리자 전용 페이지
    "/admin/purchase-orders",
    "/admin/products",
    "/admin/inventory",
    "/admin/exchange-rates",
    "/admin/storage-invoices",
    "/admin/pricing-tiers",
    "/admin/audit-log",
    "/admin/alerts",
    "/admin/issues",
    "/admin/settlements",
    "/admin/settlement",
    "/admin/pricing",
    "/admin/warehouses",
    "/admin/reports",
  ],
};

// ==================== 역할별 기본 리다이렉트 ====================

/**
 * 각 역할의 로그인 후 기본 페이지.
 */
export const ROLE_DEFAULT_PAGE: Record<UserRole, string> = {
  [UserRole.CUSTOMER]: "/dashboard",
  [UserRole.WAREHOUSE]: "/warehouse",
  [UserRole.ADMIN]: "/admin",
};
