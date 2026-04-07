"use client";

import { useState, useEffect, use } from "react";
import Link from "next/link";
import useSWR from "swr";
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
  Copy,
  AlertCircle,
  MapPin,
  User,
} from "lucide-react";
import {
  Button,
  Card,
  CardHeader,
  CardTitle,
  CardBody,
  Alert,
  Modal,
  ModalBody,
  ModalFooter,
} from "@/components/ui";
import {
  PriceModal,
  TrackingModal,
  PaymentModal,
  ArriveModal,
} from "@/components/purchase-orders";
import { formatDate, formatCurrency, cn } from "@/lib/utils";
import { useToast } from "@/components/ui/Toast";

// -- Status config --

const PURCHASE_STATUS = {
  REQUESTED: { label: "구매 신청", color: "bg-gray-100 text-gray-700", icon: Clock },
  ACCEPTED: { label: "구매 접수", color: "bg-blue-100 text-blue-700", icon: CheckCircle },
  PAYMENT_WAITING: { label: "결제 대기", color: "bg-yellow-100 text-yellow-700", icon: CreditCard },
  PAYMENT_COMPLETED: { label: "결제 완료", color: "bg-green-100 text-green-700", icon: CreditCard },
  PURCHASING: { label: "구매 진행", color: "bg-indigo-100 text-indigo-700", icon: ShoppingCart },
  CN_SHIPPING: { label: "중국 내 배송", color: "bg-purple-100 text-purple-700", icon: Truck },
  ARRIVED_WAREHOUSE: { label: "입고 완료", color: "bg-teal-100 text-teal-700", icon: Package },
  COMPLETED: { label: "구매 완료", color: "bg-emerald-100 text-emerald-700", icon: CheckCircle },
  CANCELLED: { label: "취소", color: "bg-red-100 text-red-700", icon: XCircle },
} as const;

type PurchaseStatusKey = keyof typeof PURCHASE_STATUS;

const StatusBadge = ({ status }: { status: PurchaseStatusKey }) => {
  const config = PURCHASE_STATUS[status];
  if (!config) return null;
  const Icon = config.icon;
  return (
    <span className={cn("inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-xs font-medium", config.color)}>
      <Icon className="w-3.5 h-3.5" />
      {config.label}
    </span>
  );
};

const STATUS_FLOW: PurchaseStatusKey[] = [
  "REQUESTED",
  "ACCEPTED",
  "PAYMENT_WAITING",
  "PAYMENT_COMPLETED",
  "PURCHASING",
  "CN_SHIPPING",
  "ARRIVED_WAREHOUSE",
  "COMPLETED",
];

// -- Types --

interface PurchaseOrderItem {
  id: string;
  productId: string | null;
  product: { id: string; sku: string; name: string } | null;
  productUrl: string | null;
  productName: string;
  productOptions: string | null;
  category: string | null;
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
    name: string | null;
    email: string;
    phone: string | null;
  };
  items: PurchaseOrderItem[];
  totalProductCostCNY: number | null;
  domesticShippingCNY: number | null;
  purchaseFeeKRW: number | null;
  exchangeRate: number | null;
  totalAmountKRW: number | null;
  includeShipping: boolean;
  shippingMethod: string | null;
  shippingAddress: {
    id: string;
    recipientName: string;
    phone: string;
    postalCode: string;
    address1: string;
    address2: string | null;
  } | null;
  linkedOrderId: string | null;
  cnTrackingNumber: string | null;
  cnCarrier: string | null;
  destinationWarehouse: {
    id: string;
    name: string;
    code: string;
    location: string | null;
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
  createdAt: string;
  acceptedAt: string | null;
  pricedAt: string | null;
  paidAt: string | null;
  purchasedAt: string | null;
  cnShippedAt: string | null;
  arrivedAt: string | null;
}

// -- Component --

export default function PurchaseOrderDetailPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = use(params);
  const { addToast } = useToast();

  const [session, setSession] = useState<{ user: { id: string; role: string } } | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [actionLoading, setActionLoading] = useState(false);

  // Modal states
  const [showCancelModal, setShowCancelModal] = useState(false);
  const [showPriceModal, setShowPriceModal] = useState(false);
  const [showPaymentModal, setShowPaymentModal] = useState(false);
  const [showTrackingModal, setShowTrackingModal] = useState(false);
  const [showArriveModal, setShowArriveModal] = useState(false);

  // Form states
  const [priceForm, setPriceForm] = useState<{
    items: { itemId: string; unitPriceCNY: string }[];
    domesticShippingCNY: string;
    purchaseFeeKRW: string;
    exchangeRate: string;
  }>({ items: [], domesticShippingCNY: "", purchaseFeeKRW: "", exchangeRate: "" });

  const [paymentForm, setPaymentForm] = useState({ depositorName: "" });
  const [trackingForm, setTrackingForm] = useState({ cnTrackingNumber: "", cnCarrier: "" });
  const [arriveForm, setArriveForm] = useState({ warehouseId: "" });
  const [warehouses, setWarehouses] = useState<{ id: string; name: string; code: string; location: string }[]>([]);
  const [bankInfo, setBankInfo] = useState<{ bankName: string; accountNumber: string; accountHolder: string } | null>(null);

  const isAdmin = session?.user?.role === "ADMIN" || session?.user?.role === "WAREHOUSE";

  // Load session
  useEffect(() => {
    fetch("/api/auth/session")
      .then((r) => r.json())
      .then((data) => {
        if (data?.user) setSession(data);
      })
      .catch((err) => console.error("Fetch session error:", err));
  }, []);

  // Load bank info
  useEffect(() => {
    fetch("/api/settings/bank-info")
      .then((r) => r.json())
      .then((data) => {
        if (data?.data) setBankInfo(data.data);
      })
      .catch((err) => console.error("Fetch bank info error:", err));
  }, []);

  // Load order via SWR — terminal states stop polling, active states poll every 30s
  const [currentStatus, setCurrentStatus] = useState<string | null>(null);
  const isTerminal =
    currentStatus !== null &&
    ["DELIVERED", "COMPLETED", "CANCELLED", "REFUNDED"].includes(currentStatus);

  const { data: orderRes, isLoading, mutate: reloadOrder } = useSWR<{
    success: boolean;
    data: PurchaseOrderDetail;
    error?: { message: string };
  }>(`/api/purchase-orders/${id}`, { refreshInterval: isTerminal ? 0 : 60000, revalidateOnFocus: false, dedupingInterval: 10000 });

  const order = orderRes?.success ? orderRes.data : null;

  useEffect(() => {
    if (orderRes?.success && orderRes.data?.status) {
      setCurrentStatus(orderRes.data.status);
    }
    if (orderRes && !orderRes.success) {
      setError(orderRes.error?.message || "주문을 불러올 수 없습니다.");
    }
  }, [orderRes]);

  // -- Action handler --

  const handleAction = async (
    url: string,
    method: string,
    body: Record<string, unknown> | null,
    successMsg: string
  ) => {
    setActionLoading(true);
    setError(null);
    try {
      const res = await fetch(url, {
        method,
        headers: { "Content-Type": "application/json" },
        body: body ? JSON.stringify(body) : JSON.stringify({}),
      });
      const result = await res.json();
      if (result.success) {
        addToast(successMsg, "success");
        await reloadOrder();
      } else {
        setError(result.error?.message || "처리 중 오류가 발생했습니다.");
      }
    } catch {
      setError("서버 오류가 발생했습니다.");
    } finally {
      setActionLoading(false);
    }
  };

  // -- Specific action handlers --

  const handleCancel = async () => {
    await handleAction(`/api/purchase-orders/${id}`, "DELETE", null, "주문이 취소되었습니다.");
    setShowCancelModal(false);
  };

  const handleAccept = async () => {
    await handleAction(`/api/purchase-orders/${id}/accept`, "POST", {}, "주문을 접수했습니다.");
  };

  const handleSetPrice = async () => {
    const items = priceForm.items.map((i) => ({
      itemId: i.itemId,
      unitPriceCNY: parseFloat(i.unitPriceCNY) || 0,
    }));
    await handleAction(`/api/purchase-orders/${id}/set-price`, "POST", {
      items,
      domesticShippingCNY: parseFloat(priceForm.domesticShippingCNY) || 0,
      purchaseFeeKRW: parseFloat(priceForm.purchaseFeeKRW) || 0,
      exchangeRate: parseFloat(priceForm.exchangeRate) || 0,
    }, "가격을 설정했습니다.");
    setShowPriceModal(false);
  };

  const handleConfirmPayment = async () => {
    await handleAction(`/api/purchase-orders/${id}/confirm-payment`, "POST", {
      depositorName: paymentForm.depositorName,
    }, "입금을 확인했습니다.");
    setShowPaymentModal(false);
  };

  const handleStartPurchasing = async () => {
    await handleAction(`/api/purchase-orders/${id}/start-purchasing`, "POST", {}, "구매를 시작했습니다.");
  };

  const handleSetTracking = async () => {
    await handleAction(`/api/purchase-orders/${id}/set-tracking`, "POST", {
      cnTrackingNumber: trackingForm.cnTrackingNumber,
      cnCarrier: trackingForm.cnCarrier || undefined,
    }, "트래킹 정보를 설정했습니다.");
    setShowTrackingModal(false);
  };

  const handleArrive = async () => {
    await handleAction(`/api/purchase-orders/${id}/arrive`, "POST", {
      warehouseId: arriveForm.warehouseId,
    }, "창고 도착 처리되었습니다.");
    setShowArriveModal(false);
  };

  // -- Modal openers --

  const openPriceModal = () => {
    if (!order) return;
    setPriceForm({
      items: order.items.map((item) => ({
        itemId: item.id,
        unitPriceCNY: item.unitPriceCNY?.toString() || "",
      })),
      domesticShippingCNY: order.domesticShippingCNY?.toString() || "0",
      purchaseFeeKRW: order.purchaseFeeKRW?.toString() || "0",
      exchangeRate: order.exchangeRate?.toString() || "190",
    });
    setShowPriceModal(true);
  };

  const openArriveModal = async () => {
    try {
      const res = await fetch("/api/warehouses");
      const result = await res.json();
      if (result.success) {
        setWarehouses(
          result.data.map((w: { id: string; name: string; code: string; location: string }) => ({
            id: w.id,
            name: w.name,
            code: w.code,
            location: w.location || "",
          }))
        );
      }
    } catch { /* ignore */ }
    setArriveForm({ warehouseId: order?.destinationWarehouse?.id || "" });
    setShowArriveModal(true);
  };

  const copyToClipboard = (text: string) => {
    navigator.clipboard.writeText(text);
  };

  // -- Loading / Error --

  if (isLoading) {
    return (
      <div className="max-w-4xl mx-auto">
        <div className="animate-pulse space-y-4">
          <div className="h-8 bg-gray-200 rounded w-1/3" />
          <div className="h-64 bg-gray-200 rounded" />
          <div className="h-48 bg-gray-200 rounded" />
        </div>
      </div>
    );
  }

  if (error && !order) {
    return (
      <div className="max-w-4xl mx-auto">
        <Alert variant="error">{error}</Alert>
        <Link href="/purchase-orders">
          <Button variant="secondary" className="mt-4">
            <ArrowLeft className="w-4 h-4 mr-2" />
            목록으로
          </Button>
        </Link>
      </div>
    );
  }

  if (!order) return null;

  const currentStepIndex = order.status === "CANCELLED" ? -1 : STATUS_FLOW.indexOf(order.status);

  return (
    <div className="max-w-4xl mx-auto pb-8">
      {/* Header */}
      <div className="flex items-center gap-4 mb-6">
        <Link href="/purchase-orders">
          <Button variant="ghost" size="sm">
            <ArrowLeft className="w-4 h-4" />
          </Button>
        </Link>
        <div className="flex-1">
          <div className="flex items-center gap-3">
            <h1 className="text-2xl font-bold text-gray-900">{order.purchaseOrderNumber}</h1>
            <StatusBadge status={order.status} />
          </div>
          <p className="text-sm text-gray-500 mt-1">
            신청일: {formatDate(order.createdAt, "long")}
          </p>
        </div>
      </div>

      {/* Alerts */}
      {error && order && (
        <Alert variant="error" className="mb-4">{error}</Alert>
      )}

      {/* Progress Timeline */}
      {order.status !== "CANCELLED" && (
        <Card className="mb-6">
          <CardBody>
            <div className="flex items-center justify-between">
              {STATUS_FLOW.map((step, idx) => {
                const config = PURCHASE_STATUS[step];
                const Icon = config.icon;
                const isActive = idx === currentStepIndex;
                const isDone = idx < currentStepIndex;
                return (
                  <div key={step} className="flex-1 flex items-center">
                    <div className="flex flex-col items-center w-full">
                      <div
                        className={cn(
                          "w-8 h-8 rounded-full flex items-center justify-center",
                          isActive
                            ? "bg-blue-500 text-white"
                            : isDone
                              ? "bg-green-500 text-white"
                              : "bg-gray-200 text-gray-400"
                        )}
                      >
                        {isDone ? <CheckCircle className="w-5 h-5" /> : <Icon className="w-4 h-4" />}
                      </div>
                      <span
                        className={cn(
                          "mt-2 text-[10px] text-center whitespace-nowrap",
                          isActive ? "font-semibold text-blue-600" : isDone ? "text-green-600" : "text-gray-400"
                        )}
                      >
                        {config.label}
                      </span>
                    </div>
                    {idx < STATUS_FLOW.length - 1 && (
                      <div
                        className={cn(
                          "flex-1 h-0.5 mx-1",
                          idx < currentStepIndex ? "bg-green-500" : "bg-gray-200"
                        )}
                      />
                    )}
                  </div>
                );
              })}
            </div>
          </CardBody>
        </Card>
      )}

      {/* Cancelled banner */}
      {order.status === "CANCELLED" && (
        <Alert variant="error" className="mb-6">이 주문은 취소되었습니다.</Alert>
      )}

      {/* Payment waiting notice (customer) */}
      {!isAdmin && order.status === "PAYMENT_WAITING" && order.totalAmountKRW && bankInfo && (
        <Alert variant="warning" className="mb-6">
          <div className="flex items-start gap-3">
            <AlertCircle className="w-5 h-5 flex-shrink-0 mt-0.5" />
            <div>
              <strong className="block mb-1">결제 대기 중</strong>
              <p className="text-sm mb-2">
                아래 계좌로 <span className="font-semibold">{formatCurrency(order.totalAmountKRW)}</span>을 입금해주세요.
              </p>
              <div className="bg-white/50 rounded p-3 text-sm">
                <p><strong>입금 계좌:</strong> {bankInfo.bankName} {bankInfo.accountNumber}</p>
                <p><strong>예금주:</strong> {bankInfo.accountHolder}</p>
                <p className="text-xs text-gray-600 mt-1">* 입금자명은 신청자 이름과 동일해야 합니다.</p>
              </div>
            </div>
          </div>
        </Alert>
      )}

      {/* Action buttons */}
      {order.status !== "CANCELLED" && order.status !== "ARRIVED_WAREHOUSE" && (
        <Card className="mb-6">
          <CardBody>
            <div className="flex flex-wrap gap-3">
              {/* Customer: cancel when REQUESTED */}
              {!isAdmin && order.status === "REQUESTED" && (
                <Button variant="danger" onClick={() => setShowCancelModal(true)} disabled={actionLoading}>
                  <XCircle className="w-4 h-4 mr-2" />
                  신청 취소
                </Button>
              )}

              {/* Admin actions */}
              {isAdmin && (
                <>
                  {order.status === "REQUESTED" && (
                    <>
                      <Button onClick={handleAccept} isLoading={actionLoading}>
                        <CheckCircle className="w-4 h-4 mr-2" />
                        구매 접수
                      </Button>
                      <Button variant="danger" onClick={() => setShowCancelModal(true)} disabled={actionLoading}>
                        <XCircle className="w-4 h-4 mr-2" />
                        취소
                      </Button>
                    </>
                  )}
                  {order.status === "ACCEPTED" && (
                    <Button onClick={openPriceModal} disabled={actionLoading}>
                      <CreditCard className="w-4 h-4 mr-2" />
                      가격 설정
                    </Button>
                  )}
                  {order.status === "PAYMENT_WAITING" && (
                    <>
                      <Button
                        onClick={() => {
                          setPaymentForm({ depositorName: "" });
                          setShowPaymentModal(true);
                        }}
                        disabled={actionLoading}
                      >
                        <CreditCard className="w-4 h-4 mr-2" />
                        입금 확인
                      </Button>
                      <Button variant="danger" onClick={() => setShowCancelModal(true)} disabled={actionLoading}>
                        <XCircle className="w-4 h-4 mr-2" />
                        취소
                      </Button>
                    </>
                  )}
                  {order.status === "PAYMENT_COMPLETED" && (
                    <Button onClick={handleStartPurchasing} isLoading={actionLoading}>
                      <ShoppingCart className="w-4 h-4 mr-2" />
                      구매 시작
                    </Button>
                  )}
                  {order.status === "PURCHASING" && (
                    <Button
                      onClick={() => {
                        setTrackingForm({ cnTrackingNumber: "", cnCarrier: "" });
                        setShowTrackingModal(true);
                      }}
                      disabled={actionLoading}
                    >
                      <Truck className="w-4 h-4 mr-2" />
                      트래킹 설정
                    </Button>
                  )}
                  {order.status === "CN_SHIPPING" && (
                    <Button onClick={openArriveModal} disabled={actionLoading}>
                      <Package className="w-4 h-4 mr-2" />
                      창고 도착 처리
                    </Button>
                  )}
                </>
              )}
            </div>
          </CardBody>
        </Card>
      )}

      {/* Customer info (admin only) */}
      {isAdmin && order.user && (
        <Card className="mb-6">
          <CardHeader>
            <CardTitle>
              <span className="flex items-center gap-2">
                <User className="w-5 h-5 text-gray-500" />
                고객 정보
              </span>
            </CardTitle>
          </CardHeader>
          <CardBody>
            <div className="grid grid-cols-2 gap-4 text-sm">
              <div>
                <span className="text-gray-500">이름</span>
                <p className="font-medium">{order.user.name || "-"}</p>
              </div>
              <div>
                <span className="text-gray-500">이메일</span>
                <p className="font-medium">{order.user.email}</p>
              </div>
              {order.user.phone && (
                <div>
                  <span className="text-gray-500">연락처</span>
                  <p className="font-medium">{order.user.phone}</p>
                </div>
              )}
            </div>
          </CardBody>
        </Card>
      )}

      {/* Items */}
      <Card className="mb-6">
        <CardHeader>
          <CardTitle>구매 상품 ({order.items.length}종)</CardTitle>
        </CardHeader>
        <CardBody className="p-0">
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b border-gray-100 bg-gray-50">
                  <th className="text-left px-6 py-3 font-medium text-gray-500">상품</th>
                  <th className="text-center px-4 py-3 font-medium text-gray-500">수량</th>
                  <th className="text-right px-4 py-3 font-medium text-gray-500">단가(CNY)</th>
                  <th className="text-right px-6 py-3 font-medium text-gray-500">소계(CNY)</th>
                </tr>
              </thead>
              <tbody>
                {order.items.map((item) => (
                  <tr key={item.id} className="border-b border-gray-50">
                    <td className="px-6 py-3">
                      <div className="font-medium text-gray-900">{item.productName}</div>
                      {item.productOptions && (
                        <div className="text-xs text-gray-500 mt-0.5">옵션: {item.productOptions}</div>
                      )}
                      {item.category && (
                        <span className="inline-block bg-gray-100 text-gray-600 text-[10px] px-1.5 py-0.5 rounded mt-1">
                          {item.category}
                        </span>
                      )}
                      {item.productUrl && (
                        <a
                          href={item.productUrl}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="inline-flex items-center gap-1 text-blue-600 hover:text-blue-700 text-xs mt-1"
                        >
                          <ExternalLink className="w-3 h-3" />
                          상품 링크
                        </a>
                      )}
                      {item.note && <div className="text-xs text-gray-400 mt-1">비고: {item.note}</div>}
                    </td>
                    <td className="text-center px-4 py-3">
                      {item.quantity}
                      {item.receivedQuantity != null && item.receivedQuantity !== item.quantity && (
                        <div className="text-xs text-orange-600">(수령: {item.receivedQuantity})</div>
                      )}
                    </td>
                    <td className="text-right px-4 py-3">
                      {item.unitPriceCNY != null ? formatCurrency(item.unitPriceCNY, "CNY") : "미정"}
                    </td>
                    <td className="text-right px-6 py-3 font-medium">
                      {item.unitPriceCNY != null
                        ? formatCurrency(item.unitPriceCNY * item.quantity, "CNY")
                        : "-"}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </CardBody>
      </Card>

      {/* Pricing breakdown */}
      {order.totalProductCostCNY != null && (
        <Card className="mb-6">
          <CardHeader>
            <CardTitle>비용 내역</CardTitle>
          </CardHeader>
          <CardBody>
            <div className="space-y-3 text-sm">
              <div className="flex justify-between">
                <span className="text-gray-600">상품 총액</span>
                <span>{formatCurrency(order.totalProductCostCNY, "CNY")}</span>
              </div>
              {order.domesticShippingCNY != null && order.domesticShippingCNY > 0 && (
                <div className="flex justify-between">
                  <span className="text-gray-600">중국 내 배송비</span>
                  <span>{formatCurrency(order.domesticShippingCNY, "CNY")}</span>
                </div>
              )}
              {order.exchangeRate != null && (
                <div className="flex justify-between text-xs text-gray-500">
                  <span>적용 환율</span>
                  <span>1 CNY = {order.exchangeRate.toLocaleString()} KRW</span>
                </div>
              )}
              {order.exchangeRate != null && (
                <div className="border-t border-gray-200 pt-3 flex justify-between">
                  <span className="text-gray-600">원화 환산</span>
                  <span>
                    {formatCurrency(
                      (order.totalProductCostCNY + (order.domesticShippingCNY || 0)) * order.exchangeRate
                    )}
                  </span>
                </div>
              )}
              {order.purchaseFeeKRW != null && order.purchaseFeeKRW > 0 && (
                <div className="flex justify-between">
                  <span className="text-gray-600">구매대행 수수료</span>
                  <span>{formatCurrency(order.purchaseFeeKRW)}</span>
                </div>
              )}
              {order.totalAmountKRW != null && (
                <div className="border-t border-gray-200 pt-3 flex justify-between font-semibold text-base">
                  <span>총 결제 금액</span>
                  <span className="text-blue-600">{formatCurrency(order.totalAmountKRW)}</span>
                </div>
              )}
            </div>
          </CardBody>
        </Card>
      )}

      {/* Shipping info */}
      {order.cnTrackingNumber && (
        <Card className="mb-6">
          <CardHeader>
            <CardTitle>중국 내 배송 정보</CardTitle>
          </CardHeader>
          <CardBody>
            <div className="space-y-2 text-sm">
              <div className="flex justify-between">
                <span className="text-gray-600">배송사</span>
                <span>{order.cnCarrier || "-"}</span>
              </div>
              <div className="flex justify-between items-center">
                <span className="text-gray-600">트래킹번호</span>
                <div className="flex items-center gap-2">
                  <span className="font-mono">{order.cnTrackingNumber}</span>
                  <button
                    onClick={() => copyToClipboard(order.cnTrackingNumber!)}
                    className="text-gray-400 hover:text-gray-600"
                  >
                    <Copy className="w-4 h-4" />
                  </button>
                </div>
              </div>
              {order.cnShippedAt && (
                <div className="flex justify-between">
                  <span className="text-gray-600">발송일</span>
                  <span>{formatDate(order.cnShippedAt, "long")}</span>
                </div>
              )}
            </div>
          </CardBody>
        </Card>
      )}

      {/* Destination warehouse */}
      {order.destinationWarehouse && (
        <Card className="mb-6">
          <CardHeader>
            <CardTitle>
              <span className="flex items-center gap-2">
                <MapPin className="w-5 h-5 text-gray-500" />
                도착 창고
              </span>
            </CardTitle>
          </CardHeader>
          <CardBody>
            <div className="text-sm">
              <p>
                <span className="text-gray-600">창고:</span>{" "}
                <span className="font-medium">{order.destinationWarehouse.name} ({order.destinationWarehouse.code})</span>
              </p>
              {order.destinationWarehouse.location && (
                <p className="text-gray-500 mt-1">{order.destinationWarehouse.location}</p>
              )}
              {order.arrivedAt && (
                <p className="mt-1">
                  <span className="text-gray-600">도착일:</span>{" "}
                  <span className="font-medium">{formatDate(order.arrivedAt, "long")}</span>
                </p>
              )}
            </div>
          </CardBody>
        </Card>
      )}

      {/* Shipping option info */}
      <Card className="mb-6">
        <CardHeader>
          <CardTitle>
            <span className="flex items-center gap-2">
              <Truck className="w-5 h-5 text-gray-500" />
              한국 배송 옵션
            </span>
          </CardTitle>
        </CardHeader>
        <CardBody>
          <div className="space-y-3 text-sm">
            <div className="flex justify-between">
              <span className="text-gray-600">배송 포함</span>
              <span className={cn("font-medium", order.includeShipping ? "text-blue-600" : "text-gray-500")}>
                {order.includeShipping ? "예 (구매 + 배송)" : "아니오 (구매만)"}
              </span>
            </div>
            {order.includeShipping && order.shippingMethod && (
              <div className="flex justify-between">
                <span className="text-gray-600">배송 방법</span>
                <span className="font-medium">{order.shippingMethod === "AIR" ? "항공" : "해운"}</span>
              </div>
            )}
            {order.includeShipping && order.shippingAddress && (
              <div className="border-t border-gray-100 pt-3">
                <span className="text-gray-500 block mb-1">배송지</span>
                <p className="font-medium">
                  {order.shippingAddress.recipientName} / {order.shippingAddress.phone}
                </p>
                <p className="text-gray-600">
                  ({order.shippingAddress.postalCode}) {order.shippingAddress.address1}
                  {order.shippingAddress.address2 && ` ${order.shippingAddress.address2}`}
                </p>
              </div>
            )}
            {order.includeShipping && order.linkedOrderId && (
              <div className="border-t border-gray-100 pt-3">
                <Link
                  href={`/progress`}
                  className="inline-flex items-center gap-1 text-blue-600 hover:text-blue-700 text-sm"
                >
                  <Package className="w-4 h-4" />
                  연결된 배송 주문 확인
                </Link>
              </div>
            )}
          </div>
        </CardBody>
      </Card>

      {/* Payment info */}
      {order.payment && (
        <Card className="mb-6">
          <CardHeader>
            <CardTitle>결제 정보</CardTitle>
          </CardHeader>
          <CardBody>
            <div className="grid grid-cols-2 gap-4 text-sm">
              <div>
                <span className="text-gray-500">결제 방법</span>
                <p className="font-medium">
                  {order.payment.method === "BANK_TRANSFER" ? "무통장 입금" : order.payment.method}
                </p>
              </div>
              <div>
                <span className="text-gray-500">결제 상태</span>
                <p className="font-medium">
                  {order.payment.status === "COMPLETED" ? "완료" : order.payment.status}
                </p>
              </div>
              <div>
                <span className="text-gray-500">결제 금액</span>
                <p className="font-medium">{formatCurrency(order.payment.amount)}</p>
              </div>
              {order.payment.depositorName && (
                <div>
                  <span className="text-gray-500">입금자명</span>
                  <p className="font-medium">{order.payment.depositorName}</p>
                </div>
              )}
              {order.payment.depositedAt && (
                <div>
                  <span className="text-gray-500">입금 일시</span>
                  <p className="font-medium">{formatDate(order.payment.depositedAt, "long")}</p>
                </div>
              )}
            </div>
          </CardBody>
        </Card>
      )}

      {/* Notes */}
      {(order.customerNote || (order.internalNote && isAdmin)) && (
        <Card className="mb-6">
          <CardHeader>
            <CardTitle>메모</CardTitle>
          </CardHeader>
          <CardBody>
            <div className="space-y-3 text-sm">
              {order.customerNote && (
                <div>
                  <span className="text-gray-500">고객 요청사항</span>
                  <p className="mt-1 text-gray-900 whitespace-pre-wrap">{order.customerNote}</p>
                </div>
              )}
              {order.internalNote && isAdmin && (
                <div>
                  <span className="text-gray-500">내부 메모</span>
                  <p className="mt-1 text-gray-900 whitespace-pre-wrap">{order.internalNote}</p>
                </div>
              )}
            </div>
          </CardBody>
        </Card>
      )}

      {/* Timestamps */}
      <Card className="mb-6">
        <CardHeader>
          <CardTitle>처리 이력</CardTitle>
        </CardHeader>
        <CardBody>
          <div className="space-y-2 text-sm">
            <div className="flex justify-between">
              <span className="text-gray-500">신청일</span>
              <span>{formatDate(order.createdAt, "long")}</span>
            </div>
            {order.acceptedAt && (
              <div className="flex justify-between">
                <span className="text-gray-500">접수일</span>
                <span>{formatDate(order.acceptedAt, "long")}</span>
              </div>
            )}
            {order.pricedAt && (
              <div className="flex justify-between">
                <span className="text-gray-500">가격 설정일</span>
                <span>{formatDate(order.pricedAt, "long")}</span>
              </div>
            )}
            {order.paidAt && (
              <div className="flex justify-between">
                <span className="text-gray-500">결제 확인일</span>
                <span>{formatDate(order.paidAt, "long")}</span>
              </div>
            )}
            {order.purchasedAt && (
              <div className="flex justify-between">
                <span className="text-gray-500">구매 시작일</span>
                <span>{formatDate(order.purchasedAt, "long")}</span>
              </div>
            )}
            {order.cnShippedAt && (
              <div className="flex justify-between">
                <span className="text-gray-500">중국 내 발송일</span>
                <span>{formatDate(order.cnShippedAt, "long")}</span>
              </div>
            )}
            {order.arrivedAt && (
              <div className="flex justify-between">
                <span className="text-gray-500">창고 도착일</span>
                <span>{formatDate(order.arrivedAt, "long")}</span>
              </div>
            )}
          </div>
        </CardBody>
      </Card>

      {/* Back button */}
      <div className="flex justify-start">
        <Link href="/purchase-orders">
          <Button variant="secondary">
            <ArrowLeft className="w-4 h-4 mr-2" />
            목록으로
          </Button>
        </Link>
      </div>

      {/* ==================== Modals ==================== */}

      {/* Cancel Modal */}
      <Modal isOpen={showCancelModal} onClose={() => setShowCancelModal(false)} title="주문 취소">
        <ModalBody>
          <p className="text-sm text-gray-600">
            정말 이 주문을 취소하시겠습니까? 이 작업은 되돌릴 수 없습니다.
          </p>
        </ModalBody>
        <ModalFooter>
          <Button variant="secondary" onClick={() => setShowCancelModal(false)}>닫기</Button>
          <Button variant="danger" onClick={handleCancel} isLoading={actionLoading}>취소 확인</Button>
        </ModalFooter>
      </Modal>

      {/* Set Price Modal */}
      <PriceModal
        isOpen={showPriceModal}
        onClose={() => setShowPriceModal(false)}
        onSubmit={handleSetPrice}
        isProcessing={actionLoading}
        orderItems={order.items.map((item) => ({ id: item.id, productName: item.productName, quantity: item.quantity }))}
        items={priceForm.items}
        onItemChange={(itemId, value) =>
          setPriceForm((prev) => ({
            ...prev,
            items: prev.items.map((i) => i.itemId === itemId ? { ...i, unitPriceCNY: value } : i),
          }))
        }
        domesticShippingCNY={priceForm.domesticShippingCNY}
        onDomesticShippingChange={(value) => setPriceForm((prev) => ({ ...prev, domesticShippingCNY: value }))}
        purchaseFeeKRW={priceForm.purchaseFeeKRW}
        onPurchaseFeeChange={(value) => setPriceForm((prev) => ({ ...prev, purchaseFeeKRW: value }))}
        exchangeRate={priceForm.exchangeRate}
        onExchangeRateChange={(value) => setPriceForm((prev) => ({ ...prev, exchangeRate: value }))}
      />

      {/* Confirm Payment Modal */}
      <PaymentModal
        isOpen={showPaymentModal}
        onClose={() => setShowPaymentModal(false)}
        onSubmit={handleConfirmPayment}
        isProcessing={actionLoading}
        totalAmountKRW={order.totalAmountKRW}
        depositorName={paymentForm.depositorName}
        onDepositorNameChange={(value) => setPaymentForm({ depositorName: value })}
      />

      {/* Set Tracking Modal */}
      <TrackingModal
        isOpen={showTrackingModal}
        onClose={() => setShowTrackingModal(false)}
        onSubmit={handleSetTracking}
        isProcessing={actionLoading}
        cnCarrier={trackingForm.cnCarrier}
        onCarrierChange={(value) => setTrackingForm((prev) => ({ ...prev, cnCarrier: value }))}
        cnTrackingNumber={trackingForm.cnTrackingNumber}
        onTrackingNumberChange={(value) => setTrackingForm((prev) => ({ ...prev, cnTrackingNumber: value }))}
      />

      {/* Arrive Modal */}
      <ArriveModal
        isOpen={showArriveModal}
        onClose={() => setShowArriveModal(false)}
        onSubmit={handleArrive}
        isProcessing={actionLoading}
        warehouses={warehouses}
        selectedWarehouseId={arriveForm.warehouseId}
        onWarehouseChange={(id) => setArriveForm({ warehouseId: id })}
      />
    </div>
  );
}
