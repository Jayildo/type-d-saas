"use client";

import { useState, useEffect, use } from "react";
import Link from "next/link";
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
  User,
  Send,
  ExternalLink,
} from "lucide-react";
import { Button, Input, Card, CardBody, CardHeader, Alert, Modal, ModalBody, ModalFooter } from "@/components/ui";
import { ImageUpload } from "@/components/ui/ImageUpload";
import { formatDate } from "@/lib/utils";
import { cn } from "@/lib/utils";
import { useToast } from "@/components/ui/Toast";

// 출고 상태 정의
const OUTBOUND_STATUS = {
  REGISTERED: { label: "출고 요청", color: "bg-gray-100 text-gray-700", icon: Clock },
  PAYMENT_PENDING: { label: "결제 대기", color: "bg-yellow-100 text-yellow-700", icon: Clock },
  PAYMENT_COMPLETED: { label: "결제 완료", color: "bg-green-100 text-green-700", icon: CheckCircle },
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
  user?: {
    id: string;
    name: string;
    email: string;
    phone?: string;
  };
  items: Array<{
    id: string;
    product: {
      id: string;
      sku: string;
      barcode?: string;
      name: string;
      nameEn?: string;
      images?: string[];
      weight?: number;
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
  } | null;
  intlShippingMethod: string | null;
  address: {
    recipientName: string;
    phone: string;
    postalCode: string;
    address1: string;
    address2: string | null;
    customsCode?: string;
  } | null;
  totalWeight: number | null;
  totalCBM: number | null;
  customerNote: string | null;
  internalNote?: string | null;
  shipment: {
    intlTrackingNumber?: string | null;
    domesticTrackingNo?: string | null;
    domesticCarrier?: string | null;
    packingPhotos: string[];
  } | null;
  createdAt: string;
  packedAt: string | null;
  shippedAt: string | null;
}

const CARRIERS = [
  { value: "CJ", label: "CJ대한통운" },
  { value: "HANJIN", label: "한진택배" },
  { value: "LOTTE", label: "롯데택배" },
  { value: "POST", label: "우체국택배" },
  { value: "LOGEN", label: "로젠택배" },
  { value: "OTHER", label: "기타" },
];

const CARRIER_TRACKING_URLS: Record<string, (trackingNo: string) => string> = {
  'CJ': (no) => `https://trace.cjlogistics.com/next/tracking.html?wblNo=${no}`,
  'CJ대한통운': (no) => `https://trace.cjlogistics.com/next/tracking.html?wblNo=${no}`,
  'HANJIN': (no) => `https://www.hanjin.com/kor/CMS/DeliveryMgr/WaybillResult.do?mession=2&cntInvcNo=${no}`,
  '한진택배': (no) => `https://www.hanjin.com/kor/CMS/DeliveryMgr/WaybillResult.do?mession=2&cntInvcNo=${no}`,
  'LOTTE': (no) => `https://www.lotteglogis.com/home/reservation/tracking/link498?InvNo=${no}`,
  '롯데택배': (no) => `https://www.lotteglogis.com/home/reservation/tracking/link498?InvNo=${no}`,
  'POST': (no) => `https://service.epost.go.kr/trace.RetrieveDomRi498.parcel?sid1=${no}`,
  '우체국': (no) => `https://service.epost.go.kr/trace.RetrieveDomRi498.parcel?sid1=${no}`,
  '우체국택배': (no) => `https://service.epost.go.kr/trace.RetrieveDomRi498.parcel?sid1=${no}`,
  'LOGEN': (no) => `https://www.ilogen.com/web/personal/trace/${no}`,
  '로젠택배': (no) => `https://www.ilogen.com/web/personal/trace/${no}`,
};

export default function WarehouseOutboundDetailPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = use(params);
  const router = useRouter();
  const toast = useToast();

  const [outbound, setOutbound] = useState<OutboundDetail | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  // 포장 처리 상태
  const [packingItems, setPackingItems] = useState<Record<string, number>>({});
  const [totalWeight, setTotalWeight] = useState("");
  const [totalCBM, setTotalCBM] = useState("");
  const [packingNote, setPackingNote] = useState("");
  const [packingPhotos, setPackingPhotos] = useState<string[]>([]);
  const [isPackingSubmitting, setIsPackingSubmitting] = useState(false);

  // 배송완료 처리 상태
  const [isCompleteModalOpen, setIsCompleteModalOpen] = useState(false);
  const [isCompleteSubmitting, setIsCompleteSubmitting] = useState(false);

  // 발송 처리 상태
  const [carrier, setCarrier] = useState("CJ");
  const [trackingNumber, setTrackingNumber] = useState("");
  const [shippingType, setShippingType] = useState<"INTERNATIONAL" | "DOMESTIC">("DOMESTIC");
  const [shippingNote, setShippingNote] = useState("");
  const [isShippingSubmitting, setIsShippingSubmitting] = useState(false);

  useEffect(() => {
    const loadOutbound = async () => {
      setIsLoading(true);
      try {
        const response = await fetch(`/api/outbound-requests/${id}`);
        const result = await response.json();

        if (result.success) {
          setOutbound(result.data);
          // 포장 수량 초기화
          const initialPackingItems: Record<string, number> = {};
          result.data.items.forEach((item: { id: string; requestedQty: number }) => {
            initialPackingItems[item.id] = item.requestedQty;
          });
          setPackingItems(initialPackingItems);

          if (result.data.totalWeight) {
            setTotalWeight(String(result.data.totalWeight));
          }
          if (result.data.totalCBM) {
            setTotalCBM(String(result.data.totalCBM));
          }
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

  // 포장 완료 처리
  const handlePacking = async () => {
    if (!totalWeight || parseFloat(totalWeight) <= 0) {
      toast.warning("총 중량을 입력해주세요.");
      return;
    }

    if (packingPhotos.length === 0) {
      toast.warning("포장 사진을 최소 1장 이상 업로드해주세요.");
      return;
    }

    setIsPackingSubmitting(true);
    try {
      const response = await fetch(`/api/outbound-requests/${id}/pack`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          items: Object.entries(packingItems).map(([itemId, packedQty]) => ({
            itemId,
            packedQty,
          })),
          totalWeight: parseFloat(totalWeight),
          totalCBM: totalCBM ? parseFloat(totalCBM) : 0,
          photos: packingPhotos,
          note: packingNote || undefined,
        }),
      });

      const result = await response.json();

      if (result.success) {
        toast.success("포장 완료 처리되었습니다.");
        setPackingPhotos([]);
        router.refresh();
      } else {
        toast.error(result.error?.message || "포장 처리에 실패했습니다.");
      }
    } catch {
      toast.error("서버 오류가 발생했습니다.");
    } finally {
      setIsPackingSubmitting(false);
    }
  };

  // 발송 처리
  const handleShipping = async () => {
    if (!trackingNumber) {
      toast.warning("운송장 번호를 입력해주세요.");
      return;
    }

    setIsShippingSubmitting(true);
    try {
      const response = await fetch(`/api/outbound-requests/${id}/ship`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          trackingNumber,
          carrier,
          shippingType,
          note: shippingNote || undefined,
        }),
      });

      const result = await response.json();

      if (result.success) {
        toast.success("발송 처리되었습니다.");
        router.push("/warehouse/outbound");
      } else {
        toast.error(result.error?.message || "발송 처리에 실패했습니다.");
      }
    } catch {
      toast.error("서버 오류가 발생했습니다.");
    } finally {
      setIsShippingSubmitting(false);
    }
  };

  // 배송완료 처리
  const handleComplete = async () => {
    setIsCompleteSubmitting(true);
    try {
      const response = await fetch(`/api/outbound-requests/${id}/complete`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({}),
      });

      const result = await response.json();

      if (result.success) {
        toast.success("배송 완료 처리되었습니다.");
        setIsCompleteModalOpen(false);
        router.refresh();
      } else {
        toast.error(result.error?.message || "배송 완료 처리에 실패했습니다.");
      }
    } catch {
      toast.error("서버 오류가 발생했습니다.");
    } finally {
      setIsCompleteSubmitting(false);
    }
  };

  // 택배 조회 URL 생성
  const getTrackingUrl = (carrier: string | null | undefined, trackingNo: string): string | null => {
    if (!carrier) return null;
    const urlFn = CARRIER_TRACKING_URLS[carrier];
    return urlFn ? urlFn(trackingNo) : null;
  };

  if (isLoading) {
    return (
      <div className="max-w-4xl mx-auto">
        <div className="animate-pulse space-y-6">
          <div className="h-8 bg-gray-200 rounded w-1/3" />
          <div className="h-64 bg-gray-200 rounded" />
        </div>
      </div>
    );
  }

  if (error || !outbound) {
    return (
      <div className="max-w-4xl mx-auto">
        <Alert variant="error">{error || "출고 요청을 찾을 수 없습니다."}</Alert>
        <div className="mt-4">
          <Link href="/warehouse/outbound">
            <Button variant="secondary">목록으로</Button>
          </Link>
        </div>
      </div>
    );
  }

  const canPack = ["REGISTERED", "PAYMENT_COMPLETED"].includes(outbound.status);
  const canShip = outbound.status === "PACKING";

  return (
    <div className="max-w-4xl mx-auto">
      {/* 헤더 */}
      <div className="flex items-center justify-between mb-6">
        <div className="flex items-center gap-4">
          <Link href="/warehouse/outbound">
            <Button variant="ghost" size="sm">
              <ArrowLeft className="w-4 h-4" />
            </Button>
          </Link>
          <div>
            <h1 className="text-2xl font-bold text-gray-900">{outbound.outboundNumber}</h1>
            <p className="text-sm text-gray-500 mt-1">
              {formatDate(outbound.createdAt, "long")}
            </p>
          </div>
        </div>
        <StatusBadge status={outbound.status} />
      </div>

      {/* 고객 정보 */}
      {outbound.user && (
        <Card className="mb-6">
          <CardBody>
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-full bg-blue-100 flex items-center justify-center">
                <User className="w-5 h-5 text-blue-600" />
              </div>
              <div>
                <p className="font-medium text-gray-900">{outbound.user.name}</p>
                <p className="text-sm text-gray-500">{outbound.user.email}</p>
              </div>
            </div>
          </CardBody>
        </Card>
      )}

      {/* 고객 요청 사항 */}
      {outbound.customerNote && (
        <Alert variant="info" className="mb-6">
          <p className="font-medium">고객 요청사항</p>
          <p className="text-sm mt-1">{outbound.customerNote}</p>
        </Alert>
      )}

      {/* 출고 상품 (피킹 리스트) */}
      <Card className="mb-6">
        <CardHeader>
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <Package className="w-5 h-5 text-gray-600" />
              <span className="font-medium">피킹 리스트</span>
            </div>
            <span className="text-sm text-gray-500">{outbound.items.length}종</span>
          </div>
        </CardHeader>
        <CardBody>
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b text-left">
                  <th className="pb-2 font-medium text-gray-600">위치</th>
                  <th className="pb-2 font-medium text-gray-600">상품</th>
                  <th className="pb-2 font-medium text-gray-600 text-center">요청</th>
                  <th className="pb-2 font-medium text-gray-600 text-center">포장</th>
                </tr>
              </thead>
              <tbody>
                {outbound.items.map((item) => (
                  <tr key={item.id} className="border-b last:border-0">
                    <td className="py-3">
                      <span className="font-mono text-blue-600 font-medium">
                        {item.stock.locationCode}
                      </span>
                    </td>
                    <td className="py-3">
                      <div>
                        <p className="font-medium text-gray-900">{item.product.name}</p>
                        <p className="text-xs text-gray-500">
                          SKU: {item.product.sku}
                          {item.product.barcode && ` · ${item.product.barcode}`}
                        </p>
                      </div>
                    </td>
                    <td className="py-3 text-center font-medium">{item.requestedQty}</td>
                    <td className="py-3 text-center">
                      {canPack ? (
                        <Input
                          type="number"
                          className="w-20 text-center"
                          value={packingItems[item.id] || 0}
                          onChange={(e) =>
                            setPackingItems({
                              ...packingItems,
                              [item.id]: Math.min(parseInt(e.target.value) || 0, item.requestedQty),
                            })
                          }
                          min={0}
                          max={item.requestedQty}
                        />
                      ) : (
                        <span className={cn(
                          "font-medium",
                          item.packedQty === item.requestedQty ? "text-green-600" : "text-orange-600"
                        )}>
                          {item.packedQty ?? "-"}
                        </span>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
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
            <div className="text-sm space-y-1">
              <p className="font-medium text-gray-900">{outbound.address.recipientName}</p>
              <p className="text-gray-600">
                [{outbound.address.postalCode}] {outbound.address.address1} {outbound.address.address2}
              </p>
              <p className="text-gray-500">{outbound.address.phone}</p>
              {outbound.address.customsCode && (
                <p className="text-gray-500">통관부호: {outbound.address.customsCode}</p>
              )}
            </div>
          </CardBody>
        </Card>
      )}

      {/* 포장 처리 폼 */}
      {canPack && (
        <Card className="mb-6 border-orange-200 bg-orange-50">
          <CardHeader>
            <div className="flex items-center gap-2">
              <Box className="w-5 h-5 text-orange-600" />
              <span className="font-medium text-orange-900">포장 완료 처리</span>
            </div>
          </CardHeader>
          <CardBody>
            <div className="space-y-4">
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">
                    총 중량 (kg) *
                  </label>
                  <Input
                    type="number"
                    step="0.01"
                    placeholder="예: 2.5"
                    value={totalWeight}
                    onChange={(e) => setTotalWeight(e.target.value)}
                  />
                </div>
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">
                    총 CBM (선택)
                  </label>
                  <Input
                    type="number"
                    step="0.0001"
                    placeholder="예: 0.05"
                    value={totalCBM}
                    onChange={(e) => setTotalCBM(e.target.value)}
                  />
                </div>
              </div>

              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">
                  포장 메모 (선택)
                </label>
                <Input
                  placeholder="포장 관련 메모"
                  value={packingNote}
                  onChange={(e) => setPackingNote(e.target.value)}
                />
              </div>

              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">
                  포장 사진 *
                </label>
                <ImageUpload
                  bucket="packing-photos"
                  path={`outbound/${id}`}
                  value={packingPhotos}
                  onChange={setPackingPhotos}
                  maxFiles={5}
                  maxSizeMB={5}
                />
              </div>

              <Button
                className="w-full"
                onClick={handlePacking}
                disabled={isPackingSubmitting}
              >
                {isPackingSubmitting ? "처리 중..." : "포장 완료"}
              </Button>
            </div>
          </CardBody>
        </Card>
      )}

      {/* 발송 처리 폼 */}
      {canShip && (
        <Card className="mb-6 border-purple-200 bg-purple-50">
          <CardHeader>
            <div className="flex items-center gap-2">
              <Truck className="w-5 h-5 text-purple-600" />
              <span className="font-medium text-purple-900">발송 처리</span>
            </div>
          </CardHeader>
          <CardBody>
            <div className="space-y-4">
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-2">
                  배송 유형
                </label>
                <div className="flex gap-3">
                  <label className={cn(
                    "flex items-center gap-2 px-4 py-2 rounded-lg border cursor-pointer",
                    shippingType === "DOMESTIC"
                      ? "border-purple-500 bg-purple-100"
                      : "border-gray-200"
                  )}>
                    <input
                      type="radio"
                      name="shippingType"
                      value="DOMESTIC"
                      checked={shippingType === "DOMESTIC"}
                      onChange={(e) => setShippingType(e.target.value as "DOMESTIC")}
                    />
                    <span>국내 배송</span>
                  </label>
                  <label className={cn(
                    "flex items-center gap-2 px-4 py-2 rounded-lg border cursor-pointer",
                    shippingType === "INTERNATIONAL"
                      ? "border-purple-500 bg-purple-100"
                      : "border-gray-200"
                  )}>
                    <input
                      type="radio"
                      name="shippingType"
                      value="INTERNATIONAL"
                      checked={shippingType === "INTERNATIONAL"}
                      onChange={(e) => setShippingType(e.target.value as "INTERNATIONAL")}
                    />
                    <span>국제 배송</span>
                  </label>
                </div>
              </div>

              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">
                    택배사 *
                  </label>
                  <select
                    className="w-full px-3 py-2 border border-gray-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-purple-500"
                    value={carrier}
                    onChange={(e) => setCarrier(e.target.value)}
                  >
                    {CARRIERS.map((c) => (
                      <option key={c.value} value={c.value}>{c.label}</option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">
                    운송장 번호 *
                  </label>
                  <Input
                    placeholder="운송장 번호 입력"
                    value={trackingNumber}
                    onChange={(e) => setTrackingNumber(e.target.value)}
                  />
                </div>
              </div>

              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">
                  발송 메모 (선택)
                </label>
                <Input
                  placeholder="발송 관련 메모"
                  value={shippingNote}
                  onChange={(e) => setShippingNote(e.target.value)}
                />
              </div>

              <Button
                className="w-full bg-purple-600 hover:bg-purple-700"
                onClick={handleShipping}
                disabled={isShippingSubmitting}
              >
                <Send className="w-4 h-4 mr-2" />
                {isShippingSubmitting ? "처리 중..." : "발송 완료"}
              </Button>
            </div>
          </CardBody>
        </Card>
      )}

      {/* 이전 포장/배송 정보 */}
      {outbound.shipment && (outbound.status === "SHIPPED" || outbound.status === "DELIVERED") && (
        <Card className="mb-6">
          <CardHeader>
            <span className="font-medium">배송 정보</span>
          </CardHeader>
          <CardBody>
            <div className="space-y-2 text-sm">
              {outbound.totalWeight && (
                <div className="flex justify-between">
                  <span className="text-gray-600">총 중량</span>
                  <span>{outbound.totalWeight} kg</span>
                </div>
              )}
              {outbound.shipment.domesticCarrier && (
                <div className="flex justify-between">
                  <span className="text-gray-600">택배사</span>
                  <span>{outbound.shipment.domesticCarrier}</span>
                </div>
              )}
              {outbound.shipment.domesticTrackingNo && (
                <div className="flex justify-between items-center">
                  <span className="text-gray-600">운송장</span>
                  <div className="flex items-center gap-2">
                    <span className="font-mono">{outbound.shipment.domesticTrackingNo}</span>
                    {(() => {
                      const trackingUrl = getTrackingUrl(
                        outbound.shipment?.domesticCarrier,
                        outbound.shipment?.domesticTrackingNo || ""
                      );
                      return trackingUrl ? (
                        <a
                          href={trackingUrl}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="inline-flex items-center gap-1 px-2 py-1 text-xs font-medium text-blue-600 bg-blue-50 hover:bg-blue-100 rounded transition-colors"
                        >
                          배송 조회
                          <ExternalLink className="w-3 h-3" />
                        </a>
                      ) : null;
                    })()}
                  </div>
                </div>
              )}
              {outbound.shippedAt && (
                <div className="flex justify-between">
                  <span className="text-gray-600">발송일시</span>
                  <span>{formatDate(outbound.shippedAt, "long")}</span>
                </div>
              )}
            </div>
          </CardBody>
        </Card>
      )}

      {/* 배송완료 처리 버튼 */}
      {outbound.status === "SHIPPED" && (
        <Card className="mb-6 border-teal-200 bg-teal-50">
          <CardBody>
            <div className="flex items-center justify-between">
              <div>
                <p className="font-medium text-teal-900">배송완료 처리</p>
                <p className="text-sm text-teal-700 mt-1">배송이 완료된 경우 아래 버튼을 눌러주세요.</p>
              </div>
              <Button
                className="bg-teal-600 hover:bg-teal-700"
                onClick={() => setIsCompleteModalOpen(true)}
              >
                <CheckCircle className="w-4 h-4 mr-2" />
                배송완료
              </Button>
            </div>
          </CardBody>
        </Card>
      )}

      {/* 내부 메모 */}
      {outbound.internalNote && (
        <Card className="mb-6 bg-yellow-50 border-yellow-200">
          <CardBody>
            <p className="text-sm font-medium text-yellow-800 mb-1">내부 메모</p>
            <p className="text-sm text-yellow-700 whitespace-pre-wrap">{outbound.internalNote}</p>
          </CardBody>
        </Card>
      )}

      {/* 배송완료 확인 모달 */}
      <Modal
        isOpen={isCompleteModalOpen}
        onClose={() => setIsCompleteModalOpen(false)}
        title="배송완료 확인"
      >
        <ModalBody>
          <p className="text-sm text-gray-600">
            배송이 완료되었습니까? 이 작업은 되돌릴 수 없습니다.
          </p>
        </ModalBody>
        <ModalFooter>
          <Button variant="secondary" onClick={() => setIsCompleteModalOpen(false)}>
            취소
          </Button>
          <Button
            className="bg-teal-600 hover:bg-teal-700"
            onClick={handleComplete}
            isLoading={isCompleteSubmitting}
          >
            <CheckCircle className="w-4 h-4 mr-2" />
            배송완료 처리
          </Button>
        </ModalFooter>
      </Modal>
    </div>
  );
}
