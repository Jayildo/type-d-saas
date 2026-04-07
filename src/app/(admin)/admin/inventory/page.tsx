"use client";

import { useState, useEffect, useCallback } from "react";
import {
  Search,
  Package,
  ChevronLeft,
  ChevronRight,
  Loader2,
  AlertTriangle,
  Warehouse,
} from "lucide-react";
import { Button, Card, CardBody } from "@/components/ui";
import { STORAGE_STATUS_LABELS, StorageStatus, STORAGE_STATUS_COLORS } from "@/types";

interface StockItem {
  id: string;
  productName: string;
  sku: string;
  category: string;
  totalQty: number;
  availableQty: number;
  reservedQty: number;
  warehouseId: string;
  warehouseName: string;
  warehouseCity: string;
  userId: string | null;
  userName: string;
  userEmail: string;
  storageStatus: StorageStatus;
  updatedAt: string;
}

interface WarehouseOption {
  id: string;
  name: string;
  city: string;
}

export default function AdminInventoryPage() {
  const [stocks, setStocks] = useState<StockItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [warehouses, setWarehouses] = useState<WarehouseOption[]>([]);
  const [warehouseFilter, setWarehouseFilter] = useState("");
  const [userSearch, setUserSearch] = useState("");
  const [lowStockOnly, setLowStockOnly] = useState(false);
  const [currentPage, setCurrentPage] = useState(1);
  const [totalItems, setTotalItems] = useState(0);
  const [totalPages, setTotalPages] = useState(1);
  const limit = 20;

  // Fetch warehouses for dropdown
  useEffect(() => {
    fetch("/api/warehouses")
      .then((res) => res.json())
      .then((json) => {
        if (json.success && json.data) {
          setWarehouses(json.data.map((w: { id: string; name: string; city: string }) => ({
            id: w.id,
            name: w.name,
            city: w.city,
          })));
        }
      })
      .catch((err) => console.error("Fetch warehouses error:", err));
  }, []);

  const fetchStocks = useCallback(async () => {
    setLoading(true);
    try {
      const params = new URLSearchParams({
        page: currentPage.toString(),
        limit: limit.toString(),
      });
      if (warehouseFilter) params.set("warehouseId", warehouseFilter);
      if (lowStockOnly) params.set("lowStock", "true");

      const res = await fetch(`/api/admin/inventory?${params.toString()}`);
      const json = await res.json();

      if (json.success) {
        let data = json.data as StockItem[];
        // Client-side user search filter (API doesn't support text search for user)
        if (userSearch.trim()) {
          const q = userSearch.trim().toLowerCase();
          data = data.filter(
            (s: StockItem) =>
              s.userName.toLowerCase().includes(q) ||
              s.userEmail.toLowerCase().includes(q)
          );
        }
        setStocks(data);
        setTotalItems(json.pagination.total);
        setTotalPages(json.pagination.totalPages);
      }
    } catch (error) {
      console.error("Failed to fetch inventory:", error);
    } finally {
      setLoading(false);
    }
  }, [currentPage, warehouseFilter, lowStockOnly, userSearch]);

  useEffect(() => {
    fetchStocks();
  }, [fetchStocks]);

  useEffect(() => {
    setCurrentPage(1);
  }, [warehouseFilter, lowStockOnly, userSearch]);

  return (
    <div className="space-y-6">
      {/* 헤더 */}
      <div>
        <h1 className="text-2xl font-bold text-gray-900 dark:text-white">재고 관리</h1>
        <p className="text-gray-600 dark:text-gray-400 mt-1">
          전체 {totalItems}개 재고 항목
        </p>
      </div>

      {/* 필터 */}
      <Card>
        <CardBody>
          <div className="flex flex-col md:flex-row gap-4">
            {/* 창고 필터 */}
            <select
              value={warehouseFilter}
              onChange={(e) => setWarehouseFilter(e.target.value)}
              className="px-3 py-2 border border-gray-300 dark:border-gray-600 dark:bg-gray-700 dark:text-white rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
            >
              <option value="">전체 창고</option>
              {warehouses.map((w) => (
                <option key={w.id} value={w.id}>
                  {w.name} ({w.city})
                </option>
              ))}
            </select>

            {/* 사용자 검색 */}
            <div className="flex-1 relative">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-400" />
              <input
                type="text"
                placeholder="사용자명, 이메일 검색"
                value={userSearch}
                onChange={(e) => setUserSearch(e.target.value)}
                className="w-full pl-10 pr-4 py-2 border border-gray-300 dark:border-gray-600 dark:bg-gray-700 dark:text-white rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
              />
            </div>

            {/* 부족 재고 토글 */}
            <label className="flex items-center gap-2 cursor-pointer px-3 py-2 border border-gray-300 dark:border-gray-600 rounded-lg text-sm">
              <input
                type="checkbox"
                checked={lowStockOnly}
                onChange={(e) => setLowStockOnly(e.target.checked)}
                className="rounded border-gray-300 text-blue-600 focus:ring-blue-500"
              />
              <AlertTriangle className="w-4 h-4 text-yellow-500" />
              <span className="text-gray-700 dark:text-gray-300">부족 재고만</span>
            </label>
          </div>
        </CardBody>
      </Card>

      {/* 재고 테이블 */}
      <Card>
        <div className="overflow-x-auto">
          <table className="w-full min-w-[900px]">
            <thead>
              <tr className="border-b border-gray-200 dark:border-gray-700 bg-gray-50 dark:bg-gray-700">
                <th className="text-left py-3 px-4 text-sm font-medium text-gray-500 dark:text-gray-400">
                  상품명
                </th>
                <th className="text-left py-3 px-4 text-sm font-medium text-gray-500 dark:text-gray-400">
                  SKU
                </th>
                <th className="text-right py-3 px-4 text-sm font-medium text-gray-500 dark:text-gray-400">
                  총 수량
                </th>
                <th className="text-right py-3 px-4 text-sm font-medium text-gray-500 dark:text-gray-400">
                  가용
                </th>
                <th className="text-right py-3 px-4 text-sm font-medium text-gray-500 dark:text-gray-400">
                  예약
                </th>
                <th className="text-left py-3 px-4 text-sm font-medium text-gray-500 dark:text-gray-400">
                  창고
                </th>
                <th className="text-left py-3 px-4 text-sm font-medium text-gray-500 dark:text-gray-400">
                  사용자
                </th>
                <th className="text-left py-3 px-4 text-sm font-medium text-gray-500 dark:text-gray-400">
                  상태
                </th>
              </tr>
            </thead>
            <tbody>
              {loading ? (
                <tr>
                  <td colSpan={8} className="py-12 text-center">
                    <Loader2 className="w-6 h-6 animate-spin mx-auto text-gray-400" />
                    <p className="text-sm text-gray-500 dark:text-gray-400 mt-2">로딩 중...</p>
                  </td>
                </tr>
              ) : stocks.length === 0 ? (
                <tr>
                  <td colSpan={8} className="py-12 text-center">
                    <Package className="w-10 h-10 text-gray-300 dark:text-gray-600 mx-auto mb-2" />
                    <p className="text-gray-500 dark:text-gray-400">재고 항목이 없습니다.</p>
                  </td>
                </tr>
              ) : (
                stocks.map((stock) => (
                  <tr
                    key={stock.id}
                    className="border-b border-gray-100 dark:border-gray-800 hover:bg-gray-50 dark:hover:bg-gray-700"
                  >
                    <td className="py-3 px-4">
                      <p className="text-sm font-medium text-gray-900 dark:text-white">
                        {stock.productName}
                      </p>
                      <p className="text-xs text-gray-500 dark:text-gray-400">{stock.category}</p>
                    </td>
                    <td className="py-3 px-4 text-sm text-gray-600 dark:text-gray-400 font-mono">
                      {stock.sku}
                    </td>
                    <td className="py-3 px-4 text-sm text-gray-900 dark:text-white text-right font-medium">
                      {stock.totalQty}
                    </td>
                    <td className="py-3 px-4 text-right">
                      <span
                        className={`text-sm font-medium ${
                          stock.availableQty < 10
                            ? "text-red-600 dark:text-red-400"
                            : "text-green-600 dark:text-green-400"
                        }`}
                      >
                        {stock.availableQty}
                      </span>
                    </td>
                    <td className="py-3 px-4 text-sm text-gray-600 dark:text-gray-400 text-right">
                      {stock.reservedQty}
                    </td>
                    <td className="py-3 px-4">
                      <div className="flex items-center gap-1">
                        <Warehouse className="w-3 h-3 text-gray-400" />
                        <span className="text-sm text-gray-900 dark:text-white">{stock.warehouseName}</span>
                      </div>
                      <p className="text-xs text-gray-500 dark:text-gray-400">{stock.warehouseCity}</p>
                    </td>
                    <td className="py-3 px-4">
                      <p className="text-sm text-gray-900 dark:text-white">{stock.userName}</p>
                      <p className="text-xs text-gray-500 dark:text-gray-400">{stock.userEmail}</p>
                    </td>
                    <td className="py-3 px-4">
                      <span
                        className={`inline-flex items-center px-2 py-0.5 rounded-full text-xs font-medium ${
                          STORAGE_STATUS_COLORS[stock.storageStatus] || "bg-gray-100 text-gray-800"
                        }`}
                      >
                        {STORAGE_STATUS_LABELS[stock.storageStatus] || stock.storageStatus}
                      </span>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>

        {/* 페이지네이션 */}
        {totalPages > 1 && (
          <div className="flex items-center justify-between px-4 py-3 border-t border-gray-200 dark:border-gray-700">
            <p className="text-sm text-gray-500 dark:text-gray-400">
              {(currentPage - 1) * limit + 1}-
              {Math.min(currentPage * limit, totalItems)} /{" "}
              {totalItems}개
            </p>
            <div className="flex items-center gap-2">
              <Button
                variant="secondary"
                size="sm"
                disabled={currentPage === 1}
                onClick={() => setCurrentPage((p) => p - 1)}
              >
                <ChevronLeft className="w-4 h-4" />
              </Button>
              <span className="text-sm text-gray-600 dark:text-gray-400">
                {currentPage} / {totalPages}
              </span>
              <Button
                variant="secondary"
                size="sm"
                disabled={currentPage === totalPages}
                onClick={() => setCurrentPage((p) => p + 1)}
              >
                <ChevronRight className="w-4 h-4" />
              </Button>
            </div>
          </div>
        )}
      </Card>
    </div>
  );
}
