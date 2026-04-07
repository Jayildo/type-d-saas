"use client";

import { useState, use } from "react";
import Image from "next/image";
import Link from "next/link";
import useSWR from "swr";
import {
  ArrowLeft,
  Package,
  Clock,
  CheckCircle,
  XCircle,
  Search,
  Eye,
  CreditCard,
  Box,
  Truck,
  AlertTriangle,
  User,
} from "lucide-react";
import { Button, Card, CardBody, CardHeader, Alert } from "@/components/ui";
import { formatDate, formatCurrency, cn } from "@/lib/utils";

const ORDER_STATUS: Record<string, { label: string; color: string; icon: React.ComponentType<{ className?: string }> }> = {
  REGISTERED: { label: "접수됨", color: "bg-gray-100 text-gray-700 dark:bg-gray-700 dark:text-gray-300", icon: Clock },
  INBOUND_WAITING: { label: "입고 대기", color: "bg-blue-100 text-blue-700 dark:bg-blue-900 dark:text-blue-300", icon: Package },
  INSPECTING: { label: "검수 중", color: "bg-yellow-100 text-yellow-700 dark:bg-yellow-900 dark:text-yellow-300", icon: Search },
  INSPECTED: { label: "검수 완료", color: "bg-green-100 text-green-700 dark:bg-green-900 dark:text-green-300", icon: CheckCircle },
  PARTIAL_ISSUE: { label: "일부 이슈", color: "bg-orange-100 text-orange-700 dark:bg-orange-900 dark:text-orange-300", icon: AlertTriangle },
  ISSUE_HOLD: { label: "이슈 보류", color: "bg-red-100 text-red-700 dark:bg-red-900 dark:text-red-300", icon: AlertTriangle },
  PAYMENT_PENDING: { label: "결제 대기", color: "bg-amber-100 text-amber-700 dark:bg-amber-900 dark:text-amber-300", icon: CreditCard },
  PAYMENT_COMPLETED: { label: "결제 완료", color: "bg-emerald-100 text-emerald-700 dark:bg-emerald-900 dark:text-emerald-300", icon: CheckCircle },
  PACKING: { label: "포장 중", color: "bg-indigo-100 text-indigo-700 dark:bg-indigo-900 dark:text-indigo-300", icon: Box },
  SHIPPED: { label: "발송됨", color: "bg-purple-100 text-purple-700 dark:bg-purple-900 dark:text-purple-300", icon: Truck },
  DELIVERED: { label: "배송 완료", color: "bg-teal-100 text-teal-700 dark:bg-teal-900 dark:text-teal-300", icon: CheckCircle },
  CANCELLED: { label: "취소됨", color: "bg-red-100 text-red-700 dark:bg-red-900 dark:text-red-300", icon: XCircle },
  REFUNDED: { label: "환불됨", color: "bg-gray-100 text-gray-700 dark:bg-gray-700 dark:text-gray-300", icon: XCircle },
};

const StatusBadge = ({ status }: { status: string }) => {
  const config = ORDER_STATUS[status] || { label: status, color: "bg-gray-100 text-gray-700", icon: Clock };
  const Icon = config.icon;
  return (
    <span className={cn("inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full text-sm font-medium", config.color)}>
      <Icon className="w-4 h-4" />
      {config.label}
    </span>
  );
};

interface OrderDetail {
  id: string;
  orderNumber: string;
  trackingNumber: string;
  status: string;
  shippingMethod: string;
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
  warehouse: {
    id: string;
    code: string;
    name: string;
    city: string;
  };
  address: {
    id: string;
    recipientName: string;
    phone: string;
    postalCode: string;
    address1: string;
    address2: string | null;
    customsCode: string | null;
  } | null;
  inspection: {
    weight: number;
    width: number;
    height: number;
    depth: number;
    cbm: number;
    volumeWeight: number;
    normalQty: number;
    defectQty: number;
    defectType: string | null;
    defectNote: string | null;
    photos: Array<{ id: string; url: string; type: string }>;
  } | null;
  declaredValue: number;
  shippingFee: number | null;
  extraServiceFee: number | null;
  totalAmount: number | null;
  extraInspection: boolean;
  repackaging: boolean;
  extraPhotos: boolean;
  customerNote: string | null;
  payment: {
    method: string;
    status: string;
    amount: number;
    paidAt: string | null;
  } | null;
  statusHistory: Array<{
    fromStatus: string | null;
    toStatus: string;
    note: string | null;
    createdAt: string;
  }>;
  createdAt: string;
  inboundAt: string | null;
  inspectedAt: string | null;
  paidAt: string | null;
  shippedAt: string | null;
  deliveredAt: string | null;
}

const fetcher = (url: string) => fetch(url).then((res) => res.json());

export default function WarehouseInboundDetailPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = use(params);
  const { data, error, isLoading, mutate } = useSWR(`/api/orders/${id}`, fetcher);

  const [isArriving, setIsArriving] = useState(false);
  const [isInspecting, setIsInspecting] = useState(false);
  const [actionError, setActionError] = useState<string | null>(null);
  const [actionSuccess, setActionSuccess] = useState<string | null>(null);

  const order: OrderDetail | null = data?.success ? data.data : null;

  const handleArrive = async () => {
    setIsArriving(true);
    setActionError(null);
    setActionSuccess(null);
    try {
      const response = await fetch(`/api/warehouse/inbound/${id}/arrive`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
      });
      const result = await response.json();
      if (result.success) {
        setActionSuccess("입고가 확인되었습니다.");
        mutate();
      } else {
        setActionError(result.error?.message || "입고 확인에 실패했습니다.");
      }
    } catch {
      setActionError("서버 오류가 발생했습니다.");
    } finally {
      setIsArriving(false);
    }
  };

  const handleInspect = async () => {
    setIsInspecting(true);
    setActionError(null);
    setActionSuccess(null);
    try {
      const response = await fetch(`/api/warehouse/inbound/${id}/inspect`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
      });
      const result = await response.json();
      if (result.success) {
        setActionSuccess("검수 등록이 완료되었습니다.");
        mutate();
      } else {
        setActionError(result.error?.message || "검수 등록에 실패했습니다.");
      }
    } catch {
      setActionError("서버 오류가 발생했습니다.");
    } finally {
      setIsInspecting(false);
    }
  };

  if (isLoading) {
    return (
      <div className="max-w-4xl mx-auto">
        <div className="animate-pulse space-y-6">
          <div className="h-8 bg-gray-200 dark:bg-gray-700 rounded w-1/3" />
          <div className="h-64 bg-gray-200 dark:bg-gray-700 rounded" />
          <div className="h-48 bg-gray-200 dark:bg-gray-700 rounded" />
        </div>
      </div>
    );
  }

  if (error || !order) {
    return (
      <div className="max-w-4xl mx-auto">
        <Alert variant="error">{data?.error?.message || "주문을 찾을 수 없습니다."}</Alert>
        <div className="mt-4">
          <Link href="/warehouse/inbound">
            <Button variant="secondary">목록으로</Button>
          </Link>
        </div>
      </div>
    );
  }

  const canArrive = order.status === "REGISTERED";
  const canInspect = order.status === "INBOUND_WAITING";
  const totalItemQty = order.items.reduce((sum, item) => sum + item.quantity, 0);

  return (
    <div className="max-w-4xl mx-auto">
      {/* Header */}
      <div className="flex items-center justify-between mb-6">
        <div className="flex items-center gap-4">
          <Link href="/warehouse/inbound">
            <Button variant="ghost" size="sm">
              <ArrowLeft className="w-4 h-4" />
            </Button>
          </Link>
          <div>
            <h1 className="text-2xl font-bold text-gray-900 dark:text-gray-100">
              {order.orderNumber}
            </h1>
            <p className="text-sm text-gray-500 dark:text-gray-400 mt-1">
              {formatDate(order.createdAt, "long")}
            </p>
          </div>
        </div>
        <StatusBadge status={order.status} />
      </div>

      {/* Action alerts */}
      {actionError && (
        <Alert variant="error" className="mb-4">{actionError}</Alert>
      )}
      {actionSuccess && (
        <Alert variant="success" className="mb-4">{actionSuccess}</Alert>
      )}

      {/* Action buttons */}
      {(canArrive || canInspect) && (
        <Card className="mb-6 border-blue-200 dark:border-blue-800 bg-blue-50 dark:bg-blue-950">
          <CardBody>
            <div className="flex items-center justify-between">
              <div>
                <p className="font-medium text-blue-900 dark:text-blue-100">
                  {canArrive ? "입고 확인 대기" : "검수 등록 대기"}
                </p>
                <p className="text-sm text-blue-700 dark:text-blue-300 mt-1">
                  {canArrive
                    ? "물품이 도착하면 입고 확인 버튼을 눌러주세요."
                    : "입고된 물품의 검수를 시작하려면 검수 등록 버튼을 눌러주세요."}
                </p>
              </div>
              {canArrive && (
                <Button onClick={handleArrive} disabled={isArriving}>
                  <Package className="w-4 h-4 mr-2" />
                  {isArriving ? "처리 중..." : "입고 확인"}
                </Button>
              )}
              {canInspect && (
                <Button onClick={handleInspect} disabled={isInspecting}>
                  <Eye className="w-4 h-4 mr-2" />
                  {isInspecting ? "처리 중..." : "검수 등록"}
                </Button>
              )}
            </div>
          </CardBody>
        </Card>
      )}

      {/* Customer info */}
      <Card className="mb-6">
        <CardBody>
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-full bg-blue-100 dark:bg-blue-900 flex items-center justify-center">
              <User className="w-5 h-5 text-blue-600 dark:text-blue-400" />
            </div>
            <div>
              <p className="font-medium text-gray-900 dark:text-gray-100">
                {order.address?.recipientName || "미지정"}
              </p>
              <p className="text-sm text-gray-500 dark:text-gray-400">
                {order.address?.phone || "-"}
              </p>
            </div>
          </div>
        </CardBody>
      </Card>

      {/* Customer note */}
      {order.customerNote && (
        <Alert variant="info" className="mb-6">
          <p className="font-medium">고객 요청사항</p>
          <p className="text-sm mt-1">{order.customerNote}</p>
        </Alert>
      )}

      {/* Tracking & shipping info */}
      <Card className="mb-6">
        <CardHeader>
          <div className="flex items-center gap-2">
            <Truck className="w-5 h-5 text-gray-600 dark:text-gray-400" />
            <span className="font-medium text-gray-900 dark:text-gray-100">배송 정보</span>
          </div>
        </CardHeader>
        <CardBody>
          <div className="grid grid-cols-2 gap-4 text-sm">
            <div>
              <p className="text-gray-500 dark:text-gray-400">운송장 번호</p>
              <p className="font-mono font-medium text-gray-900 dark:text-gray-100 mt-1">
                {order.trackingNumber}
              </p>
            </div>
            <div>
              <p className="text-gray-500 dark:text-gray-400">배송 방법</p>
              <p className="font-medium text-gray-900 dark:text-gray-100 mt-1">
                {order.shippingMethod === "AIR" ? "항공" : "해운"}
              </p>
            </div>
            <div>
              <p className="text-gray-500 dark:text-gray-400">창고</p>
              <p className="font-medium text-gray-900 dark:text-gray-100 mt-1">
                {order.warehouse.name} ({order.warehouse.code})
              </p>
            </div>
            <div>
              <p className="text-gray-500 dark:text-gray-400">신고 금액</p>
              <p className="font-medium text-gray-900 dark:text-gray-100 mt-1">
                {formatCurrency(order.declaredValue, "CNY")}
              </p>
            </div>
          </div>
        </CardBody>
      </Card>

      {/* Service flags */}
      {(order.extraInspection || order.repackaging || order.extraPhotos) && (
        <Card className="mb-6 border-amber-200 dark:border-amber-800 bg-amber-50 dark:bg-amber-950">
          <CardBody>
            <p className="font-medium text-amber-900 dark:text-amber-100 mb-2">부가 서비스</p>
            <div className="flex flex-wrap gap-2">
              {order.extraInspection && (
                <span className="px-3 py-1 rounded-full bg-amber-200 dark:bg-amber-800 text-amber-800 dark:text-amber-200 text-sm font-medium">
                  정밀 검수
                </span>
              )}
              {order.repackaging && (
                <span className="px-3 py-1 rounded-full bg-amber-200 dark:bg-amber-800 text-amber-800 dark:text-amber-200 text-sm font-medium">
                  재포장
                </span>
              )}
              {order.extraPhotos && (
                <span className="px-3 py-1 rounded-full bg-amber-200 dark:bg-amber-800 text-amber-800 dark:text-amber-200 text-sm font-medium">
                  추가 사진
                </span>
              )}
            </div>
          </CardBody>
        </Card>
      )}

      {/* Items list */}
      <Card className="mb-6">
        <CardHeader>
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <Package className="w-5 h-5 text-gray-600 dark:text-gray-400" />
              <span className="font-medium text-gray-900 dark:text-gray-100">상품 목록</span>
            </div>
            <span className="text-sm text-gray-500 dark:text-gray-400">
              {order.items.length}종 / {totalItemQty}개
            </span>
          </div>
        </CardHeader>
        <CardBody>
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b dark:border-gray-700 text-left">
                  <th className="pb-2 font-medium text-gray-600 dark:text-gray-400">상품명</th>
                  <th className="pb-2 font-medium text-gray-600 dark:text-gray-400">카테고리</th>
                  <th className="pb-2 font-medium text-gray-600 dark:text-gray-400 text-center">수량</th>
                  <th className="pb-2 font-medium text-gray-600 dark:text-gray-400 text-right">단가</th>
                  <th className="pb-2 font-medium text-gray-600 dark:text-gray-400 text-right">소계</th>
                </tr>
              </thead>
              <tbody>
                {order.items.map((item) => (
                  <tr key={item.id} className="border-b dark:border-gray-700 last:border-0">
                    <td className="py-3">
                      <p className="font-medium text-gray-900 dark:text-gray-100">
                        {item.productNameKo}
                      </p>
                      {item.productNameEn && (
                        <p className="text-xs text-gray-500 dark:text-gray-400">
                          {item.productNameEn}
                        </p>
                      )}
                    </td>
                    <td className="py-3 text-gray-600 dark:text-gray-400">{item.category}</td>
                    <td className="py-3 text-center font-medium text-gray-900 dark:text-gray-100">
                      {item.quantity}
                    </td>
                    <td className="py-3 text-right text-gray-600 dark:text-gray-400">
                      {formatCurrency(item.unitPrice, "CNY")}
                    </td>
                    <td className="py-3 text-right font-medium text-gray-900 dark:text-gray-100">
                      {formatCurrency(item.unitPrice * item.quantity, "CNY")}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </CardBody>
      </Card>

      {/* Inspection results */}
      {order.inspection && (
        <Card className="mb-6">
          <CardHeader>
            <div className="flex items-center gap-2">
              <Eye className="w-5 h-5 text-gray-600 dark:text-gray-400" />
              <span className="font-medium text-gray-900 dark:text-gray-100">검수 결과</span>
            </div>
          </CardHeader>
          <CardBody>
            <div className="grid grid-cols-3 gap-4 text-sm mb-4">
              <div>
                <p className="text-gray-500 dark:text-gray-400">중량</p>
                <p className="font-medium text-gray-900 dark:text-gray-100">{order.inspection.weight} kg</p>
              </div>
              <div>
                <p className="text-gray-500 dark:text-gray-400">크기 (W x H x D)</p>
                <p className="font-medium text-gray-900 dark:text-gray-100">
                  {order.inspection.width} x {order.inspection.height} x {order.inspection.depth} cm
                </p>
              </div>
              <div>
                <p className="text-gray-500 dark:text-gray-400">CBM / 부피중량</p>
                <p className="font-medium text-gray-900 dark:text-gray-100">
                  {order.inspection.cbm} / {order.inspection.volumeWeight} kg
                </p>
              </div>
              <div>
                <p className="text-gray-500 dark:text-gray-400">정상 수량</p>
                <p className="font-medium text-green-600 dark:text-green-400">{order.inspection.normalQty}</p>
              </div>
              <div>
                <p className="text-gray-500 dark:text-gray-400">불량 수량</p>
                <p className={cn(
                  "font-medium",
                  order.inspection.defectQty > 0
                    ? "text-red-600 dark:text-red-400"
                    : "text-gray-900 dark:text-gray-100"
                )}>
                  {order.inspection.defectQty}
                </p>
              </div>
              {order.inspection.defectType && (
                <div>
                  <p className="text-gray-500 dark:text-gray-400">불량 유형</p>
                  <p className="font-medium text-red-600 dark:text-red-400">{order.inspection.defectType}</p>
                </div>
              )}
            </div>
            {order.inspection.defectNote && (
              <div className="p-3 bg-red-50 dark:bg-red-950 rounded-lg">
                <p className="text-sm font-medium text-red-800 dark:text-red-200">불량 메모</p>
                <p className="text-sm text-red-700 dark:text-red-300 mt-1">{order.inspection.defectNote}</p>
              </div>
            )}
            {order.inspection.photos.length > 0 && (
              <div className="mt-4">
                <p className="text-sm font-medium text-gray-700 dark:text-gray-300 mb-2">검수 사진</p>
                <div className="flex gap-2 flex-wrap">
                  {order.inspection.photos.map((photo) => (
                    <a
                      key={photo.id}
                      href={photo.url}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="w-20 h-20 rounded-lg overflow-hidden border dark:border-gray-700"
                    >
                      <Image src={photo.url} alt={photo.type} width={80} height={80} className="w-full h-full object-cover" />
                    </a>
                  ))}
                </div>
              </div>
            )}
          </CardBody>
        </Card>
      )}

      {/* Timestamps */}
      <Card className="mb-6">
        <CardHeader>
          <div className="flex items-center gap-2">
            <Clock className="w-5 h-5 text-gray-600 dark:text-gray-400" />
            <span className="font-medium text-gray-900 dark:text-gray-100">처리 이력</span>
          </div>
        </CardHeader>
        <CardBody>
          <div className="space-y-3">
            {order.statusHistory.map((h, idx) => (
              <div key={idx} className="flex items-start gap-3">
                <div className="w-2 h-2 mt-2 rounded-full bg-blue-500 flex-shrink-0" />
                <div className="flex-1">
                  <div className="flex items-center gap-2">
                    {h.fromStatus && (
                      <>
                        <span className="text-sm text-gray-500 dark:text-gray-400">
                          {ORDER_STATUS[h.fromStatus]?.label || h.fromStatus}
                        </span>
                        <span className="text-gray-400">→</span>
                      </>
                    )}
                    <span className="text-sm font-medium text-gray-900 dark:text-gray-100">
                      {ORDER_STATUS[h.toStatus]?.label || h.toStatus}
                    </span>
                  </div>
                  {h.note && (
                    <p className="text-xs text-gray-500 dark:text-gray-400 mt-0.5">{h.note}</p>
                  )}
                  <p className="text-xs text-gray-400 dark:text-gray-500 mt-0.5">
                    {formatDate(h.createdAt, "long")}
                  </p>
                </div>
              </div>
            ))}
          </div>

          {/* Key timestamps */}
          <div className="mt-4 pt-4 border-t dark:border-gray-700 grid grid-cols-2 gap-3 text-sm">
            <div>
              <p className="text-gray-500 dark:text-gray-400">접수일</p>
              <p className="text-gray-900 dark:text-gray-100">{formatDate(order.createdAt, "long")}</p>
            </div>
            {order.inboundAt && (
              <div>
                <p className="text-gray-500 dark:text-gray-400">입고일</p>
                <p className="text-gray-900 dark:text-gray-100">{formatDate(order.inboundAt, "long")}</p>
              </div>
            )}
            {order.inspectedAt && (
              <div>
                <p className="text-gray-500 dark:text-gray-400">검수 완료</p>
                <p className="text-gray-900 dark:text-gray-100">{formatDate(order.inspectedAt, "long")}</p>
              </div>
            )}
            {order.paidAt && (
              <div>
                <p className="text-gray-500 dark:text-gray-400">결제 완료</p>
                <p className="text-gray-900 dark:text-gray-100">{formatDate(order.paidAt, "long")}</p>
              </div>
            )}
            {order.shippedAt && (
              <div>
                <p className="text-gray-500 dark:text-gray-400">발송일</p>
                <p className="text-gray-900 dark:text-gray-100">{formatDate(order.shippedAt, "long")}</p>
              </div>
            )}
            {order.deliveredAt && (
              <div>
                <p className="text-gray-500 dark:text-gray-400">배송 완료</p>
                <p className="text-gray-900 dark:text-gray-100">{formatDate(order.deliveredAt, "long")}</p>
              </div>
            )}
          </div>
        </CardBody>
      </Card>
    </div>
  );
}
