"use client";

import { useState } from "react";
import Link from "next/link";
import useSWR from "swr";
import {
  Package,
  Search,
  CheckCircle,
  Clock,
  QrCode,
  Truck,
  RefreshCw,
  AlertCircle,
} from "lucide-react";
import { Button, Card, CardBody, Modal, Alert } from "@/components/ui";
import { useToast } from "@/components/ui/Toast";

interface InboundOrder {
  id: string;
  orderNumber: string;
  trackingNumber: string;
  status: string;
  shippingMethod: string | null;
  customer: {
    id: string;
    name: string;
    email: string;
  };
  warehouse: {
    id?: string;
    code: string;
    name: string;
  };
  itemCount: number;
  itemSummary: string;
  declaredValue: number;
  createdAt: string;
  inboundAt: string | null;
  type?: "delivery" | "purchase";
}

interface SearchedOrder {
  id: string;
  orderNumber: string;
  trackingNumber: string;
  status: string;
  shippingMethod: string | null;
  customer: {
    id: string;
    name: string;
    email: string;
  };
  warehouse: {
    code: string;
    name: string;
  };
  items: Array<{
    id: string;
    productNameKo: string;
    productNameEn: string;
    category: string;
    quantity: number;
    unitPrice: number;
  }>;
  declaredValue: number;
  extraInspection: boolean;
  repackaging: boolean;
  extraPhotos: boolean;
  customerNote: string | null;
  createdAt: string;
}

export default function InboundPage() {
  const { addToast } = useToast();
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState<string>("");

  // 트래킹번호 검색 모달
  const [isSearchModalOpen, setIsSearchModalOpen] = useState(false);
  const [searchTrackingNumber, setSearchTrackingNumber] = useState("");
  const [searchedOrder, setSearchedOrder] = useState<SearchedOrder | null>(null);
  const [searchLoading, setSearchLoading] = useState(false);
  const [searchError, setSearchError] = useState<string | null>(null);

  // 입고 처리 상태
  const [processingId, setProcessingId] = useState<string | null>(null);

  // 입고 대기 목록 조회 (SWR)
  const inboundApiUrl = (() => {
    const params = new URLSearchParams();
    if (statusFilter) params.append("status", statusFilter);
    if (search) params.append("search", search);
    const qs = params.toString();
    return `/api/warehouse/inbound${qs ? `?${qs}` : ""}`;
  })();

  const { data: inboundData, error: fetchError, isLoading: loading, mutate } = useSWR<{ success: boolean; data: InboundOrder[]; error?: { message: string } }>(inboundApiUrl);

  const orders = inboundData?.data ?? [];
  const error = fetchError?.message || (inboundData && !inboundData.success ? (inboundData.error?.message || "데이터를 불러오는데 실패했습니다.") : null);

  const fetchOrders = () => mutate();

  // 트래킹번호로 주문 검색
  const handleSearchByTracking = async () => {
    if (!searchTrackingNumber.trim()) return;

    try {
      setSearchLoading(true);
      setSearchError(null);
      setSearchedOrder(null);

      const res = await fetch("/api/warehouse/inbound", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ trackingNumber: searchTrackingNumber.trim() }),
      });

      const data = await res.json();

      if (!data.success) {
        setSearchError(data.error?.message || "검색에 실패했습니다.");
        return;
      }

      setSearchedOrder(data.data);
    } catch (err) {
      setSearchError(err instanceof Error ? err.message : "오류가 발생했습니다.");
    } finally {
      setSearchLoading(false);
    }
  };

  // 입고 확인 처리
  const handleArrival = async (orderId: string) => {
    try {
      setProcessingId(orderId);

      const res = await fetch(`/api/warehouse/inbound/${orderId}/arrive`, {
        method: "POST",
      });

      const data = await res.json();

      if (!data.success) {
        throw new Error(data.error?.message || "입고 확인에 실패했습니다.");
      }

      // 목록 새로고침
      await fetchOrders();

      // 검색 모달에서 처리한 경우 모달 닫기
      if (searchedOrder?.id === orderId) {
        setIsSearchModalOpen(false);
        setSearchedOrder(null);
        setSearchTrackingNumber("");
      }
    } catch (err) {
      addToast(err instanceof Error ? err.message : "오류가 발생했습니다.", "error");
    } finally {
      setProcessingId(null);
    }
  };

  // 검수 등록 처리
  const handleInspectRegister = async (orderId: string) => {
    try {
      setProcessingId(orderId);

      const res = await fetch(`/api/warehouse/inbound/${orderId}/inspect`, {
        method: "POST",
      });

      const data = await res.json();

      if (!data.success) {
        throw new Error(data.error?.message || "검수 등록에 실패했습니다.");
      }

      // 목록 새로고침
      await fetchOrders();

      // 검색 모달에서 처리한 경우 모달 닫기
      if (searchedOrder?.id === orderId) {
        setIsSearchModalOpen(false);
        setSearchedOrder(null);
        setSearchTrackingNumber("");
      }
    } catch (err) {
      addToast(err instanceof Error ? err.message : "오류가 발생했습니다.", "error");
    } finally {
      setProcessingId(null);
    }
  };

  // 구매대행 도착 처리
  const handlePurchaseArrive = async (orderId: string, warehouseId?: string) => {
    try {
      if (!warehouseId) {
        throw new Error("창고 정보가 없습니다. 새로고침 후 다시 시도해주세요.");
      }
      setProcessingId(orderId);

      const res = await fetch(`/api/purchase-orders/${orderId}/arrive`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ warehouseId }),
      });

      const data = await res.json();

      if (!data.success) {
        throw new Error(data.error?.message || "도착 처리에 실패했습니다.");
      }

      await fetchOrders();
    } catch (err) {
      addToast(err instanceof Error ? err.message : "오류가 발생했습니다.", "error");
    } finally {
      setProcessingId(null);
    }
  };

  // 상태별 통계
  const stats = {
    registered: orders.filter((o) => o.status === "REGISTERED").length,
    inboundWaiting: orders.filter((o) => o.status === "INBOUND_WAITING").length,
    cnShipping: orders.filter((o) => o.status === "CN_SHIPPING").length,
    arrivedWarehouse: orders.filter((o) => o.status === "ARRIVED_WAREHOUSE").length,
    total: orders.length,
  };

  // 상태 라벨
  const getStatusLabel = (status: string) => {
    switch (status) {
      case "REGISTERED": return "신규 등록";
      case "INBOUND_WAITING": return "입고 완료";
      case "INSPECTING": return "검수 중";
      case "CN_SHIPPING": return "중국배송중";
      case "ARRIVED_WAREHOUSE": return "입고 완료";
      default: return status;
    }
  };

  // 상태 색상
  const getStatusColor = (status: string) => {
    switch (status) {
      case "REGISTERED": return "bg-yellow-100 text-yellow-700";
      case "INBOUND_WAITING": return "bg-blue-100 text-blue-700";
      case "INSPECTING": return "bg-green-100 text-green-700";
      case "CN_SHIPPING": return "bg-purple-100 text-purple-700";
      case "ARRIVED_WAREHOUSE": return "bg-green-100 text-green-700";
      default: return "bg-gray-100 text-gray-700";
    }
  };

  return (
    <div className="space-y-6">
      {/* 헤더 */}
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold text-gray-900 dark:text-white">입고 관리</h1>
          <p className="text-gray-600 dark:text-gray-400 mt-1">
            중국에서 도착하는 패키지를 관리합니다
          </p>
        </div>
        <div className="flex gap-2">
          <Button variant="secondary" onClick={() => fetchOrders()}>
            <RefreshCw className="w-4 h-4 mr-2" />
            새로고침
          </Button>
          <Button onClick={() => setIsSearchModalOpen(true)}>
            <QrCode className="w-4 h-4 mr-2" />
            트래킹번호 검색
          </Button>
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
      <div className="grid grid-cols-3 gap-4">
        <Card>
          <CardBody className="text-center">
            <Clock className="w-8 h-8 mx-auto text-yellow-500 mb-2" />
            <p className="text-2xl font-bold text-gray-900 dark:text-white">{stats.registered}</p>
            <p className="text-sm text-gray-500 dark:text-gray-400">신규 등록</p>
          </CardBody>
        </Card>
        <Card>
          <CardBody className="text-center">
            <Truck className="w-8 h-8 mx-auto text-blue-500 mb-2" />
            <p className="text-2xl font-bold text-gray-900 dark:text-white">{stats.inboundWaiting}</p>
            <p className="text-sm text-gray-500 dark:text-gray-400">입고 완료</p>
          </CardBody>
        </Card>
        <Card>
          <CardBody className="text-center">
            <Package className="w-8 h-8 mx-auto text-green-500 mb-2" />
            <p className="text-2xl font-bold text-gray-900 dark:text-white">{stats.total}</p>
            <p className="text-sm text-gray-500 dark:text-gray-400">전체</p>
          </CardBody>
        </Card>
      </div>

      {/* 필터 */}
      <Card>
        <CardBody>
          <div className="flex flex-col md:flex-row gap-4">
            <div className="flex-1 relative">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-400" />
              <input
                type="text"
                placeholder="주문번호, 트래킹번호 검색"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                onKeyDown={(e) => e.key === "Enter" && fetchOrders()}
                className="w-full pl-10 pr-4 py-2 border border-gray-300 dark:border-gray-600 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-blue-500 bg-white dark:bg-gray-800 text-gray-900 dark:text-white"
              />
            </div>
            <select
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value)}
              className="px-3 py-2 border border-gray-300 dark:border-gray-600 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-blue-500 bg-white dark:bg-gray-800 text-gray-900 dark:text-white"
            >
              <option value="">전체 상태</option>
              <option value="REGISTERED">배송 중</option>
              <option value="INBOUND_WAITING">입고 완료</option>
              <option value="CN_SHIPPING">중국배송중</option>
              <option value="ARRIVED_WAREHOUSE">입고 완료(구매)</option>
            </select>
          </div>
        </CardBody>
      </Card>

      {/* 패키지 목록 */}
      <Card>
        {loading ? (
          <CardBody className="text-center py-12">
            <RefreshCw className="w-8 h-8 mx-auto text-gray-400 animate-spin mb-2" />
            <p className="text-gray-500 dark:text-gray-400">로딩 중...</p>
          </CardBody>
        ) : orders.length === 0 ? (
          <CardBody className="text-center py-12">
            <Package className="w-12 h-12 mx-auto text-gray-300 dark:text-gray-600 mb-4" />
            <p className="text-gray-500 dark:text-gray-400">입고 대기 중인 패키지가 없습니다.</p>
          </CardBody>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full">
              <thead>
                <tr className="border-b border-gray-200 dark:border-gray-700 bg-gray-50 dark:bg-gray-800">
                  <th className="text-left py-3 px-4 text-sm font-medium text-gray-500 dark:text-gray-400">
                    주문 정보
                  </th>
                  <th className="text-left py-3 px-4 text-sm font-medium text-gray-500 dark:text-gray-400">
                    고객
                  </th>
                  <th className="text-left py-3 px-4 text-sm font-medium text-gray-500 dark:text-gray-400">
                    상품
                  </th>
                  <th className="text-center py-3 px-4 text-sm font-medium text-gray-500 dark:text-gray-400">
                    상태
                  </th>
                  <th className="text-right py-3 px-4 text-sm font-medium text-gray-500 dark:text-gray-400">
                    신고가액
                  </th>
                  <th className="text-center py-3 px-4 text-sm font-medium text-gray-500 dark:text-gray-400">
                    액션
                  </th>
                </tr>
              </thead>
              <tbody>
                {orders.map((order) => (
                  <tr key={order.id} className="border-b border-gray-100 dark:border-gray-700 hover:bg-gray-50 dark:hover:bg-gray-800">
                    <td className="py-3 px-4">
                      <div>
                        <div className="flex items-center gap-1.5">
                          <Link href={order.type === "purchase" ? `/warehouse/purchase-orders/${order.id}` : `/warehouse/inbound/${order.id}`} className="font-medium text-blue-600 dark:text-blue-400 hover:underline">
                            {order.orderNumber}
                          </Link>
                          <span className={`text-[10px] px-1.5 py-0.5 rounded font-medium ${order.type === "purchase" ? "bg-pink-100 text-pink-700 dark:bg-pink-900/30 dark:text-pink-400" : "bg-blue-100 text-blue-700 dark:bg-blue-900/30 dark:text-blue-400"}`}>
                            {order.type === "purchase" ? "구매" : "배송"}
                          </span>
                        </div>
                        <p className="text-sm text-gray-600 dark:text-gray-400">{order.trackingNumber}</p>
                        <p className="text-xs text-gray-500 dark:text-gray-400">{order.warehouse.name}</p>
                      </div>
                    </td>
                    <td className="py-3 px-4">
                      <div>
                        <p className="font-medium text-gray-900 dark:text-white">{order.customer.name}</p>
                        <p className="text-sm text-gray-500 dark:text-gray-400">{order.customer.email}</p>
                      </div>
                    </td>
                    <td className="py-3 px-4 text-sm text-gray-900 dark:text-white">
                      {order.itemSummary}
                    </td>
                    <td className="py-3 px-4 text-center">
                      <span className={`inline-flex items-center px-2 py-1 rounded text-xs font-medium ${getStatusColor(order.status)}`}>
                        {getStatusLabel(order.status)}
                      </span>
                    </td>
                    <td className="py-3 px-4 text-right text-sm text-gray-900 dark:text-white">
                      ¥{order.declaredValue.toLocaleString()}
                    </td>
                    <td className="py-3 px-4 text-center">
                      {order.status === "REGISTERED" && (
                        <Button
                          size="sm"
                          onClick={() => handleArrival(order.id)}
                          disabled={processingId === order.id}
                        >
                          {processingId === order.id ? "처리 중..." : "입고 확인"}
                        </Button>
                      )}
                      {order.status === "INBOUND_WAITING" && (
                        <Button
                          size="sm"
                          variant="secondary"
                          onClick={() => handleInspectRegister(order.id)}
                          disabled={processingId === order.id}
                        >
                          {processingId === order.id ? "처리 중..." : "검수 등록"}
                        </Button>
                      )}
                      {order.status === "CN_SHIPPING" && order.type === "purchase" && (
                        <Button
                          size="sm"
                          onClick={() => handlePurchaseArrive(order.id, order.warehouse?.id)}
                          disabled={processingId === order.id}
                        >
                          {processingId === order.id ? "처리 중..." : "도착 처리"}
                        </Button>
                      )}
                      {order.status === "ARRIVED_WAREHOUSE" && (
                        <span className="text-xs text-green-600 font-medium">
                          <CheckCircle className="w-4 h-4 inline mr-1" />
                          처리완료
                        </span>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </Card>

      {/* 트래킹번호 검색 모달 */}
      <Modal
        isOpen={isSearchModalOpen}
        onClose={() => {
          setIsSearchModalOpen(false);
          setSearchedOrder(null);
          setSearchTrackingNumber("");
          setSearchError(null);
        }}
        title="트래킹번호로 검색"
      >
        <div className="space-y-4">
          <div>
            <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">
              트래킹번호 입력
            </label>
            <div className="flex gap-2">
              <input
                type="text"
                value={searchTrackingNumber}
                onChange={(e) => setSearchTrackingNumber(e.target.value)}
                onKeyDown={(e) => e.key === "Enter" && handleSearchByTracking()}
                placeholder="SF1234567890"
                className="flex-1 px-3 py-2 border border-gray-300 dark:border-gray-600 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-blue-500 bg-white dark:bg-gray-800 text-gray-900 dark:text-white"
              />
              <Button onClick={handleSearchByTracking} disabled={searchLoading}>
                {searchLoading ? "검색 중..." : "검색"}
              </Button>
            </div>
          </div>

          {/* 검색 에러 */}
          {searchError && (
            <Alert variant="error">
              <AlertCircle className="w-4 h-4" />
              <span>{searchError}</span>
            </Alert>
          )}

          {/* 검색 결과 */}
          {searchedOrder && (
            <div className="bg-gray-50 dark:bg-gray-800 rounded-lg p-4 space-y-3">
              <div className="flex justify-between items-start">
                <div>
                  <p className="font-medium text-lg text-gray-900 dark:text-white">{searchedOrder.orderNumber}</p>
                  <p className="text-sm text-blue-600 dark:text-blue-400">{searchedOrder.trackingNumber}</p>
                </div>
                <span className={`inline-flex items-center px-2 py-1 rounded text-xs font-medium ${getStatusColor(searchedOrder.status)}`}>
                  {getStatusLabel(searchedOrder.status)}
                </span>
              </div>

              <div className="border-t border-gray-200 dark:border-gray-700 pt-3">
                <p className="text-sm text-gray-500 dark:text-gray-400">고객</p>
                <p className="font-medium text-gray-900 dark:text-white">{searchedOrder.customer.name}</p>
                <p className="text-sm text-gray-500 dark:text-gray-400">{searchedOrder.customer.email}</p>
              </div>

              <div className="border-t border-gray-200 dark:border-gray-700 pt-3">
                <p className="text-sm text-gray-500 dark:text-gray-400">상품 ({searchedOrder.items.length}건)</p>
                <ul className="mt-1 space-y-1">
                  {searchedOrder.items.map((item) => (
                    <li key={item.id} className="text-sm text-gray-900 dark:text-white">
                      {item.productNameKo} × {item.quantity}
                    </li>
                  ))}
                </ul>
              </div>

              {searchedOrder.customerNote && (
                <div className="border-t border-gray-200 dark:border-gray-700 pt-3">
                  <p className="text-sm text-gray-500 dark:text-gray-400">고객 요청사항</p>
                  <p className="text-sm text-gray-900 dark:text-white">{searchedOrder.customerNote}</p>
                </div>
              )}

              <div className="border-t border-gray-200 dark:border-gray-700 pt-3 flex gap-2">
                {searchedOrder.extraInspection && (
                  <span className="text-xs bg-purple-100 text-purple-700 px-2 py-1 rounded">정밀검수</span>
                )}
                {searchedOrder.repackaging && (
                  <span className="text-xs bg-orange-100 text-orange-700 px-2 py-1 rounded">재포장</span>
                )}
                {searchedOrder.extraPhotos && (
                  <span className="text-xs bg-blue-100 text-blue-700 px-2 py-1 rounded">추가사진</span>
                )}
              </div>

              <div className="flex gap-3 pt-4">
                {searchedOrder.status === "REGISTERED" && (
                  <Button
                    className="flex-1"
                    onClick={() => handleArrival(searchedOrder.id)}
                    disabled={processingId === searchedOrder.id}
                  >
                    {processingId === searchedOrder.id ? "처리 중..." : "입고 확인"}
                  </Button>
                )}
                {searchedOrder.status === "INBOUND_WAITING" && (
                  <Button
                    className="flex-1"
                    onClick={() => handleInspectRegister(searchedOrder.id)}
                    disabled={processingId === searchedOrder.id}
                  >
                    {processingId === searchedOrder.id ? "처리 중..." : "검수 등록"}
                  </Button>
                )}
              </div>
            </div>
          )}
        </div>
      </Modal>
    </div>
  );
}
