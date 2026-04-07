"use client";

import { useState, useEffect, useCallback } from "react";
import Image from "next/image";
import Link from "next/link";
import {
  Search,
  Package,
  Warehouse,
  MapPin,
  Box,
  ChevronLeft,
  ChevronRight,
  ArrowDownToLine,
  Settings2,
  History,
} from "lucide-react";
import { Modal, ModalBody, ModalFooter, Button } from "@/components/ui";
import { useToast } from "@/components/ui/Toast";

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
  user: {
    id: string;
    name: string | null;
    email: string;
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

interface WarehouseItem {
  id: string;
  name: string;
  code: string;
  location: string;
}

interface StorageLocationItem {
  id: string;
  code: string;
  zone: string;
  aisle: string;
  rack: string;
  level: string;
  warehouse: { id: string; name: string; code: string };
}

const STORAGE_STATUS_LABELS: Record<string, { label: string; color: string }> = {
  PENDING_ARRIVAL: { label: "도착 대기", color: "bg-yellow-100 text-yellow-800" },
  STORED: { label: "보관 중", color: "bg-green-100 text-green-800" },
  OUTBOUND_REQUESTED: { label: "출고 요청", color: "bg-blue-100 text-blue-800" },
  OUTBOUND_PROCESSING: { label: "출고 처리 중", color: "bg-purple-100 text-purple-800" },
  OUTBOUND_COMPLETED: { label: "출고 완료", color: "bg-gray-100 text-gray-800" },
};

export default function WarehouseInventoryPage() {
  const { addToast } = useToast();
  const [stocks, setStocks] = useState<Stock[]>([]);
  const [pagination, setPagination] = useState<Pagination | null>(null);
  const [warehouses, setWarehouses] = useState<WarehouseItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState("");
  const [warehouseId, setWarehouseId] = useState("");
  const [storageStatus, setStorageStatus] = useState("");
  const [page, setPage] = useState(1);

  // Location modal state
  const [locationModalOpen, setLocationModalOpen] = useState(false);
  const [selectedStock, setSelectedStock] = useState<Stock | null>(null);
  const [locations, setLocations] = useState<StorageLocationItem[]>([]);
  const [selectedLocationId, setSelectedLocationId] = useState("");
  const [locationLoading, setLocationLoading] = useState(false);
  const [locationSaving, setLocationSaving] = useState(false);

  const fetchWarehouses = async () => {
    try {
      const res = await fetch("/api/warehouses");
      const data = await res.json();
      if (data.success) {
        setWarehouses(data.data);
      }
    } catch (error) {
      console.error("Failed to fetch warehouses:", error);
    }
  };

  const fetchStocks = useCallback(async () => {
    setLoading(true);
    try {
      const params = new URLSearchParams({
        page: page.toString(),
        limit: "20",
      });
      if (search) params.append("search", search);
      if (warehouseId) params.append("warehouseId", warehouseId);
      if (storageStatus) params.append("storageStatus", storageStatus);

      const res = await fetch(`/api/stocks?${params.toString()}`);
      const data = await res.json();

      if (data.success) {
        setStocks(data.data);
        setPagination(data.pagination);
      }
    } catch (error) {
      console.error("Failed to fetch stocks:", error);
    } finally {
      setLoading(false);
    }
  }, [page, warehouseId, storageStatus, search]);

  const fetchLocations = async (whId: string) => {
    setLocationLoading(true);
    try {
      const res = await fetch(`/api/storage-locations?warehouseId=${whId}&isActive=true&limit=200`);
      const data = await res.json();
      if (data.success) {
        setLocations(data.data);
      }
    } catch (error) {
      console.error("Failed to fetch locations:", error);
    } finally {
      setLocationLoading(false);
    }
  };

  const openLocationModal = (stock: Stock) => {
    setSelectedStock(stock);
    setSelectedLocationId(stock.location?.id || "");
    setLocationModalOpen(true);
    fetchLocations(stock.warehouse.id);
  };

  const handleLocationSave = async () => {
    if (!selectedStock || !selectedLocationId) return;
    setLocationSaving(true);
    try {
      const res = await fetch(`/api/stocks/${selectedStock.id}/location`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ locationId: selectedLocationId }),
      });
      const data = await res.json();
      if (res.ok && data.success) {
        setLocationModalOpen(false);
        setSelectedStock(null);
        fetchStocks();
      } else {
        addToast(data.error || "위치 설정에 실패했습니다", "error");
      }
    } catch (error) {
      console.error("Failed to set location:", error);
      addToast("위치 설정에 실패했습니다", "error");
    } finally {
      setLocationSaving(false);
    }
  };

  useEffect(() => {
    fetchWarehouses();
  }, []);

  useEffect(() => {
    fetchStocks();
  }, [fetchStocks]);

  const handleSearch = (e: React.FormEvent) => {
    e.preventDefault();
    setPage(1);
    fetchStocks();
  };

  return (
    <div className="p-6 max-w-7xl mx-auto">
      {/* 헤더 */}
      <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-3 mb-6">
        <div>
          <h1 className="text-2xl font-bold text-gray-900">재고 관리</h1>
          <p className="text-gray-600 mt-1">창고 재고를 관리하세요</p>
        </div>
        <div className="flex gap-2">
          <Link
            href="/warehouse/inventory/inbound"
            className="flex items-center gap-2 px-4 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700 transition-colors"
          >
            <ArrowDownToLine className="w-5 h-5" />
            재고 입고
          </Link>
          <Link
            href="/warehouse/inventory/transactions"
            className="flex items-center gap-2 px-4 py-2 border border-gray-300 text-gray-700 rounded-lg hover:bg-gray-50 transition-colors"
          >
            <History className="w-5 h-5" />
            변동 이력
          </Link>
        </div>
      </div>

      {/* 필터 & 검색 */}
      <div className="bg-white rounded-xl shadow-sm border p-4 mb-6">
        <form onSubmit={handleSearch} className="flex flex-col sm:flex-row gap-4">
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
          <select
            value={warehouseId}
            onChange={(e) => {
              setWarehouseId(e.target.value);
              setPage(1);
            }}
            className="px-4 py-2 border rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-blue-500"
          >
            <option value="">전체 창고</option>
            {warehouses.map((wh) => (
              <option key={wh.id} value={wh.id}>
                {wh.name} ({wh.code})
              </option>
            ))}
          </select>
          <select
            value={storageStatus}
            onChange={(e) => {
              setStorageStatus(e.target.value);
              setPage(1);
            }}
            className="px-4 py-2 border rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-blue-500"
          >
            <option value="">전체 상태</option>
            {Object.entries(STORAGE_STATUS_LABELS).map(([value, { label }]) => (
              <option key={value} value={value}>
                {label}
              </option>
            ))}
          </select>
          <button
            type="submit"
            className="px-6 py-2 bg-gray-800 text-white rounded-lg hover:bg-gray-900 transition-colors"
          >
            검색
          </button>
        </form>
      </div>

      {/* 재고 목록 */}
      {loading ? (
        <div className="flex justify-center items-center py-20">
          <div className="animate-spin rounded-full h-10 w-10 border-b-2 border-blue-600"></div>
        </div>
      ) : stocks.length === 0 ? (
        <div className="bg-white rounded-xl shadow-sm border p-12 text-center">
          <Box className="w-16 h-16 text-gray-300 mx-auto mb-4" />
          <h3 className="text-lg font-medium text-gray-900 mb-2">재고가 없습니다</h3>
          <p className="text-gray-500 mb-6">재고 입고를 통해 상품을 추가하세요</p>
          <Link
            href="/warehouse/inventory/inbound"
            className="inline-flex items-center gap-2 px-4 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700 transition-colors"
          >
            <ArrowDownToLine className="w-5 h-5" />
            재고 입고
          </Link>
        </div>
      ) : (
        <>
          <div className="bg-white rounded-xl shadow-sm border overflow-x-auto">
            <table className="w-full min-w-[700px]">
              <thead className="bg-gray-50 border-b">
                <tr>
                  <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase">상품</th>
                  <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase">소유자</th>
                  <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase">창고/위치</th>
                  <th className="px-6 py-3 text-center text-xs font-medium text-gray-500 uppercase">가용</th>
                  <th className="px-6 py-3 text-center text-xs font-medium text-gray-500 uppercase">예약</th>
                  <th className="px-6 py-3 text-center text-xs font-medium text-gray-500 uppercase">총</th>
                  <th className="px-6 py-3 text-center text-xs font-medium text-gray-500 uppercase">상태</th>
                  <th className="px-6 py-3 text-right text-xs font-medium text-gray-500 uppercase">관리</th>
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
                          <p className="font-medium text-gray-900">{stock.product.name}</p>
                          <p className="text-sm text-gray-500 font-mono">{stock.product.sku}</p>
                          {stock.product.isNoData && (
                            <span className="text-xs px-1.5 py-0.5 bg-yellow-100 text-yellow-700 rounded">
                              노데이터
                            </span>
                          )}
                        </div>
                      </div>
                    </td>
                    <td className="px-6 py-4">
                      {stock.user ? (
                        <div>
                          <p className="text-sm font-medium">{stock.user.name || "이름 없음"}</p>
                          <p className="text-xs text-gray-500">{stock.user.email}</p>
                        </div>
                      ) : (
                        <span className="text-sm text-gray-500">회사 재고</span>
                      )}
                    </td>
                    <td className="px-6 py-4">
                      <div className="flex items-center gap-2">
                        <Warehouse className="w-4 h-4 text-gray-400" />
                        <div>
                          <p className="font-medium text-gray-900">{stock.warehouse.name}</p>
                          {stock.location ? (
                            <div className="text-sm text-gray-500">
                              <p className="flex items-center gap-1 font-mono font-medium text-gray-700">
                                <MapPin className="w-3 h-3 text-blue-500" />
                                {stock.location.code}
                              </p>
                              {stock.location.code.split("-").length >= 4 && (
                                <p className="text-xs text-gray-400 mt-0.5">
                                  구역 {stock.location.code.split("-")[0]} · 랙{" "}
                                  {stock.location.code.split("-")[2]}-
                                  {stock.location.code.split("-")[3]}
                                </p>
                              )}
                            </div>
                          ) : (
                            <p className="text-sm text-red-500 flex items-center gap-1">
                              <MapPin className="w-3 h-3" />
                              위치 미지정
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
                    <td className="px-6 py-4 text-right">
                      <div className="flex items-center justify-end gap-1">
                        <button
                          onClick={() => openLocationModal(stock)}
                          className="inline-flex items-center gap-1 px-3 py-1.5 text-sm text-green-600 hover:bg-green-50 rounded-lg"
                          title="위치 설정"
                        >
                          <MapPin className="w-4 h-4" />
                          위치
                        </button>
                        <Link
                          href={`/warehouse/inventory/adjust/${stock.id}`}
                          className="inline-flex items-center gap-1 px-3 py-1.5 text-sm text-blue-600 hover:bg-blue-50 rounded-lg"
                        >
                          <Settings2 className="w-4 h-4" />
                          조정
                        </Link>
                      </div>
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

      {/* 위치 설정 모달 */}
      <Modal
        isOpen={locationModalOpen}
        onClose={() => {
          setLocationModalOpen(false);
          setSelectedStock(null);
        }}
        title="위치 설정"
        size="md"
      >
        <ModalBody>
          {selectedStock && (
            <div className="space-y-4">
              <div className="bg-gray-50 rounded-lg p-3">
                <p className="text-sm text-gray-500">상품</p>
                <p className="font-medium">{selectedStock.product.name}</p>
                <p className="text-sm text-gray-500 font-mono">{selectedStock.product.sku}</p>
              </div>
              <div className="bg-gray-50 rounded-lg p-3">
                <p className="text-sm text-gray-500">창고</p>
                <p className="font-medium">{selectedStock.warehouse.name} ({selectedStock.warehouse.code})</p>
              </div>
              <div className="bg-gray-50 rounded-lg p-3">
                <p className="text-sm text-gray-500">현재 위치</p>
                <p className="font-medium">
                  {selectedStock.location ? selectedStock.location.code : "미지정"}
                </p>
              </div>
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-2">
                  새 위치 선택
                </label>
                {locationLoading ? (
                  <div className="flex items-center gap-2 text-sm text-gray-500 py-2">
                    <div className="animate-spin rounded-full h-4 w-4 border-b-2 border-blue-600"></div>
                    위치 목록 불러오는 중...
                  </div>
                ) : locations.length === 0 ? (
                  <p className="text-sm text-gray-500 py-2">
                    이 창고에 등록된 위치가 없습니다. 보관 위치를 먼저 추가해주세요.
                  </p>
                ) : (
                  <select
                    value={selectedLocationId}
                    onChange={(e) => setSelectedLocationId(e.target.value)}
                    className="w-full px-4 py-2 border rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-blue-500"
                  >
                    <option value="">위치를 선택하세요</option>
                    {locations.map((loc) => (
                      <option key={loc.id} value={loc.id}>
                        {loc.code} (구역 {loc.zone} · 통로 {loc.aisle} · 랙 {loc.rack}-{loc.level})
                      </option>
                    ))}
                  </select>
                )}
              </div>
            </div>
          )}
        </ModalBody>
        <ModalFooter>
          <Button
            variant="ghost"
            onClick={() => {
              setLocationModalOpen(false);
              setSelectedStock(null);
            }}
          >
            취소
          </Button>
          <Button
            onClick={handleLocationSave}
            disabled={!selectedLocationId || locationSaving}
          >
            {locationSaving ? "저장 중..." : "위치 저장"}
          </Button>
        </ModalFooter>
      </Modal>
    </div>
  );
}
