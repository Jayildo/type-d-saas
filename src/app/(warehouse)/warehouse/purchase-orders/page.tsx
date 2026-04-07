"use client";

import { useState } from "react";
import Link from "next/link";
import useSWR from "swr";
import {
  Truck,
  Search,
  RefreshCw,
  AlertCircle,
  ChevronLeft,
  ChevronRight,
} from "lucide-react";
import {
  Button,
  Card,
  CardHeader,
  CardTitle,
  CardBody,
  Alert,
} from "@/components/ui";
import { fetcher } from "@/lib/fetcher";
import { formatDate, formatCurrency, cn } from "@/lib/utils";
import {
  PurchaseStatus,
  PURCHASE_STATUS_LABELS,
  PURCHASE_STATUS_COLORS,
} from "@/types";

const STATUS_TABS: { label: string; value: string | null }[] = [
  { label: "전체", value: null },
  { label: "신청", value: "REQUESTED" },
  { label: "접수", value: "ACCEPTED" },
  { label: "결제대기", value: "PAYMENT_WAITING" },
  { label: "결제완료", value: "PAYMENT_COMPLETED" },
  { label: "구매중", value: "PURCHASING" },
  { label: "배송중", value: "CN_SHIPPING" },
  { label: "입고대기", value: "ARRIVED_WAREHOUSE" },
  { label: "완료", value: "COMPLETED" },
];

export default function WarehousePurchaseOrdersPage() {
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState<string | null>(null);
  const [page, setPage] = useState(1);
  const limit = 20;

  const queryParams = new URLSearchParams();
  queryParams.set("page", String(page));
  queryParams.set("limit", String(limit));
  if (statusFilter) queryParams.set("status", statusFilter);
  if (search) queryParams.set("search", search);

  const { data, error, isLoading, mutate } = useSWR(
    `/api/purchase-orders?${queryParams.toString()}`,
    fetcher,
    { refreshInterval: 60000, revalidateOnFocus: false, dedupingInterval: 10000 }
  );

  const orders = data?.data || [];
  const meta = data?.meta || { page: 1, total: 0, totalPages: 1 };

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold text-gray-900 dark:text-white flex items-center gap-2">
            <Truck className="w-7 h-7" />
            구매대행 처리
          </h1>
          <p className="text-sm text-gray-500 dark:text-gray-400 mt-1">
            구매대행 주문을 확인하고 처리합니다.
          </p>
        </div>
        <Button variant="ghost" onClick={() => mutate()}>
          <RefreshCw className={`w-4 h-4 mr-2 ${isLoading ? "animate-spin" : ""}`} />
          새로고침
        </Button>
      </div>

      {/* 상태 필터 탭 */}
      <div className="flex gap-2 overflow-x-auto pb-1">
        {STATUS_TABS.map((tab) => (
          <button
            key={tab.value ?? "all"}
            onClick={() => { setStatusFilter(tab.value); setPage(1); }}
            className={cn(
              "px-4 py-2 rounded-lg text-sm font-medium whitespace-nowrap transition-colors",
              statusFilter === tab.value
                ? "bg-blue-600 text-white"
                : "bg-gray-100 text-gray-600 hover:bg-gray-200 dark:bg-gray-800 dark:text-gray-300 dark:hover:bg-gray-700"
            )}
          >
            {tab.label}
          </button>
        ))}
      </div>

      {/* 검색 */}
      <Card>
        <CardBody>
          <div className="relative">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-400" />
            <input
              type="text"
              placeholder="주문번호 또는 상품명으로 검색"
              value={search}
              onChange={(e) => { setSearch(e.target.value); setPage(1); }}
              className="w-full pl-10 pr-4 py-2 border border-gray-300 dark:border-gray-600 rounded-lg text-sm bg-white dark:bg-gray-800 text-gray-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-blue-500"
            />
          </div>
        </CardBody>
      </Card>

      {error && (
        <Alert variant="error">
          <AlertCircle className="w-4 h-4" />
          <span>데이터를 불러오는데 실패했습니다.</span>
        </Alert>
      )}

      {/* 주문 목록 */}
      <Card>
        <CardHeader>
          <CardTitle>구매대행 주문 ({meta.total})</CardTitle>
        </CardHeader>
        <CardBody className="p-0">
          {isLoading ? (
            <div className="p-8 text-center text-gray-500">
              <RefreshCw className="w-6 h-6 mx-auto mb-2 animate-spin" />
              로딩 중...
            </div>
          ) : orders.length === 0 ? (
            <div className="p-8 text-center text-gray-500 dark:text-gray-400">
              구매대행 주문이 없습니다.
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead className="bg-gray-50 dark:bg-gray-800">
                  <tr>
                    <th className="px-4 py-3 text-left font-medium text-gray-600 dark:text-gray-300">주문번호</th>
                    <th className="px-4 py-3 text-left font-medium text-gray-600 dark:text-gray-300">고객명</th>
                    <th className="px-4 py-3 text-center font-medium text-gray-600 dark:text-gray-300">상태</th>
                    <th className="px-4 py-3 text-left font-medium text-gray-600 dark:text-gray-300">상품</th>
                    <th className="px-4 py-3 text-right font-medium text-gray-600 dark:text-gray-300">금액</th>
                    <th className="px-4 py-3 text-center font-medium text-gray-600 dark:text-gray-300">신청일</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-gray-100 dark:divide-gray-700">
                  {orders.map((order: Record<string, unknown>) => (
                    <tr key={order.id as string} className="hover:bg-gray-50 dark:hover:bg-gray-800 transition-colors">
                      <td className="px-4 py-3">
                        <Link
                          href={`/warehouse/purchase-orders/${order.id}`}
                          className="font-medium text-blue-600 hover:text-blue-800"
                        >
                          {order.purchaseOrderNumber as string}
                        </Link>
                      </td>
                      <td className="px-4 py-3 text-gray-700 dark:text-gray-300">
                        {(order.user as Record<string, string>)?.name || "-"}
                      </td>
                      <td className="px-4 py-3 text-center">
                        <span className={cn(
                          "text-xs px-2 py-1 rounded-full font-medium",
                          PURCHASE_STATUS_COLORS[order.status as PurchaseStatus] || "bg-gray-100 text-gray-800"
                        )}>
                          {PURCHASE_STATUS_LABELS[order.status as PurchaseStatus] || order.status as string}
                        </span>
                      </td>
                      <td className="px-4 py-3 text-gray-700 dark:text-gray-300">
                        {order.itemSummary as string}
                      </td>
                      <td className="px-4 py-3 text-right text-gray-700 dark:text-gray-300">
                        {order.totalAmountKRW
                          ? formatCurrency(order.totalAmountKRW as number)
                          : "-"}
                      </td>
                      <td className="px-4 py-3 text-center text-gray-500 dark:text-gray-400">
                        {formatDate(order.createdAt as string)}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </CardBody>
      </Card>

      {/* 페이지네이션 */}
      {meta.totalPages > 1 && (
        <div className="flex items-center justify-center gap-2">
          <Button
            variant="ghost"
            size="sm"
            disabled={page <= 1}
            onClick={() => setPage((p) => p - 1)}
          >
            <ChevronLeft className="w-4 h-4" />
          </Button>
          <span className="text-sm text-gray-600 dark:text-gray-400">
            {page} / {meta.totalPages}
          </span>
          <Button
            variant="ghost"
            size="sm"
            disabled={page >= meta.totalPages}
            onClick={() => setPage((p) => p + 1)}
          >
            <ChevronRight className="w-4 h-4" />
          </Button>
        </div>
      )}
    </div>
  );
}
