"use client";

import { useState, useEffect, useCallback } from "react";
import { Package, Truck, CheckCircle, Search, RefreshCw, AlertCircle } from "lucide-react";
import { Button, Card, CardBody, Input, Alert, StatusBadge } from "@/components/ui";
import { ImageUpload } from "@/components/ui/ImageUpload";
import { OrderStatus, SHIPPING_METHOD_LABELS, ShippingMethod } from "@/types";
import { cn, formatDate, formatCurrency } from "@/lib/utils";
import { useToast } from "@/components/ui/Toast";

interface OutboundRequest {
  id: string;
  outboundNumber: string;
  status: string;
  createdAt: string;
  user: {
    name: string;
  } | null;
  items: Array<unknown> | null;
  fromWarehouse: {
    name: string;
  } | null;
}

interface PackingOrder {
  id: string;
  orderNumber: string;
  trackingNumber: string;
  status: string;
  shippingMethod: ShippingMethod | null;
  customer: {
    id: string;
    name: string;
    email: string;
    phone: string | null;
  };
  warehouse: {
    code: string;
    name: string;
  };
  address: {
    recipientName: string;
    phone: string;
    postalCode: string;
    address1: string;
    address2: string | null;
  } | null;
  items: Array<{
    id: string;
    productNameKo: string;
    quantity: number;
    normalQuantity: number | null;
  }>;
  inspection: {
    weight: number;
    cbm: number;
    volumeWeight: number;
  } | null;
  shipment: {
    domesticCarrier: string | null;
    domesticTrackingNo: string | null;
    shippedAt: string | null;
  } | null;
  totalAmount: number | null;
  paidAt: string | null;
  shippedAt: string | null;
}

const DOMESTIC_CARRIERS = [
  { value: "CJ", label: "CJ대한통운" },
  { value: "LOTTE", label: "롯데택배" },
  { value: "HANJIN", label: "한진택배" },
  { value: "LOGEN", label: "로젠택배" },
];

export default function PackingPage() {
  const toast = useToast();
  const [orders, setOrders] = useState<PackingOrder[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [selectedOrder, setSelectedOrder] = useState<PackingOrder | null>(null);
  const [search, setSearch] = useState("");
  const [domesticCarrier, setDomesticCarrier] = useState("");
  const [domesticTrackingNo, setDomesticTrackingNo] = useState("");
  const [packingPhotos, setPackingPhotos] = useState<string[]>([]);
  const [isProcessing, setIsProcessing] = useState(false);

  // 탭: 배송 주문 vs 출고 요청
  const [activeTab, setActiveTab] = useState<"orders" | "outbound">("orders");
  const [outboundRequests, setOutboundRequests] = useState<OutboundRequest[]>([]);
  const [outboundLoading, setOutboundLoading] = useState(false);
  const [outboundStatusFilter, setOutboundStatusFilter] = useState("");

  // 포장 대기 목록 조회
  const fetchOrders = useCallback(async () => {
    try {
      setLoading(true);
      setError(null);

      const res = await fetch("/api/warehouse/packing");
      const data = await res.json();

      if (!data.success) {
        throw new Error(data.error?.message || "데이터를 불러오는데 실패했습니다.");
      }

      setOrders(data.data);
    } catch (err) {
      setError(err instanceof Error ? err.message : "오류가 발생했습니다.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchOrders();
  }, [fetchOrders]);

  // 출고 요청 목록 조회
  const fetchOutboundRequests = useCallback(async () => {
    try {
      setOutboundLoading(true);
      const params = new URLSearchParams();
      if (outboundStatusFilter) params.set("status", outboundStatusFilter);
      const res = await fetch(`/api/outbound-requests?${params.toString()}`);
      const data = await res.json();
      if (data.success) setOutboundRequests(data.data);
    } catch (err) {
      console.error("Failed to load outbound requests", err);
    } finally {
      setOutboundLoading(false);
    }
  }, [outboundStatusFilter]);

  useEffect(() => {
    fetchOutboundRequests();
  }, [fetchOutboundRequests]);

  const filteredOrders = orders.filter(
    (order) =>
      order.orderNumber.toLowerCase().includes(search.toLowerCase()) ||
      order.trackingNumber.toLowerCase().includes(search.toLowerCase()) ||
      order.customer.name.includes(search)
  );

  const pendingPackingOrders = filteredOrders.filter(
    (o) => o.status === "PAYMENT_COMPLETED"
  );
  const packingOrders = filteredOrders.filter((o) => o.status === "PACKING");
  const shippedOrders = filteredOrders.filter((o) => o.status === "SHIPPED");

  // 포장 시작
  const startPacking = async (order: PackingOrder) => {
    try {
      setIsProcessing(true);

      const res = await fetch(`/api/warehouse/packing/${order.id}/start`, {
        method: "POST",
      });

      const data = await res.json();

      if (!data.success) {
        throw new Error(data.error?.message || "포장 시작에 실패했습니다.");
      }

      await fetchOrders();
      setSelectedOrder({ ...order, status: "PACKING" });
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "오류가 발생했습니다.");
    } finally {
      setIsProcessing(false);
    }
  };

  // 출고 완료
  const completeShipment = async () => {
    if (!selectedOrder || !domesticCarrier || !domesticTrackingNo) {
      toast.warning("택배사와 송장번호를 입력해주세요.");
      return;
    }

    if (packingPhotos.length === 0) {
      toast.warning("포장 사진을 최소 1장 이상 업로드해주세요.");
      return;
    }

    setIsProcessing(true);

    try {
      const res = await fetch(`/api/warehouse/packing/${selectedOrder.id}/complete`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          domesticCarrier,
          domesticTrackingNo,
          photos: packingPhotos,
        }),
      });

      const data = await res.json();

      if (!data.success) {
        throw new Error(data.error?.message || "출고 처리에 실패했습니다.");
      }

      toast.success(data.message || "출고가 완료되었습니다.");

      await fetchOrders();
      setSelectedOrder(null);
      setDomesticCarrier("");
      setDomesticTrackingNo("");
      setPackingPhotos([]);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "오류가 발생했습니다.");
    } finally {
      setIsProcessing(false);
    }
  };

  // 상품 요약
  const getItemSummary = (items: PackingOrder["items"]) => {
    if (items.length === 0) return "-";
    if (items.length === 1) return items[0].productNameKo;
    return `${items[0].productNameKo} 외 ${items.length - 1}건`;
  };

  return (
    <div className="flex gap-6">
      {/* 주문 목록 */}
      <div className="w-1/2">
        <div className="mb-4">
          <div className="flex items-center justify-between mb-4">
            <h1 className="text-2xl font-bold text-gray-900 dark:text-white">포장 및 출고</h1>
            <Button variant="secondary" size="sm" onClick={fetchOrders}>
              <RefreshCw className={`w-4 h-4 mr-1 ${loading ? "animate-spin" : ""}`} />
              새로고침
            </Button>
          </div>
          <div className="relative">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-400" />
            <input
              type="text"
              placeholder="주문번호, 트래킹번호, 고객명 검색"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              className="w-full pl-10 pr-4 py-2 border border-gray-300 dark:border-gray-600 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-blue-500 bg-white dark:bg-gray-800 text-gray-900 dark:text-white"
            />
          </div>
        </div>

        {/* 탭 선택 */}
        <div className="flex border-b border-gray-200 dark:border-gray-700 mb-4">
          <button
            onClick={() => setActiveTab("orders")}
            className={cn(
              "px-4 py-2 text-sm font-medium border-b-2 transition-colors",
              activeTab === "orders"
                ? "border-blue-600 text-blue-600"
                : "border-transparent text-gray-500 hover:text-gray-700"
            )}
          >
            배송 주문 ({orders.length})
          </button>
          <button
            onClick={() => setActiveTab("outbound")}
            className={cn(
              "px-4 py-2 text-sm font-medium border-b-2 transition-colors",
              activeTab === "outbound"
                ? "border-blue-600 text-blue-600"
                : "border-transparent text-gray-500 hover:text-gray-700"
            )}
          >
            출고 요청 ({outboundRequests.length})
          </button>
        </div>

        {activeTab === "orders" && (
        <>
        {error && (
          <Alert variant="error" className="mb-4">
            <AlertCircle className="w-4 h-4" />
            <span>{error}</span>
          </Alert>
        )}

        {loading ? (
          <div className="text-center py-8">
            <RefreshCw className="w-8 h-8 mx-auto text-gray-400 animate-spin mb-2" />
            <p className="text-gray-500 dark:text-gray-400">로딩 중...</p>
          </div>
        ) : (
          <>
            {/* 포장 대기 */}
            <div className="mb-6">
              <h2 className="text-sm font-semibold text-gray-600 dark:text-gray-400 uppercase tracking-wider mb-3">
                포장 대기 ({pendingPackingOrders.length})
              </h2>
              <div className="space-y-2">
                {pendingPackingOrders.map((order) => (
                  <Card
                    key={order.id}
                    className={`cursor-pointer transition-all ${
                      selectedOrder?.id === order.id ? "ring-2 ring-blue-500" : "hover:shadow-md"
                    }`}
                    onClick={() => setSelectedOrder(order)}
                  >
                    <CardBody className="py-3">
                      <div className="flex items-center justify-between">
                        <div>
                          <div className="flex items-center gap-2">
                            <span className="font-medium text-blue-600">{order.orderNumber}</span>
                            <StatusBadge status={order.status as OrderStatus} />
                          </div>
                          <p className="text-sm text-gray-600 dark:text-gray-400 mt-1">
                            {order.customer.name} · {getItemSummary(order.items)}
                          </p>
                        </div>
                        <Button
                          size="sm"
                          onClick={(e) => {
                            e.stopPropagation();
                            startPacking(order);
                          }}
                          disabled={isProcessing}
                        >
                          <Package className="w-4 h-4 mr-1" />
                          포장 시작
                        </Button>
                      </div>
                    </CardBody>
                  </Card>
                ))}
                {pendingPackingOrders.length === 0 && (
                  <p className="text-sm text-gray-500 dark:text-gray-400 text-center py-4">
                    포장 대기 중인 주문이 없습니다.
                  </p>
                )}
              </div>
            </div>

            {/* 포장 중 */}
            <div className="mb-6">
              <h2 className="text-sm font-semibold text-orange-600 uppercase tracking-wider mb-3">
                포장 중 ({packingOrders.length})
              </h2>
              <div className="space-y-2">
                {packingOrders.map((order) => (
                  <Card
                    key={order.id}
                    className={`cursor-pointer transition-all ${
                      selectedOrder?.id === order.id ? "ring-2 ring-blue-500" : "hover:shadow-md"
                    }`}
                    onClick={() => setSelectedOrder(order)}
                  >
                    <CardBody className="py-3">
                      <div className="flex items-center justify-between">
                        <div>
                          <div className="flex items-center gap-2">
                            <span className="font-medium text-blue-600">{order.orderNumber}</span>
                            <StatusBadge status={order.status as OrderStatus} />
                          </div>
                          <p className="text-sm text-gray-600 dark:text-gray-400 mt-1">
                            {order.customer.name} · {order.inspection?.weight || 0}kg
                          </p>
                        </div>
                        <span className="text-sm text-orange-600">진행 중</span>
                      </div>
                    </CardBody>
                  </Card>
                ))}
              </div>
            </div>

            {/* 출고 완료 */}
            <div>
              <h2 className="text-sm font-semibold text-green-600 uppercase tracking-wider mb-3">
                최근 출고 완료 ({shippedOrders.length})
              </h2>
              <div className="space-y-2">
                {shippedOrders.slice(0, 5).map((order) => (
                  <Card key={order.id} className="opacity-75">
                    <CardBody className="py-3">
                      <div className="flex items-center justify-between">
                        <div>
                          <div className="flex items-center gap-2">
                            <span className="font-medium text-gray-600 dark:text-gray-400">
                              {order.orderNumber}
                            </span>
                            <StatusBadge status={order.status as OrderStatus} />
                          </div>
                          <p className="text-sm text-gray-500 dark:text-gray-400 mt-1">
                            {order.customer.name} · {order.shipment?.domesticTrackingNo || "-"}
                          </p>
                        </div>
                        <CheckCircle className="w-5 h-5 text-green-500" />
                      </div>
                    </CardBody>
                  </Card>
                ))}
              </div>
            </div>
          </>
        )}
        </>
        )}

        {activeTab === "outbound" && (
          <div>
            {/* 상태 필터 */}
            <div className="flex gap-2 mb-4">
              {[
                { key: "", label: "전체" },
                { key: "REGISTERED", label: "처리대기" },
                { key: "PACKING", label: "포장완료" },
                { key: "SHIPPED", label: "발송됨" },
              ].map(tab => (
                <button
                  key={tab.key}
                  onClick={() => setOutboundStatusFilter(tab.key)}
                  className={cn(
                    "px-3 py-1.5 text-xs rounded-full font-medium transition-colors",
                    outboundStatusFilter === tab.key
                      ? "bg-blue-100 text-blue-700"
                      : "bg-gray-100 text-gray-600 hover:bg-gray-200"
                  )}
                >
                  {tab.label}
                </button>
              ))}
            </div>

            {outboundLoading ? (
              <div className="text-center py-8">
                <RefreshCw className="w-8 h-8 mx-auto text-gray-400 animate-spin mb-2" />
                <p className="text-gray-500">로딩 중...</p>
              </div>
            ) : outboundRequests.length === 0 ? (
              <p className="text-sm text-gray-500 text-center py-8">출고 요청이 없습니다.</p>
            ) : (
              <div className="space-y-2">
                {outboundRequests.map((req) => (
                  <Card
                    key={req.id}
                    className={cn(
                      "cursor-pointer hover:shadow-md transition-all",
                      req.status === "REGISTERED" && "border-l-4 border-l-orange-400"
                    )}
                    onClick={() => window.location.href = `/warehouse/outbound/${req.id}`}
                  >
                    <CardBody className="py-3">
                      <div className="flex items-center justify-between">
                        <div>
                          <div className="flex items-center gap-2">
                            <span className="font-medium text-blue-600">{req.outboundNumber}</span>
                            <StatusBadge status={req.status as OrderStatus} />
                          </div>
                          <p className="text-sm text-gray-600 dark:text-gray-400 mt-1">
                            {req.user?.name || "고객"} · {req.items?.length || 0}종 · {req.fromWarehouse?.name || ""}
                          </p>
                        </div>
                        <span className="text-xs text-gray-400">
                          {req.createdAt ? formatDate(req.createdAt) : ""}
                        </span>
                      </div>
                    </CardBody>
                  </Card>
                ))}
              </div>
            )}
          </div>
        )}
      </div>

      {/* 상세 정보 */}
      <div className="w-1/2">
        {selectedOrder ? (
          <Card>
            <CardBody>
              <h2 className="text-lg font-semibold text-gray-900 dark:text-white mb-4">
                주문 상세 - {selectedOrder.orderNumber}
              </h2>

              {/* 배송 정보 */}
              {selectedOrder.address && (
                <div className="bg-gray-50 dark:bg-gray-800 rounded-lg p-4 mb-4">
                  <h3 className="text-sm font-semibold text-gray-700 dark:text-gray-300 mb-2">배송 정보</h3>
                  <div className="space-y-1 text-sm">
                    <p>
                      <span className="text-gray-500 dark:text-gray-400">수취인:</span>{" "}
                      <span className="text-gray-900 dark:text-white">{selectedOrder.address.recipientName}</span>
                    </p>
                    <p>
                      <span className="text-gray-500 dark:text-gray-400">연락처:</span>{" "}
                      <span className="text-gray-900 dark:text-white">{selectedOrder.address.phone}</span>
                    </p>
                    <p>
                      <span className="text-gray-500 dark:text-gray-400">주소:</span>{" "}
                      <span className="text-gray-900 dark:text-white">
                        [{selectedOrder.address.postalCode}] {selectedOrder.address.address1}
                        {selectedOrder.address.address2 && `, ${selectedOrder.address.address2}`}
                      </span>
                    </p>
                  </div>
                </div>
              )}

              {/* 상품 정보 */}
              <div className="bg-gray-50 dark:bg-gray-800 rounded-lg p-4 mb-4">
                <h3 className="text-sm font-semibold text-gray-700 dark:text-gray-300 mb-2">상품 정보</h3>
                <div className="space-y-1 text-sm">
                  <p>
                    <span className="text-gray-500 dark:text-gray-400">상품:</span>{" "}
                    <span className="text-gray-900 dark:text-white">{getItemSummary(selectedOrder.items)}</span>
                  </p>
                  <p>
                    <span className="text-gray-500 dark:text-gray-400">중량:</span>{" "}
                    <span className="text-gray-900 dark:text-white">{selectedOrder.inspection?.weight || 0}kg</span>
                  </p>
                  <p>
                    <span className="text-gray-500 dark:text-gray-400">배송방법:</span>{" "}
                    <span className="text-gray-900 dark:text-white">
                      {selectedOrder.shippingMethod ? SHIPPING_METHOD_LABELS[selectedOrder.shippingMethod] : "미지정"}
                    </span>
                  </p>
                  {selectedOrder.totalAmount && (
                    <p>
                      <span className="text-gray-500 dark:text-gray-400">결제금액:</span>{" "}
                      <span className="text-gray-900 dark:text-white">
                        {formatCurrency(selectedOrder.totalAmount)}
                      </span>
                    </p>
                  )}
                </div>
              </div>

              {/* 포장 중인 경우 출고 정보 입력 */}
              {selectedOrder.status === "PACKING" && (
                <>
                  <div className="mb-4">
                    <h3 className="text-sm font-semibold text-gray-700 dark:text-gray-300 mb-2">
                      포장 사진 *
                    </h3>
                    <ImageUpload
                      bucket="packing-photos"
                      path={`packing/${selectedOrder.id}`}
                      value={packingPhotos}
                      onChange={setPackingPhotos}
                      maxFiles={5}
                      maxSizeMB={5}
                    />
                  </div>

                  <div className="mb-4">
                    <h3 className="text-sm font-semibold text-gray-700 dark:text-gray-300 mb-2">국내 배송 정보</h3>
                    <div className="space-y-3">
                      <div>
                        <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">
                          택배사
                        </label>
                        <select
                          value={domesticCarrier}
                          onChange={(e) => setDomesticCarrier(e.target.value)}
                          className="w-full px-3 py-2 border border-gray-300 dark:border-gray-600 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-blue-500 bg-white dark:bg-gray-800 text-gray-900 dark:text-white"
                        >
                          <option value="">택배사 선택</option>
                          {DOMESTIC_CARRIERS.map((carrier) => (
                            <option key={carrier.value} value={carrier.value}>
                              {carrier.label}
                            </option>
                          ))}
                        </select>
                      </div>
                      <Input
                        label="송장번호"
                        placeholder="송장번호를 입력하세요"
                        value={domesticTrackingNo}
                        onChange={(e) => setDomesticTrackingNo(e.target.value)}
                      />
                    </div>
                  </div>

                  <Button
                    className="w-full"
                    onClick={completeShipment}
                    isLoading={isProcessing}
                    disabled={!domesticCarrier || !domesticTrackingNo}
                  >
                    <Truck className="w-4 h-4 mr-2" />
                    출고 완료
                  </Button>
                </>
              )}

              {selectedOrder.status === "PAYMENT_COMPLETED" && (
                <Alert variant="info">
                  포장 시작 버튼을 클릭하여 포장을 시작하세요.
                </Alert>
              )}

              {selectedOrder.status === "SHIPPED" && selectedOrder.shipment && (
                <div className="bg-green-50 dark:bg-green-900/20 rounded-lg p-4">
                  <h3 className="text-sm font-semibold text-green-700 dark:text-green-400 mb-2">
                    출고 완료
                  </h3>
                  <div className="space-y-1 text-sm">
                    <p>
                      <span className="text-green-600 dark:text-green-400">택배사:</span>{" "}
                      <span className="text-green-800 dark:text-green-300">
                        {DOMESTIC_CARRIERS.find(c => c.value === selectedOrder.shipment?.domesticCarrier)?.label || selectedOrder.shipment.domesticCarrier}
                      </span>
                    </p>
                    <p>
                      <span className="text-green-600 dark:text-green-400">송장번호:</span>{" "}
                      <span className="text-green-800 dark:text-green-300">{selectedOrder.shipment.domesticTrackingNo}</span>
                    </p>
                    {selectedOrder.shippedAt && (
                      <p>
                        <span className="text-green-600 dark:text-green-400">출고일시:</span>{" "}
                        <span className="text-green-800 dark:text-green-300">{formatDate(selectedOrder.shippedAt)}</span>
                      </p>
                    )}
                  </div>
                </div>
              )}
            </CardBody>
          </Card>
        ) : (
          <Card>
            <CardBody className="text-center py-12">
              <Package className="w-12 h-12 mx-auto text-gray-300 dark:text-gray-600 mb-4" />
              <p className="text-gray-500 dark:text-gray-400">주문을 선택하세요</p>
            </CardBody>
          </Card>
        )}
      </div>
    </div>
  );
}
