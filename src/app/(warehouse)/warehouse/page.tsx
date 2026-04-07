"use client";

import Link from "next/link";
import useSWR from "swr";
import {
  Truck,
  ClipboardCheck,
  PackageSearch,
  DollarSign,
  Package,
  RefreshCw,
  AlertCircle,
  ShoppingCart,
  CheckCircle,
  ShoppingBag,
  MapPin,
} from "lucide-react";
import {
  Card,
  CardHeader,
  CardTitle,
  CardBody,
  Button,
  Alert,
} from "@/components/ui";
import { fetcher } from "@/lib/fetcher";
import { formatDate, cn } from "@/lib/utils";
import {
  ORDER_STATUS_LABELS,
  ORDER_STATUS_COLORS,
  OrderStatus,
  PURCHASE_STATUS_LABELS,
  PURCHASE_STATUS_COLORS,
  PurchaseStatus,
} from "@/types";

interface DashboardData {
  stats: {
    inboundWaiting: number;
    inspecting: number;
    packingWaiting: number;
    todayProcessed: number;
  };
  recentOrders: Array<{
    id: string;
    orderNumber: string;
    trackingNumber: string;
    status: string;
    shippingMethod: string;
    customer: { id: string; name: string; email: string };
    warehouse: { code: string; name: string } | null;
    createdAt: string;
  }>;
  purchaseStats: {
    requested: number;
    accepted: number;
    purchasing: number;
    arrived: number;
  };
  recentPurchaseOrders: Array<{
    id: string;
    purchaseOrderNumber: string;
    status: string;
    customer: { id: string; name: string; email: string };
    productName: string;
    itemCount: number;
    createdAt: string;
  }>;
}

const SHIPPING_STAT_CARDS = [
  { key: "inboundWaiting", label: "입고 대기", icon: Truck, color: "text-blue-600", bg: "bg-blue-50 dark:bg-blue-900/20", href: "/warehouse/inbound" },
  { key: "inspecting", label: "검수 중", icon: ClipboardCheck, color: "text-yellow-600", bg: "bg-yellow-50 dark:bg-yellow-900/20", href: "/warehouse/inspection" },
  { key: "packingWaiting", label: "포장 대기", icon: PackageSearch, color: "text-cyan-600", bg: "bg-cyan-50 dark:bg-cyan-900/20", href: "/warehouse/packing" },
  { key: "todayProcessed", label: "금일 처리", icon: Package, color: "text-green-600", bg: "bg-green-50 dark:bg-green-900/20" },
] as const;

const PURCHASE_STAT_CARDS = [
  { key: "requested", label: "신청", icon: ShoppingCart, color: "text-blue-600", bg: "bg-blue-50 dark:bg-blue-900/20", href: "/warehouse/purchase-orders?status=REQUESTED" },
  { key: "accepted", label: "접수", icon: CheckCircle, color: "text-yellow-600", bg: "bg-yellow-50 dark:bg-yellow-900/20", href: "/warehouse/purchase-orders?status=ACCEPTED" },
  { key: "purchasing", label: "구매중", icon: ShoppingBag, color: "text-purple-600", bg: "bg-purple-50 dark:bg-purple-900/20", href: "/warehouse/purchase-orders?status=PURCHASING" },
  { key: "arrived", label: "도착", icon: MapPin, color: "text-green-600", bg: "bg-green-50 dark:bg-green-900/20", href: "/warehouse/purchase-orders?status=ARRIVED" },
] as const;

const QUICK_NAV = [
  { label: "입고 처리", href: "/warehouse/inbound", icon: Truck, color: "bg-blue-600 hover:bg-blue-700" },
  { label: "검수 처리", href: "/warehouse/inspection", icon: ClipboardCheck, color: "bg-yellow-600 hover:bg-yellow-700" },
  { label: "포장/출고", href: "/warehouse/packing", icon: PackageSearch, color: "bg-cyan-600 hover:bg-cyan-700" },
  { label: "금액 설정", href: "/warehouse/pricing", icon: DollarSign, color: "bg-purple-600 hover:bg-purple-700" },
  { label: "구매대행", href: "/warehouse/purchase-orders", icon: Package, color: "bg-orange-600 hover:bg-orange-700" },
];

export default function WarehouseDashboardPage() {
  const { data, error, isLoading, mutate } = useSWR(
    "/api/warehouse/dashboard",
    fetcher,
    { refreshInterval: 60000, revalidateOnFocus: false, dedupingInterval: 10000 }
  );

  const dashboardData: DashboardData | null = data?.data || null;

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold text-gray-900 dark:text-white">
            창고 대시보드
          </h1>
          <p className="text-sm text-gray-500 dark:text-gray-400 mt-1">
            창고 작업 현황을 한눈에 확인하세요.
          </p>
        </div>
        <Button variant="ghost" onClick={() => mutate()}>
          <RefreshCw className={`w-4 h-4 mr-2 ${isLoading ? "animate-spin" : ""}`} />
          새로고침
        </Button>
      </div>

      {error && (
        <Alert variant="error">
          <AlertCircle className="w-4 h-4" />
          <span>데이터를 불러오는데 실패했습니다.</span>
        </Alert>
      )}

      {/* 2-column layout */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* 왼쪽: 배송업무 */}
        <div className="space-y-6">
          <h2 className="text-lg font-semibold text-gray-900 dark:text-white">배송업무</h2>

          {/* 배송 통계 카드 */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            {SHIPPING_STAT_CARDS.map((card) => {
              const Icon = card.icon;
              const value = dashboardData?.stats?.[card.key] ?? 0;
              const cardContent = (
                <Card key={card.key} className={"href" in card && card.href ? "hover:shadow-md cursor-pointer transition-shadow" : ""}>
                  <CardBody>
                    <div className="flex items-center gap-3">
                      <div className={cn("p-2.5 rounded-lg", card.bg)}>
                        <Icon className={cn("w-5 h-5", card.color)} />
                      </div>
                      <div>
                        <p className="text-xs text-gray-500 dark:text-gray-400">{card.label}</p>
                        <p className="text-xl font-bold text-gray-900 dark:text-white">
                          {isLoading ? "-" : value}
                        </p>
                      </div>
                    </div>
                  </CardBody>
                </Card>
              );
              return "href" in card && card.href ? (
                <Link key={card.key} href={card.href}>{cardContent}</Link>
              ) : (
                <div key={card.key}>{cardContent}</div>
              );
            })}
          </div>

          {/* 최근 배송 주문 */}
          <Card>
            <CardHeader>
              <CardTitle>최근 배송 주문</CardTitle>
            </CardHeader>
            <CardBody className="p-0">
              {isLoading ? (
                <div className="p-8 text-center text-gray-500">
                  <RefreshCw className="w-6 h-6 mx-auto mb-2 animate-spin" />
                  로딩 중...
                </div>
              ) : !dashboardData?.recentOrders?.length ? (
                <div className="p-8 text-center text-gray-500 dark:text-gray-400">
                  주문이 없습니다.
                </div>
              ) : (
                <div className="overflow-x-auto">
                  <table className="w-full text-sm">
                    <thead className="bg-gray-50 dark:bg-gray-800">
                      <tr>
                        <th className="px-4 py-3 text-left font-medium text-gray-600 dark:text-gray-300">주문번호</th>
                        <th className="px-4 py-3 text-left font-medium text-gray-600 dark:text-gray-300">고객</th>
                        <th className="px-4 py-3 text-center font-medium text-gray-600 dark:text-gray-300">상태</th>
                        <th className="px-4 py-3 text-center font-medium text-gray-600 dark:text-gray-300">등록일</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-gray-100 dark:divide-gray-700">
                      {dashboardData.recentOrders.map((order) => (
                        <tr key={order.id} className="hover:bg-gray-50 dark:hover:bg-gray-800 transition-colors">
                          <td className="px-4 py-3 whitespace-nowrap text-xs">
                            <Link href={`/warehouse/inbound/${order.id}`} className="text-blue-600 hover:text-blue-800 dark:text-blue-400 underline font-medium">
                              {order.orderNumber}
                            </Link>
                          </td>
                          <td className="px-4 py-3 text-xs">
                            <span className="truncate block max-w-[120px] text-gray-700 dark:text-gray-300" title={order.customer.name}>{order.customer.name}</span>
                          </td>
                          <td className="px-4 py-3 text-center whitespace-nowrap">
                            <span className={cn(
                              "text-xs px-2 py-1 rounded-full font-medium",
                              ORDER_STATUS_COLORS[order.status as OrderStatus] || "bg-gray-100 text-gray-800"
                            )}>
                              {ORDER_STATUS_LABELS[order.status as OrderStatus] || order.status}
                            </span>
                          </td>
                          <td className="px-4 py-3 text-center text-gray-500 dark:text-gray-400 text-xs whitespace-nowrap">
                            {formatDate(order.createdAt)}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </CardBody>
          </Card>
        </div>

        {/* 오른쪽: 구매업무 */}
        <div className="space-y-6">
          <h2 className="text-lg font-semibold text-gray-900 dark:text-white">구매업무</h2>

          {/* 구매 통계 카드 */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            {PURCHASE_STAT_CARDS.map((card) => {
              const Icon = card.icon;
              const value = dashboardData?.purchaseStats?.[card.key] ?? 0;
              return (
                <Link key={card.key} href={card.href}>
                  <Card className="hover:shadow-md cursor-pointer transition-shadow">
                    <CardBody>
                      <div className="flex items-center gap-3">
                        <div className={cn("p-2.5 rounded-lg", card.bg)}>
                          <Icon className={cn("w-5 h-5", card.color)} />
                        </div>
                        <div>
                          <p className="text-xs text-gray-500 dark:text-gray-400">{card.label}</p>
                          <p className="text-xl font-bold text-gray-900 dark:text-white">
                            {isLoading ? "-" : value}
                          </p>
                        </div>
                      </div>
                    </CardBody>
                  </Card>
                </Link>
              );
            })}
          </div>

          {/* 최근 구매대행 주문 */}
          <Card>
            <CardHeader>
              <CardTitle>최근 구매대행 주문</CardTitle>
            </CardHeader>
            <CardBody className="p-0">
              {isLoading ? (
                <div className="p-8 text-center text-gray-500">
                  <RefreshCw className="w-6 h-6 mx-auto mb-2 animate-spin" />
                  로딩 중...
                </div>
              ) : !dashboardData?.recentPurchaseOrders?.length ? (
                <div className="p-8 text-center text-gray-500 dark:text-gray-400">
                  구매대행 주문이 없습니다.
                </div>
              ) : (
                <div className="overflow-x-auto">
                  <table className="w-full text-sm">
                    <thead className="bg-gray-50 dark:bg-gray-800">
                      <tr>
                        <th className="px-4 py-3 text-left font-medium text-gray-600 dark:text-gray-300">주문번호</th>
                        <th className="px-4 py-3 text-left font-medium text-gray-600 dark:text-gray-300">고객</th>
                        <th className="px-4 py-3 text-center font-medium text-gray-600 dark:text-gray-300">상태</th>
                        <th className="px-4 py-3 text-center font-medium text-gray-600 dark:text-gray-300">신청일</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-gray-100 dark:divide-gray-700">
                      {dashboardData.recentPurchaseOrders.map((po) => (
                        <tr key={po.id} className="hover:bg-gray-50 dark:hover:bg-gray-800 transition-colors">
                          <td className="px-4 py-3 whitespace-nowrap text-xs">
                            <Link href={`/warehouse/purchase-orders/${po.id}`} className="text-blue-600 hover:text-blue-800 dark:text-blue-400 underline font-medium">
                              {po.purchaseOrderNumber}
                            </Link>
                          </td>
                          <td className="px-4 py-3 text-xs">
                            <span className="truncate block max-w-[120px] text-gray-700 dark:text-gray-300" title={po.customer.name}>{po.customer.name}</span>
                          </td>
                          <td className="px-4 py-3 text-center whitespace-nowrap">
                            <span className={cn(
                              "text-xs px-2 py-1 rounded-full font-medium",
                              PURCHASE_STATUS_COLORS[po.status as PurchaseStatus] || "bg-gray-100 text-gray-800"
                            )}>
                              {PURCHASE_STATUS_LABELS[po.status as PurchaseStatus] || po.status}
                            </span>
                          </td>
                          <td className="px-4 py-3 text-center text-gray-500 dark:text-gray-400 text-xs whitespace-nowrap">
                            {formatDate(po.createdAt)}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </CardBody>
          </Card>
        </div>
      </div>

      {/* 빠른 이동 - full width */}
      <Card>
        <CardHeader>
          <CardTitle>빠른 이동</CardTitle>
        </CardHeader>
        <CardBody>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3">
            {QUICK_NAV.map((nav) => {
              const Icon = nav.icon;
              return (
                <Link
                  key={nav.href}
                  href={nav.href}
                  className={cn(
                    "flex items-center gap-3 px-4 py-3 rounded-lg text-white font-medium transition-colors",
                    nav.color
                  )}
                >
                  <Icon className="w-5 h-5" />
                  {nav.label}
                </Link>
              );
            })}
          </div>
        </CardBody>
      </Card>
    </div>
  );
}
