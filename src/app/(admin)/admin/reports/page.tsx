"use client";

import useSWR from "swr";
import {
  DollarSign,
  ShoppingCart,
  UserPlus,
  Package,
  TrendingUp,
  TrendingDown,
  BarChart3,
  Loader2,
} from "lucide-react";
import { Card, CardBody } from "@/components/ui";
import { cn } from "@/lib/utils";

// --- Types ---

interface ReportSummary {
  totalRevenue: number;
  revenueChange: number;
  totalOrders: number;
  orderChange: number;
  newCustomers: number;
  customerChange: number;
  totalOutbounds: number;
}

interface StatusDist {
  status: string;
  count: number;
}

interface ReportsResponse {
  success: boolean;
  data: {
    summary: ReportSummary;
    statusDistribution: StatusDist[];
  };
}

// --- Helpers ---

const ORDER_STATUS_LABELS: Record<string, string> = {
  REGISTERED: "등록",
  WAREHOUSED: "입고",
  INSPECTED: "검수 완료",
  PHOTO_UPLOADED: "사진 업로드",
  PACKED: "포장 완료",
  SHIPPED: "출고",
  IN_TRANSIT: "배송중",
  CUSTOMS_CLEARED: "통관 완료",
  DELIVERED: "배송 완료",
  CANCELLED: "취소",
};

function formatKRW(value: number): string {
  if (value >= 10000) {
    return `${Math.round(value / 10000).toLocaleString("ko-KR")}만원`;
  }
  return `${value.toLocaleString("ko-KR")}원`;
}

function ChangeIndicator({ value }: { value: number }) {
  if (value === 0) return <span className="text-xs text-gray-400">-</span>;
  const positive = value > 0;
  const Icon = positive ? TrendingUp : TrendingDown;
  return (
    <span className={cn("inline-flex items-center gap-0.5 text-xs font-medium", positive ? "text-green-600" : "text-red-600")}>
      <Icon className="w-3 h-3" />
      {positive ? "+" : ""}{value}%
    </span>
  );
}

// --- Component ---

export default function ReportsPage() {
  const { data: json, error: fetchError, isLoading } = useSWR<ReportsResponse>("/api/admin/reports");

  const summary = json?.data?.summary;
  const statusDist = json?.data?.statusDistribution ?? [];
  const error = fetchError?.message || (json && !json.success ? "데이터를 불러올 수 없습니다." : null);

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

  const totalStatusCount = statusDist.reduce((sum, s) => sum + s.count, 0);

  return (
    <div className="space-y-6">
      {/* Header */}
      <div>
        <h1 className="text-2xl font-bold text-gray-900">보고서</h1>
        <p className="text-gray-500 mt-1">
          플랫폼 주요 지표를 확인합니다 (이번 달 기준)
        </p>
      </div>

      {/* Summary Cards */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
        {[
          {
            label: "이번 달 매출",
            value: formatKRW(summary?.totalRevenue ?? 0),
            change: summary?.revenueChange ?? 0,
            icon: DollarSign,
            iconBg: "bg-blue-100",
            iconColor: "text-blue-600",
          },
          {
            label: "주문 건수",
            value: `${summary?.totalOrders ?? 0}건`,
            change: summary?.orderChange ?? 0,
            icon: ShoppingCart,
            iconBg: "bg-green-100",
            iconColor: "text-green-600",
          },
          {
            label: "신규 고객",
            value: `${summary?.newCustomers ?? 0}명`,
            change: summary?.customerChange ?? 0,
            icon: UserPlus,
            iconBg: "bg-orange-100",
            iconColor: "text-orange-600",
          },
          {
            label: "출고 건수",
            value: `${summary?.totalOutbounds ?? 0}건`,
            change: 0,
            icon: Package,
            iconBg: "bg-purple-100",
            iconColor: "text-purple-600",
          },
        ].map((card) => (
          <Card key={card.label}>
            <CardBody>
              <div className="flex items-center gap-3">
                <div className={`p-3 rounded-lg ${card.iconBg}`}>
                  <card.icon className={`w-6 h-6 ${card.iconColor}`} />
                </div>
                <div>
                  <p className="text-sm text-gray-500">{card.label}</p>
                  <p className="text-xl font-bold text-gray-900">
                    {card.value}
                  </p>
                  <ChangeIndicator value={card.change} />
                </div>
              </div>
            </CardBody>
          </Card>
        ))}
      </div>

      {/* Order Status Distribution */}
      <Card>
        <CardBody>
          <div className="flex items-center gap-2 mb-4">
            <BarChart3 className="w-5 h-5 text-gray-600" />
            <h2 className="text-lg font-semibold text-gray-900">
              주문 상태 분포
            </h2>
          </div>
          {statusDist.length === 0 ? (
            <p className="text-sm text-gray-400 text-center py-8">데이터 없음</p>
          ) : (
            <div className="space-y-3">
              {statusDist.map((s) => {
                const pct = totalStatusCount > 0 ? Math.round((s.count / totalStatusCount) * 100) : 0;
                return (
                  <div key={s.status} className="flex items-center gap-3">
                    <span className="text-sm text-gray-600 w-24 shrink-0">
                      {ORDER_STATUS_LABELS[s.status] || s.status}
                    </span>
                    <div className="flex-1 h-6 bg-gray-100 rounded-full overflow-hidden">
                      <div
                        className="h-full bg-blue-500 rounded-full transition-all"
                        style={{ width: `${pct}%` }}
                      />
                    </div>
                    <span className="text-sm text-gray-900 font-medium w-16 text-right">
                      {s.count}건 ({pct}%)
                    </span>
                  </div>
                );
              })}
            </div>
          )}
        </CardBody>
      </Card>

      {/* Chart Placeholder */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        {[
          { title: "매출 추이", bgClass: "bg-blue-50 border-blue-200", textColor: "text-blue-400" },
          { title: "창고별 출고 현황", bgClass: "bg-purple-50 border-purple-200", textColor: "text-purple-400" },
        ].map((section) => (
          <Card key={section.title}>
            <CardBody>
              <div className="flex items-center gap-2 mb-4">
                <BarChart3 className="w-5 h-5 text-gray-600" />
                <h2 className="text-lg font-semibold text-gray-900">
                  {section.title}
                </h2>
              </div>
              <div
                className={`rounded-lg border ${section.bgClass} flex flex-col items-center justify-center py-16`}
              >
                <BarChart3 className={`w-12 h-12 ${section.textColor} mb-3`} />
                <p className={`text-sm font-medium ${section.textColor}`}>
                  추후 지원 예정
                </p>
              </div>
            </CardBody>
          </Card>
        ))}
      </div>
    </div>
  );
}
