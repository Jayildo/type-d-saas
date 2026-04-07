"use client";

import { useState } from "react";
import useSWR from "swr";
import {
  DollarSign,
  Search,
  RefreshCw,
  AlertCircle,
} from "lucide-react";
import {
  Button,
  Card,
  CardHeader,
  CardTitle,
  CardBody,
  Input,
  Modal,
  ModalBody,
  ModalFooter,
  Alert,
  Badge,
} from "@/components/ui";
import { fetcher } from "@/lib/fetcher";
import { formatDate, formatCurrency } from "@/lib/utils";
import { useToast } from "@/components/ui/Toast";

interface InspectedOrder {
  id: string;
  orderNumber: string;
  trackingNumber: string;
  status: string;
  shippingMethod: string;
  customer: {
    id: string;
    name: string;
    email: string;
  };
  warehouse: {
    code: string;
    name: string;
  };
  inspection: {
    weight: number;
    cbm: number;
    volumeWeight: number;
    width: number;
    height: number;
    depth: number;
  } | null;
  declaredValue: number;
  createdAt: string;
  inspectedAt: string | null;
}

export default function PricingPage() {
  const { addToast } = useToast();
  const [search, setSearch] = useState("");
  const [selectedOrder, setSelectedOrder] = useState<InspectedOrder | null>(null);
  const [showModal, setShowModal] = useState(false);
  const [shippingFee, setShippingFee] = useState("");
  const [extraServiceFee, setExtraServiceFee] = useState("");
  const [isSubmitting, setIsSubmitting] = useState(false);

  const { data, error, isLoading, mutate } = useSWR(
    `/api/warehouse/inspection?status=INSPECTED&search=${search}`,
    fetcher,
    { refreshInterval: 60000, revalidateOnFocus: false, dedupingInterval: 10000 }
  );

  const orders: InspectedOrder[] = data?.data || [];

  const totalAmount =
    (parseFloat(shippingFee) || 0) + (parseFloat(extraServiceFee) || 0);

  const handleOpenModal = (order: InspectedOrder) => {
    setSelectedOrder(order);
    setShippingFee("");
    setExtraServiceFee("");
    setShowModal(true);
  };

  const handleSubmit = async () => {
    if (!selectedOrder) return;

    const fee = parseFloat(shippingFee);
    if (!fee || fee <= 0) {
      addToast("배송비를 입력해주세요.", "warning");
      return;
    }

    setIsSubmitting(true);
    try {
      const res = await fetch(`/api/orders/${selectedOrder.id}/set-price`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          shippingFee: fee,
          extraServiceFee: parseFloat(extraServiceFee) || 0,
          totalAmount,
        }),
      });

      const result = await res.json();

      if (!result.success) {
        throw new Error(result.error?.message || "금액 설정에 실패했습니다.");
      }

      addToast(`${selectedOrder.orderNumber} 금액 설정 완료: ${formatCurrency(totalAmount)}`, "success");
      setShowModal(false);
      setSelectedOrder(null);
      mutate();
    } catch (err) {
      addToast(err instanceof Error ? err.message : "오류가 발생했습니다.", "error");
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold text-gray-900 dark:text-white flex items-center gap-2">
            <DollarSign className="w-7 h-7" />
            금액 설정
          </h1>
          <p className="text-sm text-gray-500 dark:text-gray-400 mt-1">
            검수 완료된 주문의 배송비를 설정합니다.
          </p>
        </div>
        <Button variant="ghost" onClick={() => mutate()}>
          <RefreshCw className={`w-4 h-4 mr-2 ${isLoading ? "animate-spin" : ""}`} />
          새로고침
        </Button>
      </div>

      {/* 검색 */}
      <Card>
        <CardBody>
          <div className="relative">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-400" />
            <input
              type="text"
              placeholder="주문번호 또는 트래킹번호로 검색"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              className="w-full pl-10 pr-4 py-2 border border-gray-300 dark:border-gray-600 rounded-lg text-sm bg-white dark:bg-gray-800 text-gray-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-blue-500"
            />
          </div>
        </CardBody>
      </Card>

      {/* 에러 */}
      {error && (
        <Alert variant="error">
          <AlertCircle className="w-4 h-4" />
          <span>데이터를 불러오는데 실패했습니다.</span>
        </Alert>
      )}

      {/* 주문 목록 */}
      <Card>
        <CardHeader>
          <CardTitle>검수 완료 주문 ({orders.length})</CardTitle>
        </CardHeader>
        <CardBody className="p-0">
          {isLoading ? (
            <div className="p-8 text-center text-gray-500">
              <RefreshCw className="w-6 h-6 mx-auto mb-2 animate-spin" />
              로딩 중...
            </div>
          ) : orders.length === 0 ? (
            <div className="p-8 text-center text-gray-500 dark:text-gray-400">
              금액 설정 대기 중인 주문이 없습니다.
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead className="bg-gray-50 dark:bg-gray-800">
                  <tr>
                    <th className="px-4 py-3 text-left font-medium text-gray-600 dark:text-gray-300">주문번호</th>
                    <th className="px-4 py-3 text-left font-medium text-gray-600 dark:text-gray-300">고객명</th>
                    <th className="px-4 py-3 text-right font-medium text-gray-600 dark:text-gray-300">중량 (kg)</th>
                    <th className="px-4 py-3 text-right font-medium text-gray-600 dark:text-gray-300">CBM</th>
                    <th className="px-4 py-3 text-center font-medium text-gray-600 dark:text-gray-300">상태</th>
                    <th className="px-4 py-3 text-center font-medium text-gray-600 dark:text-gray-300">검수일</th>
                    <th className="px-4 py-3 text-center font-medium text-gray-600 dark:text-gray-300">작업</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-gray-100 dark:divide-gray-700">
                  {orders.map((order) => (
                    <tr
                      key={order.id}
                      className="hover:bg-gray-50 dark:hover:bg-gray-800 transition-colors cursor-pointer"
                      onClick={() => handleOpenModal(order)}
                    >
                      <td className="px-4 py-3">
                        <div className="font-medium text-gray-900 dark:text-white">{order.orderNumber}</div>
                        <div className="text-xs text-gray-500">{order.trackingNumber}</div>
                      </td>
                      <td className="px-4 py-3 text-gray-700 dark:text-gray-300">{order.customer.name}</td>
                      <td className="px-4 py-3 text-right text-gray-700 dark:text-gray-300">
                        {order.inspection ? order.inspection.weight.toFixed(2) : "-"}
                      </td>
                      <td className="px-4 py-3 text-right text-gray-700 dark:text-gray-300">
                        {order.inspection ? order.inspection.cbm.toFixed(6) : "-"}
                      </td>
                      <td className="px-4 py-3 text-center">
                        <Badge variant="success">검수 완료</Badge>
                      </td>
                      <td className="px-4 py-3 text-center text-gray-500 dark:text-gray-400">
                        {order.inspectedAt ? formatDate(order.inspectedAt) : "-"}
                      </td>
                      <td className="px-4 py-3 text-center">
                        <Button
                          size="sm"
                          onClick={(e) => {
                            e.stopPropagation();
                            handleOpenModal(order);
                          }}
                        >
                          금액 설정
                        </Button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </CardBody>
      </Card>

      {/* 금액 설정 모달 */}
      <Modal isOpen={showModal} onClose={() => setShowModal(false)} title="배송 금액 설정" size="lg">
        {selectedOrder && (
          <>
            <ModalBody>
              <div className="space-y-4">
                {/* 주문 정보 */}
                <div className="bg-gray-50 dark:bg-gray-800 rounded-lg p-4">
                  <div className="grid grid-cols-2 gap-3 text-sm">
                    <div>
                      <span className="text-gray-500">주문번호:</span>
                      <span className="ml-2 font-medium text-gray-900 dark:text-white">{selectedOrder.orderNumber}</span>
                    </div>
                    <div>
                      <span className="text-gray-500">고객명:</span>
                      <span className="ml-2 font-medium text-gray-900 dark:text-white">{selectedOrder.customer.name}</span>
                    </div>
                    <div>
                      <span className="text-gray-500">중량:</span>
                      <span className="ml-2 font-medium text-gray-900 dark:text-white">
                        {selectedOrder.inspection ? `${selectedOrder.inspection.weight.toFixed(2)} kg` : "-"}
                      </span>
                    </div>
                    <div>
                      <span className="text-gray-500">CBM:</span>
                      <span className="ml-2 font-medium text-gray-900 dark:text-white">
                        {selectedOrder.inspection ? `${selectedOrder.inspection.cbm.toFixed(6)} m3` : "-"}
                      </span>
                    </div>
                    <div>
                      <span className="text-gray-500">신고가액:</span>
                      <span className="ml-2 font-medium text-gray-900 dark:text-white">
                        {formatCurrency(selectedOrder.declaredValue, "CNY")}
                      </span>
                    </div>
                    <div>
                      <span className="text-gray-500">배송방법:</span>
                      <span className="ml-2 font-medium text-gray-900 dark:text-white">
                        {selectedOrder.shippingMethod === "AIR" ? "항공" : "해운"}
                      </span>
                    </div>
                  </div>
                </div>

                {/* 금액 입력 */}
                <div className="space-y-3">
                  <Input
                    label="배송비 (원)"
                    type="number"
                    min="0"
                    step="100"
                    placeholder="배송비를 입력하세요"
                    value={shippingFee}
                    onChange={(e) => setShippingFee(e.target.value)}
                  />
                  <Input
                    label="부가서비스비 (원)"
                    type="number"
                    min="0"
                    step="100"
                    placeholder="부가서비스비 (선택)"
                    value={extraServiceFee}
                    onChange={(e) => setExtraServiceFee(e.target.value)}
                  />
                </div>

                {/* 합계 */}
                <div className="bg-blue-50 dark:bg-blue-900/20 rounded-lg p-4 text-center">
                  <p className="text-sm text-blue-600 dark:text-blue-400 mb-1">총 결제 금액</p>
                  <p className="text-2xl font-bold text-blue-700 dark:text-blue-300">
                    {formatCurrency(totalAmount)}
                  </p>
                </div>
              </div>
            </ModalBody>
            <ModalFooter>
              <Button variant="ghost" onClick={() => setShowModal(false)}>
                취소
              </Button>
              <Button
                onClick={handleSubmit}
                isLoading={isSubmitting}
                disabled={!shippingFee || parseFloat(shippingFee) <= 0}
              >
                금액 확정
              </Button>
            </ModalFooter>
          </>
        )}
      </Modal>
    </div>
  );
}
