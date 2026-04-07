"use client";

import { useState } from "react";
import Image from "next/image";
import useSWR from "swr";
import Link from "next/link";
import {
  Search,
  Package,
  Warehouse,
  MapPin,
  Box,
  ChevronLeft,
  ChevronRight,
  BarChart3,
} from "lucide-react";

interface StockSummary {
  byWarehouse: Array<{
    warehouse: {
      id: string;
      name: string;
      code: string;
      location: string;
    };
    summary: {
      productTypes: number;
      stockRecords: number;
      totalQty: number;
      availableQty: number;
      reservedQty: number;
    };
  }>;
  total: {
    productTypes: number;
    stockRecords: number;
    totalQty: number;
    availableQty: number;
    reservedQty: number;
  };
}

interface Stock {
  id: string;
  product: {
    id: string;
    sku: string;
    barcode: string | null;
    name: string;
    images: string[];
    isNoData: boolean;
  };
  warehouse: {
    id: string;
    name: string;
    code: string;
    location: string;
  };
  location: {
    id: string;
    code: string;
  } | null;
  availableQty: number;
  reservedQty: number;
  totalQty: number;
  storageStatus: string;
  storedAt: string;
}

interface Pagination {
  page: number;
  limit: number;
  total: number;
  totalPages: number;
}

const STORAGE_STATUS_LABELS: Record<string, { label: string; color: string }> = {
  PENDING_ARRIVAL: { label: "도착 대기", color: "bg-yellow-100 text-yellow-800" },
  STORED: { label: "보관 중", color: "bg-green-100 text-green-800" },
  OUTBOUND_REQUESTED: { label: "출고 요청", color: "bg-blue-100 text-blue-800" },
  OUTBOUND_PROCESSING: { label: "출고 처리 중", color: "bg-purple-100 text-purple-800" },
  OUTBOUND_COMPLETED: { label: "출고 완료", color: "bg-gray-100 text-gray-800" },
};

const WAREHOUSE_LOCATION_LABELS: Record<string, string> = {
  WEIHAI: "웨이하이",
  GIMPO: "김포",
};

export default function InventoryPage() {
  const [search, setSearch] = useState("");
  const [searchKey, setSearchKey] = useState("");
  const [warehouseId, setWarehouseId] = useState("");
  const [page, setPage] = useState(1);

  // Summary fetch (SWR)
  const { data: summaryData } = useSWR<{ success: boolean; data: StockSummary }>("/api/stocks/summary");
  const summary = summaryData?.data ?? null;

  // Stocks fetch (SWR with dynamic key)
  const stocksApiUrl = (() => {
    const params = new URLSearchParams({
      page: page.toString(),
      limit: "20",
      hasStock: "true",
    });
    if (searchKey) params.append("search", searchKey);
    if (warehouseId) params.append("warehouseId", warehouseId);
    return `/api/stocks?${params.toString()}`;
  })();

  const { data: stocksData, isLoading: loading } = useSWR(stocksApiUrl);
  const stocks: Stock[] = stocksData?.data || [];
  const pagination: Pagination | null = stocksData?.pagination || null;

  const handleSearch = (e: React.FormEvent) => {
    e.preventDefault();
    setPage(1);
    setSearchKey(search);
  };

  return (
    <div className="p-6 max-w-7xl mx-auto">
      {/* 헤더 */}
      <div className="mb-6">
        <h1 className="text-2xl font-bold text-gray-900">재고 현황</h1>
        <p className="text-gray-600 mt-1">보관 중인 상품의 재고를 확인하세요</p>
      </div>

      {/* 요약 카드 */}
      {summary && (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4 mb-6">
          <div className="bg-white rounded-xl shadow-sm border p-4">
            <div className="flex items-center gap-3">
              <div className="p-3 bg-blue-100 rounded-lg">
                <Package className="w-6 h-6 text-blue-600" />
              </div>
              <div>
                <p className="text-sm text-gray-500">상품 종류</p>
                <p className="text-2xl font-bold">{summary.total.productTypes}</p>
              </div>
            </div>
          </div>
          <div className="bg-white rounded-xl shadow-sm border p-4">
            <div className="flex items-center gap-3">
              <div className="p-3 bg-green-100 rounded-lg">
                <Box className="w-6 h-6 text-green-600" />
              </div>
              <div>
                <p className="text-sm text-gray-500">총 재고</p>
                <p className="text-2xl font-bold">{summary.total.totalQty}</p>
              </div>
            </div>
          </div>
          <div className="bg-white rounded-xl shadow-sm border p-4">
            <div className="flex items-center gap-3">
              <div className="p-3 bg-emerald-100 rounded-lg">
                <BarChart3 className="w-6 h-6 text-emerald-600" />
              </div>
              <div>
                <p className="text-sm text-gray-500">가용 재고</p>
                <p className="text-2xl font-bold text-green-600">{summary.total.availableQty}</p>
              </div>
            </div>
          </div>
          <div className="bg-white rounded-xl shadow-sm border p-4">
            <div className="flex items-center gap-3">
              <div className="p-3 bg-orange-100 rounded-lg">
                <Box className="w-6 h-6 text-orange-600" />
              </div>
              <div>
                <p className="text-sm text-gray-500">예약 재고</p>
                <p className="text-2xl font-bold text-orange-600">{summary.total.reservedQty}</p>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* 창고별 재고 */}
      {summary && summary.byWarehouse.length > 0 && (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4 mb-6">
          {summary.byWarehouse.map((item) => (
            <div
              key={item.warehouse.id}
              onClick={() => {
                setWarehouseId(item.warehouse.id === warehouseId ? "" : item.warehouse.id);
                setPage(1);
              }}
              className={`bg-white rounded-xl shadow-sm border p-4 cursor-pointer transition-all ${
                warehouseId === item.warehouse.id ? "ring-2 ring-blue-500 border-blue-500" : "hover:border-gray-300"
              }`}
            >
              <div className="flex items-center justify-between mb-3">
                <div className="flex items-center gap-2">
                  <Warehouse className="w-5 h-5 text-gray-600" />
                  <span className="font-semibold">{item.warehouse.name}</span>
                  <span className="text-sm text-gray-500">({item.warehouse.code})</span>
                </div>
                <span className="px-2 py-0.5 bg-gray-100 text-gray-600 rounded text-xs">
                  {WAREHOUSE_LOCATION_LABELS[item.warehouse.location] || item.warehouse.location}
                </span>
              </div>
              <div className="grid grid-cols-4 gap-2 text-center">
                <div>
                  <p className="text-xs text-gray-500">상품</p>
                  <p className="font-medium">{item.summary.productTypes}</p>
                </div>
                <div>
                  <p className="text-xs text-gray-500">총</p>
                  <p className="font-medium">{item.summary.totalQty}</p>
                </div>
                <div>
                  <p className="text-xs text-gray-500">가용</p>
                  <p className="font-medium text-green-600">{item.summary.availableQty}</p>
                </div>
                <div>
                  <p className="text-xs text-gray-500">예약</p>
                  <p className="font-medium text-orange-600">{item.summary.reservedQty}</p>
                </div>
              </div>
            </div>
          ))}
        </div>
      )}

      {/* 검색 */}
      <div className="bg-white rounded-xl shadow-sm border p-4 mb-6">
        <form onSubmit={handleSearch} className="flex gap-4">
          <div className="relative flex-1">
            <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 text-gray-400 w-5 h-5" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="상품명, SKU, 바코드로 검색"
              className="w-full pl-10 pr-4 py-2 border rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-blue-500"
            />
          </div>
          <button
            type="submit"
            className="px-6 py-2 bg-gray-800 text-white rounded-lg hover:bg-gray-900 transition-colors"
          >
            검색
          </button>
        </form>
        {warehouseId && (
          <div className="mt-3 flex items-center gap-2">
            <span className="text-sm text-gray-500">필터:</span>
            <span className="inline-flex items-center gap-1 px-2 py-1 bg-blue-100 text-blue-800 rounded text-sm">
              {summary?.byWarehouse.find((w) => w.warehouse.id === warehouseId)?.warehouse.name}
              <button
                onClick={() => {
                  setWarehouseId("");
                  setPage(1);
                }}
                className="ml-1 hover:text-blue-600"
              >
                ×
              </button>
            </span>
          </div>
        )}
      </div>

      {/* 재고 목록 */}
      {loading ? (
        <div className="flex justify-center items-center py-20">
          <div className="animate-spin rounded-full h-10 w-10 border-b-2 border-blue-600"></div>
        </div>
      ) : stocks.length === 0 ? (
        <div className="bg-white rounded-xl shadow-sm border p-12 text-center">
          <Box className="w-16 h-16 text-gray-300 mx-auto mb-4" />
          <h3 className="text-lg font-medium text-gray-900 mb-2">보관 중인 재고가 없습니다</h3>
          <p className="text-gray-500">
            구매대행 또는 직접 입고를 통해 재고를 추가하세요
          </p>
        </div>
      ) : (
        <>
          <div className="bg-white rounded-xl shadow-sm border overflow-hidden">
            <table className="w-full">
              <thead className="bg-gray-50 border-b">
                <tr>
                  <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase">상품</th>
                  <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase">창고</th>
                  <th className="px-6 py-3 text-center text-xs font-medium text-gray-500 uppercase">가용</th>
                  <th className="px-6 py-3 text-center text-xs font-medium text-gray-500 uppercase">예약</th>
                  <th className="px-6 py-3 text-center text-xs font-medium text-gray-500 uppercase">총</th>
                  <th className="px-6 py-3 text-center text-xs font-medium text-gray-500 uppercase">상태</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-200">
                {stocks.map((stock) => (
                  <tr key={stock.id} className="hover:bg-gray-50">
                    <td className="px-6 py-4">
                      <div className="flex items-center gap-3">
                        <div className="w-10 h-10 bg-gray-100 rounded-lg flex items-center justify-center overflow-hidden">
                          {stock.product.images && stock.product.images[0] ? (
                            <Image
                              src={stock.product.images[0]}
                              alt={stock.product.name}
                              width={40}
                              height={40}
                              className="w-full h-full object-cover"
                            />
                          ) : (
                            <Package className="w-5 h-5 text-gray-400" />
                          )}
                        </div>
                        <div>
                          <Link
                            href={`/products/${stock.product.id}`}
                            className="font-medium text-gray-900 hover:text-blue-600"
                          >
                            {stock.product.name}
                          </Link>
                          <p className="text-sm text-gray-500 font-mono">{stock.product.sku}</p>
                        </div>
                      </div>
                    </td>
                    <td className="px-6 py-4">
                      <div className="flex items-center gap-2">
                        <Warehouse className="w-4 h-4 text-gray-400" />
                        <div>
                          <p className="font-medium text-gray-900">{stock.warehouse.name}</p>
                          {stock.location && (
                            <p className="text-sm text-gray-500 flex items-center gap-1">
                              <MapPin className="w-3 h-3" />
                              {stock.location.code}
                            </p>
                          )}
                        </div>
                      </div>
                    </td>
                    <td className="px-6 py-4 text-center">
                      <span className="text-lg font-semibold text-green-600">{stock.availableQty}</span>
                    </td>
                    <td className="px-6 py-4 text-center">
                      <span className="text-lg font-semibold text-orange-600">{stock.reservedQty}</span>
                    </td>
                    <td className="px-6 py-4 text-center">
                      <span className="text-lg font-bold">{stock.totalQty}</span>
                    </td>
                    <td className="px-6 py-4 text-center">
                      <span
                        className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium ${
                          STORAGE_STATUS_LABELS[stock.storageStatus]?.color || "bg-gray-100 text-gray-800"
                        }`}
                      >
                        {STORAGE_STATUS_LABELS[stock.storageStatus]?.label || stock.storageStatus}
                      </span>
                    </td>
                  </tr>
                ))}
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
