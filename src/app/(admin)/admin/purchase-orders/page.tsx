"use client";

import { useState, useEffect } from "react";
import { useRouter } from "next/navigation";
import {
  Search,
  Download,
  Eye,
  ChevronLeft,
  ChevronRight,
  Clock,
  CreditCard,
  ShoppingCart,
  Truck,
  Package,
  CheckCircle,
  XCircle,
  Loader2,
} from "lucide-react";
import { Button, Card, CardBody } from "@/components/ui";
import { formatDate, formatCurrency, cn, generateCSV, downloadCSV } from "@/lib/utils";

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

const StatusBadge = ({ status }: { status: PurchaseStatusKey }) => {
  const config = PURCHASE_STATUS[status];
  const Icon = config.icon;
  return (
    <span className={cn("inline-flex items-center gap-1 px-2 py-1 rounded text-xs font-medium", config.color)}>
      <Icon className="w-3 h-3" />
      {config.label}
    </span>
  );
};

interface AdminPurchaseOrder {
  id: string;
  purchaseOrderNumber: string;
  status: PurchaseStatusKey;
  user: {
    id: string;
    name: string;
    email: string;
  };
  itemSummary: string;
  itemCount: number;
  totalQuantity: number;
  totalProductCostCNY: number | null;
  totalAmountKRW: number | null;
  destinationWarehouse: {
    id: string;
    name: string;
    code: string;
  } | null;
  createdAt: string;
}

const STATUS_OPTIONS = [
  { value: "", label: "전체 상태" },
  { value: "REQUESTED", label: "구매 신청" },
  { value: "ACCEPTED", label: "구매 접수" },
  { value: "PAYMENT_WAITING", label: "결제 대기" },
  { value: "PAYMENT_COMPLETED", label: "결제 완료" },
  { value: "PURCHASING", label: "구매 진행" },
  { value: "CN_SHIPPING", label: "중국 내 배송" },
  { value: "ARRIVED_WAREHOUSE", label: "입고 대기" },
  { value: "COMPLETED", label: "구매 완료" },
  { value: "CANCELLED", label: "취소" },
];

// 데모 데이터
const DEMO_ORDERS: AdminPurchaseOrder[] = [
  {
    id: "po1",
    purchaseOrderNumber: "PO-250127-0001",
    status: "REQUESTED",
    user: { id: "u1", name: "홍길동", email: "hong@example.com" },
    itemSummary: "무선 이어폰 외 1건",
    itemCount: 2,
    totalQuantity: 5,
    totalProductCostCNY: null,
    totalAmountKRW: null,
    destinationWarehouse: { id: "wh1", name: "웨이하이 창고", code: "W" },
    createdAt: new Date().toISOString(),
  },
  {
    id: "po2",
    purchaseOrderNumber: "PO-250126-0002",
    status: "PAYMENT_WAITING",
    user: { id: "u2", name: "김철수", email: "kim@example.com" },
    itemSummary: "스마트워치",
    itemCount: 1,
    totalQuantity: 2,
    totalProductCostCNY: 299,
    totalAmountKRW: 63000,
    destinationWarehouse: { id: "wh1", name: "웨이하이 창고", code: "W" },
    createdAt: new Date(Date.now() - 86400000).toISOString(),
  },
  {
    id: "po3",
    purchaseOrderNumber: "PO-250125-0003",
    status: "PURCHASING",
    user: { id: "u3", name: "이영희", email: "lee@example.com" },
    itemSummary: "가방",
    itemCount: 1,
    totalQuantity: 3,
    totalProductCostCNY: 150,
    totalAmountKRW: 32000,
    destinationWarehouse: { id: "wh1", name: "웨이하이 창고", code: "W" },
    createdAt: new Date(Date.now() - 172800000).toISOString(),
  },
  {
    id: "po4",
    purchaseOrderNumber: "PO-250124-0004",
    status: "CN_SHIPPING",
    user: { id: "u1", name: "홍길동", email: "hong@example.com" },
    itemSummary: "전자제품 세트",
    itemCount: 3,
    totalQuantity: 10,
    totalProductCostCNY: 580,
    totalAmountKRW: 125000,
    destinationWarehouse: { id: "wh1", name: "웨이하이 창고", code: "W" },
    createdAt: new Date(Date.now() - 259200000).toISOString(),
  },
  {
    id: "po5",
    purchaseOrderNumber: "PO-250123-0005",
    status: "ARRIVED_WAREHOUSE",
    user: { id: "u4", name: "박민수", email: "park@example.com" },
    itemSummary: "의류 세트",
    itemCount: 5,
    totalQuantity: 15,
    totalProductCostCNY: 450,
    totalAmountKRW: 98000,
    destinationWarehouse: { id: "wh1", name: "웨이하이 창고", code: "W" },
    createdAt: new Date(Date.now() - 345600000).toISOString(),
  },
];

export default function AdminPurchaseOrdersPage() {
  const router = useRouter();
  const [orders, setOrders] = useState<AdminPurchaseOrder[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState("");
  const [currentPage, setCurrentPage] = useState(1);
  const [isExporting, setIsExporting] = useState(false);
  const itemsPerPage = 20;

  const handleExport = async () => {
    setIsExporting(true);
    try {
      const params = new URLSearchParams({
        page: "1",
        limit: "9999",
      });
      if (statusFilter) params.set("status", statusFilter);
      if (search) params.set("search", search);

      const res = await fetch(`/api/purchase-orders?${params.toString()}`);
      const json = await res.json();

      if (json.success && json.data.length > 0) {
        const headers = [
          { key: "purchaseOrderNumber", label: "주문번호" },
          { key: "status", label: "상태" },
          { key: "customerName", label: "고객명" },
          { key: "customerEmail", label: "이메일" },
          { key: "itemSummary", label: "상품" },
          { key: "itemCount", label: "상품종류수" },
          { key: "totalQuantity", label: "총수량" },
          { key: "totalProductCostCNY", label: "상품가(CNY)" },
          { key: "totalAmountKRW", label: "총액(KRW)" },
          { key: "createdAt", label: "신청일" },
        ];
        const rows = json.data.map((order: AdminPurchaseOrder) => ({
          ...order,
          customerName: order.user.name,
          customerEmail: order.user.email,
        }));
        const csv = generateCSV(rows, headers);
        const today = new Date().toISOString().slice(0, 10);
        downloadCSV(csv, `구매대행목록_${today}.csv`);
      }
    } catch (error) {
      console.error("Export failed:", error);
    } finally {
      setIsExporting(false);
    }
  };

  // 데이터 로드
  useEffect(() => {
    const loadOrders = async () => {
      setIsLoading(true);
      try {
        const params = new URLSearchParams();
        if (statusFilter) params.set("status", statusFilter);
        if (search) params.set("search", search);
        params.set("page", String(currentPage));
        params.set("limit", String(itemsPerPage));

        const response = await fetch(`/api/purchase-orders?${params.toString()}`);
        const result = await response.json();

        if (result.success) {
          setOrders(result.data);
        }
      } catch {
        console.error("Failed to load orders");
        // 데모 데이터 사용
        setOrders(DEMO_ORDERS);
      } finally {
        setIsLoading(false);
      }
    };

    loadOrders();
  }, [statusFilter, search, currentPage]);

  // 클라이언트 필터링 (데모용)
  const filteredOrders = orders.filter((order) => {
    const matchesSearch =
      order.purchaseOrderNumber.toLowerCase().includes(search.toLowerCase()) ||
      order.user.name.includes(search) ||
      order.itemSummary.toLowerCase().includes(search.toLowerCase());
    const matchesStatus = !statusFilter || order.status === statusFilter;
    return matchesSearch && matchesStatus;
  });

  // 페이지네이션
  const totalPages = Math.ceil(filteredOrders.length / itemsPerPage);
  const paginatedOrders = filteredOrders.slice(
    (currentPage - 1) * itemsPerPage,
    currentPage * itemsPerPage
  );

  // 상태별 카운트
  const statusCounts = orders.reduce(
    (acc, order) => {
      acc[order.status] = (acc[order.status] || 0) + 1;
      return acc;
    },
    {} as Record<string, number>
  );

  return (
    <div className="space-y-6">
      {/* 헤더 */}
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold text-gray-900">구매대행 관리</h1>
          <p className="text-gray-600 mt-1">전체 {filteredOrders.length}개 신청</p>
        </div>
        <Button variant="secondary" onClick={handleExport} disabled={isExporting}>
          {isExporting ? <Loader2 className="w-4 h-4 mr-2 animate-spin" /> : <Download className="w-4 h-4 mr-2" />}
          {isExporting ? "내보내는 중..." : "내보내기"}
        </Button>
      </div>

      {/* 상태 요약 카드 */}
      <div className="grid grid-cols-2 md:grid-cols-4 lg:grid-cols-8 gap-3">
        {STATUS_OPTIONS.slice(1).map((status) => {
          const config = PURCHASE_STATUS[status.value as PurchaseStatusKey];
          const count = statusCounts[status.value] || 0;
          return (
            <button
              key={status.value}
              onClick={() => setStatusFilter(statusFilter === status.value ? "" : status.value)}
              className={cn(
                "p-3 rounded-lg border text-center transition-all",
                statusFilter === status.value
                  ? "border-blue-500 bg-blue-50"
                  : "border-gray-200 hover:border-gray-300"
              )}
            >
              <p className="text-2xl font-bold text-gray-900">{count}</p>
              <p className={cn("text-xs", config?.color?.replace("bg-", "text-").replace("-100", "-700"))}>
                {status.label}
              </p>
            </button>
          );
        })}
      </div>

      {/* 필터 */}
      <Card>
        <CardBody>
          <div className="flex flex-col md:flex-row gap-4">
            {/* 검색 */}
            <div className="flex-1 relative">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-400" />
              <input
                type="text"
                placeholder="주문번호, 고객명, 상품명 검색"
                value={search}
                onChange={(e) => {
                  setSearch(e.target.value);
                  setCurrentPage(1);
                }}
                className="w-full pl-10 pr-4 py-2 border border-gray-300 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
              />
            </div>

            {/* 상태 필터 */}
            <select
              value={statusFilter}
              onChange={(e) => {
                setStatusFilter(e.target.value);
                setCurrentPage(1);
              }}
              className="px-3 py-2 border border-gray-300 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
            >
              {STATUS_OPTIONS.map((option) => (
                <option key={option.value} value={option.value}>
                  {option.label}
                </option>
              ))}
            </select>
          </div>
        </CardBody>
      </Card>

      {/* 주문 테이블 */}
      <Card>
        <div className="overflow-x-auto">
          {isLoading ? (
            <div className="p-8 text-center text-gray-500">로딩 중...</div>
          ) : paginatedOrders.length === 0 ? (
            <div className="p-8 text-center text-gray-500">
              검색 결과가 없습니다.
            </div>
          ) : (
            <table className="w-full">
              <thead>
                <tr className="border-b border-gray-200 bg-gray-50">
                  <th className="text-left py-3 px-4 text-sm font-medium text-gray-500">
                    주문번호
                  </th>
                  <th className="text-left py-3 px-4 text-sm font-medium text-gray-500">
                    고객
                  </th>
                  <th className="text-left py-3 px-4 text-sm font-medium text-gray-500">
                    상태
                  </th>
                  <th className="text-left py-3 px-4 text-sm font-medium text-gray-500">
                    상품
                  </th>
                  <th className="text-right py-3 px-4 text-sm font-medium text-gray-500">
                    수량
                  </th>
                  <th className="text-right py-3 px-4 text-sm font-medium text-gray-500">
                    상품가 (CNY)
                  </th>
                  <th className="text-right py-3 px-4 text-sm font-medium text-gray-500">
                    총액 (KRW)
                  </th>
                  <th className="text-left py-3 px-4 text-sm font-medium text-gray-500">
                    신청일
                  </th>
                  <th className="text-center py-3 px-4 text-sm font-medium text-gray-500">
                    액션
                  </th>
                </tr>
              </thead>
              <tbody>
                {paginatedOrders.map((order) => (
                  <tr
                    key={order.id}
                    className="border-b border-gray-100 hover:bg-gray-50 cursor-pointer"
                    onClick={() => router.push(`/admin/purchase-orders/${order.id}`)}
                  >
                    <td className="py-3 px-4">
                      <span className="text-sm font-medium text-blue-600">
                        {order.purchaseOrderNumber}
                      </span>
                    </td>
                    <td className="py-3 px-4">
                      <div>
                        <p className="text-sm font-medium text-gray-900">
                          {order.user.name}
                        </p>
                        <p className="text-xs text-gray-500">{order.user.email}</p>
                      </div>
                    </td>
                    <td className="py-3 px-4">
                      <StatusBadge status={order.status} />
                    </td>
                    <td className="py-3 px-4">
                      <p className="text-sm text-gray-900 max-w-xs truncate">
                        {order.itemSummary}
                      </p>
                      <p className="text-xs text-gray-500">{order.itemCount}종</p>
                    </td>
                    <td className="py-3 px-4 text-sm text-gray-900 text-right">
                      {order.totalQuantity}개
                    </td>
                    <td className="py-3 px-4 text-sm text-gray-900 text-right">
                      {order.totalProductCostCNY
                        ? formatCurrency(order.totalProductCostCNY, "CNY")
                        : "-"}
                    </td>
                    <td className="py-3 px-4 text-sm font-medium text-gray-900 text-right">
                      {order.totalAmountKRW
                        ? formatCurrency(order.totalAmountKRW)
                        : "-"}
                    </td>
                    <td className="py-3 px-4 text-sm text-gray-500">
                      {formatDate(order.createdAt)}
                    </td>
                    <td className="py-3 px-4 text-center">
                      <Button
                        variant="ghost"
                        size="sm"
                        onClick={(e) => {
                          e.stopPropagation();
                          router.push(`/admin/purchase-orders/${order.id}`);
                        }}
                      >
                        <Eye className="w-4 h-4" />
                      </Button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </div>

        {/* 페이지네이션 */}
        {totalPages > 1 && (
          <div className="flex items-center justify-between px-4 py-3 border-t border-gray-200">
            <p className="text-sm text-gray-500">
              {(currentPage - 1) * itemsPerPage + 1}-
              {Math.min(currentPage * itemsPerPage, filteredOrders.length)} /{" "}
              {filteredOrders.length}개
            </p>
            <div className="flex items-center gap-2">
              <Button
                variant="secondary"
                size="sm"
                disabled={currentPage === 1}
                onClick={() => setCurrentPage((p) => p - 1)}
              >
                <ChevronLeft className="w-4 h-4" />
              </Button>
              <span className="text-sm text-gray-600">
                {currentPage} / {totalPages}
              </span>
              <Button
                variant="secondary"
                size="sm"
                disabled={currentPage === totalPages}
                onClick={() => setCurrentPage((p) => p + 1)}
              >
                <ChevronRight className="w-4 h-4" />
              </Button>
            </div>
          </div>
        )}
      </Card>
    </div>
  );
}
