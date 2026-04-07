"use client";

import { Info, Plane, Ship } from "lucide-react";
import { Card, CardBody } from "@/components/ui";
import { ShippingSettings } from "./types";

interface CostCalculationExampleProps {
  settings: ShippingSettings;
}

export const CostCalculationExample = ({ settings }: CostCalculationExampleProps) => {
  return (
    <Card>
      <CardBody>
        <h2 className="text-lg font-semibold text-gray-900 mb-4">
          배송비 계산 예시
        </h2>
        <div className="bg-gray-50 rounded-lg p-4">
          <div className="flex items-start gap-2 mb-4">
            <Info className="w-5 h-5 text-blue-500 mt-0.5" />
            <p className="text-sm text-gray-600">
              배송비 = 중량별 배송비 + 기본 수수료 + 검수 수수료 + 포장
              수수료 + (상품가격 × 보험료율) + (배송비 × 유류할증료율)
            </p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div className="bg-white rounded-lg p-4 border border-blue-200">
              <div className="flex items-center gap-2 mb-3">
                <Plane className="w-5 h-5 text-blue-500" />
                <span className="font-medium">
                  항공 배송 (2kg, 상품가격 10만원)
                </span>
              </div>
              <div className="space-y-1 text-sm">
                <div className="flex justify-between">
                  <span className="text-gray-500">중량별 배송비</span>
                  <span>28,000원</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-gray-500">기본 수수료</span>
                  <span>{settings.baseFee.toLocaleString()}원</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-gray-500">검수 수수료</span>
                  <span>{settings.inspectionFee.toLocaleString()}원</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-gray-500">포장 수수료</span>
                  <span>{settings.packingFee.toLocaleString()}원</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-gray-500">
                    보험료 ({settings.insuranceRate}%)
                  </span>
                  <span>
                    {((100000 * settings.insuranceRate) / 100).toLocaleString()}원
                  </span>
                </div>
                <div className="flex justify-between">
                  <span className="text-gray-500">
                    유류할증료 ({settings.fuelSurchargeRate}%)
                  </span>
                  <span>
                    {((28000 * settings.fuelSurchargeRate) / 100).toLocaleString()}원
                  </span>
                </div>
                <div className="flex justify-between pt-2 border-t font-medium">
                  <span>총 배송비</span>
                  <span className="text-blue-600">
                    {(
                      28000 +
                      settings.baseFee +
                      settings.inspectionFee +
                      settings.packingFee +
                      (100000 * settings.insuranceRate) / 100 +
                      (28000 * settings.fuelSurchargeRate) / 100
                    ).toLocaleString()}원
                  </span>
                </div>
              </div>
            </div>

            <div className="bg-white rounded-lg p-4 border border-cyan-200">
              <div className="flex items-center gap-2 mb-3">
                <Ship className="w-5 h-5 text-cyan-500" />
                <span className="font-medium">
                  해운 배송 (2kg, 상품가격 10만원)
                </span>
              </div>
              <div className="space-y-1 text-sm">
                <div className="flex justify-between">
                  <span className="text-gray-500">중량별 배송비</span>
                  <span>18,000원</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-gray-500">기본 수수료</span>
                  <span>{settings.baseFee.toLocaleString()}원</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-gray-500">검수 수수료</span>
                  <span>{settings.inspectionFee.toLocaleString()}원</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-gray-500">포장 수수료</span>
                  <span>{settings.packingFee.toLocaleString()}원</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-gray-500">
                    보험료 ({settings.insuranceRate}%)
                  </span>
                  <span>
                    {((100000 * settings.insuranceRate) / 100).toLocaleString()}원
                  </span>
                </div>
                <div className="flex justify-between">
                  <span className="text-gray-500">
                    유류할증료 ({settings.fuelSurchargeRate}%)
                  </span>
                  <span>
                    {((18000 * settings.fuelSurchargeRate) / 100).toLocaleString()}원
                  </span>
                </div>
                <div className="flex justify-between pt-2 border-t font-medium">
                  <span>총 배송비</span>
                  <span className="text-cyan-600">
                    {(
                      18000 +
                      settings.baseFee +
                      settings.inspectionFee +
                      settings.packingFee +
                      (100000 * settings.insuranceRate) / 100 +
                      (18000 * settings.fuelSurchargeRate) / 100
                    ).toLocaleString()}원
                  </span>
                </div>
              </div>
            </div>
          </div>
        </div>
      </CardBody>
    </Card>
  );
};
