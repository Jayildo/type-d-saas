"use client";

import { useState, useEffect } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import {
  Plus,
  Search,
  ChevronRight,
  ShoppingCart,
} from "lucide-react";
import { Button, Input, Card, CardBody, Alert, PurchaseOrderStatusBadge } from "@/components/ui";
import { formatDate, formatCurrency } from "@/lib/utils";
import { cn } from "@/lib/utils";
import { PurchaseStatus } from "@/types";

interface PurchaseOrder {
  id: string;
  purchaseOrderNumber: string;
  status: PurchaseStatus;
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

const STATUS_TABS = [
  { key: "", label: "전체" },
  { key: "REQUESTED", label: "신청" },
  { key: "PAYMENT_WAITING", label: "결제대기" },
  { key: "PURCHASING,CN_SHIPPING", label: "진행중" },
  { key: "ARRIVED_WAREHOUSE", label: "입고대기" },
  { key: "COMPLETED", label: "구매완료" },
  { key: "CANCELLED", label: "취소" },
];

export default function PurchaseOrdersPage() {
  const router = useRouter();
  const searchParams = useSearchParams();

  const [orders, setOrders] = useState<PurchaseOrder[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [fetchError, setFetchError] = useState(false);
  const [searchTerm, setSearchTerm] = useState("");
  const [activeTab, setActiveTab] = useState("");
  const [pagination, setPagination] = useState({ page: 1, total: 0, totalPages: 0 });

  const created = searchParams.get("created");

  // 주문 목록 로드
  const loadOrders = async () => {
    setIsLoading(true);
    setFetchError(false);
    try {
      const params = new URLSearchParams();
      if (activeTab) params.set("status", activeTab);
      if (searchTerm) params.set("search", searchTerm);
      params.set("page", String(pagination.page));

      const response = await fetch(`/api/purchase-orders?${params.toString()}`);
      const result = await response.json();

      if (result.success) {
        setOrders(result.data);
        setPagination((prev) => ({
          ...prev,
          total: result.meta.total,
          totalPages: result.meta.totalPages,
        }));
      } else {
        setFetchError(true);
      }
    } catch {
      console.error("Failed to load orders");
      setFetchError(true);
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    loadOrders();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [activeTab, searchTerm, pagination.page]);

  const handleSearch = (e: React.FormEvent) => {
    e.preventDefault();
    setPagination((prev) => ({ ...prev, page: 1 }));
  };

  return (
    <div className="max-w-6xl mx-auto">
      <div className="flex items-center justify-between mb-6">
        <h1 className="text-2xl font-bold text-gray-900">구매대행</h1>
        <Link href="/purchase-orders/new">
          <Button>
            <Plus className="w-4 h-4 mr-2" />
            구매대행 신청
          </Button>
        </Link>
      </div>

      {created && (
        <Alert variant="success" className="mb-6">
          구매대행 신청이 완료되었습니다. 담당자 확인 후 견적을 안내드리겠습니다.
        </Alert>
      )}

      {/* 상태 탭 */}
      <div className="flex gap-2 mb-4 overflow-x-auto pb-2">
        {STATUS_TABS.map((tab) => (
          <button
            key={tab.key}
            onClick={() => {
              setActiveTab(tab.key);
              setPagination((prev) => ({ ...prev, page: 1 }));
            }}
            className={cn(
              "px-4 py-2 rounded-full text-sm font-medium whitespace-nowrap transition-colors",
              activeTab === tab.key
                ? "bg-blue-600 text-white"
                : "bg-gray-100 text-gray-600 hover:bg-gray-200"
            )}
          >
            {tab.label}
          </button>
        ))}
      </div>

      {/* 검색 */}
      <form onSubmit={handleSearch} className="mb-4">
        <div className="flex gap-2">
          <div className="relative flex-1">
            <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 w-4 h-4 text-gray-400" />
            <Input
              placeholder="주문번호 또는 상품명 검색"
              className="pl-10"
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
            />
          </div>
          <Button type="submit" variant="secondary">
            검색
          </Button>
        </div>
      </form>

      {/* 에러 상태 */}
      {fetchError ? (
        <div className="p-8 text-center">
          <p className="text-red-500">데이터를 불러오는 중 오류가 발생했습니다.</p>
          <button
            onClick={() => loadOrders()}
            className="mt-4 px-4 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700"
          >
            다시 시도
          </button>
        </div>
      ) : isLoading ? (
        <div className="space-y-3">
          {[1, 2, 3].map((i) => (
            <Card key={i}>
              <CardBody>
                <div className="animate-pulse space-y-3">
                  <div className="h-4 bg-gray-200 rounded w-1/3" />
                  <div className="h-4 bg-gray-200 rounded w-1/2" />
                </div>
              </CardBody>
            </Card>
          ))}
        </div>
      ) : orders.length === 0 ? (
        <Card>
          <CardBody>
            <div className="text-center py-12">
              <ShoppingCart className="w-12 h-12 mx-auto text-gray-300 mb-4" />
              <p className="text-gray-500 mb-4">구매대행 신청 내역이 없습니다.</p>
              <Link href="/purchase-orders/new">
                <Button>
                  <Plus className="w-4 h-4 mr-2" />
                  첫 구매대행 신청하기
                </Button>
              </Link>
            </div>
          </CardBody>
        </Card>
      ) : (
        <div className="space-y-3">
          {orders.map((order) => (
            <Card
              key={order.id}
              className="hover:shadow-md transition-shadow cursor-pointer"
              onClick={() => router.push(`/purchase-orders/${order.id}`)}
            >
              <CardBody>
                <div className="flex items-center justify-between">
                  <div className="flex-1">
                    <div className="flex items-center gap-3 mb-2">
                      <span className="font-semibold text-gray-900">{order.purchaseOrderNumber}</span>
                      <PurchaseOrderStatusBadge status={order.status} />
                    </div>
                    <p className="text-sm text-gray-600 mb-2">{order.itemSummary}</p>
                    <div className="flex items-center gap-4 text-xs text-gray-500">
                      <span>상품 {order.itemCount}종 / {order.totalQuantity}개</span>
                      {order.totalAmountKRW && (
                        <span className="font-medium text-gray-700">
                          {formatCurrency(order.totalAmountKRW)}
                        </span>
                      )}
                      {order.totalProductCostCNY && !order.totalAmountKRW && (
                        <span className="font-medium text-gray-700">
                          {formatCurrency(order.totalProductCostCNY, "CNY")}
                        </span>
                      )}
                      <span>{formatDate(order.createdAt)}</span>
                    </div>
                  </div>
                  <ChevronRight className="w-5 h-5 text-gray-400" />
                </div>
              </CardBody>
            </Card>
          ))}
        </div>
      )}

      {/* 페이지네이션 */}
      {pagination.totalPages > 1 && (
        <div className="flex justify-center gap-2 mt-6">
          <Button
            variant="secondary"
            size="sm"
            disabled={pagination.page === 1}
            onClick={() => setPagination((prev) => ({ ...prev, page: prev.page - 1 }))}
          >
            이전
          </Button>
          <span className="px-4 py-2 text-sm text-gray-600">
            {pagination.page} / {pagination.totalPages}
          </span>
          <Button
            variant="secondary"
            size="sm"
            disabled={pagination.page === pagination.totalPages}
            onClick={() => setPagination((prev) => ({ ...prev, page: prev.page + 1 }))}
          >
            다음
          </Button>
        </div>
      )}
    </div>
  );
}
