import { UserRole } from "@/types";
import {
  ROLE_ALLOWED_PATHS,
  ROLE_DEFAULT_PAGE,
} from "@/lib/role-constants";

// ==================== 권한 정의 ====================

/**
 * 시스템 내 모든 권한 목록
 * 각 권한은 특정 기능에 대한 접근을 제어합니다
 */
export const PERMISSIONS = {
  // 대시보드
  DASHBOARD_VIEW: "dashboard:view",

  // 주문 관련
  ORDER_VIEW_OWN: "order:view:own",        // 자신의 주문만 조회
  ORDER_VIEW_ALL: "order:view:all",        // 모든 주문 조회
  ORDER_CREATE: "order:create",            // 주문 생성
  ORDER_EDIT: "order:edit",                // 주문 수정
  ORDER_CANCEL: "order:cancel",            // 주문 취소
  ORDER_DELETE: "order:delete",            // 주문 삭제

  // 검수 관련
  INSPECTION_VIEW: "inspection:view",       // 검수 정보 조회
  INSPECTION_CREATE: "inspection:create",   // 검수 수행
  INSPECTION_EDIT: "inspection:edit",       // 검수 수정

  // 포장/출고 관련
  PACKING_VIEW: "packing:view",
  PACKING_CREATE: "packing:create",
  PACKING_EDIT: "packing:edit",

  // 입고 관련
  INBOUND_VIEW: "inbound:view",
  INBOUND_CREATE: "inbound:create",
  INBOUND_EDIT: "inbound:edit",

  // 사용자 관리
  USER_VIEW: "user:view",
  USER_CREATE: "user:create",
  USER_EDIT: "user:edit",
  USER_DELETE: "user:delete",
  USER_ROLE_CHANGE: "user:role:change",    // 역할 변경 (민감한 권한)

  // 배송비 설정
  SHIPPING_VIEW: "shipping:view",
  SHIPPING_EDIT: "shipping:edit",

  // 통계
  STATS_VIEW_BASIC: "stats:view:basic",    // 기본 통계
  STATS_VIEW_FULL: "stats:view:full",      // 전체 통계 (매출 등)

  // 시스템 설정
  SETTINGS_VIEW: "settings:view",
  SETTINGS_EDIT: "settings:edit",

  // 이슈 관리
  ISSUE_VIEW_OWN: "issue:view:own",
  ISSUE_VIEW_ALL: "issue:view:all",
  ISSUE_CREATE: "issue:create",
  ISSUE_RESOLVE: "issue:resolve",

  // 주소록
  ADDRESS_VIEW_OWN: "address:view:own",
  ADDRESS_MANAGE_OWN: "address:manage:own",

  // ==================== v2.0 권한 ====================

  // 구매대행 관련
  PURCHASE_VIEW_OWN: "purchase:view:own",       // 자신의 구매대행만 조회
  PURCHASE_VIEW_ALL: "purchase:view:all",       // 모든 구매대행 조회
  PURCHASE_CREATE: "purchase:create",           // 구매대행 신청
  PURCHASE_EDIT: "purchase:edit",               // 구매대행 수정 (가격 입력 등)
  PURCHASE_CANCEL: "purchase:cancel",           // 구매대행 취소
  PURCHASE_CONFIRM_PAYMENT: "purchase:confirm:payment",  // 입금 확인

  // 상품 관련
  PRODUCT_VIEW_OWN: "product:view:own",         // 자신의 상품만 조회
  PRODUCT_VIEW_ALL: "product:view:all",         // 모든 상품 조회
  PRODUCT_CREATE: "product:create",             // 상품 등록
  PRODUCT_EDIT_OWN: "product:edit:own",         // 자신의 상품 수정
  PRODUCT_EDIT_ALL: "product:edit:all",         // 모든 상품 수정
  PRODUCT_DELETE: "product:delete",             // 상품 삭제

  // 재고 관련
  STOCK_VIEW_OWN: "stock:view:own",             // 자신의 재고만 조회
  STOCK_VIEW_ALL: "stock:view:all",             // 모든 재고 조회
  STOCK_INBOUND: "stock:inbound",               // 재고 입고
  STOCK_ADJUSTMENT: "stock:adjustment",         // 재고 조정
  STOCK_TRANSFER: "stock:transfer",             // 재고 이동

  // 출고 관련
  OUTBOUND_VIEW_OWN: "outbound:view:own",       // 자신의 출고 요청만 조회
  OUTBOUND_VIEW_ALL: "outbound:view:all",       // 모든 출고 요청 조회
  OUTBOUND_CREATE: "outbound:create",           // 출고 요청 생성
  OUTBOUND_PROCESS: "outbound:process",         // 출고 처리 (포장, 출고)
  OUTBOUND_CANCEL: "outbound:cancel",           // 출고 요청 취소

  // 보관 위치 관련
  LOCATION_VIEW: "location:view",               // 보관 위치 조회
  LOCATION_MANAGE: "location:manage",           // 보관 위치 관리

  // 보관료 관련
  STORAGE_INVOICE_VIEW_OWN: "storage:invoice:view:own",   // 자신의 보관료 청구서
  STORAGE_INVOICE_VIEW_ALL: "storage:invoice:view:all",   // 모든 보관료 청구서
  STORAGE_INVOICE_GENERATE: "storage:invoice:generate",   // 보관료 청구서 생성

  // 요금제 관련
  PRICING_TIER_VIEW: "pricing:tier:view",       // 요금제 조회
  PRICING_TIER_MANAGE: "pricing:tier:manage",   // 요금제 관리

  // 환율 관련
  EXCHANGE_RATE_VIEW: "exchange:rate:view",     // 환율 조회
  EXCHANGE_RATE_MANAGE: "exchange:rate:manage", // 환율 관리

  // 입금 확인 (Admin 전용)
  PAYMENT_CONFIRM: "payment:confirm",           // 배송대행 입금 확인

  // 감사 로그
  AUDIT_LOG_VIEW: "audit:log:view",
} as const;

export type Permission = (typeof PERMISSIONS)[keyof typeof PERMISSIONS];

// ==================== 역할별 권한 매핑 ====================

/**
 * 각 역할에 기본적으로 부여되는 권한
 */
export const ROLE_PERMISSIONS: Record<UserRole, Permission[]> = {
  [UserRole.CUSTOMER]: [
    PERMISSIONS.DASHBOARD_VIEW,
    PERMISSIONS.ORDER_VIEW_OWN,
    PERMISSIONS.ORDER_CREATE,
    PERMISSIONS.ORDER_CANCEL,
    PERMISSIONS.INSPECTION_VIEW,
    PERMISSIONS.ISSUE_VIEW_OWN,
    PERMISSIONS.ISSUE_CREATE,
    PERMISSIONS.ADDRESS_VIEW_OWN,
    PERMISSIONS.ADDRESS_MANAGE_OWN,
    // v2.0 고객 권한
    PERMISSIONS.PURCHASE_VIEW_OWN,
    PERMISSIONS.PURCHASE_CREATE,
    PERMISSIONS.PURCHASE_CANCEL,
    PERMISSIONS.PRODUCT_VIEW_OWN,
    PERMISSIONS.PRODUCT_CREATE,
    PERMISSIONS.PRODUCT_EDIT_OWN,
    PERMISSIONS.STOCK_VIEW_OWN,
    PERMISSIONS.OUTBOUND_VIEW_OWN,
    PERMISSIONS.OUTBOUND_CREATE,
    PERMISSIONS.OUTBOUND_CANCEL,
    PERMISSIONS.STORAGE_INVOICE_VIEW_OWN,
    PERMISSIONS.EXCHANGE_RATE_VIEW,
  ],

  [UserRole.WAREHOUSE]: [
    PERMISSIONS.DASHBOARD_VIEW,
    PERMISSIONS.ORDER_VIEW_ALL,
    PERMISSIONS.ORDER_EDIT,
    PERMISSIONS.INSPECTION_VIEW,
    PERMISSIONS.INSPECTION_CREATE,
    PERMISSIONS.INSPECTION_EDIT,
    PERMISSIONS.PACKING_VIEW,
    PERMISSIONS.PACKING_CREATE,
    PERMISSIONS.PACKING_EDIT,
    PERMISSIONS.INBOUND_VIEW,
    PERMISSIONS.INBOUND_CREATE,
    PERMISSIONS.INBOUND_EDIT,
    PERMISSIONS.ISSUE_VIEW_ALL,
    PERMISSIONS.ISSUE_CREATE,
    PERMISSIONS.STATS_VIEW_BASIC,
    // v2.0 창고 권한
    PERMISSIONS.PURCHASE_VIEW_ALL,
    PERMISSIONS.PURCHASE_EDIT,
    PERMISSIONS.PRODUCT_VIEW_ALL,
    PERMISSIONS.PRODUCT_EDIT_ALL,
    PERMISSIONS.STOCK_VIEW_ALL,
    PERMISSIONS.STOCK_INBOUND,
    PERMISSIONS.STOCK_ADJUSTMENT,
    PERMISSIONS.STOCK_TRANSFER,
    PERMISSIONS.OUTBOUND_VIEW_ALL,
    PERMISSIONS.OUTBOUND_PROCESS,
    PERMISSIONS.LOCATION_VIEW,
    PERMISSIONS.LOCATION_MANAGE,
    PERMISSIONS.EXCHANGE_RATE_VIEW,
  ],

  [UserRole.ADMIN]: [
    // 관리자는 모든 권한 보유
    ...Object.values(PERMISSIONS),
  ],
};

// ==================== 페이지별 필요 권한 ====================

/**
 * 각 페이지(경로)에 접근하기 위해 필요한 권한
 */
export const PAGE_PERMISSIONS: Record<string, Permission[]> = {
  // 고객 페이지
  "/dashboard": [PERMISSIONS.DASHBOARD_VIEW],
  "/progress": [PERMISSIONS.ORDER_VIEW_OWN],
  "/orders": [PERMISSIONS.ORDER_VIEW_OWN],
  "/orders/new": [PERMISSIONS.ORDER_CREATE],
  "/addresses": [PERMISSIONS.ADDRESS_VIEW_OWN],
  "/profile": [PERMISSIONS.DASHBOARD_VIEW], // 누구나 자기 프로필은 볼 수 있음

  // v2.0 고객 페이지
  "/purchase-orders": [PERMISSIONS.PURCHASE_VIEW_OWN],
  "/purchase-orders/new": [PERMISSIONS.PURCHASE_CREATE],
  "/products": [PERMISSIONS.PRODUCT_VIEW_OWN],
  "/products/new": [PERMISSIONS.PRODUCT_CREATE],
  "/inventory": [PERMISSIONS.STOCK_VIEW_OWN],
  "/outbound": [PERMISSIONS.OUTBOUND_VIEW_OWN],
  "/outbound/new": [PERMISSIONS.OUTBOUND_CREATE],
  "/outbound/consolidate": [PERMISSIONS.OUTBOUND_CREATE],
  "/storage-invoices": [PERMISSIONS.STORAGE_INVOICE_VIEW_OWN],

  // 창고 페이지
  "/warehouse": [PERMISSIONS.INSPECTION_VIEW],
  "/warehouse/inbound": [PERMISSIONS.INBOUND_VIEW],
  "/warehouse/inspection": [PERMISSIONS.INSPECTION_CREATE],
  "/warehouse/packing": [PERMISSIONS.PACKING_VIEW],

  // v2.0 창고 페이지
  "/warehouse/pricing": [PERMISSIONS.ORDER_EDIT],
  "/warehouse/purchase-orders": [PERMISSIONS.PURCHASE_VIEW_ALL],
  "/warehouse/inventory": [PERMISSIONS.STOCK_VIEW_ALL],
  "/warehouse/inventory/inbound": [PERMISSIONS.STOCK_INBOUND],
  "/warehouse/locations": [PERMISSIONS.LOCATION_VIEW],
  "/warehouse/outbound": [PERMISSIONS.OUTBOUND_VIEW_ALL],

  // 관리자 페이지
  "/admin": [PERMISSIONS.ORDER_VIEW_ALL],
  "/admin/orders": [PERMISSIONS.ORDER_VIEW_ALL],
  "/admin/users": [PERMISSIONS.USER_VIEW],
  "/admin/shipping": [PERMISSIONS.SHIPPING_VIEW],
  "/admin/stats": [PERMISSIONS.STATS_VIEW_FULL],
  "/admin/settings": [PERMISSIONS.SETTINGS_VIEW],

  // v2.0 관리자 페이지
  "/admin/purchase-orders": [PERMISSIONS.PURCHASE_VIEW_ALL],
  "/admin/products": [PERMISSIONS.PRODUCT_VIEW_ALL],
  "/admin/products/no-data": [PERMISSIONS.PRODUCT_EDIT_ALL],
  "/admin/inventory": [PERMISSIONS.STOCK_VIEW_ALL],
  "/admin/exchange-rates": [PERMISSIONS.EXCHANGE_RATE_MANAGE],
  "/admin/storage-invoices": [PERMISSIONS.STORAGE_INVOICE_VIEW_ALL],
  "/admin/pricing-tiers": [PERMISSIONS.PRICING_TIER_MANAGE],
  "/admin/audit-log": [PERMISSIONS.AUDIT_LOG_VIEW],
  "/admin/alerts": [PERMISSIONS.SETTINGS_VIEW],
};

// ==================== 역할별 접근 가능 페이지 ====================

/**
 * 각 역할이 접근할 수 있는 기본 페이지 경로.
 * 단일 소스는 role-constants.ts (Edge 런타임 호환)에서 관리됩니다.
 */
export { ROLE_ALLOWED_PATHS, ROLE_DEFAULT_PAGE } from "@/lib/role-constants";

// ==================== 권한 검사 유틸리티 ====================

/**
 * 사용자가 특정 권한을 가지고 있는지 확인
 */
export function hasPermission(
  userRole: UserRole,
  permission: Permission,
  customPermissions?: Permission[]
): boolean {
  // 커스텀 권한이 있으면 그것도 확인
  if (customPermissions?.includes(permission)) {
    return true;
  }

  // 역할 기본 권한 확인
  return ROLE_PERMISSIONS[userRole]?.includes(permission) ?? false;
}

/**
 * 사용자가 여러 권한 중 하나라도 가지고 있는지 확인
 */
export function hasAnyPermission(
  userRole: UserRole,
  permissions: Permission[],
  customPermissions?: Permission[]
): boolean {
  return permissions.some((p) => hasPermission(userRole, p, customPermissions));
}

/**
 * 사용자가 모든 권한을 가지고 있는지 확인
 */
export function hasAllPermissions(
  userRole: UserRole,
  permissions: Permission[],
  customPermissions?: Permission[]
): boolean {
  return permissions.every((p) => hasPermission(userRole, p, customPermissions));
}

/**
 * 사용자가 특정 페이지에 접근 가능한지 확인
 */
export function canAccessPage(
  userRole: UserRole,
  pathname: string,
  customPermissions?: Permission[]
): boolean {
  // 정확한 경로 매칭
  const requiredPermissions = PAGE_PERMISSIONS[pathname];

  if (requiredPermissions) {
    return hasAnyPermission(userRole, requiredPermissions, customPermissions);
  }

  // 상위 경로 매칭 (예: /admin/orders/123 -> /admin/orders)
  const pathParts = pathname.split("/").filter(Boolean);
  while (pathParts.length > 0) {
    const parentPath = "/" + pathParts.join("/");
    const parentPermissions = PAGE_PERMISSIONS[parentPath];

    if (parentPermissions) {
      return hasAnyPermission(userRole, parentPermissions, customPermissions);
    }

    pathParts.pop();
  }

  // 기본 허용 경로 확인 (정확한 일치 또는 하위 경로)
  // path + "/" 형식으로 체크하여 /admin이 /admin-tools에 매칭되는 것을 방지
  const allowedPaths = ROLE_ALLOWED_PATHS[userRole] ?? [];
  return allowedPaths.some(
    (path) => pathname === path || pathname.startsWith(path + "/")
  );
}

/**
 * 역할에 맞는 기본 페이지 반환
 */
export function getDefaultPageForRole(role: UserRole): string {
  return ROLE_DEFAULT_PAGE[role] ?? "/";
}

/**
 * 사용자 역할의 모든 권한 목록 반환
 */
export function getPermissionsForRole(role: UserRole): Permission[] {
  return [...ROLE_PERMISSIONS[role]];
}

// ==================== 권한 그룹 (UI용) ====================

export interface PermissionGroup {
  id: string;
  label: string;
  description: string;
  permissions: {
    id: Permission;
    label: string;
    description: string;
  }[];
}

/**
 * UI에서 권한을 그룹화하여 보여주기 위한 데이터
 */
export const PERMISSION_GROUPS: PermissionGroup[] = [
  {
    id: "orders",
    label: "주문 관리",
    description: "주문 조회, 생성, 수정 관련 권한",
    permissions: [
      { id: PERMISSIONS.ORDER_VIEW_OWN, label: "자신의 주문 조회", description: "본인이 생성한 주문만 조회" },
      { id: PERMISSIONS.ORDER_VIEW_ALL, label: "모든 주문 조회", description: "시스템의 모든 주문 조회" },
      { id: PERMISSIONS.ORDER_CREATE, label: "주문 생성", description: "새로운 주문 등록" },
      { id: PERMISSIONS.ORDER_EDIT, label: "주문 수정", description: "주문 정보 수정" },
      { id: PERMISSIONS.ORDER_CANCEL, label: "주문 취소", description: "주문 취소 처리" },
      { id: PERMISSIONS.ORDER_DELETE, label: "주문 삭제", description: "주문 완전 삭제 (위험)" },
    ],
  },
  {
    id: "warehouse",
    label: "창고 작업",
    description: "입고, 검수, 포장 관련 권한",
    permissions: [
      { id: PERMISSIONS.INBOUND_VIEW, label: "입고 조회", description: "입고 목록 조회" },
      { id: PERMISSIONS.INBOUND_CREATE, label: "입고 등록", description: "새 입고 건 등록" },
      { id: PERMISSIONS.INSPECTION_VIEW, label: "검수 조회", description: "검수 정보 조회" },
      { id: PERMISSIONS.INSPECTION_CREATE, label: "검수 수행", description: "검수 작업 수행" },
      { id: PERMISSIONS.PACKING_VIEW, label: "포장 조회", description: "포장 목록 조회" },
      { id: PERMISSIONS.PACKING_CREATE, label: "포장/출고", description: "포장 및 출고 처리" },
    ],
  },
  {
    id: "users",
    label: "사용자 관리",
    description: "사용자 계정 관리 권한",
    permissions: [
      { id: PERMISSIONS.USER_VIEW, label: "사용자 조회", description: "사용자 목록 조회" },
      { id: PERMISSIONS.USER_CREATE, label: "사용자 생성", description: "새 사용자 등록" },
      { id: PERMISSIONS.USER_EDIT, label: "사용자 수정", description: "사용자 정보 수정" },
      { id: PERMISSIONS.USER_DELETE, label: "사용자 삭제", description: "사용자 계정 삭제" },
      { id: PERMISSIONS.USER_ROLE_CHANGE, label: "역할 변경", description: "사용자 역할 변경 (민감)" },
    ],
  },
  {
    id: "settings",
    label: "시스템 설정",
    description: "시스템 설정 관련 권한",
    permissions: [
      { id: PERMISSIONS.SHIPPING_VIEW, label: "배송비 조회", description: "배송비 설정 조회" },
      { id: PERMISSIONS.SHIPPING_EDIT, label: "배송비 수정", description: "배송비 설정 변경" },
      { id: PERMISSIONS.SETTINGS_VIEW, label: "설정 조회", description: "시스템 설정 조회" },
      { id: PERMISSIONS.SETTINGS_EDIT, label: "설정 수정", description: "시스템 설정 변경" },
      { id: PERMISSIONS.STATS_VIEW_BASIC, label: "기본 통계", description: "기본 통계 조회" },
      { id: PERMISSIONS.STATS_VIEW_FULL, label: "전체 통계", description: "매출 등 전체 통계 조회" },
    ],
  },
  {
    id: "issues",
    label: "이슈 관리",
    description: "이슈/문의 관련 권한",
    permissions: [
      { id: PERMISSIONS.ISSUE_VIEW_OWN, label: "자신의 이슈 조회", description: "본인 관련 이슈만 조회" },
      { id: PERMISSIONS.ISSUE_VIEW_ALL, label: "모든 이슈 조회", description: "모든 이슈 조회" },
      { id: PERMISSIONS.ISSUE_CREATE, label: "이슈 생성", description: "새 이슈 등록" },
      { id: PERMISSIONS.ISSUE_RESOLVE, label: "이슈 해결", description: "이슈 해결 처리" },
    ],
  },
  // ==================== v2.0 권한 그룹 ====================
  {
    id: "purchase",
    label: "구매대행",
    description: "구매대행 신청, 조회, 관리 권한",
    permissions: [
      { id: PERMISSIONS.PURCHASE_VIEW_OWN, label: "자신의 구매대행 조회", description: "본인 구매대행 신청만 조회" },
      { id: PERMISSIONS.PURCHASE_VIEW_ALL, label: "모든 구매대행 조회", description: "시스템의 모든 구매대행 조회" },
      { id: PERMISSIONS.PURCHASE_CREATE, label: "구매대행 신청", description: "새로운 구매대행 신청" },
      { id: PERMISSIONS.PURCHASE_EDIT, label: "구매대행 수정", description: "구매대행 정보/가격 수정" },
      { id: PERMISSIONS.PURCHASE_CANCEL, label: "구매대행 취소", description: "구매대행 취소 처리" },
      { id: PERMISSIONS.PURCHASE_CONFIRM_PAYMENT, label: "입금 확인", description: "구매대행 입금 확인 처리" },
    ],
  },
  {
    id: "products",
    label: "상품 관리",
    description: "상품 마스터 등록, 조회, 관리 권한",
    permissions: [
      { id: PERMISSIONS.PRODUCT_VIEW_OWN, label: "자신의 상품 조회", description: "본인 등록 상품만 조회" },
      { id: PERMISSIONS.PRODUCT_VIEW_ALL, label: "모든 상품 조회", description: "시스템의 모든 상품 조회" },
      { id: PERMISSIONS.PRODUCT_CREATE, label: "상품 등록", description: "새로운 상품 등록" },
      { id: PERMISSIONS.PRODUCT_EDIT_OWN, label: "자신의 상품 수정", description: "본인 등록 상품 수정" },
      { id: PERMISSIONS.PRODUCT_EDIT_ALL, label: "모든 상품 수정", description: "모든 상품 정보 수정" },
      { id: PERMISSIONS.PRODUCT_DELETE, label: "상품 삭제", description: "상품 삭제 (위험)" },
    ],
  },
  {
    id: "stock",
    label: "재고 관리",
    description: "재고 조회, 입고, 조정 권한",
    permissions: [
      { id: PERMISSIONS.STOCK_VIEW_OWN, label: "자신의 재고 조회", description: "본인 재고만 조회" },
      { id: PERMISSIONS.STOCK_VIEW_ALL, label: "모든 재고 조회", description: "창고 전체 재고 조회" },
      { id: PERMISSIONS.STOCK_INBOUND, label: "재고 입고", description: "재고 입고 처리" },
      { id: PERMISSIONS.STOCK_ADJUSTMENT, label: "재고 조정", description: "재고 수량 조정 (+/-)" },
      { id: PERMISSIONS.STOCK_TRANSFER, label: "재고 이동", description: "창고간 재고 이동" },
    ],
  },
  {
    id: "outbound",
    label: "출고 관리",
    description: "출고 요청, 처리 권한",
    permissions: [
      { id: PERMISSIONS.OUTBOUND_VIEW_OWN, label: "자신의 출고 조회", description: "본인 출고 요청만 조회" },
      { id: PERMISSIONS.OUTBOUND_VIEW_ALL, label: "모든 출고 조회", description: "모든 출고 요청 조회" },
      { id: PERMISSIONS.OUTBOUND_CREATE, label: "출고 요청", description: "새로운 출고 요청 생성" },
      { id: PERMISSIONS.OUTBOUND_PROCESS, label: "출고 처리", description: "출고 포장/발송 처리" },
      { id: PERMISSIONS.OUTBOUND_CANCEL, label: "출고 취소", description: "출고 요청 취소" },
    ],
  },
  {
    id: "storage",
    label: "보관 관리",
    description: "보관 위치, 보관료 관리 권한",
    permissions: [
      { id: PERMISSIONS.LOCATION_VIEW, label: "보관 위치 조회", description: "창고 위치 정보 조회" },
      { id: PERMISSIONS.LOCATION_MANAGE, label: "보관 위치 관리", description: "창고 위치 추가/수정" },
      { id: PERMISSIONS.STORAGE_INVOICE_VIEW_OWN, label: "자신의 보관료 조회", description: "본인 보관료 청구서 조회" },
      { id: PERMISSIONS.STORAGE_INVOICE_VIEW_ALL, label: "모든 보관료 조회", description: "모든 보관료 청구서 조회" },
      { id: PERMISSIONS.STORAGE_INVOICE_GENERATE, label: "보관료 청구서 생성", description: "보관료 청구서 생성" },
    ],
  },
  {
    id: "pricing",
    label: "요금제 & 환율",
    description: "B2B 요금제 및 환율 관리 권한",
    permissions: [
      { id: PERMISSIONS.PRICING_TIER_VIEW, label: "요금제 조회", description: "B2B 요금제 정보 조회" },
      { id: PERMISSIONS.PRICING_TIER_MANAGE, label: "요금제 관리", description: "요금제 추가/수정/삭제" },
      { id: PERMISSIONS.EXCHANGE_RATE_VIEW, label: "환율 조회", description: "현재 적용 환율 조회" },
      { id: PERMISSIONS.EXCHANGE_RATE_MANAGE, label: "환율 관리", description: "환율 설정 변경" },
    ],
  },
];

// ==================== 역할 라벨 ====================

export const ROLE_LABELS: Record<UserRole, string> = {
  [UserRole.CUSTOMER]: "고객",
  [UserRole.WAREHOUSE]: "창고 담당자",
  [UserRole.ADMIN]: "관리자",
};

export const ROLE_COLORS: Record<UserRole, string> = {
  [UserRole.CUSTOMER]: "bg-blue-100 text-blue-800",
  [UserRole.WAREHOUSE]: "bg-green-100 text-green-800",
  [UserRole.ADMIN]: "bg-purple-100 text-purple-800",
};
