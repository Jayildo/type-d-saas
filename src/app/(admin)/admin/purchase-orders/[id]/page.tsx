"use client";

import { useState, useEffect, use } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import {
  ArrowLeft,
  ExternalLink,
  Clock,
  CreditCard,
  ShoppingCart,
  Truck,
  Package,
  CheckCircle,
  XCircle,
  Edit,
} from "lucide-react";
import {
  Button,
  Card,
  CardHeader,
  CardTitle,
  CardBody,
  Alert,
  useToast,
} from "@/components/ui";
import { ConfirmDialog } from "@/components/ui/ConfirmDialog";
import {
  PriceModal,
  TrackingModal,
  PaymentModal,
} from "@/components/purchase-orders";
import { formatDate, formatCurrency, cn } from "@/lib/utils";

// 구매대행 상태 정의
const PURCHASE_STATUS = {
  REQUESTED: { label: "구매 신청", color: "bg-gray-100 text-gray-700", icon: Clock },
  ACCEPTED: { label: "구매 접수", color: "bg-blue-100 text-blue-700", icon: CheckCircle },
  PAYMENT_WAITING: { label: "결제 대기", color: "bg-yellow-100 text-yellow-700", icon: CreditCard },
  PAYMENT_COMPLETED: { label: "결제 완료", color: "bg-green-100 text-green-700", icon: CreditCard },
  PURCHASING: { label: "구매 진행", color: "bg-indigo-100 text-indigo-700", icon: ShoppingCart },
  CN_SHIPPING: { label: "중국 내 배송", color: "bg-purple-100 text-purple-700", icon: Truck },
  ARRIVED_WAREHOUSE: { label: "입고 대기", color: "bg-teal-100 text-teal-700", icon: Package },
  COMPLETED: { label: "구매 완료", color: "bg-emerald-100 text-emerald-800", icon: CheckCircle },
  CANCELLED: { label: "취소", color: "bg-red-100 text-red-700", icon: XCircle },
};

type PurchaseStatusKey = keyof typeof PURCHASE_STATUS;

interface PurchaseOrderItem {
  id: string;
  productId: string | null;
  productUrl: string;
  productName: string;
  productOptions: string | null;
  category: string;
  quantity: number;
  unitPriceCNY: number | null;
  receivedQuantity: number | null;
  note: string | null;
}

interface PurchaseOrderDetail {
  id: string;
  purchaseOrderNumber: string;
  status: PurchaseStatusKey;
  user: {
    id: string;
    name: string;
    email: string;
    phone: string | null;
  };
  items: PurchaseOrderItem[];
  totalProductCostCNY: number | null;
  domesticShippingCNY: number | null;
  purchaseFeeKRW: number | null;
  exchangeRate: number | null;
  totalAmountKRW: number | null;
  cnTrackingNumber: string | null;
  cnCarrier: string | null;
  destinationWarehouse: {
    id: string;
    name: string;
    code: string;
    location: string;
  } | null;
  customerNote: string | null;
  internalNote: string | null;
  payment: {
    id: string;
    method: string;
    status: string;
    amount: number;
    depositorName: string | null;
    depositedAt: string | null;
  } | null;
  statusHistory?: {
    id: string;
    fromStatus: string | null;
    toStatus: string;
    note: string | null;
    createdAt: string;
  }[];
  createdAt: string;
  acceptedAt: string | null;
  pricedAt: string | null;
  paidAt: string | null;
  purchasedAt: string | null;
  cnShippedAt: string | null;
  arrivedAt: string | null;
}

export default function AdminPurchaseOrderDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = use(params);
  const router = useRouter();
  const toast = useToast();

  const [order, setOrder] = useState<PurchaseOrderDetail | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [isProcessing, setIsProcessing] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // 모달 상태
  const [isPriceModalOpen, setIsPriceModalOpen] = useState(false);
  const [isPaymentModalOpen, setIsPaymentModalOpen] = useState(false);
  const [isTrackingModalOpen, setIsTrackingModalOpen] = useState(false);

  // 가격 설정 폼
  const [itemPrices, setItemPrices] = useState<Record<string, string>>({});
  const [domesticShippingCNY, setDomesticShippingCNY] = useState("0");
  const [purchaseFeeKRW, setPurchaseFeeKRW] = useState("5000");
  const [exchangeRate, setExchangeRate] = useState("195");

  // 입금 확인 폼
  const [depositorName, setDepositorName] = useState("");

  // 트래킹 폼
  const [cnTrackingNumber, setCnTrackingNumber] = useState("");
  const [cnCarrier, setCnCarrier] = useState("");

  // 확인 다이얼로그
  const [confirmAccept, setConfirmAccept] = useState(false);
  const [confirmStartPurchasing, setConfirmStartPurchasing] = useState(false);
  const [confirmCancel, setConfirmCancel] = useState(false);

  useEffect(() => {
    const loadOrder = async () => {
      setIsLoading(true);
      try {
        const response = await fetch(`/api/purchase-orders/${id}`);
        const result = await response.json();

        if (result.success) {
          setOrder(result.data);
          // 초기 아이템 가격 설정
          const prices: Record<string, string> = {};
          result.data.items.forEach((item: PurchaseOrderItem) => {
            prices[item.id] = item.unitPriceCNY != null ? String(item.unitPriceCNY) : "0";
          });
          setItemPrices(prices);
          // 기존 저장된 가격 정보 로드
          if (result.data.domesticShippingCNY != null) setDomesticShippingCNY(String(result.data.domesticShippingCNY));
          if (result.data.purchaseFeeKRW != null) setPurchaseFeeKRW(String(result.data.purchaseFeeKRW));
          if (result.data.exchangeRate != null) setExchangeRate(String(result.data.exchangeRate));
        }
      } catch {
        console.error("Failed to load order");
        setError("주문을 불러올 수 없습니다.");
      } finally {
        setIsLoading(false);
      }
    };

    loadOrder();
  }, [id]);

  // API 호출 함수들
  const handleAccept = async () => {
    setIsProcessing(true);
    setError(null);
    try {
      const response = await fetch(`/api/purchase-orders/${id}/accept`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({}),
      });
      const result = await response.json();
      if (result.success) {
        setOrder((prev) => prev ? { ...prev, status: "ACCEPTED" } : null);
        router.refresh();
      } else {
        setError(result.error.message);
      }
    } catch {
      setError("처리 중 오류가 발생했습니다.");
    } finally {
      setIsProcessing(false);
    }
  };

  const handleSetPrice = async () => {
    setIsProcessing(true);
    setError(null);
    try {
      const items = Object.entries(itemPrices).map(([itemId, unitPriceCNY]) => ({
        itemId,
        unitPriceCNY: parseFloat(unitPriceCNY) || 0,
      }));

      const response = await fetch(`/api/purchase-orders/${id}/set-price`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          items,
          totalProductCostCNY: calculateTotalProductCost(),
          domesticShippingCNY: parseFloat(domesticShippingCNY) || 0,
          purchaseFeeKRW: parseFloat(purchaseFeeKRW) || 0,
          exchangeRate: parseFloat(exchangeRate) || 0,
        }),
      });
      const result = await response.json();
      if (result.success) {
        setOrder((prev) =>
          prev
            ? {
                ...prev,
                status: "PAYMENT_WAITING",
                totalProductCostCNY: result.data.totalProductCostCNY,
                domesticShippingCNY: result.data.domesticShippingCNY,
                purchaseFeeKRW: result.data.purchaseFeeKRW,
                exchangeRate: result.data.exchangeRate,
                totalAmountKRW: result.data.totalAmountKRW,
              }
            : null
        );
        setIsPriceModalOpen(false);
      } else {
        setError(result.error.message);
      }
    } catch {
      setError("처리 중 오류가 발생했습니다.");
    } finally {
      setIsProcessing(false);
    }
  };

  const handleConfirmPayment = async () => {
    if (!depositorName.trim()) {
      toast.warning("입금자명을 입력해주세요.");
      return;
    }
    setIsProcessing(true);
    setError(null);
    try {
      const response = await fetch(`/api/purchase-orders/${id}/confirm-payment`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ depositorName }),
      });
      const result = await response.json();
      if (result.success) {
        setOrder((prev) => (prev ? { ...prev, status: "PAYMENT_COMPLETED" } : null));
        setIsPaymentModalOpen(false);
      } else {
        setError(result.error.message);
      }
    } catch {
      setError("처리 중 오류가 발생했습니다.");
    } finally {
      setIsProcessing(false);
    }
  };

  const handleStartPurchasing = async () => {
    setIsProcessing(true);
    setError(null);
    try {
      const response = await fetch(`/api/purchase-orders/${id}/start-purchasing`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({}),
      });
      const result = await response.json();
      if (result.success) {
        setOrder((prev) => (prev ? { ...prev, status: "PURCHASING" } : null));
      } else {
        setError(result.error.message);
      }
    } catch {
      setError("처리 중 오류가 발생했습니다.");
    } finally {
      setIsProcessing(false);
    }
  };

  const handleSetTracking = async () => {
    if (!cnTrackingNumber.trim()) {
      toast.warning("트래킹번호를 입력해주세요.");
      return;
    }
    setIsProcessing(true);
    setError(null);
    try {
      const response = await fetch(`/api/purchase-orders/${id}/set-tracking`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ cnTrackingNumber, cnCarrier }),
      });
      const result = await response.json();
      if (result.success) {
        setOrder((prev) =>
          prev
            ? {
                ...prev,
                status: "CN_SHIPPING",
                cnTrackingNumber: result.data.cnTrackingNumber,
                cnCarrier: result.data.cnCarrier,
              }
            : null
        );
        setIsTrackingModalOpen(false);
      } else {
        setError(result.error.message);
      }
    } catch {
      setError("처리 중 오류가 발생했습니다.");
    } finally {
      setIsProcessing(false);
    }
  };

  const handleCancel = async () => {
    setIsProcessing(true);
    setError(null);
    try {
      const response = await fetch(`/api/purchase-orders/${id}`, {
        method: "DELETE",
      });
      const result = await response.json();
      if (result.success) {
        setOrder((prev) => (prev ? { ...prev, status: "CANCELLED" } : null));
      } else {
        setError(result.error.message);
      }
    } catch {
      setError("처리 중 오류가 발생했습니다.");
    } finally {
      setIsProcessing(false);
    }
  };

  // 가격 계산
  const calculateTotalProductCost = () => {
    if (!order) return 0;
    return order.items.reduce((sum, item) => {
      return sum + (parseFloat(itemPrices[item.id]) || 0) * item.quantity;
    }, 0);
  };

  if (isLoading) {
    return (
      <div className="max-w-6xl mx-auto">
        <div className="animate-pulse space-y-4">
          <div className="h-8 bg-gray-200 rounded w-1/3" />
          <div className="h-64 bg-gray-200 rounded" />
        </div>
      </div>
    );
  }

  if (!order) {
    return (
      <div className="max-w-6xl mx-auto">
        <Alert variant="error">주문을 찾을 수 없습니다.</Alert>
      </div>
    );
  }

  const statusConfig = PURCHASE_STATUS[order.status];
  const StatusIcon = statusConfig.icon;

  // 상태별 액션 버튼
  const getActionButtons = () => {
    switch (order.status) {
      case "REQUESTED":
        return (
          <>
            <Button onClick={() => setConfirmAccept(true)} isLoading={isProcessing}>
              <CheckCircle className="w-4 h-4 mr-2" />
              구매 접수
            </Button>
            <Button variant="danger" onClick={() => setConfirmCancel(true)} isLoading={isProcessing}>
              취소
            </Button>
          </>
        );
      case "ACCEPTED":
        return (
          <>
            <Button onClick={() => setIsPriceModalOpen(true)}>
              <Edit className="w-4 h-4 mr-2" />
              가격 설정
            </Button>
            <Button variant="danger" onClick={() => setConfirmCancel(true)} isLoading={isProcessing}>
              취소
            </Button>
          </>
        );
      case "PAYMENT_WAITING":
        return (
          <>
            <Button onClick={() => setIsPaymentModalOpen(true)}>
              <CreditCard className="w-4 h-4 mr-2" />
              입금 확인
            </Button>
            <Button variant="secondary" onClick={() => setIsPriceModalOpen(true)}>
              가격 수정
            </Button>
            <Button variant="danger" onClick={() => setConfirmCancel(true)} isLoading={isProcessing}>
              취소
            </Button>
          </>
        );
      case "PAYMENT_COMPLETED":
        return (
          <Button onClick={() => setConfirmStartPurchasing(true)} isLoading={isProcessing}>
            <ShoppingCart className="w-4 h-4 mr-2" />
            구매 시작
          </Button>
        );
      case "PURCHASING":
        return (
          <Button onClick={() => setIsTrackingModalOpen(true)}>
            <Truck className="w-4 h-4 mr-2" />
            트래킹 입력
          </Button>
        );
      default:
        return null;
    }
  };

  return (
    <div className="max-w-6xl mx-auto pb-8">
      {/* 헤더 */}
      <div className="flex items-center gap-4 mb-6">
        <Link href="/admin/purchase-orders">
          <Button variant="ghost" size="sm">
            <ArrowLeft className="w-4 h-4" />
          </Button>
        </Link>
        <div className="flex-1">
          <h1 className="text-2xl font-bold text-gray-900">{order.purchaseOrderNumber}</h1>
          <p className="text-sm text-gray-500">신청일: {formatDate(order.createdAt, "long")}</p>
        </div>
        <span
          className={cn(
            "inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full text-sm font-medium",
            statusConfig.color
          )}
        >
          <StatusIcon className="w-4 h-4" />
          {statusConfig.label}
        </span>
      </div>

      {error && (
        <Alert variant="error" className="mb-6">
          {error}
        </Alert>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* 왼쪽: 주문 정보 */}
        <div className="lg:col-span-2 space-y-6">
          {/* 고객 정보 */}
          <Card>
            <CardHeader>
              <CardTitle>고객 정보</CardTitle>
            </CardHeader>
            <CardBody>
              <div className="grid grid-cols-2 gap-4 text-sm">
                <div>
                  <p className="text-gray-500">이름</p>
                  <p className="font-medium">{order.user.name}</p>
                </div>
                <div>
                  <p className="text-gray-500">이메일</p>
                  <p className="font-medium">{order.user.email}</p>
                </div>
                <div>
                  <p className="text-gray-500">연락처</p>
                  <p className="font-medium">{order.user.phone || "-"}</p>
                </div>
                <div>
                  <p className="text-gray-500">도착 창고</p>
                  <p className="font-medium">{order.destinationWarehouse?.name || "-"}</p>
                </div>
              </div>
            </CardBody>
          </Card>

          {/* 상품 목록 */}
          <Card>
            <CardHeader>
              <CardTitle>구매 상품 ({order.items.length}종)</CardTitle>
            </CardHeader>
            <CardBody>
              <div className="space-y-4">
                {order.items.map((item, index) => (
                  <div
                    key={item.id}
                    className={cn(
                      "pb-4",
                      index < order.items.length - 1 && "border-b border-gray-200"
                    )}
                  >
                    <div className="flex justify-between items-start">
                      <div className="flex-1">
                        <div className="flex items-center gap-2">
                          <span className="font-semibold text-gray-900">{item.productName}</span>
                          <a
                            href={item.productUrl}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="text-blue-500 hover:text-blue-700"
                          >
                            <ExternalLink className="w-4 h-4" />
                          </a>
                        </div>
                        {item.productOptions && (
                          <p className="text-sm text-gray-500 mt-1">옵션: {item.productOptions}</p>
                        )}
                        <p className="text-sm text-gray-500">카테고리: {item.category}</p>
                        {item.note && (
                          <p className="text-xs text-gray-500 bg-gray-50 p-2 rounded mt-2">
                            비고: {item.note}
                          </p>
                        )}
                      </div>
                      <div className="text-right ml-4">
                        <p className="text-sm text-gray-500">수량: {item.quantity}개</p>
                        {item.unitPriceCNY && (
                          <p className="font-medium">
                            {formatCurrency(item.unitPriceCNY, "CNY")} / 개
                          </p>
                        )}
                        {item.receivedQuantity !== null && (
                          <p className="text-xs text-green-600">입고: {item.receivedQuantity}개</p>
                        )}
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            </CardBody>
          </Card>

          {/* 고객 요청사항 */}
          {order.customerNote && (
            <Card>
              <CardHeader>
                <CardTitle>고객 요청사항</CardTitle>
              </CardHeader>
              <CardBody>
                <p className="text-sm text-gray-600">{order.customerNote}</p>
              </CardBody>
            </Card>
          )}

          {/* 상태 이력 */}
          <Card>
            <CardHeader>
              <CardTitle>진행 이력</CardTitle>
            </CardHeader>
            <CardBody>
              {order.statusHistory && order.statusHistory.length > 0 ? (
                <div className="space-y-3">
                  {order.statusHistory.map((history, index) => (
                    <div
                      key={history.id}
                      className={cn(
                        "flex gap-3 text-sm",
                        index < order.statusHistory!.length - 1 && "pb-3 border-b border-gray-100"
                      )}
                    >
                      <div className="w-2 h-2 bg-blue-500 rounded-full mt-1.5 flex-shrink-0" />
                      <div className="flex-1">
                        <div className="flex items-center justify-between">
                          <span className="font-medium">
                            {PURCHASE_STATUS[history.toStatus as PurchaseStatusKey]?.label ||
                              history.toStatus}
                          </span>
                          <span className="text-xs text-gray-500">
                            {formatDate(history.createdAt, "long")}
                          </span>
                        </div>
                        {history.note && (
                          <p className="text-gray-500 text-xs mt-0.5">{history.note}</p>
                        )}
                      </div>
                    </div>
                  ))}
                </div>
              ) : (
                <p className="text-sm text-gray-500 text-center py-4">진행 이력이 없습니다.</p>
              )}
            </CardBody>
          </Card>
        </div>

        {/* 오른쪽: 비용 및 액션 */}
        <div className="space-y-6">
          {/* 비용 정보 */}
          <Card>
            <CardHeader>
              <CardTitle>비용 정보</CardTitle>
            </CardHeader>
            <CardBody>
              {order.totalProductCostCNY ? (
                <div className="space-y-3 text-sm">
                  <div className="flex justify-between">
                    <span className="text-gray-600">상품 총액</span>
                    <span>{formatCurrency(order.totalProductCostCNY, "CNY")}</span>
                  </div>
                  {order.domesticShippingCNY !== null && (
                    <div className="flex justify-between">
                      <span className="text-gray-600">중국 내 배송비</span>
                      <span>{formatCurrency(order.domesticShippingCNY, "CNY")}</span>
                    </div>
                  )}
                  {order.exchangeRate && (
                    <div className="flex justify-between text-xs text-gray-500">
                      <span>적용 환율</span>
                      <span>1 CNY = {order.exchangeRate} KRW</span>
                    </div>
                  )}
                  <div className="border-t pt-3 flex justify-between">
                    <span className="text-gray-600">원화 환산</span>
                    <span>
                      {order.exchangeRate
                        ? formatCurrency(
                            (order.totalProductCostCNY + (order.domesticShippingCNY || 0)) *
                              order.exchangeRate
                          )
                        : "-"}
                    </span>
                  </div>
                  {order.purchaseFeeKRW !== null && (
                    <div className="flex justify-between">
                      <span className="text-gray-600">구매대행 수수료</span>
                      <span>{formatCurrency(order.purchaseFeeKRW)}</span>
                    </div>
                  )}
                  <div className="border-t pt-3 flex justify-between font-semibold text-base">
                    <span>총 결제 금액</span>
                    <span className="text-blue-600">
                      {order.totalAmountKRW ? formatCurrency(order.totalAmountKRW) : "-"}
                    </span>
                  </div>
                </div>
              ) : (
                <p className="text-sm text-gray-500 text-center py-4">
                  가격이 설정되지 않았습니다.
                </p>
              )}
            </CardBody>
          </Card>

          {/* 배송 정보 */}
          {order.cnTrackingNumber && (
            <Card>
              <CardHeader>
                <CardTitle>중국 내 배송</CardTitle>
              </CardHeader>
              <CardBody>
                <div className="space-y-2 text-sm">
                  <div className="flex justify-between">
                    <span className="text-gray-600">배송사</span>
                    <span>{order.cnCarrier || "-"}</span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-gray-600">트래킹번호</span>
                    <span className="font-mono">{order.cnTrackingNumber}</span>
                  </div>
                </div>
              </CardBody>
            </Card>
          )}

          {/* 액션 버튼 */}
          <Card>
            <CardHeader>
              <CardTitle>관리 액션</CardTitle>
            </CardHeader>
            <CardBody>
              <div className="flex flex-col gap-2">{getActionButtons()}</div>
            </CardBody>
          </Card>
        </div>
      </div>

      {/* 가격 설정 모달 */}
      <PriceModal
        isOpen={isPriceModalOpen}
        onClose={() => setIsPriceModalOpen(false)}
        onSubmit={handleSetPrice}
        isProcessing={isProcessing}
        orderItems={order.items.map((item) => ({ id: item.id, productName: item.productName, quantity: item.quantity }))}
        items={order.items.map((item) => ({ itemId: item.id, unitPriceCNY: itemPrices[item.id] || "" }))}
        onItemChange={(itemId, value) => setItemPrices((prev) => ({ ...prev, [itemId]: value }))}
        domesticShippingCNY={domesticShippingCNY}
        onDomesticShippingChange={setDomesticShippingCNY}
        purchaseFeeKRW={purchaseFeeKRW}
        onPurchaseFeeChange={setPurchaseFeeKRW}
        exchangeRate={exchangeRate}
        onExchangeRateChange={setExchangeRate}
      />

      {/* 입금 확인 모달 */}
      <PaymentModal
        isOpen={isPaymentModalOpen}
        onClose={() => setIsPaymentModalOpen(false)}
        onSubmit={handleConfirmPayment}
        isProcessing={isProcessing}
        totalAmountKRW={order.totalAmountKRW}
        depositorName={depositorName}
        onDepositorNameChange={setDepositorName}
      />

      {/* 트래킹 입력 모달 */}
      <TrackingModal
        isOpen={isTrackingModalOpen}
        onClose={() => setIsTrackingModalOpen(false)}
        onSubmit={handleSetTracking}
        isProcessing={isProcessing}
        cnCarrier={cnCarrier}
        onCarrierChange={setCnCarrier}
        cnTrackingNumber={cnTrackingNumber}
        onTrackingNumberChange={setCnTrackingNumber}
      />

      <ConfirmDialog
        isOpen={confirmAccept}
        onClose={() => setConfirmAccept(false)}
        onConfirm={handleAccept}
        title="구매 접수"
        message="구매를 접수하시겠습니까?"
        confirmText="접수"
        variant="info"
      />
      <ConfirmDialog
        isOpen={confirmStartPurchasing}
        onClose={() => setConfirmStartPurchasing(false)}
        onConfirm={handleStartPurchasing}
        title="구매 시작"
        message="구매를 시작하시겠습니까?"
        confirmText="시작"
        variant="info"
      />
      <ConfirmDialog
        isOpen={confirmCancel}
        onClose={() => setConfirmCancel(false)}
        onConfirm={handleCancel}
        title="구매대행 취소"
        message="구매대행을 취소하시겠습니까?"
        confirmText="취소 확인"
        variant="danger"
      />
    </div>
  );
}
