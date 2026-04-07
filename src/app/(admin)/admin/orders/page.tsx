"use client";

import { useState, useEffect, useCallback } from "react";
import Link from "next/link";
import {
  Search,
  Download,
  Eye,
  ChevronLeft,
  ChevronRight,
  Loader2,
} from "lucide-react";
import { Button, Card, CardBody, StatusBadge, Modal, useToast } from "@/components/ui";
import { OrderStatus, ORDER_STATUS_LABELS, SHIPPING_METHOD_LABELS, ShippingMethod, PURCHASE_STATUS_LABELS, PurchaseStatus } from "@/types";
import { formatDate, formatCurrency, generateCSV, downloadCSV } from "@/lib/utils";

type OrderType = "all" | "shipping" | "purchase";

interface AdminOrder {
  id: string;
  orderNumber: string;
  type: "SHIPPING" | "PURCHASE";
  status: string;
  shippingMethod: string | null;
  customerName: string;
  customerEmail: string;
  trackingNumber: string;
  itemCount: number;
  weight: number;
  totalAmount: number;
  createdAt: string;
  paidAt: string | null;
  shippedAt: string | null;
}

const STATUS_OPTIONS = [
  { value: "", label: "전체 상태" },
  ...Object.entries(ORDER_STATUS_LABELS).map(([value, label]) => ({
    value,
    label,
  })),
];

const SHIPPING_OPTIONS = [
  { value: "", label: "전체 배송" },
  { value: "AIR", label: "항공" },
  { value: "SEA", label: "해운" },
];

const TAB_OPTIONS: { value: OrderType; label: string }[] = [
  { value: "all", label: "전체" },
  { value: "shipping", label: "배송대행" },
  { value: "purchase", label: "구매대행" },
];

function getStatusLabel(status: string, type: "SHIPPING" | "PURCHASE"): string {
  if (type === "PURCHASE") {
    return PURCHASE_STATUS_LABELS[status as PurchaseStatus] || status;
  }
  return ORDER_STATUS_LABELS[status as OrderStatus] || status;
}

export default function AdminOrdersPage() {
  const toast = useToast();
  const [orders, setOrders] = useState<AdminOrder[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState("");
  const [shippingFilter, setShippingFilter] = useState("");
  const [selectedOrder, setSelectedOrder] = useState<AdminOrder | null>(null);
  const [currentPage, setCurrentPage] = useState(1);
  const [totalOrders, setTotalOrders] = useState(0);
  const [totalPages, setTotalPages] = useState(1);
  const [activeTab, setActiveTab] = useState<OrderType>("all");
  const [isExporting, setIsExporting] = useState(false);
  const [selectedIds, setSelectedIds] = useState<Set<string>>(new Set());
  const [bulkProcessing, setBulkProcessing] = useState(false);
  const itemsPerPage = 10;

  const fetchOrders = useCallback(async () => {
    setLoading(true);
    try {
      const params = new URLSearchParams({
        page: currentPage.toString(),
        limit: itemsPerPage.toString(),
        type: activeTab,
      });
      if (statusFilter) params.set("status", statusFilter);
      if (shippingFilter && activeTab !== "purchase") params.set("shippingMethod", shippingFilter);
      if (search) params.set("search", search);

      const res = await fetch(`/api/admin/orders?${params.toString()}`);
      const json = await res.json();

      if (json.success) {
        setOrders(json.data);
        setTotalOrders(json.pagination.total);
        setTotalPages(json.pagination.totalPages);
      }
    } catch (error) {
      console.error("Failed to fetch orders:", error);
    } finally {
      setLoading(false);
    }
  }, [currentPage, statusFilter, shippingFilter, search, activeTab]);

  useEffect(() => {
    fetchOrders();
  }, [fetchOrders]);

  // Reset page when filters change
  useEffect(() => {
    setCurrentPage(1);
    setSelectedIds(new Set());
  }, [statusFilter, shippingFilter, search, activeTab]);

  const handleExport = async () => {
    setIsExporting(true);
    try {
      const params = new URLSearchParams({
        page: "1",
        limit: "9999",
        type: activeTab,
      });
      if (statusFilter) params.set("status", statusFilter);
      if (shippingFilter && activeTab !== "purchase") params.set("shippingMethod", shippingFilter);
      if (search) params.set("search", search);

      const res = await fetch(`/api/admin/orders?${params.toString()}`);
      const json = await res.json();

      if (json.success && json.data.length > 0) {
        const headers = [
          { key: "orderNumber", label: "주문번호" },
          { key: "type", label: "유형" },
          { key: "status", label: "상태" },
          { key: "customerName", label: "고객명" },
          { key: "customerEmail", label: "이메일" },
          { key: "trackingNumber", label: "트래킹번호" },
          { key: "shippingMethod", label: "배송방법" },
          { key: "itemCount", label: "상품수" },
          { key: "totalAmount", label: "금액" },
          { key: "createdAt", label: "주문일" },
          { key: "paidAt", label: "결제일" },
        ];
        const csv = generateCSV(json.data, headers);
        const today = new Date().toISOString().slice(0, 10);
        downloadCSV(csv, `주문목록_${today}.csv`);
      }
    } catch (error) {
      console.error("Export failed:", error);
    } finally {
      setIsExporting(false);
    }
  };

  const handleTabChange = (tab: OrderType) => {
    setActiveTab(tab);
    setStatusFilter("");
    setShippingFilter("");
  };

  const toggleSelect = (id: string) => {
    setSelectedIds((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  };

  const toggleSelectAll = () => {
    if (selectedIds.size === orders.length) {
      setSelectedIds(new Set());
    } else {
      setSelectedIds(new Set(orders.map((o) => `${o.type}:${o.id}`)));
    }
  };

  const handleBulkAction = async (action: string) => {
    setBulkProcessing(true);
    try {
      // Separate shipping and purchase order IDs
      const shippingIds: string[] = [];
      const purchaseIds: string[] = [];
      selectedIds.forEach((key) => {
        const [type, id] = key.split(":");
        if (type === "SHIPPING") shippingIds.push(id);
        else purchaseIds.push(id);
      });

      const results: string[] = [];

      if (shippingIds.length > 0) {
        const res = await fetch("/api/orders/bulk-update", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ ids: shippingIds, action }),
        });
        const json = await res.json();
        if (json.success) results.push(`배송대행 ${json.data.updatedCount}건 처리`);
        else results.push(`배송대행: ${json.error?.message}`);
      }

      if (purchaseIds.length > 0) {
        const poAction = action === "approve" ? "accept" : action;
        const res = await fetch("/api/purchase-orders/bulk-update", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ ids: purchaseIds, action: poAction }),
        });
        const json = await res.json();
        if (json.success) results.push(`구매대행 ${json.data.updatedCount}건 처리`);
        else results.push(`구매대행: ${json.error?.message}`);
      }

      toast.success(results.join("\n"));
      setSelectedIds(new Set());
      fetchOrders();
    } catch {
      toast.error("서버 오류가 발생했습니다.");
    } finally {
      setBulkProcessing(false);
    }
  };

  const getDetailLink = (order: AdminOrder) => {
    if (order.type === "PURCHASE") {
      return `/admin/purchase-orders/${order.id}`;
    }
    return `/admin/orders/${order.id}`;
  };

  return (
    <div className="space-y-6">
      {/* 헤더 */}
      <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold text-gray-900 dark:text-white">주문 관리</h1>
          <p className="text-gray-600 dark:text-gray-400 mt-1">
            전체 {totalOrders}개 주문
          </p>
        </div>
        <Button variant="secondary" onClick={handleExport} disabled={isExporting}>
          {isExporting ? <Loader2 className="w-4 h-4 mr-2 animate-spin" /> : <Download className="w-4 h-4 mr-2" />}
          {isExporting ? "내보내는 중..." : "내보내기"}
        </Button>
      </div>

      {/* 탭 */}
      <div className="flex items-center gap-1 bg-gray-100 dark:bg-gray-800 rounded-lg p-1 w-fit">
        {TAB_OPTIONS.map((tab) => (
          <button
            key={tab.value}
            onClick={() => handleTabChange(tab.value)}
            className={`px-4 py-2 text-sm font-medium rounded-md transition-colors ${
              activeTab === tab.value
                ? "bg-white dark:bg-gray-700 text-gray-900 dark:text-white shadow-sm"
                : "text-gray-600 dark:text-gray-400 hover:text-gray-900 dark:hover:text-white"
            }`}
          >
            {tab.label}
          </button>
        ))}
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
                placeholder="주문번호, 고객명, 트래킹번호 검색"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                className="w-full pl-10 pr-4 py-2 border border-gray-300 dark:border-gray-600 dark:bg-gray-700 dark:text-white rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
              />
            </div>

            {/* 상태 필터 */}
            <select
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value)}
              className="px-3 py-2 border border-gray-300 dark:border-gray-600 dark:bg-gray-700 dark:text-white rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
            >
              {STATUS_OPTIONS.map((option) => (
                <option key={option.value} value={option.value}>
                  {option.label}
                </option>
              ))}
            </select>

            {/* 배송 방법 필터 - only for shipping tab */}
            {activeTab !== "purchase" && (
              <select
                value={shippingFilter}
                onChange={(e) => setShippingFilter(e.target.value)}
                className="px-3 py-2 border border-gray-300 dark:border-gray-600 dark:bg-gray-700 dark:text-white rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
              >
                {SHIPPING_OPTIONS.map((option) => (
                  <option key={option.value} value={option.value}>
                    {option.label}
                  </option>
                ))}
              </select>
            )}
          </div>
        </CardBody>
      </Card>

      {/* Bulk Action Bar */}
      {selectedIds.size > 0 && (
        <div className="flex items-center justify-between bg-blue-50 dark:bg-blue-900/20 border border-blue-200 dark:border-blue-800 rounded-lg px-4 py-3">
          <span className="text-sm font-medium text-blue-700 dark:text-blue-300">
            {selectedIds.size}건 선택됨
          </span>
          <div className="flex items-center gap-2">
            <Button
              size="sm"
              onClick={() => handleBulkAction("approve")}
              disabled={bulkProcessing}
            >
              일괄 승인
            </Button>
            <Button
              size="sm"
              variant="secondary"
              onClick={() => handleBulkAction("confirm_payment")}
              disabled={bulkProcessing}
            >
              일괄 결제확인
            </Button>
            <Button
              size="sm"
              variant="secondary"
              className="text-red-600 border-red-200"
              onClick={() => handleBulkAction("cancel")}
              disabled={bulkProcessing}
            >
              일괄 취소
            </Button>
            <Button
              size="sm"
              variant="ghost"
              onClick={() => setSelectedIds(new Set())}
            >
              선택 해제
            </Button>
          </div>
        </div>
      )}

      {/* 주문 테이블 */}
      <Card>
        <div className="overflow-x-auto">
          <table className="w-full min-w-[600px]">
            <thead>
              <tr className="border-b border-gray-200 dark:border-gray-700 bg-gray-50 dark:bg-gray-700">
                <th className="py-2 sm:py-3 px-2 sm:px-4 w-10">
                  <input
                    type="checkbox"
                    checked={orders.length > 0 && selectedIds.size === orders.length}
                    onChange={toggleSelectAll}
                    className="rounded border-gray-300"
                  />
                </th>
                {activeTab === "all" && (
                  <th className="hidden md:table-cell text-left py-2 sm:py-3 px-2 sm:px-4 text-sm font-medium text-gray-500 dark:text-gray-400">
                    유형
                  </th>
                )}
                <th className="text-left py-2 sm:py-3 px-2 sm:px-4 text-sm font-medium text-gray-500 dark:text-gray-400">
                  주문번호
                </th>
                <th className="text-left py-2 sm:py-3 px-2 sm:px-4 text-sm font-medium text-gray-500 dark:text-gray-400">
                  고객
                </th>
                <th className="text-left py-2 sm:py-3 px-2 sm:px-4 text-sm font-medium text-gray-500 dark:text-gray-400">
                  상태
                </th>
                {activeTab !== "purchase" && (
                  <th className="text-left py-2 sm:py-3 px-2 sm:px-4 text-sm font-medium text-gray-500 dark:text-gray-400">
                    배송
                  </th>
                )}
                <th className="text-right py-2 sm:py-3 px-2 sm:px-4 text-sm font-medium text-gray-500 dark:text-gray-400">
                  상품
                </th>
                <th className="hidden sm:table-cell text-right py-2 sm:py-3 px-2 sm:px-4 text-sm font-medium text-gray-500 dark:text-gray-400">
                  금액
                </th>
                <th className="hidden sm:table-cell text-left py-2 sm:py-3 px-2 sm:px-4 text-sm font-medium text-gray-500 dark:text-gray-400">
                  주문일
                </th>
                <th className="text-center py-2 sm:py-3 px-2 sm:px-4 text-sm font-medium text-gray-500 dark:text-gray-400">
                  액션
                </th>
              </tr>
            </thead>
            <tbody>
              {loading ? (
                <tr>
                  <td colSpan={activeTab === "all" ? 10 : 9} className="py-12 text-center">
                    <Loader2 className="w-6 h-6 animate-spin mx-auto text-gray-400" />
                    <p className="text-sm text-gray-500 dark:text-gray-400 mt-2">로딩 중...</p>
                  </td>
                </tr>
              ) : orders.length === 0 ? (
                <tr>
                  <td colSpan={activeTab === "all" ? 10 : 9} className="py-12 text-center text-gray-500 dark:text-gray-400">
                    주문이 없습니다.
                  </td>
                </tr>
              ) : (
                orders.map((order) => (
                  <tr
                    key={`${order.type}-${order.id}`}
                    className="border-b border-gray-100 dark:border-gray-800 hover:bg-gray-50 dark:hover:bg-gray-700"
                  >
                    <td className="py-2 sm:py-3 px-2 sm:px-4">
                      <input
                        type="checkbox"
                        checked={selectedIds.has(`${order.type}:${order.id}`)}
                        onChange={() => toggleSelect(`${order.type}:${order.id}`)}
                        className="rounded border-gray-300"
                      />
                    </td>
                    {activeTab === "all" && (
                      <td className="hidden md:table-cell py-2 sm:py-3 px-2 sm:px-4">
                        <span
                          className={`inline-flex items-center px-2 py-0.5 rounded text-xs font-medium ${
                            order.type === "SHIPPING"
                              ? "bg-blue-100 text-blue-700 dark:bg-blue-900/30 dark:text-blue-400"
                              : "bg-orange-100 text-orange-700 dark:bg-orange-900/30 dark:text-orange-400"
                          }`}
                        >
                          {order.type === "SHIPPING" ? "배송" : "구매"}
                        </span>
                      </td>
                    )}
                    <td className="py-2 sm:py-3 px-2 sm:px-4">
                      <div>
                        <Link
                          href={getDetailLink(order)}
                          className="text-sm font-medium text-blue-600 dark:text-blue-400 hover:underline"
                        >
                          {order.orderNumber}
                        </Link>
                        <p className="text-xs text-gray-500 dark:text-gray-400 mt-0.5">
                          {order.trackingNumber}
                        </p>
                      </div>
                    </td>
                    <td className="py-2 sm:py-3 px-2 sm:px-4">
                      <div>
                        <p className="text-sm font-medium text-gray-900 dark:text-white">
                          {order.customerName}
                        </p>
                        <p className="text-xs text-gray-500 dark:text-gray-400">{order.customerEmail}</p>
                      </div>
                    </td>
                    <td className="py-2 sm:py-3 px-2 sm:px-4">
                      {order.type === "SHIPPING" ? (
                        <StatusBadge status={order.status as OrderStatus} />
                      ) : (
                        <span className="inline-flex items-center px-2 py-0.5 rounded-full text-xs font-medium bg-gray-100 text-gray-800 dark:bg-gray-700 dark:text-gray-300">
                          {getStatusLabel(order.status, order.type)}
                        </span>
                      )}
                    </td>
                    {activeTab !== "purchase" && (
                      <td className="py-2 sm:py-3 px-2 sm:px-4">
                        {order.shippingMethod ? (
                          <span
                            className={`inline-flex items-center px-2 py-1 rounded text-xs font-medium ${
                              order.shippingMethod === ShippingMethod.AIR
                                ? "bg-blue-100 text-blue-700"
                                : "bg-cyan-100 text-cyan-700"
                            }`}
                          >
                            {SHIPPING_METHOD_LABELS[order.shippingMethod as ShippingMethod] || order.shippingMethod}
                          </span>
                        ) : (
                          <span className="text-xs text-gray-400">-</span>
                        )}
                      </td>
                    )}
                    <td className="py-2 sm:py-3 px-2 sm:px-4 text-sm text-gray-900 dark:text-white text-right">
                      {order.itemCount}개
                    </td>
                    <td className="hidden sm:table-cell py-2 sm:py-3 px-2 sm:px-4 text-sm font-medium text-gray-900 dark:text-white text-right">
                      {formatCurrency(order.totalAmount)}
                    </td>
                    <td className="hidden sm:table-cell py-2 sm:py-3 px-2 sm:px-4 text-sm text-gray-500 dark:text-gray-400">
                      {formatDate(order.createdAt)}
                    </td>
                    <td className="py-2 sm:py-3 px-2 sm:px-4 text-center">
                      <Button
                        variant="ghost"
                        size="sm"
                        onClick={() => setSelectedOrder(order)}
                      >
                        <Eye className="w-4 h-4" />
                      </Button>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>

        {/* 페이지네이션 */}
        {totalPages > 1 && (
          <div className="flex items-center justify-between px-4 py-3 border-t border-gray-200 dark:border-gray-700">
            <p className="text-sm text-gray-500 dark:text-gray-400">
              {(currentPage - 1) * itemsPerPage + 1}-
              {Math.min(currentPage * itemsPerPage, totalOrders)} /{" "}
              {totalOrders}개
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
              <span className="text-sm text-gray-600 dark:text-gray-400">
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

      {/* 주문 상세 모달 */}
      <Modal
        isOpen={!!selectedOrder}
        onClose={() => setSelectedOrder(null)}
        title={`주문 상세 - ${selectedOrder?.orderNumber}`}
      >
        {selectedOrder && (
          <div className="space-y-4">
            <div className="grid grid-cols-2 gap-4">
              <div>
                <p className="text-sm text-gray-500 dark:text-gray-400">유형</p>
                <p className="font-medium text-gray-900 dark:text-white">
                  {selectedOrder.type === "SHIPPING" ? "배송대행" : "구매대행"}
                </p>
              </div>
              <div>
                <p className="text-sm text-gray-500 dark:text-gray-400">고객명</p>
                <p className="font-medium text-gray-900 dark:text-white">{selectedOrder.customerName}</p>
              </div>
              <div>
                <p className="text-sm text-gray-500 dark:text-gray-400">이메일</p>
                <p className="font-medium text-gray-900 dark:text-white">{selectedOrder.customerEmail}</p>
              </div>
              <div>
                <p className="text-sm text-gray-500 dark:text-gray-400">상태</p>
                {selectedOrder.type === "SHIPPING" ? (
                  <StatusBadge status={selectedOrder.status as OrderStatus} />
                ) : (
                  <span className="text-sm font-medium text-gray-900 dark:text-white">
                    {getStatusLabel(selectedOrder.status, selectedOrder.type)}
                  </span>
                )}
              </div>
              {selectedOrder.shippingMethod && (
                <div>
                  <p className="text-sm text-gray-500 dark:text-gray-400">배송방법</p>
                  <p className="font-medium text-gray-900 dark:text-white">
                    {SHIPPING_METHOD_LABELS[selectedOrder.shippingMethod as ShippingMethod] || selectedOrder.shippingMethod}
                  </p>
                </div>
              )}
              <div>
                <p className="text-sm text-gray-500 dark:text-gray-400">트래킹번호</p>
                <p className="font-medium text-gray-900 dark:text-white">{selectedOrder.trackingNumber}</p>
              </div>
              <div>
                <p className="text-sm text-gray-500 dark:text-gray-400">상품 수</p>
                <p className="font-medium text-gray-900 dark:text-white">
                  {selectedOrder.itemCount}개
                </p>
              </div>
              <div>
                <p className="text-sm text-gray-500 dark:text-gray-400">결제금액</p>
                <p className="font-medium text-lg text-gray-900 dark:text-white">
                  {formatCurrency(selectedOrder.totalAmount)}
                </p>
              </div>
              <div>
                <p className="text-sm text-gray-500 dark:text-gray-400">주문일</p>
                <p className="font-medium text-gray-900 dark:text-white">{formatDate(selectedOrder.createdAt)}</p>
              </div>
            </div>

            <div className="flex gap-2 pt-4 border-t dark:border-gray-700">
              <Link href={getDetailLink(selectedOrder)} className="flex-1">
                <Button className="w-full">상세 페이지로 이동</Button>
              </Link>
              <Button
                variant="secondary"
                onClick={() => setSelectedOrder(null)}
              >
                닫기
              </Button>
            </div>
          </div>
        )}
      </Modal>
    </div>
  );
}
