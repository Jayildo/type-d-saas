"use client";

import { useState, useEffect, useCallback } from "react";
import Image from "next/image";
import { useParams, useRouter, useSearchParams } from "next/navigation";
import Link from "next/link";
import useSWR from "swr";
import {
  ArrowLeft,
  Package,
  Truck,
  CheckCircle,
  CreditCard,
  MapPin,
  FileText,
  Loader2,
  AlertCircle,
  Banknote,
  Send,
} from "lucide-react";
import { Button, Card, CardBody, StatusBadge } from "@/components/ui";
import { TrackingLinks } from "@/components/ui/TrackingLinks";
import { CustomsAlert } from "@/components/ui/CustomsAlert";
import { PaymentButton } from "@/components/ui/PaymentButton";
import { OrderStatus, SHIPPING_METHOD_LABELS, ShippingMethod } from "@/types";
import { formatDate, formatCurrency } from "@/lib/utils";

interface OrderDetail {
  id: string;
  orderNumber: string;
  trackingNumber: string;
  status: OrderStatus;
  shippingMethod: ShippingMethod | null;
  items: {
    id: string;
    productNameKo: string;
    productNameEn: string;
    category: string;
    quantity: number;
    unitPrice: number;
    normalQuantity: number | null;
    defectQuantity: number | null;
  }[];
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
    customsCode: string;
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
    photos: { id: string; url: string; type: string | null }[];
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
  shipment: {
    intlCarrier: string | null;
    intlTrackingNumber: string | null;
    domesticCarrier: string | null;
    domesticTrackingNo: string | null;
    shippedAt: string | null;
    deliveredAt: string | null;
  } | null;
  statusHistory: {
    fromStatus: string | null;
    toStatus: string;
    note: string | null;
    createdAt: string;
  }[];
  user?: {
    name: string | null;
    email: string | null;
    phone: string | null;
  };
  createdAt: string;
  inboundAt: string | null;
  inspectedAt: string | null;
  paidAt: string | null;
  shippedAt: string | null;
  deliveredAt: string | null;
}

const STATUS_STEPS = [
  { status: OrderStatus.REGISTERED, label: "신청", icon: FileText },
  { status: OrderStatus.INBOUND_WAITING, label: "입고대기", icon: Package },
  { status: OrderStatus.INSPECTING, label: "검수중", icon: Package },
  { status: OrderStatus.INSPECTED, label: "검수완료", icon: CheckCircle },
  { status: OrderStatus.PAYMENT_PENDING, label: "결제대기", icon: CreditCard },
  { status: OrderStatus.SHIPPED, label: "배송중", icon: Truck },
  { status: OrderStatus.DELIVERED, label: "배송완료", icon: CheckCircle },
];

interface BankInfo {
  bankName: string | null;
  accountNumber: string | null;
  accountHolder: string | null;
}

export default function OrderDetailPage() {
  const params = useParams();
  const router = useRouter();
  const searchParams = useSearchParams();
  const id = params.id as string;

  const { data, error: fetchError, isLoading, mutate } = useSWR<{ success: boolean; data: OrderDetail }>(
    `/api/orders/${id}`
  );

  const { data: bankData } = useSWR<{ success: boolean; data: BankInfo }>(
    `/api/settings/bank-info`
  );
  const bankInfo = bankData?.data;

  const order = data?.data ?? null;
  const error = fetchError?.message || (data && !data.success ? "데이터를 불러올 수 없습니다." : null);

  const [notifySending, setNotifySending] = useState(false);
  const [notifySent, setNotifySent] = useState(false);
  const [notifyError, setNotifyError] = useState<string | null>(null);
  const [redirectVerifying, setRedirectVerifying] = useState(false);
  const [redirectResult, setRedirectResult] = useState<"success" | "error" | null>(null);

  // 모바일 리다이렉트 결제 복귀 처리
  const verifyRedirectPayment = useCallback(async (paymentId: string) => {
    setRedirectVerifying(true);
    try {
      // 리다이렉트 시 에러 코드가 있으면 결제 실패
      const code = searchParams.get("code");
      if (code) {
        setRedirectResult("error");
        return;
      }

      const res = await fetch("/api/payments/portone", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ orderId: id, paymentId }),
      });
      const result = await res.json();
      if (result.success) {
        setRedirectResult("success");
        mutate();
      } else {
        setRedirectResult("error");
      }
    } catch {
      setRedirectResult("error");
    } finally {
      setRedirectVerifying(false);
      // URL에서 쿼리 파라미터 제거
      router.replace(`/orders/${id}`);
    }
  }, [id, searchParams, mutate, router]);

  useEffect(() => {
    const paymentId = searchParams.get("paymentId");
    if (paymentId) {
      verifyRedirectPayment(paymentId);
    }
  }, [searchParams, verifyRedirectPayment]);

  const handleNotifyPayment = async () => {
    if (!order) return;
    setNotifySending(true);
    setNotifyError(null);
    try {
      const res = await fetch(`/api/orders/${id}/notify-payment`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
      });
      const result = await res.json();
      if (result.success) {
        setNotifySent(true);
      } else {
        setNotifyError(result.error?.message || "알림 전송에 실패했습니다.");
      }
    } catch {
      setNotifyError("서버 오류가 발생했습니다.");
    } finally {
      setNotifySending(false);
    }
  };

  if (isLoading) {
    return (
      <div className="flex items-center justify-center py-12">
        <Loader2 className="w-8 h-8 animate-spin text-blue-600" />
      </div>
    );
  }

  if (error || !order) {
    return (
      <div className="text-center py-12">
        <AlertCircle className="w-10 h-10 text-red-400 mx-auto mb-3" />
        <p className="text-gray-500">{error || "주문을 찾을 수 없습니다."}</p>
        <Link href="/orders">
          <Button className="mt-4">목록으로 돌아가기</Button>
        </Link>
      </div>
    );
  }

  const currentStepIndex = STATUS_STEPS.findIndex((s) => s.status === order.status);

  return (
    <div>
      {/* 리다이렉트 결제 처리 상태 */}
      {redirectVerifying && (
        <div className="mb-4 bg-blue-50 border border-blue-200 rounded-lg p-4 flex items-center gap-3">
          <Loader2 className="w-5 h-5 animate-spin text-blue-600" />
          <p className="text-sm text-blue-700">결제 확인 중입니다...</p>
        </div>
      )}
      {redirectResult === "success" && (
        <div className="mb-4 bg-green-50 border border-green-200 rounded-lg p-4 flex items-center gap-3">
          <CheckCircle className="w-5 h-5 text-green-600" />
          <p className="text-sm text-green-700">결제가 완료되었습니다.</p>
        </div>
      )}
      {redirectResult === "error" && (
        <div className="mb-4 bg-red-50 border border-red-200 rounded-lg p-4 flex items-center gap-3">
          <AlertCircle className="w-5 h-5 text-red-600" />
          <p className="text-sm text-red-700">결제 처리에 실패했습니다. 다시 시도해주세요.</p>
        </div>
      )}

      {/* 헤더 */}
      <div className="flex items-center gap-4 mb-6">
        <Button variant="ghost" onClick={() => router.back()}>
          <ArrowLeft className="w-4 h-4" />
        </Button>
        <div>
          <h1 className="text-2xl font-bold text-gray-900">{order.orderNumber}</h1>
          <p className="text-sm text-gray-500">트래킹번호: {order.trackingNumber}</p>
        </div>
        <StatusBadge status={order.status} />
      </div>

      {/* 진행 상태 */}
      <Card className="mb-6">
        <CardBody>
          <div className="flex items-center justify-between">
            {STATUS_STEPS.map((step, index) => {
              const isCompleted = index <= currentStepIndex;
              const isCurrent = index === currentStepIndex;
              const Icon = step.icon;

              return (
                <div key={step.status} className="flex flex-col items-center flex-1">
                  <div className="flex items-center w-full">
                    {index > 0 && (
                      <div
                        className={`flex-1 h-1 ${
                          index <= currentStepIndex ? "bg-blue-500" : "bg-gray-200"
                        }`}
                      />
                    )}
                    <div
                      className={`w-10 h-10 rounded-full flex items-center justify-center ${
                        isCompleted
                          ? "bg-blue-500 text-white"
                          : "bg-gray-200 text-gray-400"
                      } ${isCurrent ? "ring-4 ring-blue-100" : ""}`}
                    >
                      <Icon className="w-5 h-5" />
                    </div>
                    {index < STATUS_STEPS.length - 1 && (
                      <div
                        className={`flex-1 h-1 ${
                          index < currentStepIndex ? "bg-blue-500" : "bg-gray-200"
                        }`}
                      />
                    )}
                  </div>
                  <span
                    className={`text-xs mt-2 ${
                      isCompleted ? "text-blue-600 font-medium" : "text-gray-400"
                    }`}
                  >
                    {step.label}
                  </span>
                </div>
              );
            })}
          </div>
        </CardBody>
      </Card>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* 왼쪽: 주문 정보 */}
        <div className="lg:col-span-2 space-y-6">
          {/* 상품 정보 */}
          <Card>
            <CardBody>
              <h2 className="text-lg font-semibold text-gray-900 mb-4">상품 정보</h2>
              <div className="space-y-3">
                {order.items.map((item) => (
                  <div
                    key={item.id}
                    className="flex items-center justify-between py-3 border-b border-gray-100 last:border-0"
                  >
                    <div>
                      <p className="font-medium text-gray-900">{item.productNameKo}</p>
                      <p className="text-sm text-gray-500">{item.productNameEn}</p>
                      <p className="text-xs text-gray-400">{item.category}</p>
                    </div>
                    <div className="text-right">
                      <p className="text-sm">
                        {item.quantity}개 x ¥{item.unitPrice}
                      </p>
                      {item.normalQuantity !== null && (
                        <p className="text-xs text-green-600">
                          정상: {item.normalQuantity}개
                          {item.defectQuantity !== null && item.defectQuantity > 0 && (
                            <span className="text-red-600 ml-2">
                              불량: {item.defectQuantity}개
                            </span>
                          )}
                        </p>
                      )}
                    </div>
                  </div>
                ))}
              </div>
              <div className="mt-4 pt-4 border-t border-gray-200">
                <div className="flex justify-between text-sm">
                  <span className="text-gray-500">신고금액</span>
                  <span className="font-medium">¥{order.declaredValue}</span>
                </div>
                {order.declaredValue > 0 && (
                  <CustomsAlert declaredValueCNY={order.declaredValue} className="mt-3" />
                )}
              </div>
            </CardBody>
          </Card>

          {/* 검수 정보 */}
          {order.inspection && (
            <Card>
              <CardBody>
                <h2 className="text-lg font-semibold text-gray-900 mb-4">검수 정보</h2>
                <div className="grid grid-cols-2 md:grid-cols-4 gap-4 mb-4">
                  <div className="bg-gray-50 rounded-lg p-3">
                    <p className="text-xs text-gray-500">실중량</p>
                    <p className="text-lg font-semibold">{order.inspection.weight}kg</p>
                  </div>
                  <div className="bg-gray-50 rounded-lg p-3">
                    <p className="text-xs text-gray-500">부피중량</p>
                    <p className="text-lg font-semibold">{order.inspection.volumeWeight}kg</p>
                  </div>
                  <div className="bg-gray-50 rounded-lg p-3">
                    <p className="text-xs text-gray-500">크기 (cm)</p>
                    <p className="text-lg font-semibold">
                      {order.inspection.width}x{order.inspection.height}x{order.inspection.depth}
                    </p>
                  </div>
                  <div className="bg-gray-50 rounded-lg p-3">
                    <p className="text-xs text-gray-500">CBM</p>
                    <p className="text-lg font-semibold">{order.inspection.cbm.toFixed(4)}m³</p>
                  </div>
                </div>

                {/* 검수 사진 */}
                {order.inspection.photos.length > 0 && (
                  <div>
                    <p className="text-sm font-medium text-gray-700 mb-2">검수 사진</p>
                    <div className="grid grid-cols-4 gap-2">
                      {order.inspection.photos.map((photo) => (
                        <a
                          key={photo.id}
                          href={photo.url}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="relative aspect-square bg-gray-100 rounded-lg flex items-center justify-center overflow-hidden"
                        >
                          <Image
                            src={photo.url}
                            alt={photo.type || "검수 사진"}
                            fill
                            className="object-cover"
                          />
                        </a>
                      ))}
                    </div>
                  </div>
                )}
              </CardBody>
            </Card>
          )}

          {/* 진행 이력 */}
          <Card>
            <CardBody>
              <h2 className="text-lg font-semibold text-gray-900 mb-4">진행 이력</h2>
              <div className="space-y-4">
                {order.statusHistory.map((history, index) => (
                  <div key={index} className="flex gap-4">
                    <div className="flex flex-col items-center">
                      <div className="w-3 h-3 bg-blue-500 rounded-full" />
                      {index < order.statusHistory.length - 1 && (
                        <div className="w-px h-full bg-gray-200 my-1" />
                      )}
                    </div>
                    <div className="flex-1 pb-4">
                      <div className="flex items-center justify-between">
                        <span className="font-medium text-gray-900">{history.toStatus}</span>
                        <span className="text-xs text-gray-500">
                          {formatDate(history.createdAt, "long")}
                        </span>
                      </div>
                      {history.note && (
                        <p className="text-sm text-gray-500 mt-1">{history.note}</p>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            </CardBody>
          </Card>
        </div>

        {/* 오른쪽: 요약 */}
        <div className="space-y-6">
          {/* 배송 정보 */}
          <Card>
            <CardBody>
              <h2 className="text-lg font-semibold text-gray-900 mb-4">
                <MapPin className="w-5 h-5 inline mr-2" />
                배송 정보
              </h2>
              {order.address ? (
                <>
                  <div className="space-y-2 text-sm">
                    <p>
                      <span className="text-gray-500">수취인:</span> {order.address.recipientName}
                    </p>
                    <p>
                      <span className="text-gray-500">연락처:</span> {order.address.phone}
                    </p>
                    <p>
                      <span className="text-gray-500">주소:</span> [{order.address.postalCode}]{" "}
                      {order.address.address1}
                      {order.address.address2 && `, ${order.address.address2}`}
                    </p>
                    <p>
                      <span className="text-gray-500">통관부호:</span> {order.address.customsCode}
                    </p>
                  </div>
                  <div className="mt-4 pt-4 border-t border-gray-100">
                    <p className="text-sm">
                      <span className="text-gray-500">배송방법:</span>{" "}
                      {order.shippingMethod ? (
                        <span
                          className={`inline-flex items-center px-2 py-0.5 rounded text-xs font-medium ${
                            order.shippingMethod === ShippingMethod.AIR
                              ? "bg-sky-100 text-sky-800"
                              : "bg-teal-100 text-teal-800"
                          }`}
                        >
                          {SHIPPING_METHOD_LABELS[order.shippingMethod]}
                        </span>
                      ) : (
                        <span className="text-gray-400">미지정</span>
                      )}
                    </p>
                    <p className="text-sm mt-2">
                      <span className="text-gray-500">창고:</span> {order.warehouse.name} (
                      {order.warehouse.city})
                    </p>
                  </div>

                  {/* 배송 추적 링크 */}
                  {order.shipment && (
                    <div className="mt-4 pt-4 border-t border-gray-100">
                      <TrackingLinks
                        intlCarrier={order.shipment.intlCarrier}
                        intlTrackingNumber={order.shipment.intlTrackingNumber}
                        domesticCarrier={order.shipment.domesticCarrier}
                        domesticTrackingNo={order.shipment.domesticTrackingNo}
                      />
                    </div>
                  )}
                </>
              ) : (
                <p className="text-sm text-gray-400">배송 정보 없음 (보관 주문)</p>
              )}
            </CardBody>
          </Card>

          {/* 결제 정보 */}
          <Card>
            <CardBody>
              <h2 className="text-lg font-semibold text-gray-900 mb-4">
                <CreditCard className="w-5 h-5 inline mr-2" />
                결제 정보
              </h2>
              <div className="space-y-2">
                <div className="flex justify-between text-sm">
                  <span className="text-gray-500">배송비</span>
                  <span>{order.shippingFee ? formatCurrency(order.shippingFee) : "-"}</span>
                </div>
                <div className="flex justify-between text-sm">
                  <span className="text-gray-500">부가서비스</span>
                  <span>{order.extraServiceFee ? formatCurrency(order.extraServiceFee) : "-"}</span>
                </div>
                <div className="flex justify-between text-sm pt-2 border-t border-gray-100">
                  <span className="font-medium">총 결제금액</span>
                  <span className="font-semibold text-blue-600">
                    {order.totalAmount ? formatCurrency(order.totalAmount) : "산정 중"}
                  </span>
                </div>
              </div>

              {/* 부가서비스 */}
              <div className="mt-4 pt-4 border-t border-gray-100">
                <p className="text-sm font-medium text-gray-700 mb-2">부가서비스</p>
                <div className="flex flex-wrap gap-2">
                  {order.extraInspection && (
                    <span className="px-2 py-1 bg-blue-50 text-blue-700 text-xs rounded">
                      정밀검수
                    </span>
                  )}
                  {order.repackaging && (
                    <span className="px-2 py-1 bg-blue-50 text-blue-700 text-xs rounded">
                      재포장
                    </span>
                  )}
                  {order.extraPhotos && (
                    <span className="px-2 py-1 bg-blue-50 text-blue-700 text-xs rounded">
                      추가사진
                    </span>
                  )}
                  {!order.extraInspection && !order.repackaging && !order.extraPhotos && (
                    <span className="text-sm text-gray-400">없음</span>
                  )}
                </div>
              </div>

              {/* 카드 결제 (결제 대기 상태) */}
              {order.status === OrderStatus.PAYMENT_PENDING && order.totalAmount && (
                <div className="mt-4 pt-4 border-t border-gray-100">
                  <PaymentButton
                    orderId={order.id}
                    orderNumber={order.orderNumber}
                    amount={order.totalAmount}
                    customerName={order.user?.name ?? undefined}
                    customerEmail={order.user?.email ?? undefined}
                    customerPhone={order.user?.phone ?? undefined}
                    onSuccess={() => mutate()}
                  />
                </div>
              )}

              {/* 입금 안내 (결제 대기 상태) */}
              {order.status === OrderStatus.PAYMENT_PENDING && order.totalAmount && bankInfo?.bankName && (
                <div className="mt-4 pt-4 border-t border-gray-100">
                  <div className="bg-blue-50 border border-blue-200 rounded-lg p-4">
                    <div className="flex items-center gap-2 mb-3">
                      <Banknote className="w-5 h-5 text-blue-600" />
                      <p className="font-semibold text-blue-900">입금 안내</p>
                    </div>
                    <p className="text-sm text-blue-700 mb-3">
                      아래 계좌로 입금해 주세요. 입금 확인 후 자동으로 처리됩니다.
                    </p>
                    <div className="space-y-2 text-sm">
                      <div className="flex justify-between">
                        <span className="text-blue-600">은행</span>
                        <span className="font-medium text-blue-900">{bankInfo.bankName}</span>
                      </div>
                      <div className="flex justify-between">
                        <span className="text-blue-600">계좌번호</span>
                        <span className="font-medium text-blue-900">{bankInfo.accountNumber}</span>
                      </div>
                      <div className="flex justify-between">
                        <span className="text-blue-600">예금주</span>
                        <span className="font-medium text-blue-900">{bankInfo.accountHolder}</span>
                      </div>
                      <div className="flex justify-between pt-2 border-t border-blue-200">
                        <span className="text-blue-600 font-medium">입금액</span>
                        <span className="font-bold text-blue-900">
                          {formatCurrency(order.totalAmount)}
                        </span>
                      </div>
                    </div>
                    {/* Payment notification button */}
                    <div className="mt-4">
                      {notifyError && (
                        <p className="text-xs text-red-600 text-center mb-2">{notifyError}</p>
                      )}
                      {notifySent ? (
                        <button
                          disabled
                          className="w-full flex items-center justify-center gap-2 px-4 py-2.5 rounded-lg bg-green-100 text-green-700 text-sm font-medium cursor-not-allowed"
                        >
                          <CheckCircle className="w-4 h-4" />
                          알림 전송 완료
                        </button>
                      ) : (
                        <button
                          onClick={handleNotifyPayment}
                          disabled={notifySending}
                          className="w-full flex items-center justify-center gap-2 px-4 py-2.5 rounded-lg bg-blue-600 hover:bg-blue-700 text-white text-sm font-medium transition-colors disabled:opacity-50"
                        >
                          {notifySending ? (
                            <Loader2 className="w-4 h-4 animate-spin" />
                          ) : (
                            <Send className="w-4 h-4" />
                          )}
                          입금 완료 알림 보내기
                        </button>
                      )}
                      <p className="text-xs text-blue-500 text-center mt-2">
                        입금 후 버튼을 눌러주시면 빠른 처리가 가능합니다
                      </p>
                    </div>
                  </div>
                </div>
              )}
            </CardBody>
          </Card>

          {/* 고객 메모 */}
          {order.customerNote && (
            <Card>
              <CardBody>
                <h2 className="text-sm font-semibold text-gray-700 mb-2">요청사항</h2>
                <p className="text-sm text-gray-600">{order.customerNote}</p>
              </CardBody>
            </Card>
          )}
        </div>
      </div>
    </div>
  );
}
