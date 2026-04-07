"use client";

import { useState, useEffect, useCallback } from "react";
import { useRouter, useParams } from "next/navigation";
import {
  ArrowLeft,
  Receipt,
  CheckCircle,
  AlertTriangle,
} from "lucide-react";
import { Button, Card, CardBody, CardHeader, CardTitle, Badge, Alert } from "@/components/ui";
import { formatDate, formatCurrency } from "@/lib/utils";
import { cn } from "@/lib/utils";

const INVOICE_STATUS: Record<string, { label: string; color: string }> = {
  DRAFT: { label: "초안", color: "bg-gray-100 text-gray-700" },
  ISSUED: { label: "발행됨", color: "bg-blue-100 text-blue-700" },
  SENT: { label: "발송됨", color: "bg-indigo-100 text-indigo-700" },
  VIEWED: { label: "확인됨", color: "bg-purple-100 text-purple-700" },
  PARTIAL_PAID: { label: "부분 결제", color: "bg-yellow-100 text-yellow-700" },
  PAID: { label: "완납", color: "bg-green-100 text-green-700" },
  OVERDUE: { label: "연체", color: "bg-red-100 text-red-700" },
  CANCELLED: { label: "취소", color: "bg-gray-100 text-gray-500" },
};

const INVOICE_TYPE_LABELS: Record<string, string> = {
  STORAGE: "보관료",
  OUTBOUND: "출고 수수료",
  PURCHASE: "구매대행",
  SHIPPING: "배송비",
  MIXED: "혼합",
  OTHER: "기타",
};

const PAYMENT_METHOD_LABELS: Record<string, string> = {
  CARD: "카드",
  BANK_TRANSFER: "계좌이체",
  KAKAO_PAY: "카카오페이",
  NAVER_PAY: "네이버페이",
};

interface InvoiceDetail {
  id: string;
  invoiceNumber: string;
  userId: string;
  customerName: string;
  customerEmail: string;
  type: string;
  status: string;
  periodStart: string | null;
  periodEnd: string | null;
  subtotal: number;
  discount: number;
  tax: number;
  totalAmount: number;
  paidAmount: number;
  remainingAmount: number;
  currency: string;
  issuedAt: string | null;
  dueDate: string | null;
  paidAt: string | null;
  note: string | null;
  customerNote: string | null;
  items: {
    id: string;
    description: string;
    quantity: number;
    unitPrice: number;
    amount: number;
    referenceType: string | null;
    referenceId: string | null;
  }[];
  payments: {
    id: string;
    amount: number;
    method: string;
    note: string | null;
    paidAt: string;
  }[];
  storageFees: {
    id: string;
    periodStart: string;
    periodEnd: string;
    totalCbm: number;
    totalDays: number;
    totalAmount: number;
    details: {
      id: string;
      productName: string;
      quantity: number;
      totalCbm: number;
      storageDays: number;
      amount: number;
    }[];
  }[];
  createdAt: string;
}

export default function InvoiceDetailPage() {
  const router = useRouter();
  const params = useParams();
  const [invoice, setInvoice] = useState<InvoiceDetail | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const fetchInvoice = useCallback(async () => {
    setLoading(true);
    try {
      const res = await fetch(`/api/invoices/${params.id}`);
      const data = await res.json();
      if (data.success) {
        setInvoice(data.data);
      } else {
        setError(data.error?.message || "청구서를 불러올 수 없습니다.");
      }
    } catch {
      setError("청구서를 불러오는데 실패했습니다.");
    } finally {
      setLoading(false);
    }
  }, [params.id]);

  useEffect(() => {
    fetchInvoice();
  }, [fetchInvoice]);

  if (loading) {
    return (
      <div className="flex items-center justify-center h-64">
        <div className="text-gray-500">로딩 중...</div>
      </div>
    );
  }

  if (error || !invoice) {
    return (
      <div className="space-y-4">
        <Button variant="ghost" onClick={() => router.back()}>
          <ArrowLeft className="w-4 h-4 mr-1" /> 뒤로
        </Button>
        <Alert variant="error">{error || "청구서를 찾을 수 없습니다."}</Alert>
      </div>
    );
  }

  const statusInfo = INVOICE_STATUS[invoice.status] || INVOICE_STATUS.DRAFT;
  const isOverdue =
    invoice.status !== "PAID" &&
    invoice.status !== "CANCELLED" &&
    invoice.dueDate &&
    new Date(invoice.dueDate) < new Date();

  return (
    <div className="space-y-6">
      {/* 헤더 */}
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-3">
          <Button variant="ghost" onClick={() => router.push("/invoices")}>
            <ArrowLeft className="w-4 h-4 mr-1" /> 청구서 목록
          </Button>
        </div>
      </div>

      {/* 청구서 정보 헤더 */}
      <Card>
        <CardBody className="space-y-4">
          <div className="flex items-start justify-between">
            <div>
              <div className="flex items-center gap-3">
                <Receipt className="w-6 h-6 text-gray-600" />
                <h1 className="text-2xl font-bold text-gray-900">
                  {invoice.invoiceNumber}
                </h1>
                <Badge className={statusInfo.color}>{statusInfo.label}</Badge>
                {isOverdue && (
                  <Badge className="bg-red-100 text-red-700">
                    <AlertTriangle className="w-3 h-3 mr-1" />
                    연체
                  </Badge>
                )}
              </div>
              <div className="text-sm text-gray-500 mt-2">
                유형: {INVOICE_TYPE_LABELS[invoice.type] || invoice.type}
                {invoice.periodStart && invoice.periodEnd && (
                  <span className="ml-2">
                    · 기간: {formatDate(invoice.periodStart)} ~ {formatDate(invoice.periodEnd)}
                  </span>
                )}
              </div>
            </div>
          </div>

          {/* 금액 요약 */}
          <div className="grid grid-cols-2 md:grid-cols-4 gap-4 pt-4 border-t">
            <div>
              <div className="text-sm text-gray-500">소계</div>
              <div className="text-lg font-semibold">{formatCurrency(invoice.subtotal)}</div>
            </div>
            {invoice.discount > 0 && (
              <div>
                <div className="text-sm text-gray-500">할인</div>
                <div className="text-lg font-semibold text-red-600">
                  -{formatCurrency(invoice.discount)}
                </div>
              </div>
            )}
            <div>
              <div className="text-sm text-gray-500">총액</div>
              <div className="text-xl font-bold text-gray-900">
                {formatCurrency(invoice.totalAmount)}
              </div>
            </div>
            <div>
              <div className="text-sm text-gray-500">
                {invoice.remainingAmount > 0 ? "잔액" : "결제 상태"}
              </div>
              <div
                className={cn(
                  "text-xl font-bold",
                  invoice.remainingAmount > 0 ? "text-orange-600" : "text-green-600"
                )}
              >
                {invoice.remainingAmount > 0
                  ? formatCurrency(invoice.remainingAmount)
                  : "결제 완료"}
              </div>
            </div>
          </div>

          {/* 날짜 */}
          <div className="flex gap-6 text-sm text-gray-500 pt-2">
            {invoice.issuedAt && (
              <span>발행일: {formatDate(invoice.issuedAt)}</span>
            )}
            {invoice.dueDate && (
              <span className={isOverdue ? "text-red-600 font-medium" : ""}>
                납부기한: {formatDate(invoice.dueDate)}
              </span>
            )}
            {invoice.paidAt && (
              <span className="text-green-600">완납일: {formatDate(invoice.paidAt)}</span>
            )}
          </div>

          {invoice.customerNote && (
            <div className="bg-blue-50 rounded-lg p-3 text-sm text-blue-800">
              {invoice.customerNote}
            </div>
          )}
        </CardBody>
      </Card>

      {/* 청구 항목 */}
      <Card>
        <CardHeader>
          <CardTitle>청구 항목</CardTitle>
        </CardHeader>
        <CardBody>
          {invoice.items.length === 0 ? (
            <p className="text-gray-500 text-center py-4">항목이 없습니다.</p>
          ) : (
            <table className="w-full text-sm">
              <thead className="bg-gray-50">
                <tr>
                  <th className="text-left px-4 py-3">항목</th>
                  <th className="text-right px-4 py-3">수량</th>
                  <th className="text-right px-4 py-3">단가</th>
                  <th className="text-right px-4 py-3">금액</th>
                </tr>
              </thead>
              <tbody>
                {invoice.items.map((item) => (
                  <tr key={item.id} className="border-t">
                    <td className="px-4 py-3">{item.description}</td>
                    <td className="text-right px-4 py-3">{item.quantity}</td>
                    <td className="text-right px-4 py-3">{formatCurrency(item.unitPrice)}</td>
                    <td className="text-right px-4 py-3 font-medium">
                      {formatCurrency(item.amount)}
                    </td>
                  </tr>
                ))}
              </tbody>
              <tfoot className="border-t-2">
                <tr>
                  <td colSpan={3} className="text-right px-4 py-3 font-medium">
                    소계
                  </td>
                  <td className="text-right px-4 py-3 font-bold">
                    {formatCurrency(invoice.subtotal)}
                  </td>
                </tr>
                {invoice.discount > 0 && (
                  <tr>
                    <td colSpan={3} className="text-right px-4 py-2 text-red-600">
                      할인
                    </td>
                    <td className="text-right px-4 py-2 text-red-600">
                      -{formatCurrency(invoice.discount)}
                    </td>
                  </tr>
                )}
                {invoice.tax > 0 && (
                  <tr>
                    <td colSpan={3} className="text-right px-4 py-2">
                      세금
                    </td>
                    <td className="text-right px-4 py-2">
                      {formatCurrency(invoice.tax)}
                    </td>
                  </tr>
                )}
                <tr className="bg-gray-50">
                  <td colSpan={3} className="text-right px-4 py-3 font-bold text-lg">
                    총액
                  </td>
                  <td className="text-right px-4 py-3 font-bold text-lg">
                    {formatCurrency(invoice.totalAmount)}
                  </td>
                </tr>
              </tfoot>
            </table>
          )}
        </CardBody>
      </Card>

      {/* 보관료 상세 */}
      {invoice.storageFees.length > 0 && (
        <Card>
          <CardHeader>
            <CardTitle>보관료 상세</CardTitle>
          </CardHeader>
          <CardBody className="space-y-4">
            {invoice.storageFees.map((fee) => (
              <div key={fee.id} className="border rounded-lg p-4">
                <div className="flex items-center justify-between mb-3">
                  <div className="text-sm text-gray-500">
                    {formatDate(fee.periodStart)} ~ {formatDate(fee.periodEnd)} · {fee.totalDays}일
                  </div>
                  <div className="font-semibold">{formatCurrency(fee.totalAmount)}</div>
                </div>
                {fee.details.length > 0 && (
                  <table className="w-full text-xs">
                    <thead className="bg-gray-50">
                      <tr>
                        <th className="text-left px-2 py-1.5">상품</th>
                        <th className="text-right px-2 py-1.5">수량</th>
                        <th className="text-right px-2 py-1.5">CBM</th>
                        <th className="text-right px-2 py-1.5">일수</th>
                        <th className="text-right px-2 py-1.5">금액</th>
                      </tr>
                    </thead>
                    <tbody>
                      {fee.details.map((d) => (
                        <tr key={d.id} className="border-t">
                          <td className="px-2 py-1.5">{d.productName}</td>
                          <td className="text-right px-2 py-1.5">{d.quantity}</td>
                          <td className="text-right px-2 py-1.5">{d.totalCbm.toFixed(4)}</td>
                          <td className="text-right px-2 py-1.5">{d.storageDays}</td>
                          <td className="text-right px-2 py-1.5">{formatCurrency(d.amount)}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                )}
              </div>
            ))}
          </CardBody>
        </Card>
      )}

      {/* 결제 내역 */}
      {invoice.payments.length > 0 && (
        <Card>
          <CardHeader>
            <CardTitle>결제 내역</CardTitle>
          </CardHeader>
          <CardBody>
            <div className="space-y-3">
              {invoice.payments.map((payment) => (
                <div
                  key={payment.id}
                  className="flex items-center justify-between border rounded-lg p-3"
                >
                  <div className="flex items-center gap-3">
                    <div className="p-2 bg-green-100 rounded-lg">
                      <CheckCircle className="w-4 h-4 text-green-700" />
                    </div>
                    <div>
                      <div className="font-medium">
                        {PAYMENT_METHOD_LABELS[payment.method] || payment.method}
                      </div>
                      <div className="text-xs text-gray-500">
                        {formatDate(payment.paidAt, "long")}
                      </div>
                    </div>
                  </div>
                  <div className="font-semibold text-green-700">
                    {formatCurrency(payment.amount)}
                  </div>
                </div>
              ))}
            </div>
          </CardBody>
        </Card>
      )}
    </div>
  );
}
