"use client";

import { Card, CardBody } from "@/components/ui";
import { ShippingSettings } from "./types";

interface BaseFeesCardProps {
  settings: ShippingSettings;
  onSettingsChange: (settings: ShippingSettings) => void;
}

export const BaseFeesCard = ({ settings, onSettingsChange }: BaseFeesCardProps) => {
  return (
    <Card>
      <CardBody>
        <h2 className="text-lg font-semibold text-gray-900 mb-4">기본 요금</h2>
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">
              기본 수수료
            </label>
            <div className="relative">
              <input
                type="number"
                value={settings.baseFee}
                onChange={(e) => onSettingsChange({ ...settings, baseFee: Number(e.target.value) })}
                className="w-full px-3 py-2 border border-gray-300 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
              />
              <span className="absolute right-3 top-1/2 -translate-y-1/2 text-sm text-gray-500">원</span>
            </div>
          </div>
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">
              검수 수수료
            </label>
            <div className="relative">
              <input
                type="number"
                value={settings.inspectionFee}
                onChange={(e) => onSettingsChange({ ...settings, inspectionFee: Number(e.target.value) })}
                className="w-full px-3 py-2 border border-gray-300 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
              />
              <span className="absolute right-3 top-1/2 -translate-y-1/2 text-sm text-gray-500">원</span>
            </div>
          </div>
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">
              포장 수수료
            </label>
            <div className="relative">
              <input
                type="number"
                value={settings.packingFee}
                onChange={(e) => onSettingsChange({ ...settings, packingFee: Number(e.target.value) })}
                className="w-full px-3 py-2 border border-gray-300 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
              />
              <span className="absolute right-3 top-1/2 -translate-y-1/2 text-sm text-gray-500">원</span>
            </div>
          </div>
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">
              보험료율
            </label>
            <div className="relative">
              <input
                type="number"
                step="0.1"
                value={settings.insuranceRate}
                onChange={(e) => onSettingsChange({ ...settings, insuranceRate: Number(e.target.value) })}
                className="w-full px-3 py-2 border border-gray-300 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
              />
              <span className="absolute right-3 top-1/2 -translate-y-1/2 text-sm text-gray-500">%</span>
            </div>
          </div>
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">
              유류할증료율
            </label>
            <div className="relative">
              <input
                type="number"
                step="0.1"
                value={settings.fuelSurchargeRate}
                onChange={(e) => onSettingsChange({ ...settings, fuelSurchargeRate: Number(e.target.value) })}
                className="w-full px-3 py-2 border border-gray-300 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
              />
              <span className="absolute right-3 top-1/2 -translate-y-1/2 text-sm text-gray-500">%</span>
            </div>
          </div>
        </div>
      </CardBody>
    </Card>
  );
};
