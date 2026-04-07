import { OrderStatus, ShippingMethod, DefectType } from "@/types";

export interface OrderDetailData {
  id: string;
  orderNumber: string;
  trackingNumber: string;
  status: OrderStatus;
  shippingMethod: ShippingMethod;
  declaredValue: number;
  shippingFee: number | null;
  extraServiceFee: number | null;
  totalAmount: number | null;
  extraInspection: boolean;
  repackaging: boolean;
  extraPhotos: boolean;
  customerNote: string | null;
  internalNote: string | null;
  createdAt: string;
  updatedAt: string;
  inboundAt: string | null;
  inspectedAt: string | null;
  paidAt: string | null;
  shippedAt: string | null;
  deliveredAt: string | null;
  user: {
    id: string;
    name: string;
    email: string;
    phone: string | null;
  };
  items: Array<{
    id: string;
    productNameKo: string;
    productNameEn: string;
    category: string;
    hsCode: string | null;
    quantity: number;
    unitPrice: number;
    normalQuantity: number | null;
    defectQuantity: number | null;
  }>;
  inspection: {
    id: string;
    weight: number;
    width: number;
    height: number;
    depth: number;
    cbm: number;
    volumeWeight: number;
    requestedQty: number;
    normalQty: number;
    defectQty: number;
    defectType: DefectType | null;
    defectNote: string | null;
    inspectorId: string;
    inspectorNote: string | null;
    photos: Array<{ id: string; url: string; type: string | null }>;
    createdAt: string;
  } | null;
  address: {
    id: string;
    recipientName: string;
    phone: string;
    postalCode: string;
    address1: string;
    address2: string | null;
    customsCode: string;
  } | null;
  payment: {
    id: string;
    method: string;
    status: string;
    amount: number;
    paidAt: string | null;
  } | null;
  shipment: {
    id: string;
    intlCarrier: string | null;
    intlTrackingNumber: string | null;
    domesticCarrier: string | null;
    domesticTrackingNo: string | null;
    packingPhotos: string[];
    shippedAt: string | null;
    deliveredAt: string | null;
  } | null;
  statusHistory: Array<{
    id: string;
    fromStatus: OrderStatus | null;
    toStatus: OrderStatus;
    changedBy: string | null;
    note: string | null;
    createdAt: string;
  }>;
  warehouse: {
    name: string;
    city: string;
    location: string;
  } | null;
}

export const STATUS_STEPS: OrderStatus[] = [
  OrderStatus.REGISTERED,
  OrderStatus.INBOUND_WAITING,
  OrderStatus.INSPECTING,
  OrderStatus.INSPECTED,
  OrderStatus.PAYMENT_PENDING,
  OrderStatus.PAYMENT_COMPLETED,
  OrderStatus.PACKING,
  OrderStatus.SHIPPED,
  OrderStatus.DELIVERED,
];

export const NEXT_STATUS_MAP: Partial<Record<OrderStatus, OrderStatus>> = {
  [OrderStatus.REGISTERED]: OrderStatus.INBOUND_WAITING,
  [OrderStatus.INBOUND_WAITING]: OrderStatus.INSPECTING,
  [OrderStatus.INSPECTING]: OrderStatus.INSPECTED,
  [OrderStatus.INSPECTED]: OrderStatus.PAYMENT_PENDING,
  [OrderStatus.PAYMENT_PENDING]: OrderStatus.PAYMENT_COMPLETED,
  [OrderStatus.PAYMENT_COMPLETED]: OrderStatus.PACKING,
  [OrderStatus.PACKING]: OrderStatus.SHIPPED,
  [OrderStatus.SHIPPED]: OrderStatus.DELIVERED,
};

export const PREV_STATUS_MAP: Partial<Record<OrderStatus, OrderStatus>> = {
  [OrderStatus.INBOUND_WAITING]: OrderStatus.REGISTERED,
  [OrderStatus.INSPECTING]: OrderStatus.INBOUND_WAITING,
  [OrderStatus.INSPECTED]: OrderStatus.INSPECTING,
  [OrderStatus.PAYMENT_PENDING]: OrderStatus.INSPECTED,
  [OrderStatus.PAYMENT_COMPLETED]: OrderStatus.PAYMENT_PENDING,
  [OrderStatus.PACKING]: OrderStatus.PAYMENT_COMPLETED,
  [OrderStatus.SHIPPED]: OrderStatus.PACKING,
};

export const PAYMENT_METHOD_LABELS: Record<string, string> = {
  CARD: "카드 결제",
  BANK_TRANSFER: "계좌이체",
  KAKAO_PAY: "카카오페이",
  NAVER_PAY: "네이버페이",
};

export const PAYMENT_STATUS_LABELS: Record<string, string> = {
  PENDING: "결제 대기",
  COMPLETED: "결제 완료",
  FAILED: "결제 실패",
  REFUNDED: "환불됨",
  CANCELLED: "취소됨",
};
