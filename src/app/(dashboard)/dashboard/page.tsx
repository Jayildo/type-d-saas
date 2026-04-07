"use client";

import { useMemo } from "react";
import useSWR from "swr";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  Package,
  Truck,
  Clock,
  CheckCircle,
  TrendingUp,
  AlertCircle,
  ArrowRight,
  Plus,
  MapPin,
  RefreshCw,
  ChevronRight,
} from "lucide-react";
import { Card, CardBody, Button, StatusBadge, Alert } from "@/components/ui";
import { OrderStatus, SHIPPING_METHOD_LABELS, ShippingMethod } from "@/types";
import { formatDate, formatCurrency } from "@/lib/utils";
import { useSiteConfig } from "@/hooks/useSiteConfig";

// 대시보드 통계
interface DashboardStats {
  totalOrders: number;
  inProgressOrders: number;
  completedOrders: number;
  monthlyOrders: number;
  monthlySpending: number;
  shippingByStatus: Record<string, number>;
  purchaseByStatus: Record<string, number>;
}

// 최근 주문
interface RecentOrder {
  id: string;
  orderNumber: string;
  trackingNumber: string;
  status: string;
  shippingMethod: ShippingMethod | null;
  warehouse: {
    code: string;
    name: string;
  };
  itemSummary: string;
  totalAmount: number | null;
  createdAt: string;
  shippedAt: string | null;
  type?: "delivery" | "purchase";
}

// 배송대행 프로세스 단계 정의
const SHIPPING_STEPS = [
  { label: "신규등록", statuses: ["REGISTERED"], color: "bg-blue-500", query: "REGISTERED" },
  { label: "입고대기", statuses: ["INBOUND_WAITING"], color: "bg-cyan-500", query: "INBOUND_WAITING" },
  { label: "검수중", statuses: ["INSPECTING", "INSPECTED"], color: "bg-yellow-500", query: "INSPECTING" },
  { label: "결제대기", statuses: ["PAYMENT_PENDING"], color: "bg-orange-500", query: "PAYMENT_PENDING" },
  { label: "결제완료", statuses: ["PAYMENT_COMPLETED"], color: "bg-emerald-500", query: "PAYMENT_COMPLETED" },
  { label: "배송중", statuses: ["PACKING", "SHIPPED"], color: "bg-purple-500", query: "SHIPPED" },
  { label: "배송완료", statuses: ["DELIVERED"], color: "bg-green-600", query: "DELIVERED" },
];

const PURCHASE_STEPS = [
  { label: "구매신청", statuses: ["REQUESTED"], color: "bg-blue-500", query: "REQUESTED" },
  { label: "구매접수", statuses: ["ACCEPTED"], color: "bg-cyan-500", query: "ACCEPTED" },
  { label: "결제대기", statuses: ["PAYMENT_WAITING"], color: "bg-orange-500", query: "PAYMENT_WAITING" },
  { label: "구매진행", statuses: ["PAYMENT_COMPLETED", "PURCHASING"], color: "bg-yellow-500", query: "PURCHASING" },
  { label: "중국배송", statuses: ["CN_SHIPPING"], color: "bg-purple-500", query: "CN_SHIPPING" },
  { label: "입고 대기", statuses: ["ARRIVED_WAREHOUSE"], color: "bg-teal-500", query: "ARRIVED_WAREHOUSE" },
  { label: "구매 완료", statuses: ["COMPLETED"], color: "bg-green-600", query: "COMPLETED" },
];

// 예외 상태 (있을 때만 표시)
const SHIPPING_EXCEPTION_STATUSES: Record<string, string> = {
  PARTIAL_ISSUE: "일부 이슈",
  ISSUE_HOLD: "이슈 보류",
  STORED: "보관중",
  CANCELLED: "취소",
  REFUNDED: "환불",
};

function ProcessFlow({
  title,
  steps,
  byStatus,
  tab,
  exceptionStatuses,
  onStepClick,
}: {
  title: string;
  steps: typeof SHIPPING_STEPS;
  byStatus: Record<string, number>;
  tab: string;
  exceptionStatuses?: Record<string, string>;
  onStepClick: (tab: string, status: string) => void;
}) {
  // 예외 상태 카운트
  const exceptions = exceptionStatuses
    ? Object.entries(exceptionStatuses)
        .map(([status, label]) => ({ status, label, count: byStatus[status] || 0 }))
        .filter((e) => e.count > 0)
    : [];

  return (
    <Card>
      <CardBody>
        <h3 className="text-sm font-semibold text-gray-500 dark:text-gray-400 mb-4">{title}</h3>
        {/* 프로세스 플로우 */}
        <div className="flex items-center gap-1 overflow-x-auto pb-2">
          {steps.map((step, idx) => {
            const count = step.statuses.reduce((sum, s) => sum + (byStatus[s] || 0), 0);
            const isActive = count > 0;
            return (
              <div key={step.label} className="flex items-center">
                <button
                  onClick={() => onStepClick(tab, step.query)}
                  className={`flex flex-col items-center px-3 py-2 rounded-lg transition-all min-w-[72px] ${
                    isActive
                      ? "bg-gray-50 dark:bg-gray-800 hover:bg-gray-100 dark:hover:bg-gray-700"
                      : "hover:bg-gray-50 dark:hover:bg-gray-800/50"
                  }`}
                >
                  <div
                    className={`w-9 h-9 rounded-full flex items-center justify-center text-sm font-bold transition-colors ${
                      isActive
                        ? `${step.color} text-white shadow-sm`
                        : "bg-gray-200 dark:bg-gray-700 text-gray-400 dark:text-gray-400"
                    }`}
                  >
                    {count}
                  </div>
                  <span
                    className={`text-xs mt-1.5 whitespace-nowrap ${
                      isActive
                        ? "text-gray-900 dark:text-white font-medium"
                        : "text-gray-400 dark:text-gray-400"
                    }`}
                  >
                    {step.label}
                  </span>
                </button>
                {idx < steps.length - 1 && (
                  <ChevronRight className="w-4 h-4 text-gray-300 dark:text-gray-600 shrink-0" />
                )}
              </div>
            );
          })}
        </div>
        {/* 예외 상태 배지 */}
        {exceptions.length > 0 && (
          <div className="flex flex-wrap gap-2 mt-3 pt-3 border-t border-gray-100 dark:border-gray-700">
            {exceptions.map((e) => (
              <button
                key={e.status}
                onClick={() => onStepClick(tab, e.status)}
                className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-medium bg-amber-50 text-amber-700 dark:bg-amber-900/30 dark:text-amber-400 hover:bg-amber-100 dark:hover:bg-amber-900/50 transition-colors"
              >
                {e.label}
                <span className="bg-amber-200 dark:bg-amber-800 px-1.5 py-0.5 rounded-full text-[10px]">
                  {e.count}
                </span>
              </button>
            ))}
          </div>
        )}
      </CardBody>
    </Card>
  );
}

export default function DashboardPage() {
  const router = useRouter();
  const { siteConfig } = useSiteConfig();
  const { data: statsData, error: statsError, isLoading: statsLoading, mutate: mutateStats } = useSWR<{ success: boolean; data: DashboardStats }>("/api/dashboard/stats");
  const { data: ordersData, error: ordersError, isLoading: ordersLoading, mutate: mutateOrders } = useSWR<{ success: boolean; data: RecentOrder[] }>("/api/dashboard/recent-orders?limit=5");

  const stats = statsData?.data ?? null;
  const recentOrders = ordersData?.data ?? [];
  const loading = statsLoading || ordersLoading;
  const error = statsError?.message || ordersError?.message || null;

  const fetchData = () => {
    mutateStats();
    mutateOrders();
  };

  const handleStepClick = (tab: string, status: string) => {
    router.push(`/progress?tab=${tab}&status=${status}`);
  };

  const statCards = useMemo(() => stats ? [
    {
      label: "전체 주문",
      value: stats.totalOrders,
      icon: Package,
      color: "bg-blue-500",
      href: "/progress",
    },
    {
      label: "이번 달 주문",
      value: stats.monthlyOrders,
      icon: Clock,
      color: "bg-yellow-500",
      href: "/progress",
    },
    {
      label: "진행 중",
      value: stats.inProgressOrders,
      icon: Truck,
      color: "bg-purple-500",
      href: "/progress?type=delivery",
    },
    {
      label: "완료",
      value: stats.completedOrders,
      icon: CheckCircle,
      color: "bg-green-500",
      href: "/progress?status=DELIVERED&type=delivery",
    },
  ] : [], [stats]);

  return (
    <div className="space-y-6">
      {/* 환영 메시지 */}
      <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold text-gray-900 dark:text-white">대시보드</h1>
          <p className="text-gray-600 dark:text-gray-400 mt-1">
            안녕하세요! {siteConfig.siteName} 배송대행 서비스입니다.
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <Button variant="secondary" size="sm" onClick={fetchData}>
            <RefreshCw className={`w-4 h-4 mr-1 ${loading ? "animate-spin" : ""}`} />
            새로고침
          </Button>
          <Link href="/orders/new">
            <Button>
              <Plus className="w-4 h-4 mr-2" />
              새 주문 등록
            </Button>
          </Link>
        </div>
      </div>

      {/* 에러 메시지 */}
      {error && (
        <Alert variant="error">
          <AlertCircle className="w-4 h-4" />
          <span>{error}</span>
        </Alert>
      )}

      {/* 통계 카드 */}
      {loading ? (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
          {[1, 2, 3, 4].map((i) => (
            <Card key={i} className="animate-pulse">
              <CardBody>
                <div className="h-16 bg-gray-200 dark:bg-gray-700 rounded" />
              </CardBody>
            </Card>
          ))}
        </div>
      ) : stats && (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
          {statCards.map((stat) => (
            <Link key={stat.label} href={stat.href}>
              <Card className="hover:shadow-md transition-shadow cursor-pointer">
                <CardBody>
                  <div className="flex items-center justify-between">
                    <div>
                      <p className="text-sm text-gray-500 dark:text-gray-400">{stat.label}</p>
                      <p className="text-2xl font-bold text-gray-900 dark:text-white mt-1">
                        {stat.value}
                      </p>
                    </div>
                    <div className={`p-3 rounded-full ${stat.color}`}>
                      <stat.icon className="w-6 h-6 text-white" />
                    </div>
                  </div>
                </CardBody>
              </Card>
            </Link>
          ))}
        </div>
      )}

      {/* 이번 달 지출 */}
      {stats && (
        <Card>
          <CardBody>
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-4">
                <div className="p-3 rounded-full bg-emerald-100 dark:bg-emerald-900/30">
                  <TrendingUp className="w-6 h-6 text-emerald-600" />
                </div>
                <div>
                  <p className="text-sm text-gray-500 dark:text-gray-400">이번 달 배송비 지출</p>
                  <p className="text-xl font-bold text-gray-900 dark:text-white">
                    {formatCurrency(stats.monthlySpending)}
                  </p>
                </div>
              </div>
              <Link href="/orders" className="text-sm text-blue-600 hover:underline">
                상세 내역 보기
              </Link>
            </div>
          </CardBody>
        </Card>
      )}

      {/* 프로세스 진행상황 */}
      {stats && (
        <div className="space-y-4">
          <ProcessFlow
            title="구매대행 프로세스"
            steps={PURCHASE_STEPS}
            byStatus={stats.purchaseByStatus ?? {}}
            tab="purchase"
            onStepClick={handleStepClick}
          />
          <ProcessFlow
            title="배송대행 프로세스"
            steps={SHIPPING_STEPS}
            byStatus={stats.shippingByStatus ?? {}}
            tab="shipping"
            exceptionStatuses={SHIPPING_EXCEPTION_STATUSES}
            onStepClick={handleStepClick}
          />
        </div>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* 최근 주문 */}
        <div className="lg:col-span-2">
          <Card>
            <CardBody>
              <div className="flex items-center justify-between mb-4">
                <h2 className="text-lg font-semibold text-gray-900 dark:text-white">최근 주문</h2>
                <Link
                  href="/orders"
                  className="text-sm text-blue-600 hover:underline flex items-center gap-1"
                >
                  전체 보기 <ArrowRight className="w-4 h-4" />
                </Link>
              </div>

              {loading ? (
                <div className="space-y-3">
                  {[1, 2, 3].map((i) => (
                    <div key={i} className="animate-pulse h-16 bg-gray-200 dark:bg-gray-700 rounded" />
                  ))}
                </div>
              ) : recentOrders.length === 0 ? (
                <div className="text-center py-8">
                  <Package className="w-12 h-12 mx-auto text-gray-300 dark:text-gray-600 mb-4" />
                  <p className="text-gray-500 dark:text-gray-400">아직 주문이 없습니다.</p>
                  <Link href="/orders/new">
                    <Button variant="secondary" className="mt-4">
                      <Plus className="w-4 h-4 mr-2" />
                      첫 주문 등록하기
                    </Button>
                  </Link>
                </div>
              ) : (
                <div className="space-y-3">
                  {recentOrders.map((order) => (
                    <Link
                      key={order.id}
                      href={order.type === "purchase" ? `/purchase-orders/${order.id}` : `/orders/${order.id}`}
                      className="block"
                    >
                      <div className="flex items-center justify-between p-3 rounded-lg hover:bg-gray-50 dark:hover:bg-gray-800 transition-colors">
                        <div className="flex items-center gap-3">
                          <div className="w-10 h-10 rounded-full bg-gray-100 dark:bg-gray-700 flex items-center justify-center">
                            <Package className="w-5 h-5 text-gray-500 dark:text-gray-400" />
                          </div>
                          <div>
                            <div className="flex items-center gap-2">
                              <span className="font-medium text-gray-900 dark:text-white">
                                {order.orderNumber}
                              </span>
                              <StatusBadge status={order.status as OrderStatus} />
                              <span className={`text-[10px] px-1.5 py-0.5 rounded font-medium ${order.type === "purchase" ? "bg-pink-100 text-pink-700 dark:bg-pink-900/30 dark:text-pink-400" : "bg-blue-100 text-blue-700 dark:bg-blue-900/30 dark:text-blue-400"}`}>
                                {order.type === "purchase" ? "구매" : "배송"}
                              </span>
                            </div>
                            <p className="text-sm text-gray-500 dark:text-gray-400">
                              {order.itemSummary} ·{" "}
                              {order.shippingMethod ? SHIPPING_METHOD_LABELS[order.shippingMethod] : "보관"}
                            </p>
                          </div>
                        </div>
                        <div className="text-right">
                          <p className="font-medium text-gray-900 dark:text-white">
                            {order.totalAmount ? formatCurrency(order.totalAmount) : "-"}
                          </p>
                          <p className="text-sm text-gray-500 dark:text-gray-400">
                            {formatDate(order.createdAt)}
                          </p>
                        </div>
                      </div>
                    </Link>
                  ))}
                </div>
              )}
            </CardBody>
          </Card>
        </div>

        {/* 빠른 메뉴 */}
        <div>
          <Card>
            <CardBody>
              <h2 className="text-lg font-semibold text-gray-900 dark:text-white mb-4">
                빠른 메뉴
              </h2>
              <div className="space-y-2">
                <Link href="/orders/new">
                  <Button variant="secondary" className="w-full justify-start">
                    <Plus className="w-4 h-4 mr-2" />새 주문 등록
                  </Button>
                </Link>
                <Link href="/addresses">
                  <Button variant="secondary" className="w-full justify-start">
                    <MapPin className="w-4 h-4 mr-2" />
                    배송지 관리
                  </Button>
                </Link>
                <Link href="/orders">
                  <Button variant="secondary" className="w-full justify-start">
                    <Package className="w-4 h-4 mr-2" />
                    주문 내역
                  </Button>
                </Link>
              </div>
            </CardBody>
          </Card>
        </div>
      </div>
    </div>
  );
}
