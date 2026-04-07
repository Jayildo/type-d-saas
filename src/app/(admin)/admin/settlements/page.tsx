"use client";

import { useState, useMemo } from "react";
import useSWR from "swr";
import {
  CreditCard,
  Search,
  Clock,
  CheckCircle,
  Receipt,
  Loader2,
} from "lucide-react";
import { Card, CardBody } from "@/components/ui";
import { cn, formatCurrency } from "@/lib/utils";

// --- Types ---

interface Settlement {
  userId: string;
  userName: string | null;
  userEmail: string;
  period: string;
  orderCount: number;
  totalAmount: number;
  paidAmount: number;
}

interface SettlementSummary {
  totalRevenue: number;
  paidRevenue: number;
  unpaidRevenue: number;
  totalOrders: number;
}

interface SettlementsResponse {
  success: boolean;
  data: {
    settlements: Settlement[];
    summary: SettlementSummary;
  };
}

// --- Component ---

export default function AdminSettlementsPage() {
  const [search, setSearch] = useState("");

  const { data: json, error: fetchError, isLoading } = useSWR<SettlementsResponse>("/api/admin/settlements");

  const summary = json?.data?.summary ?? { totalRevenue: 0, paidRevenue: 0, unpaidRevenue: 0, totalOrders: 0 };
  const error = fetchError?.message || (json && !json.success ? "데이터를 불러올 수 없습니다." : null);

  const filtered = useMemo(() => {
    const settlements = json?.data?.settlements ?? [];
    if (!search) return settlements;
    const q = search.toLowerCase();
    return settlements.filter((s) =>
      (s.userName?.toLowerCase().includes(q)) ||
      s.userEmail.toLowerCase().includes(q) ||
      s.period.includes(q)
    );
  }, [json, search]);

  if (isLoading) {
    return (
      <div className="flex items-center justify-center py-20">
        <Loader2 className="w-8 h-8 animate-spin text-blue-600" />
      </div>
    );
  }

  if (error) {
    return (
      <div className="flex items-center justify-center py-20">
        <p className="text-red-500">{error}</p>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* Header */}
      <div>
        <h1 className="text-2xl font-bold text-gray-900">정산 관리</h1>
        <p className="text-gray-500 mt-1">고객별 주문 매출 현황을 확인합니다</p>
      </div>

      {/* Summary Cards */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
        {[
          { label: "총 매출", value: formatCurrency(summary.totalRevenue), icon: CreditCard, bg: "bg-blue-50", text: "text-blue-700" },
          { label: "미수금", value: formatCurrency(summary.unpaidRevenue), icon: Clock, bg: "bg-yellow-50", text: "text-yellow-700" },
          { label: "수금 완료", value: formatCurrency(summary.paidRevenue), icon: CheckCircle, bg: "bg-green-50", text: "text-green-700" },
          { label: "총 주문", value: `${summary.totalOrders}건`, icon: Receipt, bg: "bg-gray-50", text: "text-gray-700" },
        ].map((card) => (
          <Card key={card.label}>
            <CardBody className="flex items-center gap-3 py-4">
              <div className={cn("p-2 rounded-lg", card.bg)}>
                <card.icon className={cn("w-5 h-5", card.text)} />
              </div>
              <div>
                <p className="text-sm text-gray-500">{card.label}</p>
                <p className={cn("text-xl font-bold", card.text)}>{card.value}</p>
              </div>
            </CardBody>
          </Card>
        ))}
      </div>

      {/* Search */}
      <div className="flex flex-col md:flex-row md:items-center gap-4">
        <div className="relative flex-1 max-w-md">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-400" />
          <input
            type="text"
            placeholder="고객명, 이메일, 기간 검색"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="w-full pl-10 pr-4 py-2 border border-gray-300 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
          />
        </div>
      </div>

      {/* Settlements Table */}
      <Card>
        <div className="overflow-x-auto">
          <table className="w-full">
            <thead>
              <tr className="border-b border-gray-200 bg-gray-50">
                <th className="text-left py-3 px-4 text-sm font-medium text-gray-500">고객</th>
                <th className="text-left py-3 px-4 text-sm font-medium text-gray-500">기간</th>
                <th className="text-right py-3 px-4 text-sm font-medium text-gray-500">주문 수</th>
                <th className="text-right py-3 px-4 text-sm font-medium text-gray-500">총 금액</th>
                <th className="text-right py-3 px-4 text-sm font-medium text-gray-500">결제 완료</th>
                <th className="text-left py-3 px-4 text-sm font-medium text-gray-500">수금률</th>
              </tr>
            </thead>
            <tbody>
              {filtered.length === 0 ? (
                <tr>
                  <td colSpan={6} className="py-12 text-center text-gray-500">
                    해당하는 정산 내역이 없습니다.
                  </td>
                </tr>
              ) : (
                filtered.map((s, idx) => {
                  const paymentRate = s.totalAmount > 0
                    ? Math.round((s.paidAmount / s.totalAmount) * 100)
                    : 0;
                  return (
                    <tr
                      key={`${s.userId}-${s.period}-${idx}`}
                      className="border-b border-gray-100 hover:bg-gray-50"
                    >
                      <td className="py-3 px-4">
                        <div>
                          <p className="text-sm font-medium text-gray-900">
                            {s.userName || "이름 없음"}
                          </p>
                          <p className="text-xs text-gray-500">{s.userEmail}</p>
                        </div>
                      </td>
                      <td className="py-3 px-4 text-sm text-gray-600">
                        {s.period}
                      </td>
                      <td className="py-3 px-4 text-sm text-gray-900 text-right">
                        {s.orderCount}건
                      </td>
                      <td className="py-3 px-4 text-sm font-medium text-gray-900 text-right">
                        {formatCurrency(s.totalAmount)}
                      </td>
                      <td className="py-3 px-4 text-sm font-medium text-green-600 text-right">
                        {formatCurrency(s.paidAmount)}
                      </td>
                      <td className="py-3 px-4">
                        <div className="flex items-center gap-2">
                          <div className="w-16 h-2 bg-gray-200 rounded-full overflow-hidden">
                            <div
                              className={cn(
                                "h-full rounded-full",
                                paymentRate >= 80 ? "bg-green-500" : paymentRate >= 50 ? "bg-yellow-500" : "bg-red-500"
                              )}
                              style={{ width: `${paymentRate}%` }}
                            />
                          </div>
                          <span className="text-xs text-gray-500">{paymentRate}%</span>
                        </div>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </Card>
    </div>
  );
}
