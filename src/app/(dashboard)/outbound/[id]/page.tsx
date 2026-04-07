"use client";

import { useState, useEffect, use } from "react";
import Link from "next/link";
import Image from "next/image";
import { useRouter } from "next/navigation";
import {
  ArrowLeft,
  Package,
  Truck,
  MapPin,
  Clock,
  CheckCircle,
  XCircle,
  Box,
  CreditCard,
  ExternalLink,
  Copy,
} from "lucide-react";
import { Button, Card, CardBody, CardHeader, Alert } from "@/components/ui";
import { ConfirmDialog } from "@/components/ui/ConfirmDialog";
import { formatDate, formatCurrency } from "@/lib/utils";
import { cn } from "@/lib/utils";
import { useToast } from "@/components/ui/Toast";

// 출고 상태 정의
const OUTBOUND_STATUS = {
  REGISTERED: { label: "출고 요청", color: "bg-gray-100 text-gray-700", icon: Clock },
  PAYMENT_PENDING: { label: "결제 대기", color: "bg-yellow-100 text-yellow-700", icon: CreditCard },
  PAYMENT_COMPLETED: { label: "결제 완료", color: "bg-green-100 text-green-700", icon: CreditCard },
  PACKING: { label: "포장 완료", color: "bg-indigo-100 text-indigo-700", icon: Box },
  SHIPPED: { label: "발송됨", color: "bg-purple-100 text-purple-700", icon: Truck },
  DELIVERED: { label: "배송 완료", color: "bg-teal-100 text-teal-700", icon: CheckCircle },
  CANCELLED: { label: "취소됨", color: "bg-red-100 text-red-700", icon: XCircle },
};

type OutboundStatusKey = keyof typeof OUTBOUND_STATUS;

const StatusBadge = ({ status }: { status: OutboundStatusKey }) => {
  const config = OUTBOUND_STATUS[status] || OUTBOUND_STATUS.REGISTERED;
  const Icon = config.icon;
  return (
    <span className={cn("inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full text-sm font-medium", config.color)}>
      <Icon className="w-4 h-4" />
      {config.label}
    </span>
  );
};

interface OutboundDetail {
  id: string;
  outboundNumber: string;
  status: OutboundStatusKey;
  serviceType: string;
  items: Array<{
    id: string;
    product: {
      id: string;
      sku: string;
      name: string;
      images?: string[];
    };
    stock: {
      id: string;
      locationCode: string;
    };
    requestedQty: number;
    packedQty: number | null;
  }>;
  fromWarehouse: {
    id: string;
    name: string;
    code: string;
  };
  toWarehouse?: {
    id: string;
    name: string;
    code: string;
  } | null;
  intlShippingMethod: string | null;
  address: {
    id: string;
    recipientName: string;
    phone: string;
    postalCode: string;
    address1: string;
    address2: string | null;
  } | null;
  totalWeight: number | null;
  totalCBM: number | null;
  intlShippingFee: number | null;
  domesticShippingFee: number | null;
  packingFee: number | null;
  extraServiceFee: number | null;
  totalAmount: number | null;
  customerNote: string | null;
  payment: {
    method: string;
    status: string;
    amount: number;
  } | null;
  shipment: {
    intlCarrier: string | null;
    intlTrackingNumber: string | null;
    domesticCarrier: string | null;
    domesticTrackingNo: string | null;
    packingPhotos: string[];
    shippedAt: string | null;
  } | null;
  statusHistory: Array<{
    fromStatus: string | null;
    toStatus: string;
    note: string | null;
    createdAt: string;
  }>;
  createdAt: string;
  packedAt: string | null;
  shippedAt: string | null;
  deliveredAt: string | null;
}

export default function OutboundDetailPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = use(params);
  const router = useRouter();
  const toast = useToast();

  const [outbound, setOutbound] = useState<OutboundDetail | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [isCancelling, setIsCancelling] = useState(false);
  const [confirmCancel, setConfirmCancel] = useState(false);

  useEffect(() => {
    const loadOutbound = async () => {
      setIsLoading(true);
      try {
        const response = await fetch(`/api/outbound-requests/${id}`);
        const result = await response.json();

        if (result.success) {
          setOutbound(result.data);
        } else {
          setError(result.error?.message || "출고 요청을 불러올 수 없습니다.");
        }
      } catch {
        setError("서버 오류가 발생했습니다.");
      } finally {
        setIsLoading(false);
      }
    };

    loadOutbound();
  }, [id]);

  const handleCancel = async () => {
    setIsCancelling(true);
    try {
      const response = await fetch(`/api/outbound-requests/${id}`, {
        method: "DELETE",
      });
      const result = await response.json();

      if (result.success) {
        router.push("/outbound?cancelled=1");
      } else {
        toast.error(result.error?.message || "취소에 실패했습니다.");
      }
    } catch {
      toast.error("서버 오류가 발생했습니다.");
    } finally {
      setIsCancelling(false);
    }
  };

  const copyToClipboard = (text: string) => {
    navigator.clipboard.writeText(text);
    toast.info("복사되었습니다.");
  };

  const getServiceTypeLabel = (serviceType: string) => {
    switch (serviceType) {
      case "PURCHASE_STORAGE_SHIPPING":
        return "구매+보관+배송";
      case "STORAGE_SHIPPING":
        return "보관+배송";
      default:
        return serviceType;
    }
  };

  const getShippingMethodLabel = (method: string | null) => {
    switch (method) {
      case "AIR":
        return "항공";
      case "SEA_MON_WED_FRI":
        return "해운 (월/수/금)";
      case "SEA_TUE_THU_SUN":
        return "해운 (화/목/일)";
      default:
        return method || "-";
    }
  };

  if (isLoading) {
    return (
      <div className="max-w-4xl mx-auto">
        <div className="animate-pulse space-y-6">
          <div className="h-8 bg-gray-200 rounded w-1/3" />
          <div className="h-64 bg-gray-200 rounded" />
          <div className="h-48 bg-gray-200 rounded" />
        </div>
      </div>
    );
  }

  if (error || !outbound) {
    return (
      <div className="max-w-4xl mx-auto">
        <Alert variant="error">{error || "출고 요청을 찾을 수 없습니다."}</Alert>
        <div className="mt-4">
          <Link href="/outbound">
            <Button variant="secondary">목록으로</Button>
          </Link>
        </div>
      </div>
    );
  }

  const canCancel = ["REGISTERED", "PAYMENT_PENDING"].includes(outbound.status);

  return (
    <div className="max-w-4xl mx-auto">
      {/* 헤더 */}
      <div className="flex items-center justify-between mb-6">
        <div className="flex items-center gap-4">
          <Link href="/outbound">
            <Button variant="ghost" size="sm">
              <ArrowLeft className="w-4 h-4" />
            </Button>
          </Link>
          <div>
            <h1 className="text-2xl font-bold text-gray-900">{outbound.outboundNumber}</h1>
            <p className="text-sm text-gray-500 mt-1">
              {getServiceTypeLabel(outbound.serviceType)} · {formatDate(outbound.createdAt, "long")}
            </p>
          </div>
        </div>
        <StatusBadge status={outbound.status} />
      </div>

      {/* 배송 추적 */}
      {outbound.shipment && (outbound.shipment.intlTrackingNumber || outbound.shipment.domesticTrackingNo) && (
        <Card className="mb-6 border-blue-200 bg-blue-50">
          <CardBody>
            <div className="flex items-center justify-between">
              <div>
                <h3 className="font-medium text-blue-900">배송 추적</h3>
                {outbound.shipment.intlTrackingNumber && (
                  <p className="text-sm text-blue-700 mt-1">
                    국제: {outbound.shipment.intlCarrier} {outbound.shipment.intlTrackingNumber}
                    <button
                      onClick={() => copyToClipboard(outbound.shipment!.intlTrackingNumber!)}
                      className="ml-2 text-blue-600 hover:text-blue-800"
                    >
                      <Copy className="w-3.5 h-3.5 inline" />
                    </button>
                  </p>
                )}
                {outbound.shipment.domesticTrackingNo && (
                  <p className="text-sm text-blue-700 mt-1">
                    국내: {outbound.shipment.domesticCarrier} {outbound.shipment.domesticTrackingNo}
                    <button
                      onClick={() => copyToClipboard(outbound.shipment!.domesticTrackingNo!)}
                      className="ml-2 text-blue-600 hover:text-blue-800"
                    >
                      <Copy className="w-3.5 h-3.5 inline" />
                    </button>
                  </p>
                )}
              </div>
              <a
                href={`https://search.naver.com/search.naver?query=${outbound.shipment.domesticTrackingNo || outbound.shipment.intlTrackingNumber}`}
                target="_blank"
                rel="noopener noreferrer"
              >
                <Button size="sm">
                  <ExternalLink className="w-4 h-4 mr-1" />
                  배송 조회
                </Button>
              </a>
            </div>
          </CardBody>
        </Card>
      )}

      {/* 출고 상품 */}
      <Card className="mb-6">
        <CardHeader>
          <div className="flex items-center gap-2">
            <Package className="w-5 h-5 text-gray-600" />
            <span className="font-medium">출고 상품</span>
            <span className="text-sm text-gray-500">({outbound.items.length}종)</span>
          </div>
        </CardHeader>
        <CardBody>
          <div className="space-y-3">
            {outbound.items.map((item) => (
              <div key={item.id} className="flex items-center justify-between p-3 bg-gray-50 rounded-lg">
                <div className="flex items-center gap-3">
                  {item.product.images?.[0] ? (
                    <div className="w-12 h-12 relative rounded overflow-hidden">
                      <Image
                        src={item.product.images[0]}
                        alt={item.product.name}
                        fill
                        className="object-cover"
                      />
                    </div>
                  ) : (
                    <div className="w-12 h-12 bg-gray-200 rounded flex items-center justify-center">
                      <Package className="w-6 h-6 text-gray-400" />
                    </div>
                  )}
                  <div>
                    <p className="font-medium text-gray-900">{item.product.name}</p>
                    <p className="text-xs text-gray-500">
                      SKU: {item.product.sku} · 위치: {item.stock.locationCode}
                    </p>
                  </div>
                </div>
                <div className="text-right">
                  <p className="font-medium">
                    {item.packedQty !== null ? (
                      <>
                        <span className="text-green-600">{item.packedQty}</span>
                        <span className="text-gray-400"> / {item.requestedQty}개</span>
                      </>
                    ) : (
                      <>{item.requestedQty}개</>
                    )}
                  </p>
                </div>
              </div>
            ))}
          </div>
        </CardBody>
      </Card>

      {/* 배송 정보 */}
      <Card className="mb-6">
        <CardHeader>
          <div className="flex items-center gap-2">
            <Truck className="w-5 h-5 text-gray-600" />
            <span className="font-medium">배송 정보</span>
          </div>
        </CardHeader>
        <CardBody>
          <div className="grid grid-cols-2 gap-4 text-sm">
            <div>
              <p className="text-gray-500 mb-1">출고 창고</p>
              <p className="font-medium">{outbound.fromWarehouse.name}</p>
            </div>
            {outbound.toWarehouse && (
              <div>
                <p className="text-gray-500 mb-1">경유 창고</p>
                <p className="font-medium">{outbound.toWarehouse.name}</p>
              </div>
            )}
            <div>
              <p className="text-gray-500 mb-1">배송 방법</p>
              <p className="font-medium">{getShippingMethodLabel(outbound.intlShippingMethod)}</p>
            </div>
            {outbound.totalWeight && (
              <div>
                <p className="text-gray-500 mb-1">총 중량</p>
                <p className="font-medium">{outbound.totalWeight} kg</p>
              </div>
            )}
          </div>
        </CardBody>
      </Card>

      {/* 배송지 */}
      {outbound.address && (
        <Card className="mb-6">
          <CardHeader>
            <div className="flex items-center gap-2">
              <MapPin className="w-5 h-5 text-gray-600" />
              <span className="font-medium">배송지</span>
            </div>
          </CardHeader>
          <CardBody>
            <div className="text-sm">
              <p className="font-medium text-gray-900">{outbound.address.recipientName}</p>
              <p className="text-gray-600 mt-1">
                {outbound.address.address1} {outbound.address.address2}
              </p>
              <p className="text-gray-500 mt-1">{outbound.address.phone}</p>
            </div>
          </CardBody>
        </Card>
      )}

      {/* 비용 정보 */}
      {(outbound.totalAmount || outbound.intlShippingFee || outbound.domesticShippingFee) && (
        <Card className="mb-6">
          <CardHeader>
            <span className="font-medium">비용 정보</span>
          </CardHeader>
          <CardBody>
            <div className="space-y-2 text-sm">
              {outbound.intlShippingFee && (
                <div className="flex justify-between">
                  <span className="text-gray-600">국제 배송비</span>
                  <span>{formatCurrency(outbound.intlShippingFee)}</span>
                </div>
              )}
              {outbound.domesticShippingFee && (
                <div className="flex justify-between">
                  <span className="text-gray-600">국내 배송비</span>
                  <span>{formatCurrency(outbound.domesticShippingFee)}</span>
                </div>
              )}
              {outbound.packingFee && (
                <div className="flex justify-between">
                  <span className="text-gray-600">포장비</span>
                  <span>{formatCurrency(outbound.packingFee)}</span>
                </div>
              )}
              {outbound.extraServiceFee && (
                <div className="flex justify-between">
                  <span className="text-gray-600">부가서비스</span>
                  <span>{formatCurrency(outbound.extraServiceFee)}</span>
                </div>
              )}
              {outbound.totalAmount && (
                <div className="flex justify-between pt-2 border-t font-medium">
                  <span>합계</span>
                  <span className="text-blue-600">{formatCurrency(outbound.totalAmount)}</span>
                </div>
              )}
            </div>
          </CardBody>
        </Card>
      )}

      {/* 요청 사항 */}
      {outbound.customerNote && (
        <Card className="mb-6">
          <CardHeader>
            <span className="font-medium">요청 사항</span>
          </CardHeader>
          <CardBody>
            <p className="text-sm text-gray-600 whitespace-pre-wrap">{outbound.customerNote}</p>
          </CardBody>
        </Card>
      )}

      {/* 포장 사진 */}
      {outbound.shipment?.packingPhotos && outbound.shipment.packingPhotos.length > 0 && (
        <Card className="mb-6">
          <CardHeader>
            <span className="font-medium">포장 사진</span>
          </CardHeader>
          <CardBody>
            <div className="grid grid-cols-3 gap-3">
              {outbound.shipment.packingPhotos.map((photo, index) => (
                <a
                  key={index}
                  href={photo}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="aspect-square rounded-lg overflow-hidden bg-gray-100 relative"
                >
                  <Image src={photo} alt={`포장 사진 ${index + 1}`} fill className="object-cover" />
                </a>
              ))}
            </div>
          </CardBody>
        </Card>
      )}

      {/* 상태 이력 */}
      <Card className="mb-6">
        <CardHeader>
          <span className="font-medium">처리 이력</span>
        </CardHeader>
        <CardBody>
          <div className="space-y-3">
            {outbound.statusHistory.map((history, index) => (
              <div key={index} className="flex items-start gap-3">
                <div className="w-2 h-2 rounded-full bg-blue-500 mt-2" />
                <div className="flex-1">
                  <p className="text-sm font-medium text-gray-900">
                    {OUTBOUND_STATUS[history.toStatus as OutboundStatusKey]?.label || history.toStatus}
                  </p>
                  {history.note && <p className="text-xs text-gray-500 mt-0.5">{history.note}</p>}
                  <p className="text-xs text-gray-400 mt-0.5">{formatDate(history.createdAt, "long")}</p>
                </div>
              </div>
            ))}
          </div>
        </CardBody>
      </Card>

      {/* 액션 버튼 */}
      {canCancel && (
        <div className="flex justify-end gap-3">
          <Button variant="danger" onClick={() => setConfirmCancel(true)} disabled={isCancelling}>
            {isCancelling ? "취소 중..." : "출고 취소"}
          </Button>
        </div>
      )}

      <ConfirmDialog
        isOpen={confirmCancel}
        onClose={() => setConfirmCancel(false)}
        onConfirm={handleCancel}
        title="출고 취소"
        message="출고 요청을 취소하시겠습니까?"
        confirmText="취소 확인"
        variant="danger"
      />
    </div>
  );
}
