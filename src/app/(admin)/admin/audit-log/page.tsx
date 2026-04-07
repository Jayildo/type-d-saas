"use client";

import { useState, useCallback } from "react";
import useSWR from "swr";
import {
  ChevronLeft,
  ChevronRight,
  AlertCircle,
  Loader2,
  ArrowRight,
} from "lucide-react";
import { Button, Card, CardBody, StatusBadge } from "@/components/ui";
import { formatDate } from "@/lib/utils";

interface AuditEntry {
  id: string;
  type: "order" | "outbound";
  entityId: string;
  entityLabel: string;
  fromStatus: string | null;
  toStatus: string;
  changedBy: string;
  note: string | null;
  createdAt: string;
  changedByUser: { id: string; name: string; email: string };
}

interface AuditResponse {
  success: boolean;
  data: AuditEntry[];
  pagination: { page: number; limit: number; total: number; totalPages: number };
  error?: { message: string };
}

const ACTION_OPTIONS = [
  { value: "", label: "전체" },
  { value: "order", label: "주문" },
  { value: "outbound", label: "출고" },
];

export default function AuditLogPage() {
  const [page, setPage] = useState(1);
  const [action, setAction] = useState("");
  const [dateFrom, setDateFrom] = useState("");
  const [dateTo, setDateTo] = useState("");
  const [appliedFilters, setAppliedFilters] = useState({ action: "", dateFrom: "", dateTo: "" });

  const buildUrl = useCallback(() => {
    const params = new URLSearchParams({ page: String(page), limit: "50" });
    if (appliedFilters.action) params.set("action", appliedFilters.action);
    if (appliedFilters.dateFrom) params.set("dateFrom", appliedFilters.dateFrom);
    if (appliedFilters.dateTo) params.set("dateTo", appliedFilters.dateTo);
    return `/api/admin/audit-log?${params.toString()}`;
  }, [page, appliedFilters]);

  const { data: json, error: fetchError, isLoading: loading } = useSWR<AuditResponse>(buildUrl());

  const entries = json?.data ?? [];
  const pagination = json?.pagination;
  const error = fetchError?.message || (json && !json.success ? json.error?.message || "데이터를 불러올 수 없습니다." : null);

  function handleApply() {
    setPage(1);
    setAppliedFilters({ action, dateFrom, dateTo });
  }

  function handleReset() {
    setAction("");
    setDateFrom("");
    setDateTo("");
    setPage(1);
    setAppliedFilters({ action: "", dateFrom: "", dateTo: "" });
  }

  return (
    <div className="p-6 max-w-7xl mx-auto">
      <div className="mb-6">
        <h1 className="text-2xl font-bold text-gray-900 dark:text-white">감사 로그</h1>
        <p className="text-gray-600 dark:text-gray-400 mt-1">주문 및 출고 상태 변경 이력을 조회합니다.</p>
      </div>

      {/* Filters */}
      <Card className="mb-6">
        <CardBody>
          <div className="flex flex-wrap gap-4 items-end">
            <div>
              <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">유형</label>
              <select
                value={action}
                onChange={(e) => setAction(e.target.value)}
                className="px-3 py-2 border border-gray-300 dark:border-gray-600 rounded-lg bg-white dark:bg-gray-800 text-gray-900 dark:text-white text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
              >
                {ACTION_OPTIONS.map((opt) => (
                  <option key={opt.value} value={opt.value}>{opt.label}</option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">시작일</label>
              <input
                type="date"
                value={dateFrom}
                onChange={(e) => setDateFrom(e.target.value)}
                className="px-3 py-2 border border-gray-300 dark:border-gray-600 rounded-lg bg-white dark:bg-gray-800 text-gray-900 dark:text-white text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
              />
            </div>

            <div>
              <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">종료일</label>
              <input
                type="date"
                value={dateTo}
                onChange={(e) => setDateTo(e.target.value)}
                className="px-3 py-2 border border-gray-300 dark:border-gray-600 rounded-lg bg-white dark:bg-gray-800 text-gray-900 dark:text-white text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
              />
            </div>

            <div className="flex gap-2">
              <Button onClick={handleApply} variant="primary" size="sm">적용</Button>
              <Button onClick={handleReset} variant="secondary" size="sm">초기화</Button>
            </div>
          </div>
        </CardBody>
      </Card>

      {/* Content */}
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
        <>
          <div className="bg-white dark:bg-gray-800 rounded-xl shadow-sm border dark:border-gray-700 overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full min-w-[700px]">
                <thead className="bg-gray-50 dark:bg-gray-700 border-b dark:border-gray-600">
                  <tr>
                    <th className="px-4 py-3 text-left text-xs font-medium text-gray-500 dark:text-gray-400 uppercase">시간</th>
                    <th className="px-4 py-3 text-left text-xs font-medium text-gray-500 dark:text-gray-400 uppercase">유형</th>
                    <th className="px-4 py-3 text-left text-xs font-medium text-gray-500 dark:text-gray-400 uppercase">대상</th>
                    <th className="px-4 py-3 text-left text-xs font-medium text-gray-500 dark:text-gray-400 uppercase">변경</th>
                    <th className="px-4 py-3 text-left text-xs font-medium text-gray-500 dark:text-gray-400 uppercase">담당자</th>
                    <th className="px-4 py-3 text-left text-xs font-medium text-gray-500 dark:text-gray-400 uppercase">메모</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-gray-200 dark:divide-gray-700">
                  {entries.length === 0 ? (
                    <tr>
                      <td colSpan={6} className="px-4 py-12 text-center text-gray-400 dark:text-gray-500 text-sm">
                        조회된 이력이 없습니다.
                      </td>
                    </tr>
                  ) : (
                    entries.map((entry) => (
                      <tr key={entry.id} className="hover:bg-gray-50 dark:hover:bg-gray-700/50">
                        <td className="px-4 py-3 text-sm text-gray-600 dark:text-gray-400 whitespace-nowrap">
                          {formatDate(entry.createdAt, "long")}
                        </td>
                        <td className="px-4 py-3">
                          <span className={`inline-flex items-center px-2 py-0.5 rounded-full text-xs font-medium ${
                            entry.type === "order"
                              ? "bg-blue-100 text-blue-700 dark:bg-blue-900/30 dark:text-blue-400"
                              : "bg-green-100 text-green-700 dark:bg-green-900/30 dark:text-green-400"
                          }`}>
                            {entry.type === "order" ? "주문" : "출고"}
                          </span>
                        </td>
                        <td className="px-4 py-3 text-sm font-medium text-gray-900 dark:text-white">
                          {entry.entityLabel}
                        </td>
                        <td className="px-4 py-3">
                          <div className="flex items-center gap-1.5 flex-wrap">
                            {entry.fromStatus && (
                              <>
                                {/* eslint-disable-next-line @typescript-eslint/no-explicit-any */}
                                <StatusBadge status={entry.fromStatus as any} />
                                <ArrowRight className="w-3 h-3 text-gray-400 flex-shrink-0" />
                              </>
                            )}
                            {/* eslint-disable-next-line @typescript-eslint/no-explicit-any */}
                            <StatusBadge status={entry.toStatus as any} />
                          </div>
                        </td>
                        <td className="px-4 py-3 text-sm text-gray-700 dark:text-gray-300">
                          <div>{entry.changedByUser.name}</div>
                          {entry.changedByUser.email && (
                            <div className="text-xs text-gray-400 dark:text-gray-500">{entry.changedByUser.email}</div>
                          )}
                        </td>
                        <td className="px-4 py-3 text-sm text-gray-500 dark:text-gray-400 max-w-[200px] truncate">
                          {entry.note || "-"}
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          </div>

          {/* Pagination */}
          {pagination && pagination.totalPages > 1 && (
            <div className="mt-4 flex items-center justify-between">
              <p className="text-sm text-gray-500 dark:text-gray-400">
                총 {pagination.total}건 · {pagination.page}/{pagination.totalPages} 페이지
              </p>
              <div className="flex items-center gap-2">
                <button
                  onClick={() => setPage((p) => Math.max(1, p - 1))}
                  disabled={page <= 1}
                  className="p-2 rounded-lg border border-gray-300 dark:border-gray-600 disabled:opacity-40 hover:bg-gray-100 dark:hover:bg-gray-700 transition-colors"
                >
                  <ChevronLeft className="w-4 h-4" />
                </button>
                <span className="text-sm text-gray-700 dark:text-gray-300 px-2">
                  {page}
                </span>
                <button
                  onClick={() => setPage((p) => Math.min(pagination.totalPages, p + 1))}
                  disabled={page >= pagination.totalPages}
                  className="p-2 rounded-lg border border-gray-300 dark:border-gray-600 disabled:opacity-40 hover:bg-gray-100 dark:hover:bg-gray-700 transition-colors"
                >
                  <ChevronRight className="w-4 h-4" />
                </button>
              </div>
            </div>
          )}
        </>
      )}
    </div>
  );
}
