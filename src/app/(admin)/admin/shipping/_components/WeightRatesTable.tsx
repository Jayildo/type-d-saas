"use client";

import { Plus, Trash2, Plane, Ship } from "lucide-react";
import { Button, Card, CardBody } from "@/components/ui";
import { ShippingRate } from "./types";

interface WeightRatesTableProps {
  rates: ShippingRate[];
  onUpdateRate: (id: string, field: keyof ShippingRate, value: number) => void;
  onAddRate: () => void;
  onDeleteRate: (id: string) => void;
}

export const WeightRatesTable = ({ rates, onUpdateRate, onAddRate, onDeleteRate }: WeightRatesTableProps) => {
  return (
    <Card>
      <CardBody>
        <div className="flex items-center justify-between mb-4">
          <div>
            <h2 className="text-lg font-semibold text-gray-900">중량별 배송비</h2>
            <p className="text-sm text-gray-500 mt-1">
              중량 구간별 항공/해운 배송비를 설정합니다
            </p>
          </div>
          <Button variant="secondary" size="sm" onClick={onAddRate}>
            <Plus className="w-4 h-4 mr-1" />
            구간 추가
          </Button>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full">
            <thead>
              <tr className="border-b border-gray-200 bg-gray-50">
                <th className="text-left py-3 px-4 text-sm font-medium text-gray-500">
                  중량 구간 (kg)
                </th>
                <th className="text-center py-3 px-4 text-sm font-medium text-gray-500">
                  <div className="flex items-center justify-center gap-1">
                    <Plane className="w-4 h-4 text-blue-500" />
                    항공 배송비
                  </div>
                </th>
                <th className="text-center py-3 px-4 text-sm font-medium text-gray-500">
                  <div className="flex items-center justify-center gap-1">
                    <Ship className="w-4 h-4 text-cyan-500" />
                    해운 배송비
                  </div>
                </th>
                <th className="text-center py-3 px-4 text-sm font-medium text-gray-500 w-20">
                  삭제
                </th>
              </tr>
            </thead>
            <tbody>
              {rates.map((rate) => (
                <tr key={rate.id} className="border-b border-gray-100">
                  <td className="py-3 px-4">
                    <div className="flex items-center gap-2">
                      <input
                        type="number"
                        step="0.1"
                        value={rate.minWeight}
                        onChange={(e) => onUpdateRate(rate.id, "minWeight", Number(e.target.value))}
                        className="w-20 px-2 py-1 border border-gray-300 rounded text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
                      />
                      <span className="text-gray-500">~</span>
                      <input
                        type="number"
                        step="0.1"
                        value={rate.maxWeight}
                        onChange={(e) => onUpdateRate(rate.id, "maxWeight", Number(e.target.value))}
                        className="w-20 px-2 py-1 border border-gray-300 rounded text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
                      />
                      <span className="text-gray-500 text-sm">kg</span>
                    </div>
                  </td>
                  <td className="py-3 px-4">
                    <div className="flex items-center justify-center gap-1">
                      <input
                        type="number"
                        value={rate.airRate}
                        onChange={(e) => onUpdateRate(rate.id, "airRate", Number(e.target.value))}
                        className="w-28 px-2 py-1 border border-gray-300 rounded text-sm text-right focus:outline-none focus:ring-2 focus:ring-blue-500"
                      />
                      <span className="text-gray-500 text-sm">원</span>
                    </div>
                  </td>
                  <td className="py-3 px-4">
                    <div className="flex items-center justify-center gap-1">
                      <input
                        type="number"
                        value={rate.seaRate}
                        onChange={(e) => onUpdateRate(rate.id, "seaRate", Number(e.target.value))}
                        className="w-28 px-2 py-1 border border-gray-300 rounded text-sm text-right focus:outline-none focus:ring-2 focus:ring-blue-500"
                      />
                      <span className="text-gray-500 text-sm">원</span>
                    </div>
                  </td>
                  <td className="py-3 px-4 text-center">
                    <Button
                      variant="ghost"
                      size="sm"
                      onClick={() => onDeleteRate(rate.id)}
                      disabled={rates.length <= 1}
                      className="text-red-500 hover:text-red-700"
                    >
                      <Trash2 className="w-4 h-4" />
                    </Button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </CardBody>
    </Card>
  );
};
