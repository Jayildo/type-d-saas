"use client";

import { useState } from "react";
import { useParams, useRouter } from "next/navigation";
import Link from "next/link";
import useSWR from "swr";
import {
  ArrowLeft,
  Truck,
  DollarSign,
  Package,
  CheckCircle,
  RefreshCw,
  AlertCircle,
  ExternalLink,
  Pencil,
} from "lucide-react";
import {
  Button,
  Card,
  CardHeader,
  CardTitle,
  CardBody,
  Alert,
  Badge,
} from "@/components/ui";
import { ConfirmDialog } from "@/components/ui/ConfirmDialog";
import {
  PriceModal,
  TrackingModal,
  ArriveModal,
} from "@/components/purchase-orders";
import { fetcher } from "@/lib/fetcher";
import { formatDate, formatCurrency, cn } from "@/lib/utils";
import {
  PurchaseStatus,
  PURCHASE_STATUS_LABELS,
  PURCHASE_STATUS_COLORS,
} from "@/types";
import { useToast } from "@/components/ui/Toast";

interface PurchaseOrderDetail {
  id: string;
  purchaseOrderNumber: string;
  status: PurchaseStatus;
  user: { id: string; name: string; email: string; phone: string | null };
  items: Array<{
    id: string;
    productUrl: string;
    productName: string;
    productOptions: string | null;
    category: string;
    quantity: number;
    unitPriceCNY: number | null;
    receivedQuantity: number | null;
    note: string | null;
  }>;
  totalProductCostCNY: number | null;
  domesticShippingCNY: number | null;
  purchaseFeeKRW: number | null;
  exchangeRate: number | null;
  totalAmountKRW: number | null;
  cnTrackingNumber: string | null;
  cnCarrier: string | null;
  destinationWarehouse: { id: string; name: string; code: string; location: string } | null;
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
  createdAt: string;
  acceptedAt: string | null;
  pricedAt: string | null;
  paidAt: string | null;
  purchasedAt: string | null;
  cnShippedAt: string | null;
  arrivedAt: string | null;
  linkedOrderId: string | null;
}

export default function PurchaseOrderDetailPage() {
  const params = useParams();
  const router = useRouter();
  const id = params.id as string;
  const toast = useToast();

  const { data, error, isLoading, mutate } = useSWR(
    `/api/purchase-orders/${id}`,
    fetcher
  );

  const order: PurchaseOrderDetail | null = data?.data || null;

  const [isProcessing, setIsProcessing] = useState(false);

  // 확인 다이얼로그
  const [confirmAction, setConfirmAction] = useState<{ action: string; message: string } | null>(null);
  const [confirmComplete, setConfirmComplete] = useState(false);

  // 가격 설정 모달
  const [showPriceModal, setShowPriceModal] = useState(false);
  const [itemPrices, setItemPrices] = useState<Record<string, string>>({});
  const [domesticShippingCNY, setDomesticShippingCNY] = useState("");
  const [purchaseFeeKRW, setPurchaseFeeKRW] = useState("");
  const [exchangeRate, setExchangeRate] = useState("");

  // 입고 모달
  const [showArriveModal, setShowArriveModal] = useState(false);
  const [selectedWarehouseId, setSelectedWarehouseId] = useState("");

  // 운송장 모달
  const [showTrackingModal, setShowTrackingModal] = useState(false);
  const [cnCarrier, setCnCarrier] = useState("");
  const [cnTrackingNumber, setCnTrackingNumber] = useState("");

  // 창고 목록
  const { data: warehousesData } = useSWR("/api/warehouses", fetcher);

  const handleAction = async (action: string, body?: Record<string, unknown>) => {
    if (!order) return;

    setIsProcessing(true);
    try {
      const res = await fetch(`/api/purchase-orders/${id}/${action}`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: body ? JSON.stringify(body) : undefined,
      });

      const result = await res.json();
      if (!result.success) {
        throw new Error(result.error?.message || "처리에 실패했습니다.");
      }

      toast.success("처리 완료");
      mutate();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "오류가 발생했습니다.");
    } finally {
      setIsProcessing(false);
    }
  };

  const handleSetPrice = async () => {
    if (!order) return;

    const rate = parseFloat(exchangeRate);
    if (!rate || rate <= 0) {
      toast.warning("환율을 입력해주세요.");
      return;
    }

    const items = order.items.map((item) => ({
      itemId: item.id,
      unitPriceCNY: parseFloat(itemPrices[item.id] || "0") || 0,
    }));

    if (items.some((i) => i.unitPriceCNY <= 0)) {
      toast.warning("모든 상품의 단가를 입력해주세요.");
      return;
    }

    setIsProcessing(true);
    try {
      const res = await fetch(`/api/purchase-orders/${id}/set-price`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          items,
          domesticShippingCNY: parseFloat(domesticShippingCNY) || 0,
          purchaseFeeKRW: parseFloat(purchaseFeeKRW) || 0,
          exchangeRate: rate,
        }),
      });

      const result = await res.json();
      if (!result.success) {
        throw new Error(result.error?.message || "가격 설정에 실패했습니다.");
      }

      toast.success("가격 설정 완료");
      setShowPriceModal(false);
      mutate();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "오류가 발생했습니다.");
    } finally {
      setIsProcessing(false);
    }
  };

  const handleSetTracking = async () => {
    if (!cnCarrier || !cnTrackingNumber) {
      toast.warning("택배사와 운송장 번호를 입력해주세요.");
      return;
    }

    setIsProcessing(true);
    try {
      const res = await fetch(`/api/purchase-orders/${id}/set-tracking`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          cnCarrier,
          cnTrackingNumber,
        }),
      });

      const result = await res.json();
      if (!result.success) {
        throw new Error(result.error?.message || "운송장 등록에 실패했습니다.");
      }

      toast.success("운송장 등록 완료");
      setShowTrackingModal(false);
      mutate();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "오류가 발생했습니다.");
    } finally {
      setIsProcessing(false);
    }
  };

  const handleCompleteOrder = async () => {
    setIsProcessing(true);
    try {
      const res = await fetch(`/api/purchase-orders/${id}/complete`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
      });
      const result = await res.json();
      if (!result.success) {
        throw new Error(result.error?.message || "처리에 실패했습니다.");
      }
      toast.success("구매 완료 처리되었습니다.");
      mutate();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "오류가 발생했습니다.");
    } finally {
      setIsProcessing(false);
    }
  };

  const openArriveModal = () => {
    // Auto-select destination warehouse if available
    setSelectedWarehouseId(order?.destinationWarehouse?.id || "");
    setShowArriveModal(true);
  };

  const handleArrive = async () => {
    if (!selectedWarehouseId) {
      toast.warning("창고를 선택해주세요.");
      return;
    }

    setShowArriveModal(false);
    await handleAction("arrive", { warehouseId: selectedWarehouseId });
  };

  const openPriceModal = () => {
    if (!order) return;
    const prices: Record<string, string> = {};
    order.items.forEach((item) => {
      prices[item.id] = item.unitPriceCNY ? String(item.unitPriceCNY) : "";
    });
    setItemPrices(prices);
    setDomesticShippingCNY(order.domesticShippingCNY ? String(order.domesticShippingCNY) : "");
    setPurchaseFeeKRW(order.purchaseFeeKRW ? String(order.purchaseFeeKRW) : "");
    setExchangeRate(order.exchangeRate ? String(order.exchangeRate) : "");
    setShowPriceModal(true);
  };

  if (isLoading) {
    return (
      <div className="flex items-center justify-center h-64">
        <RefreshCw className="w-8 h-8 animate-spin text-gray-400" />
      </div>
    );
  }

  if (error || !order) {
    return (
      <div className="space-y-4">
        <Alert variant="error">
          <AlertCircle className="w-4 h-4" />
          <span>주문을 불러올 수 없습니다.</span>
        </Alert>
        <Button variant="ghost" onClick={() => router.push("/warehouse/purchase-orders")}>
          <ArrowLeft className="w-4 h-4 mr-2" />
          목록으로
        </Button>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* 헤더 */}
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-4">
          <Link
            href="/warehouse/purchase-orders"
            className="p-2 hover:bg-gray-100 dark:hover:bg-gray-800 rounded-lg transition-colors"
          >
            <ArrowLeft className="w-5 h-5 text-gray-600 dark:text-gray-400" />
          </Link>
          <div>
            <h1 className="text-2xl font-bold text-gray-900 dark:text-white">
              {order.purchaseOrderNumber}
            </h1>
            <span className={cn(
              "text-xs px-2 py-1 rounded-full font-medium mt-1 inline-block",
              PURCHASE_STATUS_COLORS[order.status] || "bg-gray-100 text-gray-800"
            )}>
              {PURCHASE_STATUS_LABELS[order.status] || order.status}
            </span>
          </div>
        </div>

        {/* 액션 버튼 */}
        <div className="flex gap-2">
          {order.status === "REQUESTED" && (
            <Button onClick={() => setConfirmAction({ action: "accept", message: "이 주문을 수락하시겠습니까?" })} isLoading={isProcessing}>
              <CheckCircle className="w-4 h-4 mr-2" />
              수락
            </Button>
          )}
          {order.status === "ACCEPTED" && (
            <Button onClick={openPriceModal} isLoading={isProcessing}>
              <DollarSign className="w-4 h-4 mr-2" />
              가격 설정
            </Button>
          )}
          {order.status === "PAYMENT_COMPLETED" && (
            <Button onClick={() => setConfirmAction({ action: "start-purchasing", message: "구매를 시작하시겠습니까?" })} isLoading={isProcessing}>
              <Package className="w-4 h-4 mr-2" />
              구매 시작
            </Button>
          )}
          {order.status === "PURCHASING" && (
            <Button onClick={() => { setCnCarrier(""); setCnTrackingNumber(""); setShowTrackingModal(true); }} isLoading={isProcessing}>
              <Truck className="w-4 h-4 mr-2" />
              운송장 입력
            </Button>
          )}
          {["PAYMENT_WAITING", "PAYMENT_COMPLETED", "PURCHASING"].includes(order.status) && (
            <Button variant="secondary" onClick={openPriceModal} isLoading={isProcessing}>
              <Pencil className="w-4 h-4 mr-2" />
              가격 수정
            </Button>
          )}
          {order.status === "CN_SHIPPING" && (
            <Button onClick={openArriveModal} isLoading={isProcessing}>
              <CheckCircle className="w-4 h-4 mr-2" />
              입고 완료
            </Button>
          )}
          {order.status === "ARRIVED_WAREHOUSE" && (
            <Button
              onClick={() => setConfirmComplete(true)}
              isLoading={isProcessing}
            >
              <CheckCircle className="w-4 h-4 mr-2" />
              구매 완료 처리
            </Button>
          )}
        </div>
      </div>

      {/* 주문 정보 */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <Card>
          <CardHeader>
            <CardTitle>고객 정보</CardTitle>
          </CardHeader>
          <CardBody>
            <div className="space-y-2 text-sm">
              <div className="flex justify-between">
                <span className="text-gray-500">이름:</span>
                <span className="font-medium text-gray-900 dark:text-white">{order.user.name}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-gray-500">이메일:</span>
                <span className="text-gray-700 dark:text-gray-300">{order.user.email}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-gray-500">전화:</span>
                <span className="text-gray-700 dark:text-gray-300">{order.user.phone || "-"}</span>
              </div>
              {order.customerNote && (
                <div className="mt-3 p-3 bg-yellow-50 dark:bg-yellow-900/20 rounded-lg">
                  <p className="text-xs text-yellow-600 dark:text-yellow-400 font-medium mb-1">고객 요청사항</p>
                  <p className="text-gray-700 dark:text-gray-300">{order.customerNote}</p>
                </div>
              )}
            </div>
          </CardBody>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>주문 정보</CardTitle>
          </CardHeader>
          <CardBody>
            <div className="space-y-2 text-sm">
              <div className="flex justify-between">
                <span className="text-gray-500">신청일:</span>
                <span className="text-gray-700 dark:text-gray-300">{formatDate(order.createdAt)}</span>
              </div>
              {order.destinationWarehouse && (
                <div className="flex justify-between">
                  <span className="text-gray-500">도착 창고:</span>
                  <span className="text-gray-700 dark:text-gray-300">{order.destinationWarehouse.name}</span>
                </div>
              )}
              {order.cnTrackingNumber && (
                <div className="flex justify-between">
                  <span className="text-gray-500">중국 운송장:</span>
                  <span className="text-gray-700 dark:text-gray-300">{order.cnCarrier} - {order.cnTrackingNumber}</span>
                </div>
              )}
              {order.acceptedAt && (
                <div className="flex justify-between">
                  <span className="text-gray-500">접수일:</span>
                  <span className="text-gray-700 dark:text-gray-300">{formatDate(order.acceptedAt)}</span>
                </div>
              )}
              {order.purchasedAt && (
                <div className="flex justify-between">
                  <span className="text-gray-500">구매일:</span>
                  <span className="text-gray-700 dark:text-gray-300">{formatDate(order.purchasedAt)}</span>
                </div>
              )}
              {order.arrivedAt && (
                <div className="flex justify-between">
                  <span className="text-gray-500">입고일:</span>
                  <span className="text-gray-700 dark:text-gray-300">{formatDate(order.arrivedAt)}</span>
                </div>
              )}
            </div>
          </CardBody>
        </Card>
      </div>

      {/* 창고 처리 현황 (구매대행 입고 후) */}
      {order.linkedOrderId && order.status === "ARRIVED_WAREHOUSE" && (
        <Card className="bg-blue-50 dark:bg-blue-900/20 border-blue-200 dark:border-blue-800">
          <CardBody>
            <h4 className="font-medium text-blue-800 dark:text-blue-300 mb-2">창고 처리 현황</h4>
            <p className="text-sm text-blue-700 dark:text-blue-400 mb-2">
              입고/검수를 위한 주문이 자동 생성되었습니다.
            </p>
            <Link
              href={`/warehouse/inbound/${order.linkedOrderId}`}
              className="text-blue-600 hover:text-blue-800 dark:text-blue-400 dark:hover:text-blue-300 underline text-sm font-medium"
            >
              입고/검수 현황 보기
            </Link>
          </CardBody>
        </Card>
      )}

      {/* 상품 목록 */}
      <Card>
        <CardHeader>
          <CardTitle>상품 목록 ({order.items.length})</CardTitle>
        </CardHeader>
        <CardBody className="p-0">
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead className="bg-gray-50 dark:bg-gray-800">
                <tr>
                  <th className="px-4 py-3 text-left font-medium text-gray-600 dark:text-gray-300">상품명</th>
                  <th className="px-4 py-3 text-left font-medium text-gray-600 dark:text-gray-300">옵션</th>
                  <th className="px-4 py-3 text-left font-medium text-gray-600 dark:text-gray-300">카테고리</th>
                  <th className="px-4 py-3 text-center font-medium text-gray-600 dark:text-gray-300">수량</th>
                  <th className="px-4 py-3 text-right font-medium text-gray-600 dark:text-gray-300">단가 (CNY)</th>
                  <th className="px-4 py-3 text-left font-medium text-gray-600 dark:text-gray-300">링크</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-100 dark:divide-gray-700">
                {order.items.map((item) => (
                  <tr key={item.id}>
                    <td className="px-4 py-3 font-medium text-gray-900 dark:text-white">{item.productName}</td>
                    <td className="px-4 py-3 text-gray-600 dark:text-gray-400">{item.productOptions || "-"}</td>
                    <td className="px-4 py-3 text-gray-600 dark:text-gray-400">{item.category}</td>
                    <td className="px-4 py-3 text-center text-gray-700 dark:text-gray-300">{item.quantity}</td>
                    <td className="px-4 py-3 text-right text-gray-700 dark:text-gray-300">
                      {item.unitPriceCNY ? `${item.unitPriceCNY.toFixed(2)}` : "-"}
                    </td>
                    <td className="px-4 py-3">
                      {item.productUrl && (
                        <a href={item.productUrl} target="_blank" rel="noopener noreferrer" className="text-blue-600 hover:text-blue-800">
                          <ExternalLink className="w-4 h-4" />
                        </a>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </CardBody>
      </Card>

      {/* 결제 정보 */}
      {(order.totalAmountKRW || order.payment) && (
        <Card>
          <CardHeader>
            <CardTitle>결제 정보</CardTitle>
          </CardHeader>
          <CardBody>
            <div className="grid grid-cols-2 lg:grid-cols-4 gap-4 text-sm">
              {order.totalProductCostCNY != null && (
                <div>
                  <p className="text-gray-500 mb-1">상품 총액 (CNY)</p>
                  <p className="font-medium text-gray-900 dark:text-white">{formatCurrency(order.totalProductCostCNY, "CNY")}</p>
                </div>
              )}
              {order.domesticShippingCNY != null && (
                <div>
                  <p className="text-gray-500 mb-1">중국배송비 (CNY)</p>
                  <p className="font-medium text-gray-900 dark:text-white">{formatCurrency(order.domesticShippingCNY, "CNY")}</p>
                </div>
              )}
              {order.exchangeRate != null && (
                <div>
                  <p className="text-gray-500 mb-1">적용 환율</p>
                  <p className="font-medium text-gray-900 dark:text-white">{order.exchangeRate}</p>
                </div>
              )}
              {order.purchaseFeeKRW != null && (
                <div>
                  <p className="text-gray-500 mb-1">구매수수료 (KRW)</p>
                  <p className="font-medium text-gray-900 dark:text-white">{formatCurrency(order.purchaseFeeKRW)}</p>
                </div>
              )}
              {order.totalAmountKRW != null && (
                <div className="col-span-2 lg:col-span-4 p-4 bg-blue-50 dark:bg-blue-900/20 rounded-lg text-center">
                  <p className="text-sm text-blue-600 dark:text-blue-400 mb-1">총 결제 금액</p>
                  <p className="text-2xl font-bold text-blue-700 dark:text-blue-300">
                    {formatCurrency(order.totalAmountKRW)}
                  </p>
                </div>
              )}
              {order.payment && (
                <div className="col-span-2 lg:col-span-4 p-3 bg-gray-50 dark:bg-gray-800 rounded-lg">
                  <p className="text-xs text-gray-500 mb-2">결제 상태</p>
                  <div className="flex items-center gap-4 text-sm">
                    <Badge variant={order.payment.status === "COMPLETED" ? "success" : "warning"}>
                      {order.payment.status === "COMPLETED" ? "결제 완료" : order.payment.status}
                    </Badge>
                    {order.payment.depositorName && (
                      <span className="text-gray-600 dark:text-gray-400">입금자: {order.payment.depositorName}</span>
                    )}
                    {order.payment.depositedAt && (
                      <span className="text-gray-600 dark:text-gray-400">입금일: {formatDate(order.payment.depositedAt)}</span>
                    )}
                  </div>
                </div>
              )}
            </div>
          </CardBody>
        </Card>
      )}

      {/* 가격 설정 모달 */}
      <PriceModal
        isOpen={showPriceModal}
        onClose={() => setShowPriceModal(false)}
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

      {/* 운송장 입력 모달 */}
      <TrackingModal
        isOpen={showTrackingModal}
        onClose={() => setShowTrackingModal(false)}
        onSubmit={handleSetTracking}
        isProcessing={isProcessing}
        cnCarrier={cnCarrier}
        onCarrierChange={setCnCarrier}
        cnTrackingNumber={cnTrackingNumber}
        onTrackingNumberChange={setCnTrackingNumber}
      />

      {/* 입고 완료 모달 */}
      <ArriveModal
        isOpen={showArriveModal}
        onClose={() => setShowArriveModal(false)}
        onSubmit={handleArrive}
        isProcessing={isProcessing}
        warehouses={(warehousesData?.data || []).map((wh: { id: string; name: string; code: string; location: string }) => wh)}
        selectedWarehouseId={selectedWarehouseId}
        onWarehouseChange={setSelectedWarehouseId}
      />

      {/* 액션 확인 다이얼로그 */}
      <ConfirmDialog
        isOpen={confirmAction !== null}
        onClose={() => setConfirmAction(null)}
        onConfirm={() => {
          if (confirmAction) handleAction(confirmAction.action);
          setConfirmAction(null);
        }}
        title="확인"
        message={confirmAction?.message ?? ""}
        confirmText="확인"
        variant="info"
      />

      {/* 구매 완료 확인 다이얼로그 */}
      <ConfirmDialog
        isOpen={confirmComplete}
        onClose={() => setConfirmComplete(false)}
        onConfirm={handleCompleteOrder}
        title="구매 완료 처리"
        message="구매 완료 처리하시겠습니까?"
        confirmText="완료 처리"
        variant="info"
      />
    </div>
  );
}
