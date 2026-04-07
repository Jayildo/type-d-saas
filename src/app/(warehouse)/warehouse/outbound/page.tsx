"use client";

import { useState, useEffect } from "react";
import { useRouter } from "next/navigation";
import {
  Search,
  ChevronRight,
  Package,
  Clock,
  Box,
  Truck,
  CheckCircle,
  XCircle,
  Filter,
} from "lucide-react";
import { Button, Input, Card, CardBody } from "@/components/ui";
import { formatDate } from "@/lib/utils";
import { cn } from "@/lib/utils";

// 출고 상태 정의
const OUTBOUND_STATUS = {
  REGISTERED: { label: "출고 요청", color: "bg-gray-100 text-gray-700", icon: Clock },
  PAYMENT_PENDING: { label: "결제 대기", color: "bg-yellow-100 text-yellow-700", icon: Clock },
  PAYMENT_COMPLETED: { label: "결제 완료", color: "bg-green-100 text-green-700", icon: CheckCircle },
  PACKING: { label: "포장 완료", color: "bg-indigo-100 text-indigo-700", icon: Box },
  SHIPPED: { label: "발송됨", color: "bg-purple-100 text-purple-700", icon: Truck },
  DELIVERED: { label: "배송 완료", color: "bg-teal-100 text-teal-700", icon: CheckCircle },
  CANCELLED: { label: "취소됨", color: "bg-red-100 text-red-700", icon: XCircle },
};

type OutboundStatusKey = keyof typeof OUTBOUND_STATUS;

const StatusBadge = ({ status }: { status: OutboundStatusKey }) => {
  const config = OUTBOUND_STATUS[status] || OUTBOUND_STATUS.REGISTERED;
  const Icon = config.icon;
  return (
    <span className={cn("inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-xs font-medium", config.color)}>
      <Icon className="w-3.5 h-3.5" />
      {config.label}
    </span>
  );
};

interface OutboundRequest {
  id: string;
  outboundNumber: string;
  status: OutboundStatusKey;
  serviceType: string;
  itemSummary: string;
  itemCount: number;
  totalQuantity: number;
  fromWarehouse: {
    id: string;
    name: string;
    code: string;
  };
  user?: {
    id: string;
    name: string;
    email: string;
  };
  totalWeight?: number | null;
  totalAmount?: number | null;
  createdAt: string;
  packedAt?: string | null;
}

const STATUS_TABS = [
  { key: "", label: "전체" },
  { key: "REGISTERED", label: "처리대기", highlight: true },
  { key: "PACKING", label: "포장완료" },
  { key: "SHIPPED", label: "발송됨" },
  { key: "DELIVERED", label: "완료" },
];

export default function WarehouseOutboundPage() {
  const router = useRouter();

  const [requests, setRequests] = useState<OutboundRequest[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [searchTerm, setSearchTerm] = useState("");
  const [activeTab, setActiveTab] = useState("");
  const [pagination, setPagination] = useState({ page: 1, total: 0, totalPages: 0 });

  // 출고 요청 목록 로드
  useEffect(() => {
    const loadRequests = async () => {
      setIsLoading(true);
      try {
        const params = new URLSearchParams();
        if (activeTab) params.set("status", activeTab);
        if (searchTerm) params.set("search", searchTerm);
        params.set("page", String(pagination.page));
        params.set("limit", "20");

        const response = await fetch(`/api/outbound-requests?${params.toString()}`);
        const result = await response.json();

        if (result.success) {
          setRequests(result.data);
          setPagination((prev) => ({
            ...prev,
            total: result.meta.total,
            totalPages: result.meta.totalPages,
          }));
        }
      } catch {
        console.error("Failed to load outbound requests");
      } finally {
        setIsLoading(false);
      }
    };

    loadRequests();
  }, [activeTab, searchTerm, pagination.page]);

  const handleSearch = (e: React.FormEvent) => {
    e.preventDefault();
    setPagination((prev) => ({ ...prev, page: 1 }));
  };

  const getActionLabel = (status: OutboundStatusKey) => {
    switch (status) {
      case "REGISTERED":
      case "PAYMENT_COMPLETED":
        return "포장 처리";
      case "PACKING":
        return "발송 처리";
      default:
        return "상세 보기";
    }
  };

  return (
    <div className="max-w-6xl mx-auto">
      <div className="flex items-center justify-between mb-6">
        <h1 className="text-2xl font-bold text-gray-900">출고 처리</h1>
        <div className="flex items-center gap-2 text-sm text-gray-500">
          <Filter className="w-4 h-4" />
          <span>처리 대기 {requests.filter(r => r.status === "REGISTERED").length}건</span>
        </div>
      </div>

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
              "px-4 py-2 rounded-full text-sm font-medium whitespace-nowrap transition-colors relative",
              activeTab === tab.key
                ? "bg-blue-600 text-white"
                : tab.highlight
                ? "bg-orange-100 text-orange-700 hover:bg-orange-200"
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
              placeholder="출고번호, 고객명, 상품명 검색"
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

      {/* 출고 요청 목록 */}
      {isLoading ? (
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
      ) : requests.length === 0 ? (
        <Card>
          <CardBody>
            <div className="text-center py-12">
              <Package className="w-12 h-12 mx-auto text-gray-300 mb-4" />
              <p className="text-gray-500">처리할 출고 요청이 없습니다.</p>
            </div>
          </CardBody>
        </Card>
      ) : (
        <div className="space-y-3">
          {requests.map((request) => (
            <Card
              key={request.id}
              className={cn(
                "hover:shadow-md transition-shadow cursor-pointer",
                request.status === "REGISTERED" && "border-l-4 border-l-orange-500"
              )}
              onClick={() => router.push(`/warehouse/outbound/${request.id}`)}
            >
              <CardBody>
                <div className="flex items-center justify-between">
                  <div className="flex-1">
                    <div className="flex items-center gap-3 mb-2">
                      <span className="font-semibold text-gray-900">{request.outboundNumber}</span>
                      <StatusBadge status={request.status} />
                    </div>
                    <p className="text-sm text-gray-600 mb-2">{request.itemSummary}</p>
                    <div className="flex items-center gap-4 text-xs text-gray-500">
                      {request.user && (
                        <span className="font-medium text-gray-700">{request.user.name}</span>
                      )}
                      <span>상품 {request.itemCount}종 / {request.totalQuantity}개</span>
                      {request.totalWeight && <span>{request.totalWeight}kg</span>}
                      <span>{request.fromWarehouse.name}</span>
                      <span>{formatDate(request.createdAt)}</span>
                    </div>
                  </div>
                  <div className="flex items-center gap-3">
                    <Button
                      size="sm"
                      variant={request.status === "REGISTERED" ? "primary" : "secondary"}
                    >
                      {getActionLabel(request.status)}
                    </Button>
                    <ChevronRight className="w-5 h-5 text-gray-400" />
                  </div>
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
