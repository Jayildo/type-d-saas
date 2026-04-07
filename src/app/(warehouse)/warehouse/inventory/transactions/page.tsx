"use client";

import { useState, useEffect } from "react";
import Link from "next/link";
import {
  ArrowLeft,
  ArrowDownToLine,
  ArrowUpFromLine,
  Plus,
  Minus,
  AlertTriangle,
  ArrowLeftRight,
  ChevronLeft,
  ChevronRight,
} from "lucide-react";

interface Transaction {
  id: string;
  stock: {
    id: string;
    product: {
      id: string;
      sku: string;
      name: string;
    };
    warehouse: {
      id: string;
      name: string;
      code: string;
    };
    location: {
      id: string;
      code: string;
    } | null;
  };
  type: string;
  quantity: number;
  beforeAvailable: number;
  afterAvailable: number;
  beforeReserved: number;
  afterReserved: number;
  referenceType: string | null;
  referenceId: string | null;
  note: string | null;
  createdBy: {
    id: string;
    name: string | null;
  } | null;
  createdAt: string;
}

interface Pagination {
  page: number;
  limit: number;
  total: number;
  totalPages: number;
}

const TRANSACTION_TYPE_CONFIG: Record<string, { label: string; icon: typeof ArrowDownToLine; color: string }> = {
  INBOUND: { label: "입고", icon: ArrowDownToLine, color: "text-green-600 bg-green-100" },
  OUTBOUND: { label: "출고", icon: ArrowUpFromLine, color: "text-red-600 bg-red-100" },
  ADJUSTMENT_PLUS: { label: "조정(+)", icon: Plus, color: "text-blue-600 bg-blue-100" },
  ADJUSTMENT_MINUS: { label: "조정(-)", icon: Minus, color: "text-orange-600 bg-orange-100" },
  TRANSFER: { label: "이동", icon: ArrowLeftRight, color: "text-purple-600 bg-purple-100" },
  DAMAGED: { label: "파손/폐기", icon: AlertTriangle, color: "text-gray-600 bg-gray-100" },
};

export default function StockTransactionsPage() {
  const [transactions, setTransactions] = useState<Transaction[]>([]);
  const [pagination, setPagination] = useState<Pagination | null>(null);
  const [loading, setLoading] = useState(true);
  const [type, setType] = useState("");
  const [page, setPage] = useState(1);

  useEffect(() => {
    const fetchTransactions = async () => {
      setLoading(true);
      try {
        const params = new URLSearchParams({
          page: page.toString(),
          limit: "30",
        });
        if (type) params.append("type", type);

        const res = await fetch(`/api/stocks/transactions?${params.toString()}`);
        const data = await res.json();

        if (data.success) {
          setTransactions(data.data);
          setPagination(data.pagination);
        }
      } catch (error) {
        console.error("Failed to fetch transactions:", error);
      } finally {
        setLoading(false);
      }
    };

    fetchTransactions();
  }, [page, type]);

  const formatDateTime = (dateStr: string) => {
    const date = new Date(dateStr);
    return date.toLocaleString("ko-KR", {
      year: "numeric",
      month: "2-digit",
      day: "2-digit",
      hour: "2-digit",
      minute: "2-digit",
    });
  };

  return (
    <div className="p-6 max-w-7xl mx-auto">
      {/* 헤더 */}
      <div className="flex items-center gap-4 mb-6">
        <Link href="/warehouse/inventory" className="p-2 hover:bg-gray-100 rounded-lg">
          <ArrowLeft className="w-5 h-5" />
        </Link>
        <div>
          <h1 className="text-2xl font-bold text-gray-900">재고 변동 이력</h1>
          <p className="text-gray-600 mt-1">입출고 및 조정 이력을 확인하세요</p>
        </div>
      </div>

      {/* 필터 */}
      <div className="bg-white rounded-xl shadow-sm border p-4 mb-6">
        <div className="flex flex-wrap gap-4">
          <select
            value={type}
            onChange={(e) => {
              setType(e.target.value);
              setPage(1);
            }}
            className="px-4 py-2 border rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-blue-500"
          >
            <option value="">전체 유형</option>
            {Object.entries(TRANSACTION_TYPE_CONFIG).map(([value, { label }]) => (
              <option key={value} value={value}>
                {label}
              </option>
            ))}
          </select>
        </div>
      </div>

      {/* 이력 목록 */}
      {loading ? (
        <div className="flex justify-center items-center py-20">
          <div className="animate-spin rounded-full h-10 w-10 border-b-2 border-blue-600"></div>
        </div>
      ) : transactions.length === 0 ? (
        <div className="bg-white rounded-xl shadow-sm border p-12 text-center">
          <p className="text-gray-500">변동 이력이 없습니다.</p>
        </div>
      ) : (
        <>
          <div className="bg-white rounded-xl shadow-sm border overflow-hidden">
            <table className="w-full">
              <thead className="bg-gray-50 border-b">
                <tr>
                  <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase">일시</th>
                  <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase">유형</th>
                  <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase">상품</th>
                  <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase">창고</th>
                  <th className="px-6 py-3 text-center text-xs font-medium text-gray-500 uppercase">수량</th>
                  <th className="px-6 py-3 text-center text-xs font-medium text-gray-500 uppercase">
                    변동 (가용)
                  </th>
                  <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase">비고</th>
                  <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase">처리자</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-200">
                {transactions.map((tx) => {
                  const config = TRANSACTION_TYPE_CONFIG[tx.type] || {
                    label: tx.type,
                    icon: ArrowDownToLine,
                    color: "text-gray-600 bg-gray-100",
                  };
                  const Icon = config.icon;
                  return (
                    <tr key={tx.id} className="hover:bg-gray-50">
                      <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-500">
                        {formatDateTime(tx.createdAt)}
                      </td>
                      <td className="px-6 py-4">
                        <span
                          className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-xs font-medium ${config.color}`}
                        >
                          <Icon className="w-3 h-3" />
                          {config.label}
                        </span>
                      </td>
                      <td className="px-6 py-4">
                        <div>
                          <p className="font-medium text-gray-900">{tx.stock.product.name}</p>
                          <p className="text-xs text-gray-500 font-mono">{tx.stock.product.sku}</p>
                        </div>
                      </td>
                      <td className="px-6 py-4">
                        <div>
                          <p className="text-sm">{tx.stock.warehouse.name}</p>
                          {tx.stock.location && (
                            <p className="text-xs text-gray-500">{tx.stock.location.code}</p>
                          )}
                        </div>
                      </td>
                      <td className="px-6 py-4 text-center">
                        <span
                          className={`font-bold ${
                            tx.quantity > 0 ? "text-green-600" : "text-red-600"
                          }`}
                        >
                          {tx.quantity > 0 ? `+${tx.quantity}` : tx.quantity}
                        </span>
                      </td>
                      <td className="px-6 py-4 text-center">
                        <span className="text-sm text-gray-600">
                          {tx.beforeAvailable} → {tx.afterAvailable}
                        </span>
                      </td>
                      <td className="px-6 py-4">
                        <p className="text-sm text-gray-600 max-w-xs truncate">
                          {tx.note || "-"}
                        </p>
                        {tx.referenceType && tx.referenceId && (
                          <p className="text-xs text-gray-400">
                            {tx.referenceType}: {tx.referenceId.slice(0, 8)}...
                          </p>
                        )}
                      </td>
                      <td className="px-6 py-4 text-sm text-gray-600">
                        {tx.createdBy?.name || "-"}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>

          {/* 페이지네이션 */}
          {pagination && pagination.totalPages > 1 && (
            <div className="flex justify-center items-center gap-2 mt-6">
              <button
                onClick={() => setPage(page - 1)}
                disabled={page === 1}
                className="p-2 rounded-lg hover:bg-gray-100 disabled:opacity-50 disabled:cursor-not-allowed"
              >
                <ChevronLeft className="w-5 h-5" />
              </button>
              <span className="text-sm text-gray-600">
                {page} / {pagination.totalPages}
              </span>
              <button
                onClick={() => setPage(page + 1)}
                disabled={page === pagination.totalPages}
                className="p-2 rounded-lg hover:bg-gray-100 disabled:opacity-50 disabled:cursor-not-allowed"
              >
                <ChevronRight className="w-5 h-5" />
              </button>
            </div>
          )}
        </>
      )}
    </div>
  );
}
