"use client";

import { useState, useEffect, useCallback } from "react";
import {
  Search,
  ChevronLeft,
  ChevronRight,
  Loader2,
  FileText,
  Check,
  X,
} from "lucide-react";
import { Button, Card, CardBody, Badge, Modal, useToast } from "@/components/ui";
import { formatDate, formatCurrency } from "@/lib/utils";

type PaymentStatus = "PENDING" | "COMPLETED" | "FAILED" | "REFUNDED" | "CANCELLED";

interface StorageInvoice {
  id: string;
  invoiceNumber: string;
  userId: string;
  user: {
    id: string;
    name: string | null;
    email: string;
  };
  billingPeriodStart: string;
  billingPeriodEnd: string;
  totalCBM: number;
  totalBoxes: number;
  ratePerCBM: number;
  ratePerBox: number;
  subtotal: number;
  discount: number;
  totalAmount: number;
  status: PaymentStatus;
  paidAt: string | null;
  createdAt: string;
  updatedAt: string;
}

const STATUS_OPTIONS = [
  { value: "", label: "전체" },
  { value: "PENDING", label: "미결제" },
  { value: "COMPLETED", label: "결제완료" },
  { value: "FAILED", label: "실패" },
  { value: "REFUNDED", label: "환불" },
  { value: "CANCELLED", label: "취소" },
];

function getStatusBadge(status: PaymentStatus) {
  switch (status) {
    case "PENDING":
      return <Badge variant="warning">미결제</Badge>;
    case "COMPLETED":
      return <Badge variant="success">결제완료</Badge>;
    case "FAILED":
      return <Badge variant="error">실패</Badge>;
    case "REFUNDED":
      return <Badge variant="info">환불</Badge>;
    case "CANCELLED":
      return <Badge variant="error">취소</Badge>;
    default:
      return <Badge>{status}</Badge>;
  }
}

export default function AdminStorageInvoicesPage() {
  const toast = useToast();
  const [invoices, setInvoices] = useState<StorageInvoice[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState("");
  const [currentPage, setCurrentPage] = useState(1);
  const [totalInvoices, setTotalInvoices] = useState(0);
  const [totalPages, setTotalPages] = useState(1);
  const [selectedInvoice, setSelectedInvoice] = useState<StorageInvoice | null>(null);
  const [isCreateModalOpen, setIsCreateModalOpen] = useState(false);
  const [processingId, setProcessingId] = useState<string | null>(null);
  const itemsPerPage = 10;

  const fetchInvoices = useCallback(async () => {
    setLoading(true);
    try {
      const params = new URLSearchParams({
        page: currentPage.toString(),
        limit: itemsPerPage.toString(),
      });
      if (statusFilter) params.set("status", statusFilter);
      if (search) params.set("search", search);

      const res = await fetch(`/api/storage-invoices?${params.toString()}`);
      const json = await res.json();

      if (json.success) {
        setInvoices(json.data);
        setTotalInvoices(json.pagination.total);
        setTotalPages(json.pagination.totalPages);
      }
    } catch (error) {
      console.error("Failed to fetch storage invoices:", error);
    } finally {
      setLoading(false);
    }
  }, [currentPage, statusFilter, search]);

  useEffect(() => {
    fetchInvoices();
  }, [fetchInvoices]);

  // Reset page when filters change
  useEffect(() => {
    setCurrentPage(1);
  }, [statusFilter, search]);

  const handleUpdateStatus = async (invoiceId: string, status: "COMPLETED" | "CANCELLED") => {
    setProcessingId(invoiceId);
    try {
      const res = await fetch(`/api/storage-invoices/${invoiceId}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ status }),
      });
      const json = await res.json();

      if (json.success) {
        toast.success(
          status === "COMPLETED" ? "결제가 확인되었습니다." : "청구서가 취소되었습니다."
        );
        fetchInvoices();
      } else {
        toast.error(json.error?.message || "처리 중 오류가 발생했습니다.");
      }
    } catch {
      toast.error("서버 오류가 발생했습니다.");
    } finally {
      setProcessingId(null);
    }
  };

  const handleCreateInvoice = async () => {
    toast.success("청구서 생성 기능은 추후 지원 예정입니다.");
    setIsCreateModalOpen(false);
  };

  return (
    <div className="space-y-6">
      {/* 헤더 */}
      <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold text-gray-900 dark:text-white">보관 청구서 관리</h1>
          <p className="text-gray-600 dark:text-gray-400 mt-1">
            전체 {totalInvoices}개 청구서
          </p>
        </div>
        <Button onClick={() => setIsCreateModalOpen(true)}>
          <FileText className="w-4 h-4 mr-2" />
          청구서 생성
        </Button>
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
                placeholder="청구번호 검색"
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
          </div>
        </CardBody>
      </Card>

      {/* 청구서 테이블 */}
      <Card>
        <div className="overflow-x-auto">
          <table className="w-full min-w-[600px]">
            <thead>
              <tr className="border-b border-gray-200 dark:border-gray-700 bg-gray-50 dark:bg-gray-700">
                <th className="text-left py-3 px-4 text-sm font-medium text-gray-500 dark:text-gray-400">
                  청구번호
                </th>
                <th className="text-left py-3 px-4 text-sm font-medium text-gray-500 dark:text-gray-400">
                  고객
                </th>
                <th className="text-left py-3 px-4 text-sm font-medium text-gray-500 dark:text-gray-400">
                  기간
                </th>
                <th className="text-right py-3 px-4 text-sm font-medium text-gray-500 dark:text-gray-400">
                  CBM
                </th>
                <th className="text-right py-3 px-4 text-sm font-medium text-gray-500 dark:text-gray-400">
                  박스 수
                </th>
                <th className="text-right py-3 px-4 text-sm font-medium text-gray-500 dark:text-gray-400">
                  금액
                </th>
                <th className="text-left py-3 px-4 text-sm font-medium text-gray-500 dark:text-gray-400">
                  상태
                </th>
                <th className="hidden sm:table-cell text-left py-3 px-4 text-sm font-medium text-gray-500 dark:text-gray-400">
                  발행일
                </th>
                <th className="text-center py-3 px-4 text-sm font-medium text-gray-500 dark:text-gray-400">
                  관리
                </th>
              </tr>
            </thead>
            <tbody>
              {loading ? (
                <tr>
                  <td colSpan={9} className="py-12 text-center">
                    <Loader2 className="w-6 h-6 animate-spin mx-auto text-gray-400" />
                    <p className="text-sm text-gray-500 dark:text-gray-400 mt-2">로딩 중...</p>
                  </td>
                </tr>
              ) : invoices.length === 0 ? (
                <tr>
                  <td colSpan={9} className="py-12 text-center text-gray-500 dark:text-gray-400">
                    청구서가 없습니다.
                  </td>
                </tr>
              ) : (
                invoices.map((invoice) => (
                  <tr
                    key={invoice.id}
                    className="border-b border-gray-100 dark:border-gray-800 hover:bg-gray-50 dark:hover:bg-gray-700"
                  >
                    <td className="py-3 px-4">
                      <button
                        onClick={() => setSelectedInvoice(invoice)}
                        className="text-sm font-medium text-blue-600 dark:text-blue-400 hover:underline"
                      >
                        {invoice.invoiceNumber}
                      </button>
                    </td>
                    <td className="py-3 px-4">
                      <div>
                        <p className="text-sm font-medium text-gray-900 dark:text-white">
                          {invoice.user.name || "-"}
                        </p>
                        <p className="text-xs text-gray-500 dark:text-gray-400">
                          {invoice.user.email}
                        </p>
                      </div>
                    </td>
                    <td className="py-3 px-4">
                      <p className="text-sm text-gray-900 dark:text-white whitespace-nowrap">
                        {formatDate(invoice.billingPeriodStart)} ~{" "}
                        {formatDate(invoice.billingPeriodEnd)}
                      </p>
                    </td>
                    <td className="py-3 px-4 text-sm text-right text-gray-900 dark:text-white">
                      {invoice.totalCBM.toFixed(3)}
                    </td>
                    <td className="py-3 px-4 text-sm text-right text-gray-900 dark:text-white">
                      {invoice.totalBoxes}
                    </td>
                    <td className="py-3 px-4 text-sm font-medium text-right text-gray-900 dark:text-white">
                      {formatCurrency(invoice.totalAmount)}
                    </td>
                    <td className="py-3 px-4">
                      {getStatusBadge(invoice.status)}
                    </td>
                    <td className="hidden sm:table-cell py-3 px-4 text-sm text-gray-500 dark:text-gray-400">
                      {formatDate(invoice.createdAt)}
                    </td>
                    <td className="py-3 px-4">
                      <div className="flex items-center justify-center gap-1">
                        {invoice.status === "PENDING" && (
                          <>
                            <Button
                              variant="ghost"
                              size="sm"
                              onClick={() => handleUpdateStatus(invoice.id, "COMPLETED")}
                              disabled={processingId === invoice.id}
                              title="결제 확인"
                            >
                              {processingId === invoice.id ? (
                                <Loader2 className="w-4 h-4 animate-spin" />
                              ) : (
                                <Check className="w-4 h-4 text-green-600" />
                              )}
                            </Button>
                            <Button
                              variant="ghost"
                              size="sm"
                              onClick={() => handleUpdateStatus(invoice.id, "CANCELLED")}
                              disabled={processingId === invoice.id}
                              title="취소"
                            >
                              <X className="w-4 h-4 text-red-500" />
                            </Button>
                          </>
                        )}
                        {invoice.status !== "PENDING" && (
                          <span className="text-xs text-gray-400">-</span>
                        )}
                      </div>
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
              {Math.min(currentPage * itemsPerPage, totalInvoices)} /{" "}
              {totalInvoices}개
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

      {/* 청구서 상세 모달 */}
      <Modal
        isOpen={!!selectedInvoice}
        onClose={() => setSelectedInvoice(null)}
        title={`청구서 상세 - ${selectedInvoice?.invoiceNumber}`}
      >
        {selectedInvoice && (
          <div className="space-y-4">
            <div className="grid grid-cols-2 gap-4">
              <div>
                <p className="text-sm text-gray-500 dark:text-gray-400">고객명</p>
                <p className="font-medium text-gray-900 dark:text-white">
                  {selectedInvoice.user.name || "-"}
                </p>
              </div>
              <div>
                <p className="text-sm text-gray-500 dark:text-gray-400">이메일</p>
                <p className="font-medium text-gray-900 dark:text-white">
                  {selectedInvoice.user.email}
                </p>
              </div>
              <div>
                <p className="text-sm text-gray-500 dark:text-gray-400">청구 기간</p>
                <p className="font-medium text-gray-900 dark:text-white">
                  {formatDate(selectedInvoice.billingPeriodStart)} ~{" "}
                  {formatDate(selectedInvoice.billingPeriodEnd)}
                </p>
              </div>
              <div>
                <p className="text-sm text-gray-500 dark:text-gray-400">상태</p>
                {getStatusBadge(selectedInvoice.status)}
              </div>
              <div>
                <p className="text-sm text-gray-500 dark:text-gray-400">총 CBM</p>
                <p className="font-medium text-gray-900 dark:text-white">
                  {selectedInvoice.totalCBM.toFixed(3)} CBM
                </p>
              </div>
              <div>
                <p className="text-sm text-gray-500 dark:text-gray-400">박스 수</p>
                <p className="font-medium text-gray-900 dark:text-white">
                  {selectedInvoice.totalBoxes}박스
                </p>
              </div>
              <div>
                <p className="text-sm text-gray-500 dark:text-gray-400">CBM 단가</p>
                <p className="font-medium text-gray-900 dark:text-white">
                  {formatCurrency(selectedInvoice.ratePerCBM)} / CBM
                </p>
              </div>
              <div>
                <p className="text-sm text-gray-500 dark:text-gray-400">박스 단가</p>
                <p className="font-medium text-gray-900 dark:text-white">
                  {formatCurrency(selectedInvoice.ratePerBox)} / 박스
                </p>
              </div>
              <div>
                <p className="text-sm text-gray-500 dark:text-gray-400">소계</p>
                <p className="font-medium text-gray-900 dark:text-white">
                  {formatCurrency(selectedInvoice.subtotal)}
                </p>
              </div>
              <div>
                <p className="text-sm text-gray-500 dark:text-gray-400">할인</p>
                <p className="font-medium text-gray-900 dark:text-white">
                  -{formatCurrency(selectedInvoice.discount)}
                </p>
              </div>
              <div className="col-span-2">
                <p className="text-sm text-gray-500 dark:text-gray-400">최종 금액</p>
                <p className="font-bold text-lg text-gray-900 dark:text-white">
                  {formatCurrency(selectedInvoice.totalAmount)}
                </p>
              </div>
              {selectedInvoice.paidAt && (
                <div>
                  <p className="text-sm text-gray-500 dark:text-gray-400">결제일</p>
                  <p className="font-medium text-gray-900 dark:text-white">
                    {formatDate(selectedInvoice.paidAt)}
                  </p>
                </div>
              )}
              <div>
                <p className="text-sm text-gray-500 dark:text-gray-400">발행일</p>
                <p className="font-medium text-gray-900 dark:text-white">
                  {formatDate(selectedInvoice.createdAt)}
                </p>
              </div>
            </div>

            {selectedInvoice.status === "PENDING" && (
              <div className="flex gap-2 pt-4 border-t dark:border-gray-700">
                <Button
                  className="flex-1"
                  onClick={() => {
                    handleUpdateStatus(selectedInvoice.id, "COMPLETED");
                    setSelectedInvoice(null);
                  }}
                >
                  결제 확인
                </Button>
                <Button
                  variant="secondary"
                  className="text-red-600 border-red-200"
                  onClick={() => {
                    handleUpdateStatus(selectedInvoice.id, "CANCELLED");
                    setSelectedInvoice(null);
                  }}
                >
                  취소
                </Button>
              </div>
            )}

            <div className="flex justify-end pt-2">
              <Button variant="secondary" onClick={() => setSelectedInvoice(null)}>
                닫기
              </Button>
            </div>
          </div>
        )}
      </Modal>

      {/* 청구서 생성 모달 */}
      <Modal
        isOpen={isCreateModalOpen}
        onClose={() => setIsCreateModalOpen(false)}
        title="청구서 생성"
      >
        <div className="space-y-4">
          <p className="text-sm text-gray-600 dark:text-gray-400">
            새 보관 청구서를 생성합니다. 청구서 생성 후 고객에게 알림이 전송됩니다.
          </p>
          <div className="bg-yellow-50 dark:bg-yellow-900/20 border border-yellow-200 dark:border-yellow-800 rounded-lg p-3">
            <p className="text-sm text-yellow-700 dark:text-yellow-300">
              청구서 생성 상세 기능은 추후 지원 예정입니다.
            </p>
          </div>
          <div className="flex gap-2 justify-end pt-2 border-t dark:border-gray-700">
            <Button variant="secondary" onClick={() => setIsCreateModalOpen(false)}>
              취소
            </Button>
            <Button onClick={handleCreateInvoice}>확인</Button>
          </div>
        </div>
      </Modal>
    </div>
  );
}
