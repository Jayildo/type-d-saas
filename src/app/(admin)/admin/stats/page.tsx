"use client";

import { useState } from "react";
import useSWR from "swr";
import {
  Package,
  DollarSign,
  Users,
  ShoppingCart,
  Loader2,
  AlertCircle,
} from "lucide-react";
import { Card, CardBody } from "@/components/ui";
import { formatCurrency } from "@/lib/utils";
import { ORDER_STATUS_LABELS, PURCHASE_STATUS_LABELS, OrderStatus, PurchaseStatus } from "@/types";

type DateRange = "today" | "week" | "month" | "quarter" | "year";

interface StatsResponse {
  success: boolean;
  data: {
    orderStats: Record<string, number>;
    totalOrders: number;
    revenue: number;
    userStats: {
      total: number;
      newInPeriod: number;
    };
    purchaseStats: Record<string, number>;
    totalPurchaseOrders: number;
  };
}

const DATE_RANGE_OPTIONS: { value: DateRange; label: string }[] = [
  { value: "today", label: "오늘" },
  { value: "week", label: "이번 주" },
  { value: "month", label: "이번 달" },
  { value: "quarter", label: "분기" },
  { value: "year", label: "올해" },
];

const ORDER_STATUS_ORDER: string[] = [
  "REGISTERED",
  "INBOUND_WAITING",
  "INSPECTING",
  "INSPECTED",
  "PAYMENT_PENDING",
  "PAYMENT_COMPLETED",
  "PACKING",
  "SHIPPED",
  "DELIVERED",
  "CANCELLED",
  "REFUNDED",
];

const PURCHASE_STATUS_ORDER: string[] = [
  "REQUESTED",
  "ACCEPTED",
  "PAYMENT_WAITING",
  "PAYMENT_COMPLETED",
  "PURCHASING",
  "CN_SHIPPING",
  "ARRIVED_WAREHOUSE",
  "COMPLETED",
  "CANCELLED",
];

const STATUS_BAR_COLORS: Record<string, string> = {
  REGISTERED: "bg-gray-400",
  INBOUND_WAITING: "bg-blue-400",
  INSPECTING: "bg-yellow-400",
  INSPECTED: "bg-green-400",
  PAYMENT_PENDING: "bg-purple-400",
  PAYMENT_COMPLETED: "bg-indigo-400",
  PACKING: "bg-cyan-400",
  SHIPPED: "bg-teal-400",
  DELIVERED: "bg-emerald-500",
  CANCELLED: "bg-gray-300",
  REFUNDED: "bg-pink-400",
  REQUESTED: "bg-gray-400",
  ACCEPTED: "bg-blue-400",
  PAYMENT_WAITING: "bg-purple-400",
  PURCHASING: "bg-yellow-400",
  CN_SHIPPING: "bg-cyan-400",
  ARRIVED_WAREHOUSE: "bg-green-500",
  COMPLETED: "bg-emerald-500",
};

export default function AdminStatsPage() {
  const [dateRange, setDateRange] = useState<DateRange>("month");

  const { data: json, error: fetchError, isLoading } = useSWR<StatsResponse>(
    `/api/admin/stats?period=${dateRange}`
  );

  const stats = json?.data ?? null;
  const error = fetchError?.message || (json && !json.success ? "데이터를 불러올 수 없습니다." : null);

  return (
    <div className="space-y-6">
      {/* 헤더 */}
      <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold text-gray-900 dark:text-white">통계</h1>
          <p className="text-gray-600 dark:text-gray-400 mt-1">서비스 운영 현황을 한눈에 확인하세요</p>
        </div>
        <div className="flex items-center gap-2 bg-white dark:bg-gray-800 rounded-lg border dark:border-gray-700 p-1">
          {DATE_RANGE_OPTIONS.map((option) => (
            <button
              key={option.value}
              onClick={() => setDateRange(option.value)}
              className={`px-3 py-1.5 text-sm rounded-md transition-colors ${
                dateRange === option.value
                  ? "bg-blue-600 text-white"
                  : "text-gray-600 dark:text-gray-400 hover:bg-gray-100 dark:hover:bg-gray-700"
              }`}
            >
              {option.label}
            </button>
          ))}
        </div>
      </div>

      {isLoading && (
        <div className="flex justify-center items-center py-20">
          <Loader2 className="w-8 h-8 animate-spin text-blue-600" />
        </div>
      )}

      {error && (
        <div className="bg-red-50 dark:bg-red-900/20 border border-red-200 dark:border-red-800 rounded-xl p-6 text-center">
          <AlertCircle className="w-10 h-10 text-red-400 mx-auto mb-3" />
          <p className="text-red-700 dark:text-red-400 font-medium">{error}</p>
        </div>
      )}

      {stats && (
        <>
          {/* 주요 지표 */}
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
            <Card>
              <CardBody>
                <div className="flex items-start justify-between">
                  <div>
                    <p className="text-sm text-gray-500 dark:text-gray-400">총 주문</p>
                    <p className="text-2xl font-bold text-gray-900 dark:text-white mt-1">
                      {stats.totalOrders.toLocaleString()}건
                    </p>
                  </div>
                  <div className="p-3 rounded-full bg-blue-100 dark:bg-blue-900/30">
                    <Package className="w-6 h-6 text-blue-600 dark:text-blue-400" />
                  </div>
                </div>
              </CardBody>
            </Card>

            <Card>
              <CardBody>
                <div className="flex items-start justify-between">
                  <div>
                    <p className="text-sm text-gray-500 dark:text-gray-400">총 매출</p>
                    <p className="text-2xl font-bold text-gray-900 dark:text-white mt-1">
                      {formatCurrency(stats.revenue)}
                    </p>
                  </div>
                  <div className="p-3 rounded-full bg-green-100 dark:bg-green-900/30">
                    <DollarSign className="w-6 h-6 text-green-600 dark:text-green-400" />
                  </div>
                </div>
              </CardBody>
            </Card>

            <Card>
              <CardBody>
                <div className="flex items-start justify-between">
                  <div>
                    <p className="text-sm text-gray-500 dark:text-gray-400">사용자</p>
                    <p className="text-2xl font-bold text-gray-900 dark:text-white mt-1">
                      {stats.userStats.total.toLocaleString()}명
                    </p>
                    <p className="text-sm text-gray-500 dark:text-gray-400 mt-1">
                      신규 +{stats.userStats.newInPeriod}명
                    </p>
                  </div>
                  <div className="p-3 rounded-full bg-purple-100 dark:bg-purple-900/30">
                    <Users className="w-6 h-6 text-purple-600 dark:text-purple-400" />
                  </div>
                </div>
              </CardBody>
            </Card>

            <Card>
              <CardBody>
                <div className="flex items-start justify-between">
                  <div>
                    <p className="text-sm text-gray-500 dark:text-gray-400">구매대행</p>
                    <p className="text-2xl font-bold text-gray-900 dark:text-white mt-1">
                      {stats.totalPurchaseOrders.toLocaleString()}건
                    </p>
                  </div>
                  <div className="p-3 rounded-full bg-orange-100 dark:bg-orange-900/30">
                    <ShoppingCart className="w-6 h-6 text-orange-600 dark:text-orange-400" />
                  </div>
                </div>
              </CardBody>
            </Card>
          </div>

          {/* 상세 통계 */}
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            {/* 배송대행 주문 상태 분포 */}
            <Card>
              <CardBody>
                <h2 className="text-lg font-semibold text-gray-900 dark:text-white mb-4">
                  배송대행 주문 상태
                </h2>
                {stats.totalOrders === 0 ? (
                  <p className="text-sm text-gray-400 dark:text-gray-500 py-8 text-center">
                    해당 기간에 주문이 없습니다.
                  </p>
                ) : (
                  <div className="space-y-3">
                    {ORDER_STATUS_ORDER.filter((s) => (stats.orderStats[s] || 0) > 0).map((statusKey) => {
                      const count = stats.orderStats[statusKey] || 0;
                      const pct = stats.totalOrders > 0 ? (count / stats.totalOrders) * 100 : 0;
                      const label = ORDER_STATUS_LABELS[statusKey as OrderStatus] || statusKey;
                      return (
                        <div key={statusKey}>
                          <div className="flex justify-between text-sm mb-1">
                            <span className="text-gray-700 dark:text-gray-300">{label}</span>
                            <span className="font-medium text-gray-900 dark:text-white">
                              {count}건 ({pct.toFixed(1)}%)
                            </span>
                          </div>
                          <div className="w-full bg-gray-200 dark:bg-gray-700 rounded-full h-2">
                            <div
                              className={`${STATUS_BAR_COLORS[statusKey] || "bg-gray-400"} h-2 rounded-full transition-all`}
                              style={{ width: `${pct}%` }}
                            />
                          </div>
                        </div>
                      );
                    })}
                  </div>
                )}
              </CardBody>
            </Card>

            {/* 구매대행 주문 상태 분포 */}
            <Card>
              <CardBody>
                <h2 className="text-lg font-semibold text-gray-900 dark:text-white mb-4">
                  구매대행 주문 상태
                </h2>
                {stats.totalPurchaseOrders === 0 ? (
                  <p className="text-sm text-gray-400 dark:text-gray-500 py-8 text-center">
                    해당 기간에 구매대행 주문이 없습니다.
                  </p>
                ) : (
                  <div className="space-y-3">
                    {PURCHASE_STATUS_ORDER.filter((s) => (stats.purchaseStats[s] || 0) > 0).map((statusKey) => {
                      const count = stats.purchaseStats[statusKey] || 0;
                      const pct = stats.totalPurchaseOrders > 0 ? (count / stats.totalPurchaseOrders) * 100 : 0;
                      const label = PURCHASE_STATUS_LABELS[statusKey as PurchaseStatus] || statusKey;
                      return (
                        <div key={statusKey}>
                          <div className="flex justify-between text-sm mb-1">
                            <span className="text-gray-700 dark:text-gray-300">{label}</span>
                            <span className="font-medium text-gray-900 dark:text-white">
                              {count}건 ({pct.toFixed(1)}%)
                            </span>
                          </div>
                          <div className="w-full bg-gray-200 dark:bg-gray-700 rounded-full h-2">
                            <div
                              className={`${STATUS_BAR_COLORS[statusKey] || "bg-gray-400"} h-2 rounded-full transition-all`}
                              style={{ width: `${pct}%` }}
                            />
                          </div>
                        </div>
                      );
                    })}
                  </div>
                )}
              </CardBody>
            </Card>
          </div>

          {/* 주문 현황 요약 */}
          <Card>
            <CardBody>
              <h2 className="text-lg font-semibold text-gray-900 dark:text-white mb-4">주문 현황 요약</h2>
              <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
                <div className="p-4 bg-green-50 dark:bg-green-900/20 rounded-lg text-center">
                  <p className="text-sm text-gray-600 dark:text-gray-400">배송 완료</p>
                  <p className="text-xl font-bold text-green-600 dark:text-green-400 mt-1">
                    {(stats.orderStats["DELIVERED"] || 0).toLocaleString()}건
                  </p>
                </div>
                <div className="p-4 bg-yellow-50 dark:bg-yellow-900/20 rounded-lg text-center">
                  <p className="text-sm text-gray-600 dark:text-gray-400">처리 중</p>
                  <p className="text-xl font-bold text-yellow-600 dark:text-yellow-400 mt-1">
                    {(
                      stats.totalOrders -
                      (stats.orderStats["DELIVERED"] || 0) -
                      (stats.orderStats["CANCELLED"] || 0) -
                      (stats.orderStats["REFUNDED"] || 0)
                    ).toLocaleString()}건
                  </p>
                </div>
                <div className="p-4 bg-red-50 dark:bg-red-900/20 rounded-lg text-center">
                  <p className="text-sm text-gray-600 dark:text-gray-400">취소/환불</p>
                  <p className="text-xl font-bold text-red-600 dark:text-red-400 mt-1">
                    {(
                      (stats.orderStats["CANCELLED"] || 0) +
                      (stats.orderStats["REFUNDED"] || 0)
                    ).toLocaleString()}건
                  </p>
                </div>
                <div className="p-4 bg-purple-50 dark:bg-purple-900/20 rounded-lg text-center">
                  <p className="text-sm text-gray-600 dark:text-gray-400">결제 대기</p>
                  <p className="text-xl font-bold text-purple-600 dark:text-purple-400 mt-1">
                    {(stats.orderStats["PAYMENT_PENDING"] || 0).toLocaleString()}건
                  </p>
                </div>
              </div>
            </CardBody>
          </Card>
        </>
      )}
    </div>
  );
}
