"use client";

import useSWR from "swr";
import Link from "next/link";
import {
  Package,
  ArrowRightFromLine,
  Boxes,
  DollarSign,
  Users,
  AlertCircle,
  ShoppingCart,
} from "lucide-react";
import { StatusBadge } from "@/components/ui";
import { formatCurrency, formatDate } from "@/lib/utils";
import { OrderStatus, ORDER_STATUS_LABELS, ORDER_STATUS_COLORS } from "@/types";

interface DashboardData {
  orders: {
    total: number;
    byStatus: Array<{ status: string; _count: { _all: number } }>;
  };
  outbounds: {
    total: number;
    byStatus: Array<{ status: string; _count: { _all: number } }>;
  };
  stocks: {
    totalItems: number;
    totalQty: number;
    availableQty: number;
  };
  users: {
    byRole: Array<{ role: string; _count: { _all: number } }>;
    total: number;
  };
  recentOrders: Array<{
    id: string;
    orderNumber: string;
    status: string;
    createdAt: string;
    user: { name: string };
    totalAmount: number | null;
  }>;
  recentOutbounds: Array<{
    id: string;
    outboundNumber: string;
    status: string;
    createdAt: string;
    user: { name: string };
    totalAmount: number | null;
  }>;
  purchaseOrders: {
    total: number;
    byStatus: Array<{ status: string; _count: { _all: number } }>;
  };
  recentPurchaseOrders: Array<{
    id: string;
    orderNumber: string;
    status: string;
    createdAt: string;
    user: { name: string };
    totalAmount: number | null;
  }>;
  monthlyRevenue: number;
}

const PURCHASE_STATUS_LABELS: Record<string, string> = {
  REQUESTED: "구매신청",
  ACCEPTED: "구매접수",
  PAYMENT_WAITING: "결제대기",
  PAYMENT_COMPLETED: "결제완료",
  PURCHASING: "구매진행",
  CN_SHIPPING: "중국배송",
  ARRIVED_WAREHOUSE: "입고 완료",
  COMPLETED: "구매 완료",
  CANCELLED: "취소",
};

const PURCHASE_STATUS_COLORS: Record<string, string> = {
  REQUESTED: "bg-gray-100 text-gray-700",
  ACCEPTED: "bg-blue-100 text-blue-700",
  PAYMENT_WAITING: "bg-yellow-100 text-yellow-700",
  PAYMENT_COMPLETED: "bg-green-100 text-green-700",
  PURCHASING: "bg-indigo-100 text-indigo-700",
  CN_SHIPPING: "bg-purple-100 text-purple-700",
  ARRIVED_WAREHOUSE: "bg-teal-100 text-teal-700",
  COMPLETED: "bg-emerald-100 text-emerald-700",
  CANCELLED: "bg-red-100 text-red-700",
};

const ROLE_LABELS: Record<string, string> = {
  CUSTOMER: "고객",
  WAREHOUSE: "창고담당자",
  ADMIN: "관리자",
};

export default function AdminDashboardPage() {
  const { data: json, error: fetchError, isLoading: loading } = useSWR<{ success: boolean; data: DashboardData; error?: { message: string } }>("/api/admin/dashboard");

  const data = json?.data ?? null;
  const error = fetchError?.message || (json && !json.success ? (json.error?.message || "데이터를 불러올 수 없습니다.") : null);

  if (loading) {
    return (
      <div className="flex justify-center items-center py-20">
        <div className="animate-spin rounded-full h-10 w-10 border-b-2 border-blue-600"></div>
      </div>
    );
  }

  if (error || !data) {
    return (
      <div className="p-6 max-w-7xl mx-auto">
        <div className="bg-red-50 dark:bg-red-900/20 border border-red-200 dark:border-red-800 rounded-xl p-6 text-center">
          <AlertCircle className="w-10 h-10 text-red-400 mx-auto mb-3" />
          <p className="text-red-700 dark:text-red-400 font-medium">{error || "데이터를 불러올 수 없습니다."}</p>
        </div>
      </div>
    );
  }

  const getStatusCount = (
    byStatus: Array<{ status: string; _count: { _all: number } }>,
    status: string
  ) => {
    return byStatus.find((s) => s.status === status)?._count._all || 0;
  };

  const getRoleCount = (role: string) => {
    return data.users.byRole.find((r) => r.role === role)?._count._all || 0;
  };

  return (
    <div className="p-6 max-w-7xl mx-auto">
      <div className="mb-6">
        <h1 className="text-2xl font-bold text-gray-900 dark:text-white">관리자 대시보드</h1>
        <p className="text-gray-600 dark:text-gray-400 mt-1">플랫폼 전체 현황을 한 눈에 확인하세요</p>
      </div>

      {/* Summary Cards */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-5 gap-4 mb-6">
        <Link href="/admin/orders" className="bg-white dark:bg-gray-800 rounded-xl shadow-sm border dark:border-gray-700 p-4 hover:shadow-md transition-shadow cursor-pointer">
          <div className="flex items-center gap-3">
            <div className="p-3 bg-blue-100 rounded-lg">
              <Package className="w-6 h-6 text-blue-600" />
            </div>
            <div>
              <p className="text-sm text-gray-500 dark:text-gray-400">총 주문</p>
              <p className="text-2xl font-bold text-gray-900 dark:text-white">{(data.orders.total + (data.purchaseOrders?.total ?? 0)).toLocaleString()}</p>
            </div>
          </div>
        </Link>
        <Link href="/warehouse/outbound" className="bg-white dark:bg-gray-800 rounded-xl shadow-sm border dark:border-gray-700 p-4 hover:shadow-md transition-shadow cursor-pointer">
          <div className="flex items-center gap-3">
            <div className="p-3 bg-green-100 rounded-lg">
              <ArrowRightFromLine className="w-6 h-6 text-green-600" />
            </div>
            <div>
              <p className="text-sm text-gray-500 dark:text-gray-400">출고 요청</p>
              <p className="text-2xl font-bold text-gray-900 dark:text-white">{data.outbounds.total.toLocaleString()}</p>
            </div>
          </div>
        </Link>
        <Link href="/warehouse/inventory" className="bg-white dark:bg-gray-800 rounded-xl shadow-sm border dark:border-gray-700 p-4 hover:shadow-md transition-shadow cursor-pointer">
          <div className="flex items-center gap-3">
            <div className="p-3 bg-orange-100 rounded-lg">
              <Boxes className="w-6 h-6 text-orange-600" />
            </div>
            <div>
              <p className="text-sm text-gray-500 dark:text-gray-400">총 재고</p>
              <p className="text-2xl font-bold text-gray-900 dark:text-white">{data.stocks.totalQty.toLocaleString()}</p>
            </div>
          </div>
        </Link>
        <div className="bg-white dark:bg-gray-800 rounded-xl shadow-sm border dark:border-gray-700 p-4">
          <div className="flex items-center gap-3">
            <div className="p-3 bg-purple-100 rounded-lg">
              <DollarSign className="w-6 h-6 text-purple-600" />
            </div>
            <div>
              <p className="text-sm text-gray-500 dark:text-gray-400">이번 달 매출</p>
              <p className="text-2xl font-bold text-gray-900 dark:text-white">{formatCurrency(data.monthlyRevenue)}</p>
            </div>
          </div>
        </div>
        <Link href="/admin/purchase-orders" className="bg-white dark:bg-gray-800 rounded-xl shadow-sm border dark:border-gray-700 p-4 hover:shadow-md transition-shadow cursor-pointer">
          <div className="flex items-center gap-3">
            <div className="p-3 bg-pink-100 rounded-lg">
              <ShoppingCart className="w-6 h-6 text-pink-600" />
            </div>
            <div>
              <p className="text-sm text-gray-500 dark:text-gray-400">구매대행</p>
              <p className="text-2xl font-bold text-gray-900 dark:text-white">{(data.purchaseOrders?.total ?? 0).toLocaleString()}</p>
            </div>
          </div>
        </Link>
      </div>

      {/* Status Distribution */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6 mb-6">
        <div className="bg-white dark:bg-gray-800 rounded-xl shadow-sm border dark:border-gray-700 p-6">
          <h2 className="text-lg font-semibold text-gray-900 dark:text-white mb-4">주문 상태 현황</h2>
          <div className="flex flex-wrap gap-2">
            {Object.values(OrderStatus).map((status) => {
              const count = getStatusCount(data.orders.byStatus, status);
              if (count === 0) return null;
              return (
                <span
                  key={status}
                  className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full text-sm font-medium ${ORDER_STATUS_COLORS[status]}`}
                >
                  {ORDER_STATUS_LABELS[status]}
                  <span className="font-bold">{count}</span>
                </span>
              );
            })}
            {data.orders.byStatus.length === 0 && (
              <p className="text-gray-400 text-sm">주문 데이터가 없습니다.</p>
            )}
          </div>
        </div>
        <div className="bg-white dark:bg-gray-800 rounded-xl shadow-sm border dark:border-gray-700 p-6">
          <h2 className="text-lg font-semibold text-gray-900 dark:text-white mb-4">출고 상태 현황</h2>
          <div className="flex flex-wrap gap-2">
            {Object.values(OrderStatus).map((status) => {
              const count = getStatusCount(data.outbounds.byStatus, status);
              if (count === 0) return null;
              return (
                <span
                  key={status}
                  className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full text-sm font-medium ${ORDER_STATUS_COLORS[status]}`}
                >
                  {ORDER_STATUS_LABELS[status]}
                  <span className="font-bold">{count}</span>
                </span>
              );
            })}
            {data.outbounds.byStatus.length === 0 && (
              <p className="text-gray-400 text-sm">출고 데이터가 없습니다.</p>
            )}
          </div>
        </div>
        <div className="bg-white dark:bg-gray-800 rounded-xl shadow-sm border dark:border-gray-700 p-6">
          <h2 className="text-lg font-semibold text-gray-900 dark:text-white mb-4">구매대행 상태 현황</h2>
          <div className="flex flex-wrap gap-2">
            {(data.purchaseOrders?.byStatus ?? []).map((item) => {
              if (item._count._all === 0) return null;
              return (
                <span
                  key={item.status}
                  className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full text-sm font-medium ${PURCHASE_STATUS_COLORS[item.status] || "bg-gray-100 text-gray-700"}`}
                >
                  {PURCHASE_STATUS_LABELS[item.status] || item.status}
                  <span className="font-bold">{item._count._all}</span>
                </span>
              );
            })}
            {(!data.purchaseOrders?.byStatus || data.purchaseOrders.byStatus.length === 0) && (
              <p className="text-gray-400 text-sm">구매대행 데이터가 없습니다.</p>
            )}
          </div>
        </div>
      </div>

      {/* Recent Orders & Outbounds & Purchase Orders */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6 mb-6">
        <div className="bg-white dark:bg-gray-800 rounded-xl shadow-sm border dark:border-gray-700 overflow-hidden">
          <div className="px-6 py-4 border-b dark:border-gray-700 flex items-center justify-between">
            <h2 className="text-lg font-semibold text-gray-900 dark:text-white">최근 주문</h2>
            <Link href="/admin/orders" className="text-sm text-blue-600 hover:text-blue-800 dark:text-blue-400 dark:hover:text-blue-300">
              전체 보기
            </Link>
          </div>
          {data.recentOrders.length === 0 ? (
            <div className="p-6 text-center text-gray-400 text-sm">주문이 없습니다.</div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full min-w-[400px]">
                <thead className="bg-gray-50 dark:bg-gray-700 border-b dark:border-gray-700">
                  <tr>
                    <th className="px-2 sm:px-4 py-2 sm:py-3 text-left text-xs font-medium text-gray-500 dark:text-gray-400 uppercase">주문번호</th>
                    <th className="hidden sm:table-cell px-2 sm:px-4 py-2 sm:py-3 text-left text-xs font-medium text-gray-500 dark:text-gray-400 uppercase">고객</th>
                    <th className="px-2 sm:px-4 py-2 sm:py-3 text-center text-xs font-medium text-gray-500 dark:text-gray-400 uppercase">상태</th>
                    <th className="hidden sm:table-cell px-2 sm:px-4 py-2 sm:py-3 text-right text-xs font-medium text-gray-500 dark:text-gray-400 uppercase">날짜</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-gray-200 dark:divide-gray-700">
                  {data.recentOrders.map((order) => (
                    <tr key={order.id} className="hover:bg-gray-50 dark:hover:bg-gray-700">
                      <td className="px-2 sm:px-4 py-2 sm:py-3">
                        <Link href={`/admin/orders/${order.id}`} className="font-medium text-gray-900 dark:text-white hover:text-blue-600 dark:hover:text-blue-400 text-sm">
                          {order.orderNumber}
                        </Link>
                      </td>
                      <td className="hidden sm:table-cell px-2 sm:px-4 py-2 sm:py-3 text-sm text-gray-600 dark:text-gray-400">{order.user.name}</td>
                      <td className="px-2 sm:px-4 py-2 sm:py-3 text-center">
                        <StatusBadge status={order.status as OrderStatus} />
                      </td>
                      <td className="hidden sm:table-cell px-2 sm:px-4 py-2 sm:py-3 text-right text-sm text-gray-500 dark:text-gray-400">{formatDate(order.createdAt)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>

        <div className="bg-white dark:bg-gray-800 rounded-xl shadow-sm border dark:border-gray-700 overflow-hidden">
          <div className="px-6 py-4 border-b dark:border-gray-700 flex items-center justify-between">
            <h2 className="text-lg font-semibold text-gray-900 dark:text-white">최근 출고 요청</h2>
            <Link href="/outbound" className="text-sm text-blue-600 hover:text-blue-800 dark:text-blue-400 dark:hover:text-blue-300">
              전체 보기
            </Link>
          </div>
          {data.recentOutbounds.length === 0 ? (
            <div className="p-6 text-center text-gray-400 text-sm">출고 요청이 없습니다.</div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full min-w-[400px]">
                <thead className="bg-gray-50 dark:bg-gray-700 border-b dark:border-gray-700">
                  <tr>
                    <th className="px-2 sm:px-4 py-2 sm:py-3 text-left text-xs font-medium text-gray-500 dark:text-gray-400 uppercase">출고번호</th>
                    <th className="hidden sm:table-cell px-2 sm:px-4 py-2 sm:py-3 text-left text-xs font-medium text-gray-500 dark:text-gray-400 uppercase">고객</th>
                    <th className="px-2 sm:px-4 py-2 sm:py-3 text-center text-xs font-medium text-gray-500 dark:text-gray-400 uppercase">상태</th>
                    <th className="hidden sm:table-cell px-2 sm:px-4 py-2 sm:py-3 text-right text-xs font-medium text-gray-500 dark:text-gray-400 uppercase">날짜</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-gray-200 dark:divide-gray-700">
                  {data.recentOutbounds.map((outbound) => (
                    <tr key={outbound.id} className="hover:bg-gray-50 dark:hover:bg-gray-700">
                      <td className="px-2 sm:px-4 py-2 sm:py-3">
                        <Link href={`/outbound/${outbound.id}`} className="font-medium text-gray-900 dark:text-white hover:text-blue-600 dark:hover:text-blue-400 text-sm">
                          {outbound.outboundNumber}
                        </Link>
                      </td>
                      <td className="hidden sm:table-cell px-2 sm:px-4 py-2 sm:py-3 text-sm text-gray-600 dark:text-gray-400">{outbound.user.name}</td>
                      <td className="px-2 sm:px-4 py-2 sm:py-3 text-center">
                        <StatusBadge status={outbound.status as OrderStatus} />
                      </td>
                      <td className="hidden sm:table-cell px-2 sm:px-4 py-2 sm:py-3 text-right text-sm text-gray-500 dark:text-gray-400">{formatDate(outbound.createdAt)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>

        <div className="bg-white dark:bg-gray-800 rounded-xl shadow-sm border dark:border-gray-700 overflow-hidden">
          <div className="px-6 py-4 border-b dark:border-gray-700 flex items-center justify-between">
            <h2 className="text-lg font-semibold text-gray-900 dark:text-white">최근 구매대행</h2>
            <Link href="/admin/purchase-orders" className="text-sm text-blue-600 hover:text-blue-800 dark:text-blue-400 dark:hover:text-blue-300">
              전체 보기
            </Link>
          </div>
          {(!data.recentPurchaseOrders || data.recentPurchaseOrders.length === 0) ? (
            <div className="p-6 text-center text-gray-400 text-sm">구매대행 주문이 없습니다.</div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full min-w-[400px]">
                <thead className="bg-gray-50 dark:bg-gray-700 border-b dark:border-gray-700">
                  <tr>
                    <th className="px-2 sm:px-4 py-2 sm:py-3 text-left text-xs font-medium text-gray-500 dark:text-gray-400 uppercase">주문번호</th>
                    <th className="hidden sm:table-cell px-2 sm:px-4 py-2 sm:py-3 text-left text-xs font-medium text-gray-500 dark:text-gray-400 uppercase">고객</th>
                    <th className="px-2 sm:px-4 py-2 sm:py-3 text-center text-xs font-medium text-gray-500 dark:text-gray-400 uppercase">상태</th>
                    <th className="hidden sm:table-cell px-2 sm:px-4 py-2 sm:py-3 text-right text-xs font-medium text-gray-500 dark:text-gray-400 uppercase">날짜</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-gray-200 dark:divide-gray-700">
                  {data.recentPurchaseOrders.map((po) => (
                    <tr key={po.id} className="hover:bg-gray-50 dark:hover:bg-gray-700">
                      <td className="px-2 sm:px-4 py-2 sm:py-3">
                        <Link href={`/admin/purchase-orders/${po.id}`} className="font-medium text-gray-900 dark:text-white hover:text-blue-600 dark:hover:text-blue-400 text-sm">
                          {po.orderNumber}
                        </Link>
                      </td>
                      <td className="hidden sm:table-cell px-2 sm:px-4 py-2 sm:py-3 text-sm text-gray-600 dark:text-gray-400">{po.user.name}</td>
                      <td className="px-2 sm:px-4 py-2 sm:py-3 text-center">
                        <span className={`inline-flex items-center px-2 py-1 rounded-full text-xs font-medium ${PURCHASE_STATUS_COLORS[po.status] || "bg-gray-100 text-gray-700"}`}>
                          {PURCHASE_STATUS_LABELS[po.status] || po.status}
                        </span>
                      </td>
                      <td className="hidden sm:table-cell px-2 sm:px-4 py-2 sm:py-3 text-right text-sm text-gray-500 dark:text-gray-400">{formatDate(po.createdAt)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      </div>

      {/* User Stats */}
      <div className="bg-white dark:bg-gray-800 rounded-xl shadow-sm border dark:border-gray-700 p-6">
        <div className="flex items-center gap-3 mb-4">
          <Users className="w-5 h-5 text-gray-600 dark:text-gray-400" />
          <h2 className="text-lg font-semibold text-gray-900 dark:text-white">사용자 현황</h2>
          <span className="text-sm text-gray-500 dark:text-gray-400">총 {data.users.total}명</span>
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
          {(["CUSTOMER", "WAREHOUSE", "ADMIN"] as const).map((role) => {
            const count = getRoleCount(role);
            const colors: Record<string, string> = {
              CUSTOMER: "bg-blue-50 border-blue-200 text-blue-700",
              WAREHOUSE: "bg-green-50 border-green-200 text-green-700",
              ADMIN: "bg-purple-50 border-purple-200 text-purple-700",
            };
            return (
              <div key={role} className={`rounded-lg border p-4 text-center ${colors[role]}`}>
                <p className="text-sm font-medium">{ROLE_LABELS[role]}</p>
                <p className="text-2xl font-bold mt-1">{count}명</p>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
}
