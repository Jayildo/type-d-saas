"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import useSWR from "swr";
import {
  Receipt,
  Calculator,
  DollarSign,
  Search,
  ChevronRight,
  Eye,
  Plus,
  CheckCircle,
  Clock,
  XCircle,
  AlertTriangle,
} from "lucide-react";
import { Button, Input, Card, CardBody, Alert, Badge } from "@/components/ui";
import { formatDate, formatCurrency } from "@/lib/utils";
import { cn } from "@/lib/utils";

// PaymentStatus enum: PENDING, COMPLETED, FAILED, REFUNDED, CANCELLED
const INVOICE_STATUS: Record<string, { label: string; color: string; darkColor: string; icon: React.ElementType }> = {
  PENDING: { label: "대기", color: "bg-yellow-100 text-yellow-700", darkColor: "dark:bg-yellow-900/30 dark:text-yellow-400", icon: Clock },
  COMPLETED: { label: "완납", color: "bg-green-100 text-green-700", darkColor: "dark:bg-green-900/30 dark:text-green-400", icon: CheckCircle },
  FAILED: { label: "실패", color: "bg-red-100 text-red-700", darkColor: "dark:bg-red-900/30 dark:text-red-400", icon: AlertTriangle },
  REFUNDED: { label: "환불", color: "bg-purple-100 text-purple-700", darkColor: "dark:bg-purple-900/30 dark:text-purple-400", icon: DollarSign },
  CANCELLED: { label: "취소", color: "bg-gray-100 text-gray-500", darkColor: "dark:bg-gray-700/30 dark:text-gray-400", icon: XCircle },
};

interface StorageInvoiceItem {
  id: string;
  invoiceNumber: string;
  userId: string;
  user: { name: string | null; email: string };
  billingPeriodStart: string;
  billingPeriodEnd: string;
  totalCBM: number;
  totalBoxes: number;
  ratePerCBM: number;
  ratePerBox: number;
  subtotal: number;
  discount: number;
  totalAmount: number;
  status: string;
  paidAt: string | null;
  createdAt: string;
}

interface InvoiceListResponse {
  success: boolean;
  data: StorageInvoiceItem[];
  meta: { page: number; limit: number; total: number; totalPages: number };
}

export default function SettlementPage() {
  const router = useRouter();
  const [activeTab, setActiveTab] = useState<"invoices" | "calculate">("invoices");
  const [statusFilter, setStatusFilter] = useState("");
  const [searchQuery, setSearchQuery] = useState("");
  const [error, setError] = useState("");

  // Calculate tab state
  const [calcForm, setCalcForm] = useState({
    userId: "",
    billingPeriodStart: "",
    billingPeriodEnd: "",
  });
  const [calcResult, setCalcResult] = useState<Record<string, unknown> | null>(null);
  const [calcLoading, setCalcLoading] = useState(false);

  // SWR for invoice list
  const invoiceParams = new URLSearchParams();
  if (statusFilter) invoiceParams.set("status", statusFilter);
  invoiceParams.set("limit", "50");
  const { data: invoiceData, isLoading: invoiceLoading, mutate: mutateInvoices } = useSWR<InvoiceListResponse>(
    activeTab === "invoices" ? `/api/storage-invoices?${invoiceParams}` : null
  );
  const invoices = invoiceData?.data ?? [];

  // Filter by search query (client-side since API doesn't support search param)
  const filteredInvoices = searchQuery
    ? invoices.filter(
        (inv) =>
          inv.invoiceNumber.toLowerCase().includes(searchQuery.toLowerCase()) ||
          (inv.user.name || "").toLowerCase().includes(searchQuery.toLowerCase()) ||
          inv.user.email.toLowerCase().includes(searchQuery.toLowerCase())
      )
    : invoices;

  const handleCalculate = async (preview: boolean) => {
    if (!calcForm.userId || !calcForm.billingPeriodStart || !calcForm.billingPeriodEnd) {
      setError("고객 ID, 시작일, 종료일을 모두 입력해주세요.");
      return;
    }
    setCalcLoading(true);
    setError("");
    try {
      const res = await fetch("/api/storage-invoices", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(calcForm),
      });
      const data = await res.json();
      if (data.success) {
        setCalcResult(data.data);
        if (!preview) {
          setActiveTab("invoices");
          mutateInvoices();
        }
      } else {
        setError(data.error?.message || "계산 실패");
      }
    } catch {
      setError("보관료 계산 중 오류가 발생했습니다.");
    } finally {
      setCalcLoading(false);
    }
  };

  const handleUpdateStatus = async (invoiceId: string, status: "COMPLETED" | "CANCELLED") => {
    try {
      const res = await fetch(`/api/storage-invoices/${invoiceId}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ status }),
      });
      const data = await res.json();
      if (data.success) {
        mutateInvoices();
      } else {
        setError(data.error?.message || "상태 변경 실패");
      }
    } catch {
      setError("청구서 상태 변경 중 오류가 발생했습니다.");
    }
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold text-gray-900 dark:text-white">정산 관리</h1>
          <p className="text-gray-500 dark:text-gray-400 mt-1">보관료 청구서 관리 및 결제 상태 관리</p>
        </div>
        <div className="flex gap-2">
          <Button
            variant="outline"
            onClick={() => router.push("/admin/exchange-rates")}
          >
            <DollarSign className="w-4 h-4 mr-1" />
            환율 관리
          </Button>
          <Button
            variant="outline"
            onClick={() => router.push("/admin/pricing-tiers")}
          >
            <Calculator className="w-4 h-4 mr-1" />
            요금제 관리
          </Button>
        </div>
      </div>

      {error && (
        <Alert variant="error">
          {error}
        </Alert>
      )}

      {/* Tabs */}
      <div className="border-b dark:border-gray-700">
        <div className="flex gap-4">
          {[
            { key: "invoices" as const, label: "청구서", icon: Receipt },
            { key: "calculate" as const, label: "청구서 생성", icon: Calculator },
          ].map((tab) => (
            <button
              key={tab.key}
              onClick={() => {
                setActiveTab(tab.key);
                setStatusFilter("");
                setSearchQuery("");
                setError("");
              }}
              className={cn(
                "flex items-center gap-2 px-4 py-3 border-b-2 font-medium text-sm transition-colors",
                activeTab === tab.key
                  ? "border-blue-600 text-blue-600 dark:border-blue-400 dark:text-blue-400"
                  : "border-transparent text-gray-500 hover:text-gray-700 dark:text-gray-400 dark:hover:text-gray-200"
              )}
            >
              <tab.icon className="w-4 h-4" />
              {tab.label}
            </button>
          ))}
        </div>
      </div>

      {/* Invoices Tab */}
      {activeTab === "invoices" && (
        <div className="space-y-4">
          {/* Filters */}
          <div className="flex gap-3 items-center">
            <div className="relative flex-1 max-w-md">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-400" />
              <Input
                placeholder="청구서 번호, 고객명 검색..."
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                className="pl-10"
              />
            </div>
            <select
              className="border rounded-lg px-3 py-2 text-sm dark:bg-gray-800 dark:border-gray-600 dark:text-gray-200"
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value)}
            >
              <option value="">전체 상태</option>
              {Object.entries(INVOICE_STATUS).map(([key, { label }]) => (
                <option key={key} value={key}>{label}</option>
              ))}
            </select>
          </div>

          {/* Invoice list */}
          {invoiceLoading ? (
            <div className="text-center py-12 text-gray-500 dark:text-gray-400">로딩 중...</div>
          ) : filteredInvoices.length === 0 ? (
            <Card>
              <CardBody className="text-center py-12">
                <Receipt className="w-12 h-12 text-gray-300 dark:text-gray-600 mx-auto mb-3" />
                <p className="text-gray-500 dark:text-gray-400">청구서가 없습니다.</p>
                <Button
                  className="mt-3"
                  variant="outline"
                  onClick={() => setActiveTab("calculate")}
                >
                  청구서 생성하기
                </Button>
              </CardBody>
            </Card>
          ) : (
            <div className="space-y-2">
              {filteredInvoices.map((invoice) => {
                const statusInfo = INVOICE_STATUS[invoice.status] || INVOICE_STATUS.PENDING;
                const StatusIcon = statusInfo.icon;
                return (
                  <Card
                    key={invoice.id}
                    className="hover:shadow-md transition-shadow cursor-pointer"
                    onClick={() => router.push(`/admin/settlement/${invoice.id}`)}
                  >
                    <CardBody className="flex items-center justify-between py-4">
                      <div className="flex items-center gap-4">
                        <div className={cn("p-2 rounded-lg", statusInfo.color, statusInfo.darkColor)}>
                          <StatusIcon className="w-5 h-5" />
                        </div>
                        <div>
                          <div className="flex items-center gap-2">
                            <span className="font-semibold text-gray-900 dark:text-white">
                              {invoice.invoiceNumber}
                            </span>
                            <Badge className={cn(statusInfo.color, statusInfo.darkColor)}>{statusInfo.label}</Badge>
                          </div>
                          <div className="text-sm text-gray-500 dark:text-gray-400 mt-1">
                            {invoice.user.name || "이름 없음"} ({invoice.user.email})
                            <span className="ml-2">
                              · {formatDate(invoice.billingPeriodStart)} ~ {formatDate(invoice.billingPeriodEnd)}
                            </span>
                          </div>
                          <div className="text-xs text-gray-400 dark:text-gray-500 mt-0.5">
                            CBM: {invoice.totalCBM.toFixed(4)} · 박스: {invoice.totalBoxes}개
                          </div>
                        </div>
                      </div>
                      <div className="flex items-center gap-4">
                        <div className="text-right">
                          <div className="font-semibold text-gray-900 dark:text-white">
                            {formatCurrency(invoice.totalAmount)}
                          </div>
                          {invoice.paidAt && (
                            <div className="text-xs text-green-600 dark:text-green-400">
                              결제: {formatDate(invoice.paidAt)}
                            </div>
                          )}
                        </div>
                        {invoice.status === "PENDING" && (
                          <div className="flex gap-1" onClick={(e) => e.stopPropagation()}>
                            <Button
                              size="sm"
                              onClick={() => handleUpdateStatus(invoice.id, "COMPLETED")}
                            >
                              완납
                            </Button>
                            <Button
                              size="sm"
                              variant="outline"
                              onClick={() => handleUpdateStatus(invoice.id, "CANCELLED")}
                            >
                              취소
                            </Button>
                          </div>
                        )}
                        <ChevronRight className="w-4 h-4 text-gray-400 dark:text-gray-500" />
                      </div>
                    </CardBody>
                  </Card>
                );
              })}
            </div>
          )}
        </div>
      )}

      {/* Calculate Tab - Create Invoice */}
      {activeTab === "calculate" && (
        <div className="space-y-6">
          <Card>
            <CardBody className="space-y-4">
              <h3 className="font-semibold text-lg text-gray-900 dark:text-white">청구서 생성</h3>
              <p className="text-sm text-gray-500 dark:text-gray-400">
                고객의 보관 재고를 기준으로 보관료 청구서를 생성합니다.
              </p>
              <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                <div>
                  <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">
                    고객 ID *
                  </label>
                  <Input
                    placeholder="고객 ID를 입력하세요"
                    value={calcForm.userId}
                    onChange={(e) =>
                      setCalcForm((p) => ({ ...p, userId: e.target.value }))
                    }
                  />
                </div>
                <div>
                  <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">
                    기간 시작 *
                  </label>
                  <Input
                    type="date"
                    value={calcForm.billingPeriodStart}
                    onChange={(e) =>
                      setCalcForm((p) => ({ ...p, billingPeriodStart: e.target.value }))
                    }
                  />
                </div>
                <div>
                  <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">
                    기간 종료 *
                  </label>
                  <Input
                    type="date"
                    value={calcForm.billingPeriodEnd}
                    onChange={(e) =>
                      setCalcForm((p) => ({ ...p, billingPeriodEnd: e.target.value }))
                    }
                  />
                </div>
              </div>
              <div className="flex gap-2 pt-2">
                <Button
                  onClick={() => handleCalculate(false)}
                  disabled={calcLoading}
                >
                  <Plus className="w-4 h-4 mr-1" />
                  {calcLoading ? "생성 중..." : "청구서 생성"}
                </Button>
              </div>
            </CardBody>
          </Card>

          {/* Result */}
          {calcResult && (
            <Card>
              <CardBody className="space-y-4">
                <h3 className="font-semibold text-lg text-gray-900 dark:text-white">
                  청구서 생성 완료
                </h3>
                <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
                  <div className="bg-gray-50 dark:bg-gray-800 rounded-lg p-3">
                    <div className="text-xs text-gray-500 dark:text-gray-400">청구서 번호</div>
                    <div className="text-lg font-semibold dark:text-white">
                      {(calcResult as Record<string, unknown>).invoiceNumber as string ?? "-"}
                    </div>
                  </div>
                  <div className="bg-gray-50 dark:bg-gray-800 rounded-lg p-3">
                    <div className="text-xs text-gray-500 dark:text-gray-400">총 CBM</div>
                    <div className="text-lg font-semibold dark:text-white">
                      {((calcResult as Record<string, unknown>).totalCBM as number)?.toFixed(4) ?? "0"}
                    </div>
                  </div>
                  <div className="bg-gray-50 dark:bg-gray-800 rounded-lg p-3">
                    <div className="text-xs text-gray-500 dark:text-gray-400">총 박스</div>
                    <div className="text-lg font-semibold dark:text-white">
                      {(calcResult as Record<string, unknown>).totalBoxes as number ?? 0}개
                    </div>
                  </div>
                  <div className="bg-blue-50 dark:bg-blue-900/30 rounded-lg p-3">
                    <div className="text-xs text-blue-600 dark:text-blue-400">총 금액</div>
                    <div className="text-lg font-bold text-blue-700 dark:text-blue-300">
                      {formatCurrency((calcResult as Record<string, unknown>).totalAmount as number ?? 0)}
                    </div>
                  </div>
                </div>
                <Button
                  variant="outline"
                  onClick={() => {
                    setActiveTab("invoices");
                    mutateInvoices();
                  }}
                >
                  <Eye className="w-4 h-4 mr-1" />
                  청구서 목록 보기
                </Button>
              </CardBody>
            </Card>
          )}
        </div>
      )}
    </div>
  );
}
