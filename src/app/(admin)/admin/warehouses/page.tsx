"use client";

import { useState, useEffect, useCallback } from "react";
import {
  Warehouse,
  MapPin,
  Boxes,
  BarChart3,
  ChevronDown,
  ChevronUp,
  RefreshCw,
} from "lucide-react";
import { Button, Card, CardBody, Badge } from "@/components/ui";
import { cn } from "@/lib/utils";

const LOCATION_LABELS: Record<string, string> = {
  WEIHAI: "웨이하이",
  GIMPO: "김포",
  QINGDAO: "칭다오",
  GUANGZHOU: "광저우",
  SHANGHAI: "상하이",
};

interface WarehouseCapacity {
  warehouseId: string;
  warehouseName: string;
  warehouseCode: string;
  totalCapacityCBM: number;
  usedCapacityCBM: number;
  utilizationRate: number;
  totalStockItems: number;
  locationCount: number;
}

interface StorageLocationDetail {
  id: string;
  code: string;
  zone: string;
  aisle: string;
  rack: string;
  level: string;
  maxCBM: number | null;
  currentCBM: number | null;
  isActive: boolean;
  stockCount: number;
}

function getUtilizationColor(rate: number): string {
  if (rate > 85) return "bg-red-500";
  if (rate >= 60) return "bg-yellow-500";
  return "bg-green-500";
}

function getUtilizationBadgeVariant(rate: number): "success" | "warning" | "error" {
  if (rate > 85) return "error";
  if (rate >= 60) return "warning";
  return "success";
}

export default function AdminWarehousesPage() {
  const [warehouses, setWarehouses] = useState<WarehouseCapacity[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [expandedId, setExpandedId] = useState<string | null>(null);
  const [locations, setLocations] = useState<StorageLocationDetail[]>([]);
  const [locationsLoading, setLocationsLoading] = useState(false);

  const fetchCapacity = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await fetch("/api/warehouses/capacity");
      const json = await res.json();
      if (json.success) {
        setWarehouses(json.data.warehouses);
      } else {
        setError(json.error?.message || "데이터를 불러오지 못했습니다.");
      }
    } catch {
      setError("서버에 연결할 수 없습니다.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchCapacity();
  }, [fetchCapacity]);

  const handleToggleExpand = async (warehouseId: string) => {
    if (expandedId === warehouseId) {
      setExpandedId(null);
      setLocations([]);
      return;
    }
    setExpandedId(warehouseId);
    setLocationsLoading(true);
    try {
      const res = await fetch(`/api/storage-locations?warehouseId=${warehouseId}&limit=200`);
      const json = await res.json();
      if (json.success) {
        setLocations(json.data);
      } else {
        setLocations([]);
      }
    } catch {
      setLocations([]);
    } finally {
      setLocationsLoading(false);
    }
  };

  // Compute summary from warehouses array
  const summary = {
    totalWarehouses: warehouses.length,
    totalMaxCBM: warehouses.reduce((sum, w) => sum + w.totalCapacityCBM, 0),
    totalUsedCBM: warehouses.reduce((sum, w) => sum + w.usedCapacityCBM, 0),
    totalStockItems: warehouses.reduce((sum, w) => sum + w.totalStockItems, 0),
    overallUtilization:
      warehouses.reduce((sum, w) => sum + w.totalCapacityCBM, 0) > 0
        ? Math.round(
            (warehouses.reduce((sum, w) => sum + w.usedCapacityCBM, 0) /
              warehouses.reduce((sum, w) => sum + w.totalCapacityCBM, 0)) *
              10000
          ) / 100
        : 0,
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold text-gray-900">창고 관리</h1>
          <p className="text-gray-600 mt-1">창고별 용량 현황을 확인하세요</p>
        </div>
        <Button
          variant="secondary"
          onClick={fetchCapacity}
          disabled={loading}
        >
          <RefreshCw className={cn("w-4 h-4 mr-2", loading && "animate-spin")} />
          새로고침
        </Button>
      </div>

      {/* Error */}
      {error && (
        <div className="bg-red-50 border border-red-200 text-red-700 px-4 py-3 rounded-lg">
          {error}
        </div>
      )}

      {/* Summary Cards */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
        <Card>
          <CardBody>
            <div className="flex items-start justify-between">
              <div>
                <p className="text-sm text-gray-500">전체 창고</p>
                <p className="text-2xl font-bold text-gray-900 mt-1">
                  {summary.totalWarehouses}개
                </p>
              </div>
              <div className="p-3 rounded-full bg-blue-100">
                <Warehouse className="w-6 h-6 text-blue-600" />
              </div>
            </div>
          </CardBody>
        </Card>

        <Card>
          <CardBody>
            <div className="flex items-start justify-between">
              <div>
                <p className="text-sm text-gray-500">총 용량</p>
                <p className="text-2xl font-bold text-gray-900 mt-1">
                  {summary.totalMaxCBM.toLocaleString()} CBM
                </p>
              </div>
              <div className="p-3 rounded-full bg-green-100">
                <MapPin className="w-6 h-6 text-green-600" />
              </div>
            </div>
          </CardBody>
        </Card>

        <Card>
          <CardBody>
            <div className="flex items-start justify-between">
              <div>
                <p className="text-sm text-gray-500">사용 중</p>
                <p className="text-2xl font-bold text-gray-900 mt-1">
                  {summary.totalUsedCBM.toLocaleString()} CBM
                </p>
                <p className="text-sm text-gray-500 mt-1">
                  잔여 {(summary.totalMaxCBM - summary.totalUsedCBM).toLocaleString()} CBM
                </p>
              </div>
              <div className="p-3 rounded-full bg-orange-100">
                <Boxes className="w-6 h-6 text-orange-600" />
              </div>
            </div>
          </CardBody>
        </Card>

        <Card>
          <CardBody>
            <div className="flex items-start justify-between">
              <div>
                <p className="text-sm text-gray-500">평균 이용률</p>
                <p className="text-2xl font-bold text-gray-900 mt-1">
                  {summary.overallUtilization}%
                </p>
                <p className="text-sm text-gray-500 mt-1">
                  재고 {summary.totalStockItems.toLocaleString()}건
                </p>
              </div>
              <div className="p-3 rounded-full bg-purple-100">
                <BarChart3 className="w-6 h-6 text-purple-600" />
              </div>
            </div>
          </CardBody>
        </Card>
      </div>

      {/* Loading skeleton */}
      {loading && warehouses.length === 0 && (
        <div className="grid grid-cols-1 lg:grid-cols-2 xl:grid-cols-3 gap-4">
          {[1, 2, 3].map((i) => (
            <Card key={i}>
              <CardBody>
                <div className="animate-pulse space-y-3">
                  <div className="h-5 bg-gray-200 rounded w-1/2" />
                  <div className="h-4 bg-gray-200 rounded w-1/3" />
                  <div className="h-3 bg-gray-200 rounded-full w-full" />
                  <div className="h-4 bg-gray-200 rounded w-2/3" />
                </div>
              </CardBody>
            </Card>
          ))}
        </div>
      )}

      {/* Warehouse Cards Grid */}
      {!loading && warehouses.length === 0 && !error && (
        <Card>
          <CardBody>
            <div className="text-center py-8 text-gray-500">
              <Warehouse className="w-12 h-12 mx-auto mb-3 text-gray-300" />
              <p>등록된 창고가 없습니다.</p>
            </div>
          </CardBody>
        </Card>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-2 xl:grid-cols-3 gap-4">
        {warehouses.map((wh) => {
          const availableCBM = wh.totalCapacityCBM - wh.usedCapacityCBM;
          const isExpanded = expandedId === wh.warehouseId;

          return (
            <Card key={wh.warehouseId} className={cn(isExpanded && "lg:col-span-2 xl:col-span-3")}>
              <CardBody>
                {/* Warehouse Header */}
                <div className="flex items-start justify-between mb-3">
                  <div>
                    <h3 className="text-lg font-semibold text-gray-900">
                      {wh.warehouseName}
                    </h3>
                    <div className="flex items-center gap-2 mt-1">
                      <Badge variant="info">{wh.warehouseCode}</Badge>
                      <span className="text-sm text-gray-500">
                        {LOCATION_LABELS[wh.warehouseCode] || wh.warehouseCode}
                      </span>
                    </div>
                  </div>
                  <Badge variant={getUtilizationBadgeVariant(wh.utilizationRate)}>
                    {wh.utilizationRate}%
                  </Badge>
                </div>

                {/* Capacity Progress Bar */}
                <div className="mb-3">
                  <div className="flex justify-between text-sm mb-1">
                    <span className="text-gray-600">
                      {wh.usedCapacityCBM.toLocaleString()} / {wh.totalCapacityCBM.toLocaleString()} CBM
                    </span>
                    <span className="text-gray-500">
                      잔여 {availableCBM.toLocaleString()} CBM
                    </span>
                  </div>
                  <div className="w-full bg-gray-200 rounded-full h-2.5">
                    <div
                      className={cn(
                        "h-2.5 rounded-full transition-all",
                        getUtilizationColor(wh.utilizationRate)
                      )}
                      style={{ width: `${Math.min(wh.utilizationRate, 100)}%` }}
                    />
                  </div>
                </div>

                {/* Stats Row */}
                <div className="flex items-center justify-between text-sm text-gray-600">
                  <div className="flex items-center gap-4">
                    <span className="flex items-center gap-1">
                      <MapPin className="w-3.5 h-3.5" />
                      보관위치 {wh.locationCount}개
                    </span>
                    <span className="flex items-center gap-1">
                      <Boxes className="w-3.5 h-3.5" />
                      재고 {wh.totalStockItems}건
                    </span>
                  </div>
                  <button
                    onClick={() => handleToggleExpand(wh.warehouseId)}
                    className="flex items-center gap-1 text-blue-600 hover:text-blue-800 transition-colors"
                  >
                    {isExpanded ? (
                      <>
                        접기 <ChevronUp className="w-4 h-4" />
                      </>
                    ) : (
                      <>
                        상세 <ChevronDown className="w-4 h-4" />
                      </>
                    )}
                  </button>
                </div>

                {/* Expanded: Storage Locations Table */}
                {isExpanded && (
                  <div className="mt-4 pt-4 border-t border-gray-100">
                    <h4 className="text-sm font-semibold text-gray-700 mb-3">
                      보관 위치 목록
                    </h4>
                    {locationsLoading ? (
                      <div className="text-center py-4 text-gray-500 text-sm">
                        로딩 중...
                      </div>
                    ) : locations.length === 0 ? (
                      <div className="text-center py-4 text-gray-500 text-sm">
                        등록된 보관 위치가 없습니다.
                      </div>
                    ) : (
                      <div className="overflow-x-auto">
                        <table className="w-full text-sm">
                          <thead>
                            <tr className="border-b border-gray-200">
                              <th className="text-left py-2 px-3 text-gray-500 font-medium">코드</th>
                              <th className="text-left py-2 px-3 text-gray-500 font-medium">구역</th>
                              <th className="text-left py-2 px-3 text-gray-500 font-medium">통로</th>
                              <th className="text-left py-2 px-3 text-gray-500 font-medium">랙</th>
                              <th className="text-left py-2 px-3 text-gray-500 font-medium">층</th>
                              <th className="text-right py-2 px-3 text-gray-500 font-medium">최대 CBM</th>
                              <th className="text-right py-2 px-3 text-gray-500 font-medium">사용 CBM</th>
                              <th className="text-right py-2 px-3 text-gray-500 font-medium">이용률</th>
                              <th className="text-center py-2 px-3 text-gray-500 font-medium">상태</th>
                            </tr>
                          </thead>
                          <tbody>
                            {locations.map((loc) => {
                              const locMax = loc.maxCBM ?? 0;
                              const locCurrent = loc.currentCBM ?? 0;
                              const locRate = locMax > 0 ? Math.round((locCurrent / locMax) * 10000) / 100 : 0;
                              return (
                                <tr key={loc.id} className="border-b border-gray-50 hover:bg-gray-50">
                                  <td className="py-2 px-3 font-mono text-gray-900">{loc.code}</td>
                                  <td className="py-2 px-3 text-gray-700">{loc.zone}</td>
                                  <td className="py-2 px-3 text-gray-700">{loc.aisle}</td>
                                  <td className="py-2 px-3 text-gray-700">{loc.rack}</td>
                                  <td className="py-2 px-3 text-gray-700">{loc.level}</td>
                                  <td className="py-2 px-3 text-right text-gray-700">
                                    {locMax > 0 ? locMax.toLocaleString() : "-"}
                                  </td>
                                  <td className="py-2 px-3 text-right text-gray-700">
                                    {locCurrent.toLocaleString()}
                                  </td>
                                  <td className="py-2 px-3 text-right">
                                    <Badge variant={getUtilizationBadgeVariant(locRate)}>
                                      {locRate}%
                                    </Badge>
                                  </td>
                                  <td className="py-2 px-3 text-center">
                                    <Badge variant={loc.isActive ? "success" : "default"}>
                                      {loc.isActive ? "활성" : "비활성"}
                                    </Badge>
                                  </td>
                                </tr>
                              );
                            })}
                          </tbody>
                        </table>
                      </div>
                    )}
                  </div>
                )}
              </CardBody>
            </Card>
          );
        })}
      </div>
    </div>
  );
}
