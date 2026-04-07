"use client";

import { useState, useEffect, useCallback } from "react";
import { useRouter } from "next/navigation";
import {
  Receipt,
  FileText,
  ChevronRight,
  DollarSign,
  CheckCircle,
  AlertTriangle,
  XCircle,
  Send,
  Eye,
} from "lucide-react";
import { Button, Card, CardBody, Badge } from "@/components/ui";
import { formatDate, formatCurrency } from "@/lib/utils";
import { cn } from "@/lib/utils";

const INVOICE_STATUS: Record<string, { label: string; color: string; icon: React.ElementType }> = {
  DRAFT: { label: "초안", color: "bg-gray-100 text-gray-700", icon: FileText },
  ISSUED: { label: "발행됨", color: "bg-blue-100 text-blue-700", icon: Send },
  SENT: { label: "발송됨", color: "bg-indigo-100 text-indigo-700", icon: Send },
  VIEWED: { label: "확인됨", color: "bg-purple-100 text-purple-700", icon: Eye },
  PARTIAL_PAID: { label: "부분 결제", color: "bg-yellow-100 text-yellow-700", icon: DollarSign },
  PAID: { label: "완납", color: "bg-green-100 text-green-700", icon: CheckCircle },
  OVERDUE: { label: "연체", color: "bg-red-100 text-red-700", icon: AlertTriangle },
  CANCELLED: { label: "취소", color: "bg-gray-100 text-gray-500", icon: XCircle },
};

const INVOICE_TYPE_LABELS: Record<string, string> = {
  STORAGE: "보관료",
  OUTBOUND: "출고 수수료",
  PURCHASE: "구매대행",
  SHIPPING: "배송비",
  MIXED: "혼합",
  OTHER: "기타",
};

interface InvoiceListItem {
  id: string;
  invoiceNumber: string;
  type: string;
  status: string;
  subtotal: number;
  discount: number;
  totalAmount: number;
  paidAmount: number;
  issuedAt: string | null;
  dueDate: string | null;
  paidAt: string | null;
  createdAt: string;
}

export default function InvoicesPage() {
  const router = useRouter();
  const [invoices, setInvoices] = useState<InvoiceListItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [statusFilter, setStatusFilter] = useState("");

  const fetchInvoices = useCallback(async () => {
    setLoading(true);
    try {
      const params = new URLSearchParams({ limit: "50" });
      if (statusFilter) params.set("status", statusFilter);

      const res = await fetch(`/api/invoices?${params}`);
      const data = await res.json();
      if (data.success) {
        setInvoices(data.data);
      }
    } catch {
      console.error("Failed to fetch invoices");
    } finally {
      setLoading(false);
    }
  }, [statusFilter]);

  useEffect(() => {
    fetchInvoices();
  }, [fetchInvoices]);

  // 요약 통계
  const summary = {
    total: invoices.length,
    unpaid: invoices.filter((i) =>
      ["ISSUED", "SENT", "VIEWED", "PARTIAL_PAID", "OVERDUE"].includes(i.status)
    ).length,
    unpaidAmount: invoices
      .filter((i) => ["ISSUED", "SENT", "VIEWED", "PARTIAL_PAID", "OVERDUE"].includes(i.status))
      .reduce((sum, i) => sum + (i.totalAmount - i.paidAmount), 0),
    overdue: invoices.filter((i) => i.status === "OVERDUE").length,
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-gray-900">청구서</h1>
        <p className="text-gray-500 mt-1">보관료 및 서비스 이용 청구서를 확인하세요</p>
      </div>

      {/* 요약 카드 */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
        <Card>
          <CardBody className="text-center py-4">
            <div className="text-2xl font-bold text-gray-900">{summary.total}</div>
            <div className="text-sm text-gray-500">전체 청구서</div>
          </CardBody>
        </Card>
        <Card>
          <CardBody className="text-center py-4">
            <div className="text-2xl font-bold text-yellow-600">{summary.unpaid}</div>
            <div className="text-sm text-gray-500">미결제</div>
          </CardBody>
        </Card>
        <Card>
          <CardBody className="text-center py-4">
            <div className="text-2xl font-bold text-blue-600">
              {formatCurrency(summary.unpaidAmount)}
            </div>
            <div className="text-sm text-gray-500">미결제 금액</div>
          </CardBody>
        </Card>
        <Card>
          <CardBody className="text-center py-4">
            <div className="text-2xl font-bold text-red-600">{summary.overdue}</div>
            <div className="text-sm text-gray-500">연체</div>
          </CardBody>
        </Card>
      </div>

      {/* 필터 */}
      <div className="flex gap-2 flex-wrap">
        {[
          { key: "", label: "전체" },
          { key: "ISSUED", label: "발행됨" },
          { key: "PARTIAL_PAID", label: "부분 결제" },
          { key: "PAID", label: "완납" },
          { key: "OVERDUE", label: "연체" },
        ].map((f) => (
          <Button
            key={f.key}
            variant={statusFilter === f.key ? "primary" : "outline"}
            size="sm"
            onClick={() => setStatusFilter(f.key)}
          >
            {f.label}
          </Button>
        ))}
      </div>

      {/* 청구서 목록 */}
      {loading ? (
        <div className="text-center py-12 text-gray-500">로딩 중...</div>
      ) : invoices.length === 0 ? (
        <Card>
          <CardBody className="text-center py-16">
            <Receipt className="w-16 h-16 text-gray-300 mx-auto mb-4" />
            <p className="text-gray-500 text-lg">청구서가 없습니다.</p>
            <p className="text-gray-400 text-sm mt-1">
              보관료가 발생하면 청구서가 자동으로 생성됩니다.
            </p>
          </CardBody>
        </Card>
      ) : (
        <div className="space-y-3">
          {invoices.map((invoice) => {
            const statusInfo = INVOICE_STATUS[invoice.status] || INVOICE_STATUS.DRAFT;
            const StatusIcon = statusInfo.icon;
            const remaining = invoice.totalAmount - invoice.paidAmount;
            const isOverdue =
              invoice.status !== "PAID" &&
              invoice.status !== "CANCELLED" &&
              invoice.dueDate &&
              new Date(invoice.dueDate) < new Date();

            return (
              <Card
                key={invoice.id}
                className={cn(
                  "hover:shadow-md transition-shadow cursor-pointer",
                  isOverdue && invoice.status !== "OVERDUE" && "border-red-200"
                )}
                onClick={() => router.push(`/invoices/${invoice.id}`)}
              >
                <CardBody className="flex items-center justify-between py-4">
                  <div className="flex items-center gap-4">
                    <div className={cn("p-2.5 rounded-lg", statusInfo.color)}>
                      <StatusIcon className="w-5 h-5" />
                    </div>
                    <div>
                      <div className="flex items-center gap-2">
                        <span className="font-semibold text-gray-900">
                          {invoice.invoiceNumber}
                        </span>
                        <Badge className={statusInfo.color}>{statusInfo.label}</Badge>
                        <Badge className="bg-gray-50 text-gray-600 border border-gray-200">
                          {INVOICE_TYPE_LABELS[invoice.type] || invoice.type}
                        </Badge>
                      </div>
                      <div className="text-sm text-gray-500 mt-1">
                        {invoice.issuedAt
                          ? `발행일: ${formatDate(invoice.issuedAt)}`
                          : `생성일: ${formatDate(invoice.createdAt)}`}
                        {invoice.dueDate && (
                          <span
                            className={cn(
                              "ml-2",
                              isOverdue ? "text-red-600 font-medium" : ""
                            )}
                          >
                            · 납부기한: {formatDate(invoice.dueDate)}
                            {isOverdue && " (연체)"}
                          </span>
                        )}
                      </div>
                    </div>
                  </div>
                  <div className="flex items-center gap-4">
                    <div className="text-right">
                      <div className="font-bold text-gray-900">
                        {formatCurrency(invoice.totalAmount)}
                      </div>
                      {invoice.paidAmount > 0 && remaining > 0 && (
                        <div className="text-xs text-orange-600">
                          잔액: {formatCurrency(remaining)}
                        </div>
                      )}
                      {invoice.status === "PAID" && (
                        <div className="text-xs text-green-600">결제 완료</div>
                      )}
                    </div>
                    <ChevronRight className="w-4 h-4 text-gray-400" />
                  </div>
                </CardBody>
              </Card>
            );
          })}
        </div>
      )}
    </div>
  );
}
