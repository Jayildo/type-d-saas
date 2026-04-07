import { z } from "zod";

// 공통 유효성 검사
const phoneRegex = /^01[0-9]-?\d{3,4}-?\d{4}$/;
const customsCodeRegex = /^P\d{12}$/;

// 회원가입
export const registerSchema = z
  .object({
    email: z.string().email("올바른 이메일 형식이 아닙니다."),
    password: z
      .string()
      .min(8, "비밀번호는 최소 8자 이상이어야 합니다.")
      .regex(/[A-Za-z]/, "비밀번호에 영문자가 포함되어야 합니다.")
      .regex(/[0-9]/, "비밀번호에 숫자가 포함되어야 합니다."),
    confirmPassword: z.string(),
    name: z.string().min(2, "이름은 최소 2자 이상이어야 합니다."),
    phone: z
      .string()
      .regex(phoneRegex, "올바른 전화번호 형식이 아닙니다. (예: 010-1234-5678)")
      .optional()
      .or(z.literal("")),
  })
  .refine((data) => data.password === data.confirmPassword, {
    message: "비밀번호가 일치하지 않습니다.",
    path: ["confirmPassword"],
  });

export type RegisterInput = z.infer<typeof registerSchema>;

// 로그인
export const loginSchema = z.object({
  email: z.string().email("올바른 이메일 형식이 아닙니다."),
  password: z.string().min(1, "비밀번호를 입력해주세요."),
});

export type LoginInput = z.infer<typeof loginSchema>;

// 배송지
export const addressSchema = z.object({
  recipientName: z.string().min(2, "수취인명은 최소 2자 이상이어야 합니다."),
  phone: z.string().regex(phoneRegex, "올바른 전화번호 형식이 아닙니다."),
  postalCode: z.string().min(5, "우편번호를 입력해주세요."),
  address1: z.string().min(5, "기본 주소를 입력해주세요."),
  address2: z.string().optional(),
  customsCode: z.string().regex(customsCodeRegex, "통관부호는 P로 시작하는 13자리여야 합니다."),
  isDefault: z.boolean(),
});

export type AddressInput = z.infer<typeof addressSchema>;

// 상품 아이템
export const orderItemSchema = z.object({
  productNameKo: z.string().min(1, "상품명(한글)을 입력해주세요.").max(200),
  productNameEn: z.string().min(1, "상품명(영문)을 입력해주세요.").max(200),
  category: z.string().min(1, "카테고리를 선택해주세요.").max(100),
  hsCode: z.string().max(20).optional(),
  quantity: z.number().min(1, "수량은 1개 이상이어야 합니다."),
  unitPrice: z.number().min(0, "단가는 0 이상이어야 합니다."),
});

// 주문 생성
export const createOrderSchema = z.object({
  trackingNumber: z.string().min(5, "트래킹번호를 입력해주세요.").max(100),
  shippingMethod: z.enum(["AIR", "SEA"], {
    message: "배송 방법을 선택해주세요.",
  }),
  warehouseId: z.string().min(1, "창고를 선택해주세요."),
  addressId: z.string().min(1, "배송지를 선택해주세요."),
  items: z.array(orderItemSchema).min(1, "최소 1개의 상품을 입력해주세요."),
  extraInspection: z.boolean(),
  repackaging: z.boolean(),
  extraPhotos: z.boolean(),
  customerNote: z.string().max(1000).optional(),
});

export type CreateOrderInput = z.infer<typeof createOrderSchema>;

// 검수 처리
export const inspectionSchema = z.object({
  weight: z.number().min(0.01, "중량은 0.01kg 이상이어야 합니다."),
  width: z.number().min(1, "가로는 1cm 이상이어야 합니다."),
  height: z.number().min(1, "세로는 1cm 이상이어야 합니다."),
  depth: z.number().min(1, "높이는 1cm 이상이어야 합니다."),
  items: z.array(
    z.object({
      itemId: z.string(),
      normalQuantity: z.number().min(0),
      defectQuantity: z.number().min(0),
    })
  ),
  defectType: z.enum(["DAMAGE", "STAIN", "WRONG_ITEM", "MISSING", "QUALITY", "OTHER"]).optional(),
  defectNote: z.string().max(1000).optional(),
  photos: z
    .array(
      z.object({
        url: z.string().url(),
        type: z.string().optional(),
      })
    )
    .min(2, "최소 2장의 사진을 업로드해주세요."),
  note: z.string().max(1000).optional(),
});

export type InspectionInput = z.infer<typeof inspectionSchema>;

// ==================== v2.0 검증 스키마 ====================

// URL 정규식 (상품 URL 검증용)
const urlRegex = /^https?:\/\/.+/;

// SKU 정규식 (영문, 숫자, 하이픈만 허용)
const skuRegex = /^[A-Za-z0-9-]+$/;

// 바코드 정규식 (숫자만, 8-14자리)
const barcodeRegex = /^\d{8,14}$/;

// ==================== 상품 관련 ====================

// 상품 등록
export const productSchema = z.object({
  sku: z
    .string()
    .min(3, "SKU는 최소 3자 이상이어야 합니다.")
    .max(100)
    .regex(skuRegex, "SKU는 영문, 숫자, 하이픈만 사용 가능합니다."),
  barcode: z
    .string()
    .regex(barcodeRegex, "바코드는 8-14자리 숫자여야 합니다.")
    .optional()
    .or(z.literal("")),
  name: z.string().min(2, "상품명은 최소 2자 이상이어야 합니다.").max(200),
  nameEn: z.string().max(200).optional(),
  category: z.string().min(1, "카테고리를 선택해주세요.").max(100),
  hsCode: z.string().max(20).optional(),
  options: z.record(z.string(), z.string()).optional(), // {"색상": "빨강", "사이즈": "M"}
  images: z.array(z.string().url()).optional(),
  weight: z.number().min(0).optional(),
  width: z.number().min(0).optional(),
  height: z.number().min(0).optional(),
  depth: z.number().min(0).optional(),
  isCompanyOwned: z.boolean().optional(),
  isActive: z.boolean().optional(),
  isNoData: z.boolean().optional(),
});

export type ProductInput = z.infer<typeof productSchema>;

// 상품 수정 (부분 업데이트)
export const productUpdateSchema = productSchema.partial();

export type ProductUpdateInput = z.infer<typeof productUpdateSchema>;

// ==================== 구매대행 관련 ====================

// 구매대행 아이템
export const purchaseOrderItemSchema = z.object({
  productId: z.string().optional(), // 기존 등록 상품 연결 (선택)
  productUrl: z.string().regex(urlRegex, "올바른 URL 형식이 아닙니다.").max(500),
  productName: z.string().min(1, "상품명을 입력해주세요.").max(200),
  productOptions: z.string().max(500).optional(), // "색상: 빨강, 사이즈: M"
  category: z.string().min(1, "카테고리를 선택해주세요.").max(100),
  quantity: z.number().min(1, "수량은 1개 이상이어야 합니다."),
  unitPriceCNY: z.number().min(0).optional(), // 관리자가 입력
  note: z.string().max(1000).optional(),
});

export type PurchaseOrderItemInput = z.infer<typeof purchaseOrderItemSchema>;

// 구매대행 신청 (고객용)
export const createPurchaseOrderSchema = z.object({
  items: z.array(purchaseOrderItemSchema).min(1, "최소 1개의 상품을 입력해주세요."),
  destinationWarehouseId: z.string().min(1, "도착 창고를 선택해주세요."),
  customerNote: z.string().max(1000).optional(),
  includeShipping: z.boolean().optional(),
  shippingMethod: z.enum(["AIR", "SEA"]).optional(),
  shippingAddressId: z.string().optional(),
});

export type CreatePurchaseOrderInput = z.infer<typeof createPurchaseOrderSchema>;

// 구매대행 가격 설정 (관리자용)
export const purchaseOrderPricingSchema = z.object({
  items: z.array(
    z.object({
      itemId: z.string(),
      unitPriceCNY: z.number().min(0, "단가는 0 이상이어야 합니다."),
    })
  ),
  totalProductCostCNY: z.number().min(0).optional(),
  domesticShippingCNY: z.number().min(0).optional().default(0),
  purchaseFeeKRW: z.number().min(0).optional().default(0),
  exchangeRate: z.number().min(100, "환율은 100 이상이어야 합니다."), // CNY/KRW
  internalNote: z.string().max(500).optional(),
});

export type PurchaseOrderPricingInput = z.infer<typeof purchaseOrderPricingSchema>;

// 배송대행 가격 설정 (관리자용)
export const orderPricingSchema = z.object({
  shippingFee: z.number().min(0, "배송비는 0 이상이어야 합니다."),
  extraServiceFee: z.number().min(0, "부가서비스비는 0 이상이어야 합니다.").optional().default(0),
  internalNote: z.string().max(500).optional(),
});
export type OrderPricingInput = z.infer<typeof orderPricingSchema>;

// 통합 주문 (구매대행+배송) 스키마
export const unifiedOrderSchema = z.object({
  // Purchase fields
  productUrl: z.string().url("올바른 URL 형식이 아닙니다.").max(500),
  productName: z.string().min(1, "상품명을 입력해주세요.").max(200),
  category: z.string().min(1, "카테고리를 선택해주세요.").max(100),
  productOptions: z.string().max(500).optional(),
  quantity: z.number().int().min(1, "수량은 1개 이상이어야 합니다."),
  customerNote: z.string().max(1000).optional(),
  // Shipping preferences
  shippingMethod: z.enum(["AIR", "SEA"]),
  shippingAddressId: z.string().min(1, "배송지를 선택해주세요."),
  destinationWarehouseId: z.string().optional(),
});

export type UnifiedOrderInput = z.infer<typeof unifiedOrderSchema>;

// 구매대행 트래킹 입력 (관리자용)
export const purchaseOrderTrackingSchema = z.object({
  cnTrackingNumber: z.string().min(1, "트래킹번호를 입력해주세요.").max(100),
  cnCarrier: z.string().max(100).optional(),
});

export type PurchaseOrderTrackingInput = z.infer<typeof purchaseOrderTrackingSchema>;

// ==================== 재고 관련 ====================

// 재고 입고
export const stockInboundSchema = z.object({
  productId: z.string().min(1, "상품을 선택해주세요."),
  userId: z.string().optional(), // null = 회사 재고
  warehouseId: z.string().min(1, "창고를 선택해주세요."),
  locationId: z.string().optional(), // 보관 위치
  quantity: z.number().min(1, "수량은 1개 이상이어야 합니다."),
  referenceType: z.enum(["PurchaseOrder", "DirectInbound", "Transfer"]).optional(),
  referenceId: z.string().optional(),
  note: z.string().max(1000).optional(),
});

export type StockInboundInput = z.infer<typeof stockInboundSchema>;

// 재고 조정
export const stockAdjustmentSchema = z.object({
  stockId: z.string().min(1, "재고를 선택해주세요."),
  type: z.enum(["ADJUSTMENT_PLUS", "ADJUSTMENT_MINUS", "DAMAGED"]),
  quantity: z.number().min(1, "수량은 1개 이상이어야 합니다."),
  note: z.string().min(1, "조정 사유를 입력해주세요.").max(1000),
});

export type StockAdjustmentInput = z.infer<typeof stockAdjustmentSchema>;

// 재고 이동
export const stockTransferSchema = z.object({
  stockId: z.string().min(1, "재고를 선택해주세요."),
  toWarehouseId: z.string().min(1, "이동할 창고를 선택해주세요."),
  toLocationId: z.string().optional(),
  quantity: z.number().min(1, "수량은 1개 이상이어야 합니다."),
  note: z.string().max(1000).optional(),
});

export type StockTransferInput = z.infer<typeof stockTransferSchema>;

// ==================== 보관 위치 관련 ====================

// 보관 위치 등록
export const storageLocationSchema = z.object({
  warehouseId: z.string().min(1, "창고를 선택해주세요."),
  zone: z.string().min(1, "구역을 입력해주세요.").max(2), // A, B, C
  aisle: z.string().min(1, "통로를 입력해주세요.").max(3), // 01, 02
  rack: z.string().min(1, "랙을 입력해주세요.").max(3), // 01, 02
  level: z.string().min(1, "레벨을 입력해주세요.").max(2), // 1, 2, 3
  maxCBM: z.number().min(0).optional(),
});

export type StorageLocationInput = z.infer<typeof storageLocationSchema>;

// ==================== 출고 관련 ====================

// 출고 요청 아이템
export const outboundItemSchema = z.object({
  productId: z.string().min(1, "상품을 선택해주세요."),
  stockId: z.string().min(1, "재고를 선택해주세요."),
  requestedQty: z.number().min(1, "수량은 1개 이상이어야 합니다."),
});

export type OutboundItemInput = z.infer<typeof outboundItemSchema>;

// 출고 요청 (고객용)
export const createOutboundRequestSchema = z.object({
  serviceType: z.enum(["PURCHASE_STORAGE_SHIPPING", "STORAGE_SHIPPING"]),
  fromWarehouseId: z.string().min(1, "출고 창고를 선택해주세요."),
  toWarehouseId: z.string().optional(), // 김포 경유 시
  intlShippingMethod: z
    .enum(["AIR", "SEA_MON_WED_FRI", "SEA_TUE_THU_SUN", "DIRECT_CUSTOMS"])
    .optional(),
  addressId: z.string().optional(), // 최종 배송지 (배송 포함 시 필수)
  items: z.array(outboundItemSchema).min(1, "최소 1개의 상품을 선택해주세요."),
  extraInspection: z.boolean().default(false),
  repackaging: z.boolean().default(false),
  extraPhotos: z.boolean().default(false),
  customerNote: z.string().max(1000).optional(),
});

export type CreateOutboundRequestInput = z.infer<typeof createOutboundRequestSchema>;

// 출고 포장 완료 (창고용)
export const outboundPackingSchema = z.object({
  items: z.array(
    z.object({
      itemId: z.string(),
      packedQty: z.number().min(0),
    })
  ),
  totalWeight: z.number().min(0.01, "중량은 0.01kg 이상이어야 합니다."),
  totalCBM: z.number().min(0),
  photos: z.array(z.string().url()).min(1, "최소 1장의 사진을 업로드해주세요."),
  note: z.string().max(1000).optional(),
});

export type OutboundPackingInput = z.infer<typeof outboundPackingSchema>;

// 출고 발송 (창고용)
export const outboundShippingSchema = z.object({
  trackingNumber: z.string().min(1, "운송장번호를 입력해주세요.").max(100),
  carrier: z.string().min(1, "택배사를 선택해주세요.").max(100),
  shippingType: z.enum(["INTERNATIONAL", "DOMESTIC"]),
  note: z.string().max(1000).optional(),
});

export type OutboundShippingInput = z.infer<typeof outboundShippingSchema>;

// ==================== 환율 관련 ====================

// 환율 설정
export const exchangeRateSchema = z.object({
  fromCurrency: z.literal("CNY"),
  toCurrency: z.literal("KRW"),
  rate: z
    .number()
    .min(100, "환율은 100 이상이어야 합니다.")
    .max(500, "환율은 500 이하이어야 합니다."),
  effectiveFrom: z.string().datetime().optional(),
  note: z.string().max(500).optional(),
});

export type ExchangeRateInput = z.infer<typeof exchangeRateSchema>;

// ==================== 보관료 관련 ====================

// 보관료 청구서 생성
export const storageInvoiceGenerateSchema = z.object({
  userId: z.string().min(1, "고객을 선택해주세요."),
  periodStart: z.string().datetime(),
  periodEnd: z.string().datetime(),
  warehouseId: z.string().optional(), // null = 전체 창고
});

export type StorageInvoiceGenerateInput = z.infer<typeof storageInvoiceGenerateSchema>;

// ==================== 요금제 관련 ====================

// B2B 요금제 설정
export const pricingTierSchema = z.object({
  name: z.string().min(1, "요금제 이름을 입력해주세요.").max(100),
  description: z.string().max(500).optional(),
  discountPercent: z
    .number()
    .min(0, "할인율은 0% 이상이어야 합니다.")
    .max(50, "할인율은 50% 이하이어야 합니다."),
  minimumMonthlyVolume: z.number().min(0).optional(), // 최소 월 물량 (CBM 또는 건)
  freeStorageDays: z.number().min(0).max(90).optional(), // 무료 보관 일수
  customRates: z
    .object({
      airPerKg: z.number().min(0).optional(),
      seaPerCbm: z.number().min(0).optional(),
      storagePerCbmPerMonth: z.number().min(0).optional(),
      purchaseFeePercent: z.number().min(0).max(20).optional(),
    })
    .optional(),
  isActive: z.boolean().default(true),
});

export type PricingTierInput = z.infer<typeof pricingTierSchema>;

// ==================== 이슈/반품 관련 ====================

// 고객 이슈 생성 (반품 요청 등)
export const createIssueSchema = z.object({
  orderId: z.string().min(1, "주문을 선택해주세요."),
  type: z.enum(["PARTIAL_DEFECT", "FULL_DEFECT", "CUSTOMER_REQUEST", "RETURN_REQUEST", "OTHER"], {
    message: "이슈 유형을 선택해주세요.",
  }),
  description: z.string().min(10, "설명은 최소 10자 이상 입력해주세요.").max(1000, "설명은 1000자 이하로 입력해주세요."),
});

export type CreateIssueInput = z.infer<typeof createIssueSchema>;
