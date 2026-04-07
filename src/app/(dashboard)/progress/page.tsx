"use client";

import { useState, useMemo, Suspense } from "react";
import useSWR from "swr";
import { useRouter, useSearchParams } from "next/navigation";
import { Card, CardBody, StatusBadge, Modal, ModalBody, ModalFooter, useToast } from "@/components/ui";
import {
  OrderStatus,
  PurchaseStatus,
  ORDER_STATUS_LABELS,
  PURCHASE_STATUS_LABELS,
  PURCHASE_STATUS_COLORS,
} from "@/types";
import { formatDate, formatCurrency, cn } from "@/lib/utils";
import { Package, ShoppingCart, TrendingUp, CheckCircle, Clock, Filter } from "lucide-react";

// ---------- Types ----------

interface DeliveryOrder {
  id: string;
  orderNumber: string;
  status: OrderStatus;
  itemSummary: string;
  totalAmount: number | null;
  createdAt: string;
}

interface PurchaseOrderItem {
  productName: string;
}

interface PurchaseOrder {
  id: string;
  purchaseOrderNumber: string;
  status: PurchaseStatus;
  totalAmountKRW: number | null;
  createdAt: string;
  items?: PurchaseOrderItem[];
}

interface UnifiedOrder {
  id: string;
  type: "delivery" | "purchase";
  orderNumber: string;
  status: string;
  statusLabel: string;
  statusColor: string;
  itemSummary: string;
  amount: number | null;
  createdAt: string;
}

type TabValue = "all" | "delivery" | "purchase";

// ---------- Constants ----------

const DELIVERY_TERMINAL: string[] = [
  OrderStatus.DELIVERED,
  OrderStatus.CANCELLED,
  OrderStatus.REFUNDED,
];

const PURCHASE_TERMINAL: string[] = [
  PurchaseStatus.ARRIVED_WAREHOUSE,
  PurchaseStatus.COMPLETED,
  PurchaseStatus.CANCELLED,
];

const DELIVERY_STATUSES: OrderStatus[] = [
  OrderStatus.REGISTERED,
  OrderStatus.INBOUND_WAITING,
  OrderStatus.INSPECTING,
  OrderStatus.INSPECTED,
  OrderStatus.PAYMENT_PENDING,
  OrderStatus.SHIPPED,
  OrderStatus.DELIVERED,
];

const PURCHASE_STATUSES: PurchaseStatus[] = [
  PurchaseStatus.REQUESTED,
  PurchaseStatus.ACCEPTED,
  PurchaseStatus.PAYMENT_WAITING,
  PurchaseStatus.PAYMENT_COMPLETED,
  PurchaseStatus.PURCHASING,
  PurchaseStatus.CN_SHIPPING,
  PurchaseStatus.ARRIVED_WAREHOUSE,
  PurchaseStatus.COMPLETED,
];

const TABS: { value: TabValue; label: string }[] = [
  { value: "all", label: "전체" },
  { value: "delivery", label: "배송대행" },
  { value: "purchase", label: "구매대행" },
];

// ---------- Helpers ----------

function isThisMonth(dateStr: string): boolean {
  const d = new Date(dateStr);
  const now = new Date();
  return d.getFullYear() === now.getFullYear() && d.getMonth() === now.getMonth();
}

// ---------- Inline Components ----------

function StatCard({
  title,
  value,
  icon,
  color,
}: {
  title: string;
  value: number;
  icon: React.ReactNode;
  color: string;
}) {
  return (
    <Card>
      <CardBody className="flex items-center gap-4">
        <div className={`w-12 h-12 rounded-lg flex items-center justify-center ${color}`}>
          {icon}
        </div>
        <div>
          <p className="text-sm text-gray-500">{title}</p>
          <p className="text-2xl font-bold text-gray-900">{value}</p>
        </div>
      </CardBody>
    </Card>
  );
}

// ---------- Main Component ----------

function ProgressContent() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const toast = useToast();

  // URL 파라미터에서 초기값 읽기 (tab 매핑: shipping→delivery, purchase→purchase)
  const initialTab = (() => {
    const t = searchParams.get("tab");
    if (t === "shipping") return "delivery";
    if (t === "purchase") return "purchase";
    return "all";
  })() as TabValue;
  const initialStatus = searchParams.get("status") || "";

  const [activeTab, setActiveTab] = useState<TabValue>(initialTab);
  const [statusFilter, setStatusFilter] = useState<string>(initialStatus);
  const [returnModalOpen, setReturnModalOpen] = useState(false);
  const [returnOrderId, setReturnOrderId] = useState<string | null>(null);
  const [returnDescription, setReturnDescription] = useState("");
  const [returnSubmitting, setReturnSubmitting] = useState(false);

  const { data: ordersData, isLoading: ordersLoading } = useSWR<{
    success: boolean;
    data: DeliveryOrder[];
    meta: { total: number };
  }>("/api/orders?limit=50", { refreshInterval: 60000, revalidateOnFocus: false, dedupingInterval: 10000 });

  const { data: purchaseData, isLoading: purchaseLoading } = useSWR<{
    success: boolean;
    data: PurchaseOrder[];
    meta: { total: number };
  }>("/api/purchase-orders?limit=50", { refreshInterval: 60000, revalidateOnFocus: false, dedupingInterval: 10000 });

  const isLoading = ordersLoading || purchaseLoading;

  // Build unified list
  const unifiedOrders = useMemo<UnifiedOrder[]>(() => {
    const deliveryOrders = ordersData?.data ?? [];
    const purchaseOrders = purchaseData?.data ?? [];

    const deliveryMapped: UnifiedOrder[] = deliveryOrders.map((o) => ({
      id: o.id,
      type: "delivery",
      orderNumber: o.orderNumber,
      status: o.status,
      statusLabel: ORDER_STATUS_LABELS[o.status] ?? o.status,
      statusColor: "",
      itemSummary: o.itemSummary || "-",
      amount: o.totalAmount,
      createdAt: o.createdAt,
    }));

    const purchaseMapped: UnifiedOrder[] = purchaseOrders.map((o) => ({
      id: o.id,
      type: "purchase",
      orderNumber: o.purchaseOrderNumber,
      status: o.status,
      statusLabel: PURCHASE_STATUS_LABELS[o.status] ?? o.status,
      statusColor: PURCHASE_STATUS_COLORS[o.status] ?? "bg-gray-100 text-gray-800",
      itemSummary:
        o.items && o.items.length > 0
          ? o.items.map((i) => i.productName).join(", ")
          : "-",
      amount: o.totalAmountKRW,
      createdAt: o.createdAt,
    }));

    const all = [...deliveryMapped, ...purchaseMapped];
    all.sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());
    return all;
  }, [ordersData, purchaseData]);

  // Stats
  const stats = useMemo(() => {
    const total = unifiedOrders.length;
    const inProgress = unifiedOrders.filter((o) => {
      if (o.type === "delivery") return !DELIVERY_TERMINAL.includes(o.status);
      return !PURCHASE_TERMINAL.includes(o.status);
    }).length;
    const completed = unifiedOrders.filter((o) => {
      if (o.type === "delivery") return o.status === OrderStatus.DELIVERED;
      return o.status === PurchaseStatus.COMPLETED || o.status === PurchaseStatus.ARRIVED_WAREHOUSE;
    }).length;
    const thisMonth = unifiedOrders.filter((o) => isThisMonth(o.createdAt)).length;
    return { total, inProgress, completed, thisMonth };
  }, [unifiedOrders]);

  // Filtered list
  const filteredOrders = useMemo(() => {
    let list = unifiedOrders;

    if (activeTab === "delivery") {
      list = list.filter((o) => o.type === "delivery");
    } else if (activeTab === "purchase") {
      list = list.filter((o) => o.type === "purchase");
    }

    if (statusFilter) {
      list = list.filter((o) => o.status === statusFilter);
    }

    return list;
  }, [unifiedOrders, activeTab, statusFilter]);

  // Status options for dropdown
  const statusOptions = useMemo(() => {
    if (activeTab === "delivery") {
      return DELIVERY_STATUSES.map((s) => ({ value: s, label: ORDER_STATUS_LABELS[s] }));
    }
    if (activeTab === "purchase") {
      return PURCHASE_STATUSES.map((s) => ({ value: s, label: PURCHASE_STATUS_LABELS[s] }));
    }
    // "all" tab: show both
    return [
      ...DELIVERY_STATUSES.map((s) => ({ value: s, label: `[배송] ${ORDER_STATUS_LABELS[s]}` })),
      ...PURCHASE_STATUSES.map((s) => ({ value: s, label: `[구매] ${PURCHASE_STATUS_LABELS[s]}` })),
    ];
  }, [activeTab]);

  // Reset status filter when tab changes
  const handleTabChange = (tab: TabValue) => {
    setActiveTab(tab);
    setStatusFilter("");
  };

  const handleReturnRequest = async () => {
    if (!returnOrderId || returnDescription.length < 10) {
      toast.warning("반품 사유를 10자 이상 입력해주세요.");
      return;
    }
    setReturnSubmitting(true);
    try {
      const res = await fetch("/api/issues", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          orderId: returnOrderId,
          type: "RETURN_REQUEST",
          description: returnDescription,
        }),
      });
      const result = await res.json();
      if (result.success) {
        toast.success("반품 요청이 접수되었습니다.");
        setReturnModalOpen(false);
        setReturnDescription("");
        setReturnOrderId(null);
      } else {
        toast.error(result.error?.message || "반품 요청에 실패했습니다.");
      }
    } catch {
      toast.error("서버 오류가 발생했습니다.");
    } finally {
      setReturnSubmitting(false);
    }
  };

  const handleOrderClick = (order: UnifiedOrder) => {
    if (order.type === "delivery") {
      router.push(`/orders/${order.id}`);
    } else {
      router.push(`/purchase-orders/${order.id}`);
    }
  };

  if (isLoading) {
    return (
      <div className="space-y-6">
        <h1 className="text-2xl font-bold text-gray-900">진행상황</h1>
        <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-4 gap-4">
          {[...Array(4)].map((_, i) => (
            <Card key={i}>
              <CardBody><div className="h-20 animate-pulse bg-gray-50 rounded-xl" /></CardBody>
            </Card>
          ))}
        </div>
        <div className="space-y-3">
          {[...Array(5)].map((_, i) => (
            <Card key={i}>
              <CardBody><div className="h-16 animate-pulse bg-gray-50 rounded-xl" /></CardBody>
            </Card>
          ))}
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* Page Header */}
      <h1 className="text-2xl font-bold text-gray-900">진행상황</h1>

      {/* Summary Stat Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-4 gap-4">
        <StatCard
          title="전체 주문"
          value={stats.total}
          icon={<Package className="w-6 h-6 text-white" />}
          color="bg-blue-500"
        />
        <StatCard
          title="진행 중"
          value={stats.inProgress}
          icon={<Clock className="w-6 h-6 text-white" />}
          color="bg-yellow-500"
        />
        <StatCard
          title="완료"
          value={stats.completed}
          icon={<CheckCircle className="w-6 h-6 text-white" />}
          color="bg-green-500"
        />
        <StatCard
          title="이번 달"
          value={stats.thisMonth}
          icon={<TrendingUp className="w-6 h-6 text-white" />}
          color="bg-purple-500"
        />
      </div>

      {/* Tab Filter & Status Filter */}
      <div className="flex flex-col sm:flex-row gap-3 items-start sm:items-center justify-between">
        <div className="flex gap-2">
          {TABS.map((tab) => (
            <button
              key={tab.value}
              onClick={() => handleTabChange(tab.value)}
              className={cn(
                "px-4 py-2 text-sm font-medium rounded-lg transition-colors",
                activeTab === tab.value
                  ? "bg-blue-600 text-white"
                  : "bg-gray-100 text-gray-600 hover:bg-gray-200"
              )}
            >
              {tab.label}
            </button>
          ))}
        </div>

        <div className="flex items-center gap-2">
          <Filter className="w-4 h-4 text-gray-400" />
          <select
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
            className="text-sm border border-gray-300 rounded-lg px-3 py-2 bg-white focus:outline-none focus:ring-2 focus:ring-blue-500"
          >
            <option value="">전체 상태</option>
            {statusOptions.map((opt) => (
              <option key={opt.value} value={opt.value}>
                {opt.label}
              </option>
            ))}
          </select>
        </div>
      </div>

      {/* Unified Order List */}
      {filteredOrders.length === 0 ? (
        <Card>
          <CardBody className="py-12 text-center">
            <Package className="w-12 h-12 text-gray-300 mx-auto mb-3" />
            <p className="text-gray-500">주문 내역이 없습니다.</p>
          </CardBody>
        </Card>
      ) : (
        <div className="space-y-3">
          {filteredOrders.map((order) => (
            <Card
              key={`${order.type}-${order.id}`}
              className="cursor-pointer hover:shadow-md transition-shadow"
              onClick={() => handleOrderClick(order)}
            >
              <CardBody className="flex flex-col sm:flex-row sm:items-center gap-3">
                {/* Type Badge + Order Number */}
                <div className="flex items-center gap-3 flex-1 min-w-0">
                  <span
                    className={cn(
                      "shrink-0 inline-flex items-center gap-1 px-2 py-1 rounded text-xs font-semibold",
                      order.type === "delivery"
                        ? "bg-blue-100 text-blue-700"
                        : "bg-purple-100 text-purple-700"
                    )}
                  >
                    {order.type === "delivery" ? (
                      <Package className="w-3 h-3" />
                    ) : (
                      <ShoppingCart className="w-3 h-3" />
                    )}
                    {order.type === "delivery" ? "배송" : "구매"}
                  </span>
                  <div className="min-w-0 flex-1">
                    <p className="text-sm font-medium text-gray-900 truncate">
                      {order.orderNumber}
                    </p>
                    <p className="text-xs text-gray-500 truncate">{order.itemSummary}</p>
                  </div>
                </div>

                {/* Status Badge */}
                <div className="flex items-center gap-3">
                  {order.type === "delivery" ? (
                    <StatusBadge status={order.status as OrderStatus} />
                  ) : (
                    <span
                      className={cn(
                        "inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium",
                        order.statusColor
                      )}
                    >
                      {order.statusLabel}
                    </span>
                  )}

                  {/* Amount */}
                  <span className="text-sm font-medium text-gray-700 whitespace-nowrap">
                    {order.amount != null ? formatCurrency(order.amount) : "-"}
                  </span>

                  {/* Date */}
                  <span className="text-xs text-gray-400 whitespace-nowrap">
                    {formatDate(order.createdAt)}
                  </span>

                  {/* Return Request Button (DELIVERED delivery orders only) */}
                  {order.type === "delivery" && order.status === OrderStatus.DELIVERED && (
                    <button
                      onClick={(e) => {
                        e.stopPropagation();
                        setReturnOrderId(order.id);
                        setReturnModalOpen(true);
                      }}
                      className="text-xs text-red-600 hover:text-red-700 font-medium whitespace-nowrap"
                    >
                      반품 요청
                    </button>
                  )}
                </div>
              </CardBody>
            </Card>
          ))}
        </div>
      )}

      {/* Return Request Modal */}
      <Modal
        isOpen={returnModalOpen}
        onClose={() => { setReturnModalOpen(false); setReturnDescription(""); }}
        title="반품 요청"
      >
        <ModalBody>
          <div>
            <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">
              반품 사유 *
            </label>
            <textarea
              value={returnDescription}
              onChange={(e) => setReturnDescription(e.target.value)}
              className="w-full px-3 py-2 border border-gray-300 dark:border-gray-600 dark:bg-gray-700 dark:text-white rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
              rows={4}
              placeholder="반품 사유를 상세히 입력해주세요 (최소 10자)"
            />
            <p className="text-xs text-gray-500 mt-1">{returnDescription.length}/1000</p>
          </div>
        </ModalBody>
        <ModalFooter>
          <button
            onClick={() => { setReturnModalOpen(false); setReturnDescription(""); }}
            className="flex-1 px-4 py-2 border border-gray-300 dark:border-gray-600 rounded-lg text-sm font-medium text-gray-700 dark:text-gray-300 hover:bg-gray-50 dark:hover:bg-gray-700"
          >
            취소
          </button>
          <button
            onClick={handleReturnRequest}
            disabled={returnSubmitting || returnDescription.length < 10}
            className="flex-1 px-4 py-2 bg-red-600 hover:bg-red-700 text-white rounded-lg text-sm font-medium disabled:opacity-50 transition-colors"
          >
            {returnSubmitting ? "요청 중..." : "반품 요청"}
          </button>
        </ModalFooter>
      </Modal>
    </div>
  );
}

export default function ProgressPage() {
  return (
    <Suspense fallback={
      <div className="space-y-6">
        <h1 className="text-2xl font-bold text-gray-900">진행상황</h1>
        <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-4 gap-4">
          {[...Array(4)].map((_, i) => (
            <Card key={i}>
              <CardBody><div className="h-20 animate-pulse bg-gray-50 rounded-xl" /></CardBody>
            </Card>
          ))}
        </div>
      </div>
    }>
      <ProgressContent />
    </Suspense>
  );
}
