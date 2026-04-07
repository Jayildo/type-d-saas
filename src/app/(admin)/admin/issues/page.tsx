"use client";

import { useState, useMemo, useCallback } from "react";
import useSWR from "swr";
import {
  AlertCircle,
  Search,
  AlertTriangle,
  CheckCircle,
  Clock,
  Eye,
  MessageSquare,
  Loader2,
} from "lucide-react";
import { Button, Card, CardBody, Badge, useToast } from "@/components/ui";
import { cn, formatDate } from "@/lib/utils";

// --- Types ---

type IssueType = "PARTIAL_DEFECT" | "FULL_DEFECT" | "CUSTOMER_REQUEST" | "PAYMENT_DELAY" | "RETURN_REQUEST" | "OTHER";
type IssueStatus = "OPEN" | "WAITING_CUSTOMER" | "WAITING_ADMIN" | "RESOLVED" | "CLOSED";

interface Issue {
  id: string;
  orderId: string;
  orderNumber: string;
  customerName: string;
  type: IssueType;
  status: IssueStatus;
  description: string;
  resolution: string | null;
  createdBy: string;
  resolvedBy: string | null;
  createdAt: string;
  resolvedAt: string | null;
}

interface IssuesResponse {
  success: boolean;
  data: {
    issues: Issue[];
    total: number;
    page: number;
    limit: number;
    statusSummary: Record<string, number>;
  };
}

// --- Constants ---

const ISSUE_TYPE_CONFIG: Record<IssueType, { label: string; color: string }> = {
  PARTIAL_DEFECT: { label: "부분 불량", color: "bg-red-100 text-red-700" },
  FULL_DEFECT: { label: "전체 불량", color: "bg-red-100 text-red-700" },
  CUSTOMER_REQUEST: { label: "고객 요청", color: "bg-blue-100 text-blue-700" },
  PAYMENT_DELAY: { label: "결제 지연", color: "bg-orange-100 text-orange-700" },
  RETURN_REQUEST: { label: "반품 요청", color: "bg-purple-100 text-purple-700" },
  OTHER: { label: "기타", color: "bg-gray-100 text-gray-700" },
};

const ISSUE_STATUS_CONFIG: Record<
  IssueStatus,
  { label: string; color: string; icon: React.ElementType }
> = {
  OPEN: { label: "접수", color: "bg-yellow-100 text-yellow-700", icon: AlertCircle },
  WAITING_CUSTOMER: { label: "고객 대기", color: "bg-orange-100 text-orange-700", icon: MessageSquare },
  WAITING_ADMIN: { label: "관리자 대기", color: "bg-blue-100 text-blue-700", icon: Clock },
  RESOLVED: { label: "해결", color: "bg-green-100 text-green-700", icon: CheckCircle },
  CLOSED: { label: "종료", color: "bg-gray-100 text-gray-500", icon: CheckCircle },
};

const STATUS_TABS: { value: IssueStatus | "ALL"; label: string }[] = [
  { value: "ALL", label: "전체" },
  { value: "OPEN", label: "접수" },
  { value: "WAITING_CUSTOMER", label: "고객 대기" },
  { value: "WAITING_ADMIN", label: "관리자 대기" },
  { value: "RESOLVED", label: "해결" },
  { value: "CLOSED", label: "종료" },
];

// --- Component ---

export default function AdminIssuesPage() {
  const toast = useToast();
  const [statusFilter, setStatusFilter] = useState<IssueStatus | "ALL">("ALL");
  const [search, setSearch] = useState("");
  const [debouncedSearch, setDebouncedSearch] = useState("");
  const [selectedIssue, setSelectedIssue] = useState<Issue | null>(null);
  const [actionLoading, setActionLoading] = useState(false);
  const [resolutionText, setResolutionText] = useState("");

  const handleIssueAction = async (action: "approve" | "reject") => {
    if (!selectedIssue) return;
    setActionLoading(true);
    try {
      const res = await fetch(`/api/admin/issues/${selectedIssue.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action, resolution: resolutionText || undefined }),
      });
      const result = await res.json();
      if (result.success) {
        mutate();
        setSelectedIssue(null);
        setResolutionText("");
      } else {
        toast.error(result.error?.message || "처리에 실패했습니다.");
      }
    } catch {
      toast.error("서버 오류가 발생했습니다.");
    } finally {
      setActionLoading(false);
    }
  };

  const handleSearch = useCallback((value: string) => {
    setSearch(value);
    const timer = setTimeout(() => setDebouncedSearch(value), 300);
    return () => clearTimeout(timer);
  }, []);

  const apiUrl = useMemo(() => {
    const params = new URLSearchParams();
    if (statusFilter !== "ALL") params.set("status", statusFilter);
    if (debouncedSearch) params.set("search", debouncedSearch);
    const qs = params.toString();
    return `/api/admin/issues${qs ? `?${qs}` : ""}`;
  }, [statusFilter, debouncedSearch]);

  const { data: json, error: fetchError, isLoading, mutate } = useSWR<IssuesResponse>(apiUrl);

  const issues = json?.data?.issues ?? [];
  const error = fetchError?.message || (json && !json.success ? "데이터를 불러올 수 없습니다." : null);

  const summary = useMemo(() => {
    const statusSummary = json?.data?.statusSummary ?? { total: 0 };
    return {
      total: statusSummary.total || 0,
      waiting: (statusSummary.WAITING_CUSTOMER || 0) + (statusSummary.WAITING_ADMIN || 0),
      unresolved: (statusSummary.OPEN || 0) + (statusSummary.WAITING_CUSTOMER || 0) + (statusSummary.WAITING_ADMIN || 0),
      resolved: statusSummary.RESOLVED || 0,
    };
  }, [json]);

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
        <h1 className="text-2xl font-bold text-gray-900">이슈 관리</h1>
        <p className="text-gray-500 mt-1">불량, 고객 요청, 반품 등 이슈를 관리합니다</p>
      </div>

      {/* Summary Cards */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
        {[
          { label: "전체 이슈", value: summary.total, icon: AlertCircle, bg: "bg-gray-50", text: "text-gray-700" },
          { label: "대기 중", value: summary.waiting, icon: Clock, bg: "bg-blue-50", text: "text-blue-700" },
          { label: "미해결", value: summary.unresolved, icon: AlertTriangle, bg: "bg-yellow-50", text: "text-yellow-700" },
          { label: "해결됨", value: summary.resolved, icon: CheckCircle, bg: "bg-green-50", text: "text-green-700" },
        ].map((card) => (
          <Card key={card.label}>
            <CardBody className="flex items-center gap-3 py-4">
              <div className={cn("p-2 rounded-lg", card.bg)}>
                <card.icon className={cn("w-5 h-5", card.text)} />
              </div>
              <div>
                <p className="text-sm text-gray-500">{card.label}</p>
                <p className={cn("text-2xl font-bold", card.text)}>{card.value}</p>
              </div>
            </CardBody>
          </Card>
        ))}
      </div>

      {/* Filters: status tabs + search */}
      <div className="flex flex-col md:flex-row md:items-center gap-4">
        <div className="flex gap-1 overflow-x-auto">
          {STATUS_TABS.map((tab) => (
            <button
              key={tab.value}
              onClick={() => setStatusFilter(tab.value)}
              className={cn(
                "px-4 py-2 rounded-lg text-sm font-medium whitespace-nowrap transition-colors",
                statusFilter === tab.value
                  ? "bg-blue-600 text-white"
                  : "bg-gray-100 text-gray-600 hover:bg-gray-200"
              )}
            >
              {tab.label}
            </button>
          ))}
        </div>
        <div className="relative flex-1 max-w-md">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-400" />
          <input
            type="text"
            placeholder="주문번호, 설명 검색"
            value={search}
            onChange={(e) => handleSearch(e.target.value)}
            className="w-full pl-10 pr-4 py-2 border border-gray-300 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
          />
        </div>
      </div>

      {/* Issues Table */}
      <Card>
        <div className="overflow-x-auto">
          <table className="w-full">
            <thead>
              <tr className="border-b border-gray-200 bg-gray-50">
                <th className="text-left py-3 px-4 text-sm font-medium text-gray-500">관련 주문</th>
                <th className="text-left py-3 px-4 text-sm font-medium text-gray-500">고객명</th>
                <th className="text-left py-3 px-4 text-sm font-medium text-gray-500">유형</th>
                <th className="text-left py-3 px-4 text-sm font-medium text-gray-500">상태</th>
                <th className="text-left py-3 px-4 text-sm font-medium text-gray-500">설명</th>
                <th className="text-left py-3 px-4 text-sm font-medium text-gray-500">등록일</th>
                <th className="text-center py-3 px-4 text-sm font-medium text-gray-500">액션</th>
              </tr>
            </thead>
            <tbody>
              {issues.length === 0 ? (
                <tr>
                  <td colSpan={7} className="py-12 text-center text-gray-500">
                    해당하는 이슈가 없습니다.
                  </td>
                </tr>
              ) : (
                issues.map((issue) => {
                  const typeConfig = ISSUE_TYPE_CONFIG[issue.type];
                  const statusConfig = ISSUE_STATUS_CONFIG[issue.status];
                  return (
                    <tr
                      key={issue.id}
                      className="border-b border-gray-100 hover:bg-gray-50"
                    >
                      <td className="py-3 px-4">
                        <span className="text-sm text-blue-600">{issue.orderNumber}</span>
                      </td>
                      <td className="py-3 px-4 text-sm text-gray-900">{issue.customerName}</td>
                      <td className="py-3 px-4">
                        <Badge className={typeConfig.color}>{typeConfig.label}</Badge>
                      </td>
                      <td className="py-3 px-4">
                        <Badge className={statusConfig.color}>{statusConfig.label}</Badge>
                      </td>
                      <td className="py-3 px-4 text-sm text-gray-600 max-w-xs truncate">
                        {issue.description}
                      </td>
                      <td className="py-3 px-4 text-sm text-gray-500">
                        {formatDate(issue.createdAt)}
                      </td>
                      <td className="py-3 px-4 text-center">
                        <Button
                          variant="ghost"
                          size="sm"
                          onClick={() => setSelectedIssue(issue)}
                        >
                          <Eye className="w-4 h-4" />
                        </Button>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </Card>

      {/* Issue Detail Modal */}
      {selectedIssue && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40">
          <div className="bg-white rounded-xl shadow-xl w-full max-w-lg mx-4 p-6 space-y-4">
            <div className="flex items-center justify-between">
              <h2 className="text-lg font-bold text-gray-900">
                이슈 상세
              </h2>
              <button
                onClick={() => setSelectedIssue(null)}
                className="text-gray-400 hover:text-gray-600 text-xl leading-none"
              >
                &times;
              </button>
            </div>
            <div className="grid grid-cols-2 gap-4">
              <div>
                <p className="text-sm text-gray-500">관련 주문</p>
                <p className="font-medium text-blue-600">{selectedIssue.orderNumber}</p>
              </div>
              <div>
                <p className="text-sm text-gray-500">고객명</p>
                <p className="font-medium">{selectedIssue.customerName}</p>
              </div>
              <div>
                <p className="text-sm text-gray-500">유형</p>
                <Badge className={ISSUE_TYPE_CONFIG[selectedIssue.type].color}>
                  {ISSUE_TYPE_CONFIG[selectedIssue.type].label}
                </Badge>
              </div>
              <div>
                <p className="text-sm text-gray-500">상태</p>
                <Badge className={ISSUE_STATUS_CONFIG[selectedIssue.status].color}>
                  {ISSUE_STATUS_CONFIG[selectedIssue.status].label}
                </Badge>
              </div>
              <div className="col-span-2">
                <p className="text-sm text-gray-500">설명</p>
                <p className="font-medium">{selectedIssue.description}</p>
              </div>
              {selectedIssue.resolution && (
                <div className="col-span-2">
                  <p className="text-sm text-gray-500">해결 내용</p>
                  <p className="font-medium">{selectedIssue.resolution}</p>
                </div>
              )}
              <div>
                <p className="text-sm text-gray-500">등록일</p>
                <p className="font-medium">{formatDate(selectedIssue.createdAt)}</p>
              </div>
              {selectedIssue.resolvedAt && (
                <div>
                  <p className="text-sm text-gray-500">해결일</p>
                  <p className="font-medium">{formatDate(selectedIssue.resolvedAt)}</p>
                </div>
              )}
            </div>
            {/* Action area for unresolved issues */}
            {selectedIssue.status !== "RESOLVED" && selectedIssue.status !== "CLOSED" && (
              <div className="pt-4 border-t space-y-3">
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">처리 내용</label>
                  <textarea
                    value={resolutionText}
                    onChange={(e) => setResolutionText(e.target.value)}
                    className="w-full px-3 py-2 border border-gray-300 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
                    rows={2}
                    placeholder="처리 내용을 입력해주세요 (선택)"
                  />
                </div>
                <div className="flex gap-2">
                  <Button
                    onClick={() => handleIssueAction("approve")}
                    disabled={actionLoading}
                    className="flex-1"
                  >
                    {actionLoading ? "처리 중..." : selectedIssue.type === "RETURN_REQUEST" ? "반품 승인 (환불)" : "승인"}
                  </Button>
                  <Button
                    variant="secondary"
                    className="flex-1 text-red-600 border-red-200"
                    onClick={() => handleIssueAction("reject")}
                    disabled={actionLoading}
                  >
                    {actionLoading ? "처리 중..." : "거부"}
                  </Button>
                </div>
              </div>
            )}
            <div className="flex justify-end pt-2 border-t">
              <Button variant="secondary" onClick={() => { setSelectedIssue(null); setResolutionText(""); }}>
                닫기
              </Button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
