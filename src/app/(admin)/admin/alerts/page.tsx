"use client";

import { useState } from "react";
import useSWR from "swr";
import {
  AlertCircle,
  Package,
  Clock,
  AlertTriangle,
  CheckCircle,
  ChevronDown,
  ChevronUp,
  Loader2,
  RefreshCw,
} from "lucide-react";
import Link from "next/link";

interface AlertItem {
  id: string;
  label: string;
  detail: string;
}

interface AlertData {
  type: "low_stock" | "stale_orders" | "open_issues";
  label: string;
  count: number;
  severity: "ok" | "warning" | "error";
  items: AlertItem[];
}

interface AlertsResponse {
  success: boolean;
  data: { alerts: AlertData[] };
  error?: { message: string };
}

const ALERT_CONFIG: Record<
  string,
  {
    icon: React.ElementType;
    severityColors: Record<string, string>;
    href?: (id: string) => string;
  }
> = {
  low_stock: {
    icon: Package,
    severityColors: {
      ok: "bg-green-50 border-green-200 dark:bg-green-900/20 dark:border-green-800",
      warning: "bg-yellow-50 border-yellow-200 dark:bg-yellow-900/20 dark:border-yellow-800",
      error: "bg-red-50 border-red-200 dark:bg-red-900/20 dark:border-red-800",
    },
    href: (_) => `/warehouse/inventory`,
  },
  stale_orders: {
    icon: Clock,
    severityColors: {
      ok: "bg-green-50 border-green-200 dark:bg-green-900/20 dark:border-green-800",
      warning: "bg-yellow-50 border-yellow-200 dark:bg-yellow-900/20 dark:border-yellow-800",
      error: "bg-red-50 border-red-200 dark:bg-red-900/20 dark:border-red-800",
    },
    href: (id) => `/admin/orders/${id}`,
  },
  open_issues: {
    icon: AlertTriangle,
    severityColors: {
      ok: "bg-green-50 border-green-200 dark:bg-green-900/20 dark:border-green-800",
      warning: "bg-yellow-50 border-yellow-200 dark:bg-yellow-900/20 dark:border-yellow-800",
      error: "bg-red-50 border-red-200 dark:bg-red-900/20 dark:border-red-800",
    },
    href: (_) => `/admin/issues`,
  },
};

const SEVERITY_TEXT_COLORS: Record<string, string> = {
  ok: "text-green-700 dark:text-green-400",
  warning: "text-yellow-700 dark:text-yellow-400",
  error: "text-red-700 dark:text-red-400",
};

const SEVERITY_COUNT_COLORS: Record<string, string> = {
  ok: "text-green-600 dark:text-green-400",
  warning: "text-yellow-600 dark:text-yellow-400",
  error: "text-red-600 dark:text-red-400",
};

function AlertCard({ alert }: { alert: AlertData }) {
  const [expanded, setExpanded] = useState(false);
  const config = ALERT_CONFIG[alert.type];
  const Icon = config.icon;
  const cardColor = config.severityColors[alert.severity];

  return (
    <div className={`rounded-xl border-2 p-5 transition-all ${cardColor}`}>
      <div className="flex items-start justify-between">
        <div className="flex items-center gap-3">
          <div className={`p-2 rounded-lg ${
            alert.severity === "ok"
              ? "bg-green-100 dark:bg-green-900/40"
              : alert.severity === "warning"
              ? "bg-yellow-100 dark:bg-yellow-900/40"
              : "bg-red-100 dark:bg-red-900/40"
          }`}>
            {alert.severity === "ok" ? (
              <CheckCircle className={`w-6 h-6 ${SEVERITY_TEXT_COLORS[alert.severity]}`} />
            ) : (
              <Icon className={`w-6 h-6 ${SEVERITY_TEXT_COLORS[alert.severity]}`} />
            )}
          </div>
          <div>
            <h3 className={`font-semibold text-base ${SEVERITY_TEXT_COLORS[alert.severity]}`}>
              {alert.label}
            </h3>
            <p className={`text-3xl font-bold mt-0.5 ${SEVERITY_COUNT_COLORS[alert.severity]}`}>
              {alert.count}
              <span className="text-base font-normal ml-1">건</span>
            </p>
          </div>
        </div>

        {alert.items.length > 0 && (
          <button
            onClick={() => setExpanded((v) => !v)}
            className={`flex items-center gap-1 text-sm font-medium px-3 py-1.5 rounded-lg transition-colors ${SEVERITY_TEXT_COLORS[alert.severity]} hover:bg-black/5 dark:hover:bg-white/10`}
          >
            {expanded ? (
              <>
                <ChevronUp className="w-4 h-4" /> 접기
              </>
            ) : (
              <>
                <ChevronDown className="w-4 h-4" /> 상세보기
              </>
            )}
          </button>
        )}
      </div>

      {/* Expandable items */}
      {expanded && alert.items.length > 0 && (
        <div className="mt-4 space-y-2">
          {alert.items.map((item) => {
            const href = config.href?.(item.id);
            const content = (
              <div className="flex items-start justify-between gap-2 p-3 bg-white dark:bg-gray-800 rounded-lg border border-gray-100 dark:border-gray-700">
                <div>
                  <p className="text-sm font-medium text-gray-900 dark:text-white">{item.label}</p>
                  <p className="text-xs text-gray-500 dark:text-gray-400 mt-0.5">{item.detail}</p>
                </div>
              </div>
            );

            return href ? (
              <Link key={item.id} href={href} className="block hover:opacity-80 transition-opacity">
                {content}
              </Link>
            ) : (
              <div key={item.id}>{content}</div>
            );
          })}
          {alert.count > alert.items.length && (
            <p className="text-xs text-center text-gray-500 dark:text-gray-400 pt-1">
              외 {alert.count - alert.items.length}건 더 있습니다.
            </p>
          )}
        </div>
      )}
    </div>
  );
}

export default function AlertsPage() {
  const { data: json, error: fetchError, isLoading: loading, mutate } = useSWR<AlertsResponse>(
    "/api/admin/alerts",
    { refreshInterval: 60000, revalidateOnFocus: false, dedupingInterval: 10000 }
  );

  const alerts = json?.data?.alerts ?? [];
  const error = fetchError?.message || (json && !json.success ? json.error?.message || "데이터를 불러올 수 없습니다." : null);

  const totalAlerts = alerts.reduce((sum, a) => sum + (a.severity !== "ok" ? a.count : 0), 0);

  return (
    <div className="p-6 max-w-5xl mx-auto">
      <div className="mb-6 flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold text-gray-900 dark:text-white">KPI 알림</h1>
          <p className="text-gray-600 dark:text-gray-400 mt-1">
            주요 지표를 모니터링합니다. 1분마다 자동 갱신됩니다.
          </p>
        </div>
        <button
          onClick={() => mutate()}
          className="flex items-center gap-2 px-4 py-2 text-sm font-medium text-gray-700 dark:text-gray-300 border border-gray-300 dark:border-gray-600 rounded-lg hover:bg-gray-100 dark:hover:bg-gray-700 transition-colors"
        >
          <RefreshCw className="w-4 h-4" />
          새로고침
        </button>
      </div>

      {/* Summary banner */}
      {!loading && !error && (
        <div className={`mb-6 rounded-xl p-4 flex items-center gap-3 ${
          totalAlerts === 0
            ? "bg-green-50 dark:bg-green-900/20 border border-green-200 dark:border-green-800"
            : "bg-orange-50 dark:bg-orange-900/20 border border-orange-200 dark:border-orange-800"
        }`}>
          {totalAlerts === 0 ? (
            <>
              <CheckCircle className="w-5 h-5 text-green-600 dark:text-green-400 flex-shrink-0" />
              <p className="text-green-700 dark:text-green-400 font-medium">모든 지표가 정상입니다.</p>
            </>
          ) : (
            <>
              <AlertCircle className="w-5 h-5 text-orange-600 dark:text-orange-400 flex-shrink-0" />
              <p className="text-orange-700 dark:text-orange-400 font-medium">
                총 {totalAlerts}건의 주의가 필요한 항목이 있습니다.
              </p>
            </>
          )}
        </div>
      )}

      {loading && (
        <div className="flex justify-center items-center py-20">
          <Loader2 className="w-8 h-8 animate-spin text-blue-600" />
        </div>
      )}

      {error && (
        <div className="bg-red-50 dark:bg-red-900/20 border border-red-200 dark:border-red-800 rounded-xl p-6 text-center">
          <AlertCircle className="w-10 h-10 text-red-400 mx-auto mb-3" />
          <p className="text-red-700 dark:text-red-400 font-medium">{error}</p>
        </div>
      )}

      {!loading && !error && (
        <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
          {alerts.map((alert) => (
            <AlertCard key={alert.type} alert={alert} />
          ))}
        </div>
      )}
    </div>
  );
}
