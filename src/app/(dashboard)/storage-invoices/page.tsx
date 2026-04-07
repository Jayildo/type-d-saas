"use client";

import { useState, useEffect } from "react";
import { FileText, Package, AlertTriangle, Loader2 } from "lucide-react";
import { Card, CardBody, CardHeader, CardTitle, Alert, Badge } from "@/components/ui";
import { formatDate, formatCurrency } from "@/lib/utils";
import { useToast } from "@/components/ui/Toast";

interface StorageFeeData {
  stocks: {
    stockId: string;
    productName: string;
    sku: string;
    warehouseName: string;
    qty: number;
    days: number;
    cbm: number;
    fee: number;
  }[];
  totalFee: number;
  totalCBM: number;
  totalBoxes: number;
  ratePerCBMPerDay: number;
}

interface AlertData {
  alerts: {
    stockId: string;
    productName: string;
    sku: string;
    warehouseName: string;
    qty: number;
    dayStored: number;
    estimatedFee: number;
  }[];
  totalAlerts: number;
}

interface Invoice {
  id: string;
  invoiceNumber: string;
  billingPeriodStart: string;
  billingPeriodEnd: string;
  totalCBM: number;
  totalBoxes: number;
  totalAmount: number;
  status: "PENDING" | "COMPLETED" | "CANCELLED";
  createdAt: string;
}

const STATUS_CONFIG = {
  PENDING: { label: "미결제", variant: "warning" as const },
  COMPLETED: { label: "결제 완료", variant: "success" as const },
  CANCELLED: { label: "취소", variant: "error" as const },
};

export default function StorageInvoicesPage() {
  const { addToast } = useToast();
  const [feeData, setFeeData] = useState<StorageFeeData | null>(null);
  const [alertData, setAlertData] = useState<AlertData | null>(null);
  const [invoices, setInvoices] = useState<Invoice[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [pagination, setPagination] = useState({ page: 1, total: 0, totalPages: 0 });

  // 보관료 계산 및 알림 (한 번만 로드)
  useEffect(() => {
    const loadSummary = async () => {
      try {
        const [feeRes, alertRes] = await Promise.all([
          fetch("/api/storage-fees/calculate"),
          fetch("/api/stocks/alerts"),
        ]);

        if (!feeRes.ok) {
          console.error("Storage fee fetch failed:", feeRes.status);
        } else {
          const feeResult = await feeRes.json();
          if (feeResult.success) {
            setFeeData(feeResult.data);
          }
        }

        if (!alertRes.ok) {
          console.error("Stock alerts fetch failed:", alertRes.status);
        } else {
          const alertResult = await alertRes.json();
          if (alertResult.success) {
            setAlertData(alertResult.data);
          }
        }
      } catch (err) {
        console.error("Failed to load storage fee/alert data:", err);
      }
    };

    loadSummary();
  }, []);

  // 청구서 목록 (페이지 변경 시 로드)
  useEffect(() => {
    const currentPage = pagination.page;
    const currentAddToast = addToast;

    const loadInvoices = async () => {
      setIsLoading(true);
      try {
        const invoiceRes = await fetch(`/api/storage-invoices?page=${currentPage}&limit=10`);
        if (!invoiceRes.ok) {
          currentAddToast("청구서를 불러오는데 실패했습니다.", "error");
          return;
        }
        const invoiceResult = await invoiceRes.json();

        if (invoiceResult.success) {
          setInvoices(invoiceResult.data);
          setPagination((prev) => ({
            ...prev,
            total: invoiceResult.meta?.total ?? 0,
            totalPages: invoiceResult.meta?.totalPages ?? 0,
          }));
        } else {
          currentAddToast(invoiceResult.error?.message || "청구서를 불러오는데 실패했습니다.", "error");
        }
      } catch (err) {
        console.error("Failed to load storage invoice data:", err);
        currentAddToast("청구서를 불러오는 중 오류가 발생했습니다.", "error");
      } finally {
        setIsLoading(false);
      }
    };

    loadInvoices();
  }, [pagination.page, addToast]);

  if (isLoading) {
    return (
      <div className="max-w-6xl mx-auto">
        <h1 className="text-2xl font-bold text-gray-900 mb-6">보관료 청구서</h1>
        <div className="flex items-center justify-center py-20">
          <Loader2 className="w-8 h-8 animate-spin text-gray-400" />
        </div>
      </div>
    );
  }

  return (
    <div className="max-w-6xl mx-auto">
      <h1 className="text-2xl font-bold text-gray-900 mb-6">보관료 청구서</h1>

      {/* 현재 예상 보관료 요약 */}
      {feeData && (
        <Card className="mb-6">
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <Package className="w-5 h-5" />
              현재 예상 보관료
            </CardTitle>
          </CardHeader>
          <CardBody>
            <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
              <div className="text-center p-3 bg-gray-50 rounded-lg">
                <p className="text-sm text-gray-500 mb-1">총 CBM</p>
                <p className="text-xl font-bold text-gray-900">
                  {feeData.totalCBM.toFixed(4)} m3
                </p>
              </div>
              <div className="text-center p-3 bg-gray-50 rounded-lg">
                <p className="text-sm text-gray-500 mb-1">보관 물품</p>
                <p className="text-xl font-bold text-gray-900">
                  {feeData.totalBoxes}건
                </p>
              </div>
              <div className="text-center p-3 bg-gray-50 rounded-lg">
                <p className="text-sm text-gray-500 mb-1">CBM당 일일 단가</p>
                <p className="text-xl font-bold text-gray-900">
                  {formatCurrency(feeData.ratePerCBMPerDay)}
                </p>
              </div>
              <div className="text-center p-3 bg-blue-50 rounded-lg">
                <p className="text-sm text-blue-600 mb-1">현재 예상 보관료</p>
                <p className="text-xl font-bold text-blue-700">
                  {formatCurrency(feeData.totalFee)}
                </p>
              </div>
            </div>
          </CardBody>
        </Card>
      )}

      {/* 장기 보관 알림 */}
      {alertData && alertData.totalAlerts > 0 && (
        <Alert variant="warning" className="mb-6">
          <div className="flex items-center gap-2">
            <AlertTriangle className="w-4 h-4 flex-shrink-0" />
            <span>
              30일 이상 장기 보관 중인 물품이 <strong>{alertData.totalAlerts}건</strong> 있습니다.
              장기 보관 시 추가 보관료가 발생할 수 있습니다.
            </span>
          </div>
        </Alert>
      )}

      {/* 청구서 목록 */}
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <FileText className="w-5 h-5" />
            청구서 내역
          </CardTitle>
        </CardHeader>
        <CardBody>
          {invoices.length === 0 ? (
            <div className="text-center py-12">
              <FileText className="w-12 h-12 mx-auto text-gray-300 mb-4" />
              <p className="text-gray-500">보관료 청구서가 없습니다</p>
            </div>
          ) : (
            <>
              {/* 테이블 */}
              <div className="overflow-x-auto">
                <table className="w-full text-sm">
                  <thead>
                    <tr className="border-b text-left text-gray-500">
                      <th className="pb-3 font-medium">청구번호</th>
                      <th className="pb-3 font-medium">기간</th>
                      <th className="pb-3 font-medium text-right">총 CBM</th>
                      <th className="pb-3 font-medium text-right">박스 수</th>
                      <th className="pb-3 font-medium text-right">금액</th>
                      <th className="pb-3 font-medium text-center">상태</th>
                      <th className="pb-3 font-medium">발행일</th>
                    </tr>
                  </thead>
                  <tbody>
                    {invoices.map((invoice) => {
                      const statusConfig = STATUS_CONFIG[invoice.status] || STATUS_CONFIG.PENDING;
                      return (
                        <tr key={invoice.id} className="border-b last:border-b-0 hover:bg-gray-50">
                          <td className="py-3 font-medium text-gray-900">
                            {invoice.invoiceNumber}
                          </td>
                          <td className="py-3 text-gray-600">
                            {formatDate(invoice.billingPeriodStart)} ~ {formatDate(invoice.billingPeriodEnd)}
                          </td>
                          <td className="py-3 text-right text-gray-600">
                            {invoice.totalCBM.toFixed(4)}
                          </td>
                          <td className="py-3 text-right text-gray-600">
                            {invoice.totalBoxes}
                          </td>
                          <td className="py-3 text-right font-medium text-gray-900">
                            {formatCurrency(invoice.totalAmount)}
                          </td>
                          <td className="py-3 text-center">
                            <Badge variant={statusConfig.variant}>
                              {statusConfig.label}
                            </Badge>
                          </td>
                          <td className="py-3 text-gray-600">
                            {formatDate(invoice.createdAt)}
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>

              {/* 페이지네이션 */}
              {pagination.totalPages > 1 && (
                <div className="flex justify-center gap-2 mt-6 pt-4 border-t">
                  <button
                    className="px-3 py-1 text-sm rounded border disabled:opacity-50"
                    disabled={pagination.page === 1}
                    onClick={() => setPagination((prev) => ({ ...prev, page: prev.page - 1 }))}
                  >
                    이전
                  </button>
                  <span className="px-4 py-1 text-sm text-gray-600">
                    {pagination.page} / {pagination.totalPages}
                  </span>
                  <button
                    className="px-3 py-1 text-sm rounded border disabled:opacity-50"
                    disabled={pagination.page === pagination.totalPages}
                    onClick={() => setPagination((prev) => ({ ...prev, page: prev.page + 1 }))}
                  >
                    다음
                  </button>
                </div>
              )}
            </>
          )}
        </CardBody>
      </Card>
    </div>
  );
}
