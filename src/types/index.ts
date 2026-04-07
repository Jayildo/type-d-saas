// ==================== Enums ====================

// UserRole은 role-constants.ts에서 단일 소스로 관리됩니다.
// Edge 런타임(미들웨어)과 비-Edge 코드 양쪽에서 사용 가능한 순수 TS enum입니다.
// Prisma의 UserRole(string literal union)과 값이 동일하여 Prisma 쿼리와 호환됩니다.
import {
  UserRole as _UserRole,
  type UserRole as _UserRoleType,
} from "@/lib/role-constants";
export const UserRole = _UserRole;
export type UserRole = _UserRoleType;

export enum OrderStatus {
  REGISTERED = "REGISTERED",
  INBOUND_WAITING = "INBOUND_WAITING",
  INSPECTING = "INSPECTING",
  INSPECTED = "INSPECTED",
  PARTIAL_ISSUE = "PARTIAL_ISSUE",
  ISSUE_HOLD = "ISSUE_HOLD",
  PAYMENT_PENDING = "PAYMENT_PENDING",
  PAYMENT_COMPLETED = "PAYMENT_COMPLETED",
  PACKING = "PACKING",
  SHIPPED = "SHIPPED",
  DELIVERED = "DELIVERED",
  CANCELLED = "CANCELLED",
  REFUNDED = "REFUNDED",
  STORED = "STORED",
}

export enum ShippingMethod {
  AIR = "AIR",
  SEA = "SEA",
}

export enum DefectType {
  DAMAGE = "DAMAGE",
  STAIN = "STAIN",
  WRONG_ITEM = "WRONG_ITEM",
  MISSING = "MISSING",
  QUALITY = "QUALITY",
  OTHER = "OTHER",
}

export enum IssueType {
  PARTIAL_DEFECT = "PARTIAL_DEFECT",
  FULL_DEFECT = "FULL_DEFECT",
  CUSTOMER_REQUEST = "CUSTOMER_REQUEST",
  PAYMENT_DELAY = "PAYMENT_DELAY",
  RETURN_REQUEST = "RETURN_REQUEST",
  OTHER = "OTHER",
}

export enum IssueStatus {
  OPEN = "OPEN",
  WAITING_CUSTOMER = "WAITING_CUSTOMER",
  WAITING_ADMIN = "WAITING_ADMIN",
  RESOLVED = "RESOLVED",
  CLOSED = "CLOSED",
}

export enum PaymentMethod {
  CARD = "CARD",
  BANK_TRANSFER = "BANK_TRANSFER",
  KAKAO_PAY = "KAKAO_PAY",
  NAVER_PAY = "NAVER_PAY",
}

export enum PaymentStatus {
  PENDING = "PENDING",
  COMPLETED = "COMPLETED",
  FAILED = "FAILED",
  REFUNDED = "REFUNDED",
  CANCELLED = "CANCELLED",
}

export enum IssueResolutionOption {
  SHIP_NORMAL_ONLY = "SHIP_NORMAL_ONLY",
  SHIP_ALL = "SHIP_ALL",
  RETURN_ALL = "RETURN_ALL",
  HOLD_FOR_REVIEW = "HOLD_FOR_REVIEW",
}

// ==================== v2.0 Enums ====================

export enum ServiceType {
  PURCHASE_STORAGE_SHIPPING = "PURCHASE_STORAGE_SHIPPING",  // 구매+보관+배송
  PURCHASE_STORAGE = "PURCHASE_STORAGE",                    // 구매+보관
  STORAGE_SHIPPING = "STORAGE_SHIPPING",                    // 보관+배송
  SHIPPING_ONLY = "SHIPPING_ONLY",                          // 배송만 (기존)
}

export enum CustomerType {
  INDIVIDUAL = "INDIVIDUAL",  // 개인
  BUSINESS = "BUSINESS",      // 사업자 (B2B)
}

export enum WarehouseLocation {
  WEIHAI = "WEIHAI",  // 웨이하이 (중국)
  GIMPO = "GIMPO",    // 김포 (한국)
}

export enum PurchaseStatus {
  REQUESTED = "REQUESTED",                // 구매 신청
  ACCEPTED = "ACCEPTED",                  // 구매 접수
  PAYMENT_WAITING = "PAYMENT_WAITING",    // 결제 대기
  PAYMENT_COMPLETED = "PAYMENT_COMPLETED",// 결제 완료
  PURCHASING = "PURCHASING",              // 구매 진행 중
  CN_SHIPPING = "CN_SHIPPING",            // 중국 내 배송 중
  ARRIVED_WAREHOUSE = "ARRIVED_WAREHOUSE",// 입고 대기
  COMPLETED = "COMPLETED",                // 구매 완료
  CANCELLED = "CANCELLED",                // 취소
}

export enum StorageStatus {
  PENDING_ARRIVAL = "PENDING_ARRIVAL",       // 도착 대기
  STORED = "STORED",                         // 보관 중
  OUTBOUND_REQUESTED = "OUTBOUND_REQUESTED", // 출고 요청
  OUTBOUND_PROCESSING = "OUTBOUND_PROCESSING",// 출고 처리 중
  OUTBOUND_COMPLETED = "OUTBOUND_COMPLETED", // 출고 완료
}

export enum StockTransactionType {
  INBOUND = "INBOUND",              // 입고
  OUTBOUND = "OUTBOUND",            // 출고
  ADJUSTMENT_PLUS = "ADJUSTMENT_PLUS",   // 재고 조정 (+)
  ADJUSTMENT_MINUS = "ADJUSTMENT_MINUS", // 재고 조정 (-)
  TRANSFER = "TRANSFER",            // 창고간 이동
  DAMAGED = "DAMAGED",              // 파손/폐기
}

export enum IntlShippingMethod {
  AIR = "AIR",                          // 항공
  SEA_MON_WED_FRI = "SEA_MON_WED_FRI",  // 해운 월/수/금 (85,000원)
  SEA_TUE_THU_SUN = "SEA_TUE_THU_SUN",  // 해운 화/목/일 (97,000원)
  DIRECT_CUSTOMS = "DIRECT_CUSTOMS",    // 보세창고 직배송
}

// ==================== Status Labels ====================

export const ORDER_STATUS_LABELS: Record<OrderStatus, string> = {
  [OrderStatus.REGISTERED]: "신규 등록",
  [OrderStatus.INBOUND_WAITING]: "입고 대기",
  [OrderStatus.INSPECTING]: "검수 중",
  [OrderStatus.INSPECTED]: "검수 완료",
  [OrderStatus.PARTIAL_ISSUE]: "부분 이슈",
  [OrderStatus.ISSUE_HOLD]: "이슈 보류",
  [OrderStatus.PAYMENT_PENDING]: "결제 대기",
  [OrderStatus.PAYMENT_COMPLETED]: "결제 완료",
  [OrderStatus.PACKING]: "포장 중",
  [OrderStatus.SHIPPED]: "배송 중",
  [OrderStatus.DELIVERED]: "배송 완료",
  [OrderStatus.CANCELLED]: "취소",
  [OrderStatus.REFUNDED]: "환불",
  [OrderStatus.STORED]: "보관 중",
};

export const ORDER_STATUS_COLORS: Record<OrderStatus, string> = {
  [OrderStatus.REGISTERED]: "bg-gray-100 text-gray-800",
  [OrderStatus.INBOUND_WAITING]: "bg-blue-100 text-blue-800",
  [OrderStatus.INSPECTING]: "bg-yellow-100 text-yellow-800",
  [OrderStatus.INSPECTED]: "bg-green-100 text-green-800",
  [OrderStatus.PARTIAL_ISSUE]: "bg-orange-100 text-orange-800",
  [OrderStatus.ISSUE_HOLD]: "bg-red-100 text-red-800",
  [OrderStatus.PAYMENT_PENDING]: "bg-purple-100 text-purple-800",
  [OrderStatus.PAYMENT_COMPLETED]: "bg-indigo-100 text-indigo-800",
  [OrderStatus.PACKING]: "bg-cyan-100 text-cyan-800",
  [OrderStatus.SHIPPED]: "bg-teal-100 text-teal-800",
  [OrderStatus.DELIVERED]: "bg-emerald-100 text-emerald-800",
  [OrderStatus.CANCELLED]: "bg-gray-100 text-gray-500",
  [OrderStatus.REFUNDED]: "bg-pink-100 text-pink-800",
  [OrderStatus.STORED]: "bg-emerald-100 text-emerald-800",
};

export const SHIPPING_METHOD_LABELS: Record<ShippingMethod, string> = {
  [ShippingMethod.AIR]: "항공",
  [ShippingMethod.SEA]: "해운",
};

export const DEFECT_TYPE_LABELS: Record<DefectType, string> = {
  [DefectType.DAMAGE]: "파손",
  [DefectType.STAIN]: "오염",
  [DefectType.WRONG_ITEM]: "오배송",
  [DefectType.MISSING]: "수량 부족",
  [DefectType.QUALITY]: "품질 불량",
  [DefectType.OTHER]: "기타",
};

// ==================== v2.0 Status Labels ====================

export const SERVICE_TYPE_LABELS: Record<ServiceType, string> = {
  [ServiceType.PURCHASE_STORAGE_SHIPPING]: "구매+보관+배송",
  [ServiceType.PURCHASE_STORAGE]: "구매+보관",
  [ServiceType.STORAGE_SHIPPING]: "보관+배송",
  [ServiceType.SHIPPING_ONLY]: "배송만",
};

export const CUSTOMER_TYPE_LABELS: Record<CustomerType, string> = {
  [CustomerType.INDIVIDUAL]: "개인",
  [CustomerType.BUSINESS]: "사업자",
};

export const WAREHOUSE_LOCATION_LABELS: Record<WarehouseLocation, string> = {
  [WarehouseLocation.WEIHAI]: "웨이하이",
  [WarehouseLocation.GIMPO]: "김포",
};

export const PURCHASE_STATUS_LABELS: Record<PurchaseStatus, string> = {
  [PurchaseStatus.REQUESTED]: "구매 신청",
  [PurchaseStatus.ACCEPTED]: "구매 접수",
  [PurchaseStatus.PAYMENT_WAITING]: "결제 대기",
  [PurchaseStatus.PAYMENT_COMPLETED]: "결제 완료",
  [PurchaseStatus.PURCHASING]: "구매 진행 중",
  [PurchaseStatus.CN_SHIPPING]: "중국 내 배송 중",
  [PurchaseStatus.ARRIVED_WAREHOUSE]: "입고 완료",
  [PurchaseStatus.COMPLETED]: "구매 완료",
  [PurchaseStatus.CANCELLED]: "취소",
};

export const PURCHASE_STATUS_COLORS: Record<PurchaseStatus, string> = {
  [PurchaseStatus.REQUESTED]: "bg-gray-100 text-gray-800",
  [PurchaseStatus.ACCEPTED]: "bg-blue-100 text-blue-800",
  [PurchaseStatus.PAYMENT_WAITING]: "bg-purple-100 text-purple-800",
  [PurchaseStatus.PAYMENT_COMPLETED]: "bg-indigo-100 text-indigo-800",
  [PurchaseStatus.PURCHASING]: "bg-yellow-100 text-yellow-800",
  [PurchaseStatus.CN_SHIPPING]: "bg-cyan-100 text-cyan-800",
  [PurchaseStatus.ARRIVED_WAREHOUSE]: "bg-green-100 text-green-800",
  [PurchaseStatus.COMPLETED]: "bg-emerald-100 text-emerald-800",
  [PurchaseStatus.CANCELLED]: "bg-gray-100 text-gray-500",
};

export const STORAGE_STATUS_LABELS: Record<StorageStatus, string> = {
  [StorageStatus.PENDING_ARRIVAL]: "도착 대기",
  [StorageStatus.STORED]: "보관 중",
  [StorageStatus.OUTBOUND_REQUESTED]: "출고 요청",
  [StorageStatus.OUTBOUND_PROCESSING]: "출고 처리 중",
  [StorageStatus.OUTBOUND_COMPLETED]: "출고 완료",
};

export const STORAGE_STATUS_COLORS: Record<StorageStatus, string> = {
  [StorageStatus.PENDING_ARRIVAL]: "bg-gray-100 text-gray-800",
  [StorageStatus.STORED]: "bg-green-100 text-green-800",
  [StorageStatus.OUTBOUND_REQUESTED]: "bg-yellow-100 text-yellow-800",
  [StorageStatus.OUTBOUND_PROCESSING]: "bg-blue-100 text-blue-800",
  [StorageStatus.OUTBOUND_COMPLETED]: "bg-emerald-100 text-emerald-800",
};

export const INTL_SHIPPING_METHOD_LABELS: Record<IntlShippingMethod, string> = {
  [IntlShippingMethod.AIR]: "항공",
  [IntlShippingMethod.SEA_MON_WED_FRI]: "해운 (월/수/금)",
  [IntlShippingMethod.SEA_TUE_THU_SUN]: "해운 (화/목/일)",
  [IntlShippingMethod.DIRECT_CUSTOMS]: "보세창고 직배송",
};

export const STOCK_TRANSACTION_TYPE_LABELS: Record<StockTransactionType, string> = {
  [StockTransactionType.INBOUND]: "입고",
  [StockTransactionType.OUTBOUND]: "출고",
  [StockTransactionType.ADJUSTMENT_PLUS]: "재고 조정 (+)",
  [StockTransactionType.ADJUSTMENT_MINUS]: "재고 조정 (-)",
  [StockTransactionType.TRANSFER]: "창고간 이동",
  [StockTransactionType.DAMAGED]: "파손/폐기",
};

// ==================== Interfaces ====================

export interface ApiResponse<T> {
  success: boolean;
  data?: T;
  error?: {
    code: string;
    message: string;
  };
  meta?: {
    page: number;
    limit: number;
    total: number;
  };
}

export interface User {
  id: string;
  email: string;
  name: string;
  phone?: string;
  role: UserRole;
  isActive: boolean;
  createdAt: Date;
}

export interface Address {
  id: string;
  userId: string;
  recipientName: string;
  phone: string;
  postalCode: string;
  address1: string;
  address2?: string;
  customsCode: string;
  isDefault: boolean;
}

export interface Warehouse {
  id: string;
  code: string;
  name: string;
  nameEn: string;
  country: string;
  city: string;
  address: string;
  isActive: boolean;
}

export interface OrderItem {
  id: string;
  orderId: string;
  productNameKo: string;
  productNameEn: string;
  category: string;
  hsCode?: string;
  quantity: number;
  unitPrice: number;
  normalQuantity?: number;
  defectQuantity?: number;
}

export interface Order {
  id: string;
  orderNumber: string;
  userId: string;
  trackingNumber: string;
  shippingMethod?: ShippingMethod;
  warehouseId: string;
  addressId?: string;
  sourceType?: string;
  status: OrderStatus;
  declaredValue: number;
  shippingFee?: number;
  extraServiceFee?: number;
  totalAmount?: number;
  extraInspection: boolean;
  repackaging: boolean;
  extraPhotos: boolean;
  customerNote?: string;
  internalNote?: string;
  createdAt: Date;
  updatedAt: Date;
  inboundAt?: Date;
  inspectedAt?: Date;
  paidAt?: Date;
  shippedAt?: Date;
  deliveredAt?: Date;
  items?: OrderItem[];
  warehouse?: Warehouse;
  address?: Address;
}

export interface Inspection {
  id: string;
  orderId: string;
  weight: number;
  width: number;
  height: number;
  depth: number;
  cbm: number;
  volumeWeight: number;
  requestedQty: number;
  normalQty: number;
  defectQty: number;
  defectType?: DefectType;
  defectNote?: string;
  inspectorId: string;
  inspectorNote?: string;
  photos: InspectionPhoto[];
  createdAt: Date;
}

export interface InspectionPhoto {
  id: string;
  inspectionId: string;
  url: string;
  type?: string;
}

export interface Issue {
  id: string;
  orderId: string;
  type: IssueType;
  status: IssueStatus;
  description: string;
  resolution?: string;
  createdBy: string;
  resolvedBy?: string;
  createdAt: Date;
  resolvedAt?: Date;
}

export interface Payment {
  id: string;
  orderId: string;
  method: PaymentMethod;
  status: PaymentStatus;
  amount: number;
  pgProvider?: string;
  pgTxId?: string;
  paidAt?: Date;
}

export interface Shipment {
  id: string;
  orderId: string;
  intlCarrier?: string;
  intlTrackingNumber?: string;
  domesticCarrier?: string;
  domesticTrackingNo?: string;
  packingPhotos: string[];
  shippedAt?: Date;
  deliveredAt?: Date;
}

export interface DashboardStats {
  today: {
    newOrders: number;
    inspectionPending: number;
    paymentPending: number;
    shipped: number;
    issues: number;
  };
  changes: {
    newOrders: number;
    inspectionPending: number;
    paymentPending: number;
    shipped: number;
    issues: number;
  };
}

// ==================== v2.0 Interfaces ====================

export interface Product {
  id: string;
  userId?: string;
  sku: string;
  barcode?: string;
  name: string;
  nameEn?: string;
  category: string;
  hsCode?: string;
  description?: string;
  options?: Record<string, string>;
  images: string[];
  purchasePrice?: number;
  sellingPrice?: number;
  weight?: number;
  width?: number;
  height?: number;
  depth?: number;
  isCompanyOwned: boolean;
  isNoData: boolean;
  isActive: boolean;
  createdAt: Date;
  updatedAt: Date;
}

export interface PurchaseOrderItem {
  id: string;
  purchaseOrderId: string;
  productId?: string;
  product?: Product;
  productUrl: string;
  productName: string;
  productOptions?: string;
  category: string;
  quantity: number;
  unitPriceCNY?: number;
  receivedQuantity?: number;
  note?: string;
  createdAt: Date;
  updatedAt: Date;
}

export interface PurchasePayment {
  id: string;
  purchaseOrderId: string;
  method: PaymentMethod;
  status: PaymentStatus;
  amount: number;
  depositorName?: string;
  depositedAt?: Date;
  confirmedBy?: string;
  createdAt: Date;
  updatedAt: Date;
}

export interface PurchaseOrder {
  id: string;
  purchaseOrderNumber: string;
  userId: string;
  user?: User;
  status: PurchaseStatus;
  totalProductCostCNY?: number;
  domesticShippingCNY?: number;
  purchaseFeeKRW?: number;
  exchangeRate?: number;
  totalAmountKRW?: number;
  cnTrackingNumber?: string;
  cnCarrier?: string;
  destinationWarehouseId?: string;
  destinationWarehouse?: Warehouse;
  customerNote?: string;
  internalNote?: string;
  createdAt: Date;
  updatedAt: Date;
  acceptedAt?: Date;
  pricedAt?: Date;
  paidAt?: Date;
  purchasedAt?: Date;
  cnShippedAt?: Date;
  arrivedAt?: Date;
  items?: PurchaseOrderItem[];
  payment?: PurchasePayment;
}

export interface StorageLocation {
  id: string;
  warehouseId: string;
  warehouse?: Warehouse;
  zone: string;
  aisle: string;
  rack: string;
  level: string;
  code: string;
  maxCBM?: number;
  currentCBM?: number;
  isActive: boolean;
  createdAt: Date;
  updatedAt: Date;
}

export interface Stock {
  id: string;
  productId: string;
  product?: Product;
  userId?: string;
  user?: User;
  warehouseId: string;
  warehouse?: Warehouse;
  locationId?: string;
  location?: StorageLocation;
  availableQty: number;
  reservedQty: number;
  totalQty: number;
  storedAt: Date;
  storageStatus: StorageStatus;
  createdAt: Date;
  updatedAt: Date;
}

export interface StockTransaction {
  id: string;
  stockId: string;
  stock?: Stock;
  type: StockTransactionType;
  quantity: number;
  beforeAvailable: number;
  afterAvailable: number;
  beforeReserved: number;
  afterReserved: number;
  referenceType?: string;
  referenceId?: string;
  note?: string;
  createdBy?: string;
  createdAt: Date;
}

export interface OutboundItem {
  id: string;
  outboundRequestId: string;
  productId: string;
  product?: Product;
  stockId: string;
  stock?: Stock;
  requestedQty: number;
  packedQty?: number;
  createdAt: Date;
  updatedAt: Date;
}

export interface OutboundPayment {
  id: string;
  outboundRequestId: string;
  method: PaymentMethod;
  status: PaymentStatus;
  amount: number;
  depositorName?: string;
  depositedAt?: Date;
  confirmedBy?: string;
  createdAt: Date;
  updatedAt: Date;
}

export interface OutboundShipment {
  id: string;
  outboundRequestId: string;
  intlCarrier?: string;
  intlTrackingNumber?: string;
  domesticCarrier?: string;
  domesticTrackingNo?: string;
  packingPhotos: string[];
  shippedAt?: Date;
  deliveredAt?: Date;
  createdAt: Date;
  updatedAt: Date;
}

export interface OutboundRequest {
  id: string;
  outboundNumber: string;
  userId: string;
  user?: User;
  serviceType: ServiceType;
  fromWarehouseId: string;
  fromWarehouse?: Warehouse;
  toWarehouseId?: string;
  toWarehouse?: Warehouse;
  intlShippingMethod?: IntlShippingMethod;
  addressId?: string;
  address?: Address;
  status: OrderStatus;
  intlShippingFee?: number;
  domesticShippingFee?: number;
  packingFee?: number;
  extraServiceFee?: number;
  totalAmount?: number;
  totalWeight?: number;
  totalCBM?: number;
  customerNote?: string;
  internalNote?: string;
  createdAt: Date;
  updatedAt: Date;
  packedAt?: Date;
  shippedAt?: Date;
  deliveredAt?: Date;
  items?: OutboundItem[];
  payment?: OutboundPayment;
  shipment?: OutboundShipment;
}

export interface PricingTier {
  id: string;
  name: string;
  description?: string;
  purchaseFeeRate: number;
  storageDiscount: number;
  shippingDiscount: number;
  paymentTermDays: number;
  creditLimit?: number;
  isActive: boolean;
  createdAt: Date;
  updatedAt: Date;
}

export interface StorageInvoice {
  id: string;
  invoiceNumber: string;
  userId: string;
  user?: User;
  billingPeriodStart: Date;
  billingPeriodEnd: Date;
  totalCBM: number;
  totalBoxes: number;
  ratePerCBM: number;
  ratePerBox: number;
  subtotal: number;
  discount: number;
  totalAmount: number;
  status: PaymentStatus;
  paidAt?: Date;
  createdAt: Date;
  updatedAt: Date;
}

// v2.0 확장된 User 인터페이스
export interface UserV2 extends User {
  customerType: CustomerType;
  businessNumber?: string;
  businessName?: string;
  pricingTierId?: string;
  pricingTier?: PricingTier;
}

// v2.0 확장된 Warehouse 인터페이스
export interface WarehouseV2 extends Warehouse {
  location: WarehouseLocation;
}

// v2.0 확장된 Order 인터페이스
export interface OrderV2 extends Order {
  serviceType: ServiceType;
  intlShippingMethod?: IntlShippingMethod;
  purchaseOrderId?: string;
  appliedExchangeRate?: number;
}

// 재고 요약 인터페이스
export interface StockSummary {
  warehouseId: string;
  warehouseName: string;
  location: WarehouseLocation;
  totalProducts: number;
  totalQuantity: number;
  availableQuantity: number;
  reservedQuantity: number;
  totalCBM: number;
}

// 구매대행 생성 요청 인터페이스
export interface CreatePurchaseOrderRequest {
  destinationWarehouseId: string;
  customerNote?: string;
  items: {
    productUrl: string;
    productName: string;
    productOptions?: string;
    category: string;
    quantity: number;
    productId?: string;
    note?: string;
  }[];
}

// 출고 요청 생성 인터페이스
export interface CreateOutboundRequest {
  serviceType: ServiceType;
  fromWarehouseId: string;
  toWarehouseId?: string;
  intlShippingMethod?: IntlShippingMethod;
  addressId?: string;
  customerNote?: string;
  items: {
    productId: string;
    stockId: string;
    requestedQty: number;
  }[];
}
