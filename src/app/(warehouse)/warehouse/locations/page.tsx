"use client";

import useSWR from "swr";
import { useState, useMemo } from "react";
import {
  MapPin,
  Plus,
  Package,
  Activity,
  BarChart3,
  Loader2,
  AlertCircle,
} from "lucide-react";
import { Button, Modal, ModalBody, ModalFooter } from "@/components/ui";
import { fetcher } from "@/lib/fetcher";

interface StorageLocation {
  id: string;
  warehouse: { id: string; name: string; code: string; location: string };
  zone: string;
  aisle: string;
  rack: string;
  level: string;
  code: string;
  maxCBM: number | null;
  currentCBM: number | null;
  isActive: boolean;
  stockCount: number;
}

interface WarehouseItem {
  id: string;
  name: string;
  code: string;
  location: string;
  isActive?: boolean;
}

interface LocationsResponse {
  success: boolean;
  data: StorageLocation[];
  pagination: { page: number; limit: number; total: number; totalPages: number };
}

interface WarehousesResponse {
  success: boolean;
  data: WarehouseItem[];
}

export default function WarehouseLocationsPage() {
  const [showAddModal, setShowAddModal] = useState(false);
  const [selectedWarehouse, setSelectedWarehouse] = useState("");
  const [zoneFilter, setZoneFilter] = useState("");
  const [statusFilter, setStatusFilter] = useState<"" | "active" | "inactive">("");
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState("");

  // Form state
  const [formZone, setFormZone] = useState("");
  const [formAisle, setFormAisle] = useState("");
  const [formRack, setFormRack] = useState("");
  const [formLevel, setFormLevel] = useState("");
  const [formMaxCBM, setFormMaxCBM] = useState("");

  // Fetch warehouses
  const { data: warehousesData } = useSWR<WarehousesResponse>(
    "/api/warehouses",
    fetcher
  );

  const warehouses = warehousesData?.data || [];

  // Auto-select first active warehouse
  const activeWarehouseId = useMemo(() => {
    if (selectedWarehouse) return selectedWarehouse;
    const data = warehousesData?.data || [];
    const active = data.find((w) => w.isActive !== false);
    return active?.id || "";
  }, [selectedWarehouse, warehousesData]);

  // Fetch locations for selected warehouse
  const locationsUrl = activeWarehouseId
    ? `/api/storage-locations?warehouseId=${activeWarehouseId}&limit=500`
    : null;

  const { data: locationsData, mutate } = useSWR<LocationsResponse>(
    locationsUrl,
    fetcher
  );

  // Unique zones for filter
  const uniqueZones = useMemo(() => {
    const locations = locationsData?.data || [];
    const zones = [...new Set(locations.map((l) => l.zone))];
    return zones.sort();
  }, [locationsData]);

  // Filtered locations
  const filteredLocations = useMemo(() => {
    const locations = locationsData?.data || [];
    return locations.filter((loc) => {
      if (zoneFilter && loc.zone !== zoneFilter) return false;
      if (statusFilter === "active" && !loc.isActive) return false;
      if (statusFilter === "inactive" && loc.isActive) return false;
      return true;
    });
  }, [locationsData, zoneFilter, statusFilter]);

  // Summary stats
  const stats = useMemo(() => {
    const total = filteredLocations.length;
    const active = filteredLocations.filter((l) => l.isActive).length;
    const inactive = total - active;
    const withMax = filteredLocations.filter((l) => l.maxCBM && l.maxCBM > 0);
    const avgUsage =
      withMax.length > 0
        ? withMax.reduce(
            (sum, l) => sum + ((l.currentCBM || 0) / l.maxCBM!) * 100,
            0
          ) / withMax.length
        : 0;
    return { total, active, inactive, avgUsage };
  }, [filteredLocations]);

  // Code preview
  const codePreview =
    formZone || formAisle || formRack || formLevel
      ? `${formZone || "_"}-${formAisle || "_"}-${formRack || "_"}-${formLevel || "_"}`
      : "";

  const resetForm = () => {
    setFormZone("");
    setFormAisle("");
    setFormRack("");
    setFormLevel("");
    setFormMaxCBM("");
    setError("");
  };

  const handleAdd = async () => {
    if (!formZone || !formAisle || !formRack || !formLevel) {
      setError("모든 필수 항목을 입력해주세요.");
      return;
    }

    setSubmitting(true);
    setError("");

    try {
      const body: Record<string, unknown> = {
        warehouseId: activeWarehouseId,
        zone: formZone.toUpperCase(),
        aisle: formAisle,
        rack: formRack,
        level: formLevel,
      };

      if (formMaxCBM) {
        body.maxCBM = parseFloat(formMaxCBM);
      }

      const res = await fetch("/api/storage-locations", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(body),
      });

      const data = await res.json();

      if (!data.success) {
        setError(data.error?.message || "생성에 실패했습니다.");
        return;
      }

      await mutate();
      setShowAddModal(false);
      resetForm();
    } catch {
      setError("서버 오류가 발생했습니다.");
    } finally {
      setSubmitting(false);
    }
  };

  const getUsageColor = (current: number | null, max: number | null) => {
    if (!max || max === 0) return "bg-gray-200 dark:bg-gray-600";
    const pct = ((current || 0) / max) * 100;
    if (pct >= 80) return "bg-red-500";
    if (pct >= 50) return "bg-yellow-500";
    return "bg-green-500";
  };

  const getUsagePercent = (current: number | null, max: number | null) => {
    if (!max || max === 0) return 0;
    return Math.min(((current || 0) / max) * 100, 100);
  };

  return (
    <div className="p-6 max-w-7xl mx-auto">
      {/* Header */}
      <div className="flex justify-between items-center mb-6">
        <div>
          <h1 className="text-2xl font-bold text-gray-900 dark:text-white">
            보관위치 관리
          </h1>
          <p className="text-gray-600 dark:text-gray-400 mt-1">
            창고 보관 위치를 관리하세요
          </p>
        </div>
        <Button
          onClick={() => {
            resetForm();
            setShowAddModal(true);
          }}
          disabled={!activeWarehouseId}
        >
          <Plus className="w-4 h-4 mr-2" />
          위치 추가
        </Button>
      </div>

      {/* Warehouse selector (if multiple) */}
      {warehouses.length > 1 && (
        <div className="mb-4">
          <select
            value={activeWarehouseId}
            onChange={(e) => {
              setSelectedWarehouse(e.target.value);
              setZoneFilter("");
            }}
            className="px-4 py-2 border rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-blue-500 dark:bg-gray-800 dark:border-gray-600 dark:text-white"
          >
            {warehouses.map((wh) => (
              <option key={wh.id} value={wh.id}>
                {wh.name} ({wh.code})
              </option>
            ))}
          </select>
        </div>
      )}

      {/* Summary Cards */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4 mb-6">
        <div className="bg-white dark:bg-gray-800 rounded-xl shadow-sm border dark:border-gray-700 p-4">
          <div className="flex items-center gap-3">
            <div className="p-2 bg-blue-100 dark:bg-blue-900 rounded-lg">
              <MapPin className="w-5 h-5 text-blue-600 dark:text-blue-400" />
            </div>
            <div>
              <p className="text-sm text-gray-500 dark:text-gray-400">총 위치</p>
              <p className="text-2xl font-bold text-gray-900 dark:text-white">
                {stats.total}
              </p>
            </div>
          </div>
        </div>
        <div className="bg-white dark:bg-gray-800 rounded-xl shadow-sm border dark:border-gray-700 p-4">
          <div className="flex items-center gap-3">
            <div className="p-2 bg-green-100 dark:bg-green-900 rounded-lg">
              <Activity className="w-5 h-5 text-green-600 dark:text-green-400" />
            </div>
            <div>
              <p className="text-sm text-gray-500 dark:text-gray-400">활성</p>
              <p className="text-2xl font-bold text-green-600 dark:text-green-400">
                {stats.active}
              </p>
            </div>
          </div>
        </div>
        <div className="bg-white dark:bg-gray-800 rounded-xl shadow-sm border dark:border-gray-700 p-4">
          <div className="flex items-center gap-3">
            <div className="p-2 bg-gray-100 dark:bg-gray-700 rounded-lg">
              <Package className="w-5 h-5 text-gray-600 dark:text-gray-400" />
            </div>
            <div>
              <p className="text-sm text-gray-500 dark:text-gray-400">비활성</p>
              <p className="text-2xl font-bold text-gray-600 dark:text-gray-300">
                {stats.inactive}
              </p>
            </div>
          </div>
        </div>
        <div className="bg-white dark:bg-gray-800 rounded-xl shadow-sm border dark:border-gray-700 p-4">
          <div className="flex items-center gap-3">
            <div className="p-2 bg-purple-100 dark:bg-purple-900 rounded-lg">
              <BarChart3 className="w-5 h-5 text-purple-600 dark:text-purple-400" />
            </div>
            <div>
              <p className="text-sm text-gray-500 dark:text-gray-400">평균 사용률</p>
              <p className="text-2xl font-bold text-purple-600 dark:text-purple-400">
                {stats.avgUsage.toFixed(1)}%
              </p>
            </div>
          </div>
        </div>
      </div>

      {/* Filters */}
      <div className="bg-white dark:bg-gray-800 rounded-xl shadow-sm border dark:border-gray-700 p-4 mb-6">
        <div className="flex flex-col sm:flex-row gap-4">
          <select
            value={zoneFilter}
            onChange={(e) => setZoneFilter(e.target.value)}
            className="px-4 py-2 border rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-blue-500 dark:bg-gray-700 dark:border-gray-600 dark:text-white"
          >
            <option value="">전체 구역</option>
            {uniqueZones.map((z) => (
              <option key={z} value={z}>
                구역 {z}
              </option>
            ))}
          </select>
          <select
            value={statusFilter}
            onChange={(e) =>
              setStatusFilter(e.target.value as "" | "active" | "inactive")
            }
            className="px-4 py-2 border rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-blue-500 dark:bg-gray-700 dark:border-gray-600 dark:text-white"
          >
            <option value="">전체 상태</option>
            <option value="active">활성</option>
            <option value="inactive">비활성</option>
          </select>
        </div>
      </div>

      {/* Table */}
      {!locationsData ? (
        <div className="flex justify-center items-center py-20">
          <Loader2 className="w-8 h-8 text-blue-600 animate-spin" />
        </div>
      ) : filteredLocations.length === 0 ? (
        <div className="bg-white dark:bg-gray-800 rounded-xl shadow-sm border dark:border-gray-700 p-12 text-center">
          <MapPin className="w-16 h-16 text-gray-300 dark:text-gray-600 mx-auto mb-4" />
          <h3 className="text-lg font-medium text-gray-900 dark:text-white mb-2">
            보관 위치가 없습니다
          </h3>
          <p className="text-gray-500 dark:text-gray-400 mb-6">
            새로운 보관 위치를 추가해보세요
          </p>
          <Button
            onClick={() => {
              resetForm();
              setShowAddModal(true);
            }}
            disabled={!activeWarehouseId}
          >
            <Plus className="w-4 h-4 mr-2" />
            위치 추가
          </Button>
        </div>
      ) : (
        <div className="bg-white dark:bg-gray-800 rounded-xl shadow-sm border dark:border-gray-700 overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full">
              <thead className="bg-gray-50 dark:bg-gray-700 border-b dark:border-gray-600">
                <tr>
                  <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 dark:text-gray-400 uppercase">
                    코드
                  </th>
                  <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 dark:text-gray-400 uppercase">
                    구역 / 통로
                  </th>
                  <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 dark:text-gray-400 uppercase">
                    랙-층
                  </th>
                  <th className="px-6 py-3 text-right text-xs font-medium text-gray-500 dark:text-gray-400 uppercase">
                    최대 CBM
                  </th>
                  <th className="px-6 py-3 text-right text-xs font-medium text-gray-500 dark:text-gray-400 uppercase">
                    사용 CBM
                  </th>
                  <th className="px-6 py-3 text-center text-xs font-medium text-gray-500 dark:text-gray-400 uppercase">
                    사용률
                  </th>
                  <th className="px-6 py-3 text-center text-xs font-medium text-gray-500 dark:text-gray-400 uppercase">
                    재고
                  </th>
                  <th className="px-6 py-3 text-center text-xs font-medium text-gray-500 dark:text-gray-400 uppercase">
                    상태
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-200 dark:divide-gray-700">
                {filteredLocations.map((loc) => {
                  const usagePct = getUsagePercent(loc.currentCBM, loc.maxCBM);
                  return (
                    <tr
                      key={loc.id}
                      className="hover:bg-gray-50 dark:hover:bg-gray-700/50"
                    >
                      <td className="px-6 py-4">
                        <span className="font-mono font-bold text-gray-900 dark:text-white">
                          {loc.code}
                        </span>
                      </td>
                      <td className="px-6 py-4 text-gray-700 dark:text-gray-300">
                        {loc.zone} / {loc.aisle}
                      </td>
                      <td className="px-6 py-4 text-gray-700 dark:text-gray-300">
                        {loc.rack}-{loc.level}
                      </td>
                      <td className="px-6 py-4 text-right text-gray-700 dark:text-gray-300">
                        {loc.maxCBM != null ? `${loc.maxCBM} m\u00B3` : "-"}
                      </td>
                      <td className="px-6 py-4 text-right text-gray-700 dark:text-gray-300">
                        {(loc.currentCBM ?? 0)} m{"\u00B3"}
                      </td>
                      <td className="px-6 py-4">
                        {loc.maxCBM != null && loc.maxCBM > 0 ? (
                          <div className="flex items-center gap-2">
                            <div className="flex-1 h-2 bg-gray-200 dark:bg-gray-600 rounded-full overflow-hidden">
                              <div
                                className={`h-full rounded-full ${getUsageColor(loc.currentCBM, loc.maxCBM)}`}
                                style={{ width: `${usagePct}%` }}
                              />
                            </div>
                            <span className="text-xs text-gray-500 dark:text-gray-400 w-10 text-right">
                              {usagePct.toFixed(0)}%
                            </span>
                          </div>
                        ) : (
                          <span className="text-xs text-gray-400 dark:text-gray-500">
                            -
                          </span>
                        )}
                      </td>
                      <td className="px-6 py-4 text-center">
                        <span className="font-medium text-gray-900 dark:text-white">
                          {loc.stockCount}
                        </span>
                        <span className="text-gray-500 dark:text-gray-400 text-sm">
                          개
                        </span>
                      </td>
                      <td className="px-6 py-4 text-center">
                        {loc.isActive ? (
                          <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium bg-green-100 text-green-800 dark:bg-green-900 dark:text-green-300">
                            활성
                          </span>
                        ) : (
                          <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium bg-gray-100 text-gray-800 dark:bg-gray-700 dark:text-gray-300">
                            비활성
                          </span>
                        )}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* Add Location Modal */}
      <Modal
        isOpen={showAddModal}
        onClose={() => setShowAddModal(false)}
        title="보관 위치 추가"
      >
        <ModalBody>
          <div className="space-y-4">
            {error && (
              <div className="flex items-center gap-2 p-3 bg-red-50 text-red-700 rounded-lg text-sm">
                <AlertCircle className="w-4 h-4 flex-shrink-0" />
                {error}
              </div>
            )}

            {/* Code Preview */}
            {codePreview && (
              <div className="p-3 bg-blue-50 rounded-lg text-center">
                <p className="text-xs text-blue-600 mb-1">코드 미리보기</p>
                <p className="text-lg font-mono font-bold text-blue-800">
                  {codePreview}
                </p>
              </div>
            )}

            <div className="grid grid-cols-2 gap-4">
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">
                  구역 (Zone) *
                </label>
                <input
                  type="text"
                  value={formZone}
                  onChange={(e) => setFormZone(e.target.value.slice(0, 2))}
                  placeholder="A"
                  className="w-full px-3 py-2 border rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-blue-500 uppercase font-mono"
                  maxLength={2}
                />
              </div>
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">
                  통로 (Aisle) *
                </label>
                <input
                  type="text"
                  value={formAisle}
                  onChange={(e) => setFormAisle(e.target.value.slice(0, 2))}
                  placeholder="01"
                  className="w-full px-3 py-2 border rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-blue-500 font-mono"
                  maxLength={2}
                />
              </div>
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">
                  랙 (Rack) *
                </label>
                <input
                  type="text"
                  value={formRack}
                  onChange={(e) => setFormRack(e.target.value.slice(0, 2))}
                  placeholder="02"
                  className="w-full px-3 py-2 border rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-blue-500 font-mono"
                  maxLength={2}
                />
              </div>
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">
                  층 (Level) *
                </label>
                <input
                  type="text"
                  value={formLevel}
                  onChange={(e) => setFormLevel(e.target.value.slice(0, 2))}
                  placeholder="3"
                  className="w-full px-3 py-2 border rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-blue-500 font-mono"
                  maxLength={2}
                />
              </div>
            </div>

            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">
                최대 CBM (선택)
              </label>
              <input
                type="number"
                value={formMaxCBM}
                onChange={(e) => setFormMaxCBM(e.target.value)}
                placeholder="예: 10"
                step="0.1"
                min="0"
                className="w-full px-3 py-2 border rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-blue-500"
              />
              <p className="text-xs text-gray-500 mt-1">
                보관 용량(m3)을 설정하면 사용률을 확인할 수 있습니다
              </p>
            </div>
          </div>
        </ModalBody>
        <ModalFooter>
          <Button
            variant="secondary"
            onClick={() => setShowAddModal(false)}
            disabled={submitting}
          >
            취소
          </Button>
          <Button onClick={handleAdd} isLoading={submitting}>
            추가
          </Button>
        </ModalFooter>
      </Modal>
    </div>
  );
}
