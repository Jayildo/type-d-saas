"use client";

import { useParams, useRouter } from "next/navigation";
import useSWR from "swr";
import {
  ArrowLeft,
  Receipt,
  CheckCircle,
  Clock,
  XCircle,
  AlertTriangle,
  DollarSign,
  Loader2,
  AlertCircle,
} from "lucide-react";
import { Button, Card, CardBody, Badge } from "@/components/ui";
import { formatDate, formatCurrency } from "@/lib/utils";
import { cn } from "@/lib/utils";

const INVOICE_STATUS: Record<string, { label: string; color: string; darkColor: string; icon: React.ElementType }> = {
  PENDING: { label: "대기", color: "bg-yellow-100 text-yellow-700", darkColor: "dark:bg-yellow-900/30 dark:text-yellow-400", icon: Clock },
  COMPLETED: { label: "완납", color: "bg-green-100 text-green-700", darkColor: "dark:bg-green-900/30 dark:text-green-400", icon: CheckCircle },
  FAILED: { label: "실패", color: "bg-red-100 text-red-700", darkColor: "dark:bg-red-900/30 dark:text-red-400", icon: AlertTriangle },
  REFUNDED: { label: "환불", color: "bg-purple-100 text-purple-700", darkColor: "dark:bg-purple-900/30 dark:text-purple-400", icon: DollarSign },
  CANCELLED: { label: "취소", color: "bg-gray-100 text-gray-500", darkColor: "dark:bg-gray-700/30 dark:text-gray-400", icon: XCircle },
};

interface StorageInvoiceDetail {
  id: string;
  invoiceNumber: string;
  userId: string;
  user: { id: string; name: string | null; email: string };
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
  updatedAt: string;
}

export default function InvoiceDetailPage() {
  const params = useParams();
  const router = useRouter();
  const id = params.id as string;

  const { data, error: fetchError, isLoading, mutate } = useSWR<{ success: boolean; data: StorageInvoiceDetail }>(
    `/api/storage-invoices/${id}`
  );

  const invoice = data?.data ?? null;
  const error = fetchError?.message || (data && !data.success ? "데이터를 불러올 수 없습니다." : null);

  const handleUpdateStatus = async (status: "COMPLETED" | "CANCELLED") => {
    try {
      const res = await fetch(`/api/storage-invoices/${id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ status }),
      });
      const result = await res.json();
      if (result.success) {
        mutate();
      }
    } catch {
      // silently fail
    }
  };

  if (isLoading) {
    return (
      <div className="flex items-center justify-center py-12">
        <Loader2 className="w-8 h-8 animate-spin text-blue-600" />
      </div>
    );
  }

  if (error || !invoice) {
    return (
      <div className="text-center py-12">
        <AlertCircle className="w-10 h-10 text-red-400 mx-auto mb-3" />
        <p className="text-gray-500 dark:text-gray-400">{error || "청구서를 찾을 수 없습니다."}</p>
        <Button className="mt-4" onClick={() => router.push("/admin/settlement")}>
          목록으로 돌아가기
        </Button>
      </div>
    );
  }

  const statusInfo = INVOICE_STATUS[invoice.status] || INVOICE_STATUS.PENDING;

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex items-center gap-4">
        <Button variant="ghost" onClick={() => router.push("/admin/settlement")}>
          <ArrowLeft className="w-4 h-4" />
        </Button>
        <div className="flex-1">
          <div className="flex items-center gap-3">
            <h1 className="text-2xl font-bold text-gray-900 dark:text-white">
              {invoice.invoiceNumber}
            </h1>
            <Badge className={cn(statusInfo.color, statusInfo.darkColor)}>
              {statusInfo.label}
            </Badge>
          </div>
          <p className="text-sm text-gray-500 dark:text-gray-400 mt-1">
            생성일: {formatDate(invoice.createdAt, "long")}
          </p>
        </div>
        {invoice.status === "PENDING" && (
          <div className="flex gap-2">
            <Button onClick={() => handleUpdateStatus("COMPLETED")}>
              <CheckCircle className="w-4 h-4 mr-1" />
              완납 처리
            </Button>
            <Button variant="outline" onClick={() => handleUpdateStatus("CANCELLED")}>
              <XCircle className="w-4 h-4 mr-1" />
              취소
            </Button>
          </div>
        )}
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Left: Details */}
        <div className="lg:col-span-2 space-y-6">
          {/* Billing Period & CBM */}
          <Card>
            <CardBody>
              <h2 className="text-lg font-semibold text-gray-900 dark:text-white mb-4">
                <Receipt className="w-5 h-5 inline mr-2" />
                청구 내역
              </h2>
              <div className="grid grid-cols-2 md:grid-cols-4 gap-4 mb-6">
                <div className="bg-gray-50 dark:bg-gray-800 rounded-lg p-3">
                  <p className="text-xs text-gray-500 dark:text-gray-400">청구 기간</p>
                  <p className="text-sm font-semibold dark:text-white mt-1">
                    {formatDate(invoice.billingPeriodStart)}
                  </p>
                  <p className="text-sm font-semibold dark:text-white">
                    ~ {formatDate(invoice.billingPeriodEnd)}
                  </p>
                </div>
                <div className="bg-gray-50 dark:bg-gray-800 rounded-lg p-3">
                  <p className="text-xs text-gray-500 dark:text-gray-400">총 CBM</p>
                  <p className="text-lg font-semibold dark:text-white">{invoice.totalCBM.toFixed(4)}</p>
                </div>
                <div className="bg-gray-50 dark:bg-gray-800 rounded-lg p-3">
                  <p className="text-xs text-gray-500 dark:text-gray-400">총 박스 수</p>
                  <p className="text-lg font-semibold dark:text-white">{invoice.totalBoxes}개</p>
                </div>
                <div className="bg-blue-50 dark:bg-blue-900/30 rounded-lg p-3">
                  <p className="text-xs text-blue-600 dark:text-blue-400">총 금액</p>
                  <p className="text-lg font-bold text-blue-700 dark:text-blue-300">
                    {formatCurrency(invoice.totalAmount)}
                  </p>
                </div>
              </div>

              {/* Rate breakdown */}
              <div className="border-t dark:border-gray-700 pt-4">
                <h3 className="text-sm font-medium text-gray-700 dark:text-gray-300 mb-3">요금 상세</h3>
                <div className="space-y-2">
                  <div className="flex justify-between text-sm">
                    <span className="text-gray-500 dark:text-gray-400">CBM 단가</span>
                    <span className="dark:text-white">{formatCurrency(invoice.ratePerCBM)}/CBM/일</span>
                  </div>
                  {invoice.ratePerBox > 0 && (
                    <div className="flex justify-between text-sm">
                      <span className="text-gray-500 dark:text-gray-400">박스 단가</span>
                      <span className="dark:text-white">{formatCurrency(invoice.ratePerBox)}/박스</span>
                    </div>
                  )}
                  <div className="flex justify-between text-sm">
                    <span className="text-gray-500 dark:text-gray-400">소계</span>
                    <span className="dark:text-white">{formatCurrency(invoice.subtotal)}</span>
                  </div>
                  {invoice.discount > 0 && (
                    <div className="flex justify-between text-sm text-green-600 dark:text-green-400">
                      <span>할인</span>
                      <span>-{formatCurrency(invoice.discount)}</span>
                    </div>
                  )}
                  <div className="flex justify-between text-sm pt-2 border-t dark:border-gray-700 font-semibold">
                    <span className="dark:text-white">총 금액</span>
                    <span className="text-blue-600 dark:text-blue-400">{formatCurrency(invoice.totalAmount)}</span>
                  </div>
                </div>
              </div>
            </CardBody>
          </Card>
        </div>

        {/* Right: Summary */}
        <div className="space-y-6">
          {/* Customer Info */}
          <Card>
            <CardBody>
              <h2 className="text-lg font-semibold text-gray-900 dark:text-white mb-4">고객 정보</h2>
              <div className="space-y-2 text-sm">
                <div className="flex justify-between">
                  <span className="text-gray-500 dark:text-gray-400">이름</span>
                  <span className="font-medium dark:text-white">{invoice.user.name || "이름 없음"}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-gray-500 dark:text-gray-400">이메일</span>
                  <span className="font-medium dark:text-white">{invoice.user.email}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-gray-500 dark:text-gray-400">고객 ID</span>
                  <span className="font-mono text-xs dark:text-gray-300 break-all">{invoice.userId}</span>
                </div>
              </div>
            </CardBody>
          </Card>

          {/* Payment Status */}
          <Card>
            <CardBody>
              <h2 className="text-lg font-semibold text-gray-900 dark:text-white mb-4">결제 상태</h2>
              <div className="space-y-3">
                <div className="flex items-center gap-2">
                  <div className={cn("p-2 rounded-lg", statusInfo.color, statusInfo.darkColor)}>
                    <statusInfo.icon className="w-5 h-5" />
                  </div>
                  <span className="font-semibold text-gray-900 dark:text-white">{statusInfo.label}</span>
                </div>
                {invoice.paidAt && (
                  <div className="text-sm">
                    <span className="text-gray-500 dark:text-gray-400">결제일: </span>
                    <span className="dark:text-white">{formatDate(invoice.paidAt, "long")}</span>
                  </div>
                )}
              </div>
            </CardBody>
          </Card>

          {/* Timestamps */}
          <Card>
            <CardBody>
              <h2 className="text-lg font-semibold text-gray-900 dark:text-white mb-4">타임스탬프</h2>
              <div className="space-y-2 text-sm">
                <div className="flex justify-between">
                  <span className="text-gray-500 dark:text-gray-400">생성일</span>
                  <span className="dark:text-white">{formatDate(invoice.createdAt, "long")}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-gray-500 dark:text-gray-400">수정일</span>
                  <span className="dark:text-white">{formatDate(invoice.updatedAt, "long")}</span>
                </div>
              </div>
            </CardBody>
          </Card>
        </div>
      </div>
    </div>
  );
}
