"use client";

import { Plus, Trash2, Users, User } from "lucide-react";
import { Button, Card, CardBody, Alert } from "@/components/ui";
import { CustomerShippingConfig } from "./types";

interface CustomerConfigsTableProps {
  configs: CustomerShippingConfig[];
  onEdit: (config: CustomerShippingConfig) => void;
  onDelete: (id: string) => void;
  onAdd: () => void;
}

export const CustomerConfigsTable = ({ configs, onEdit, onDelete, onAdd }: CustomerConfigsTableProps) => {
  return (
    <>
      <Card>
        <CardBody>
          <div className="flex items-center justify-between mb-4">
            <div>
              <h2 className="text-lg font-semibold text-gray-900">
                고객별 맞춤 배송비
              </h2>
              <p className="text-sm text-gray-500 mt-1">
                특정 고객에게 할인 또는 맞춤 요금을 적용합니다
              </p>
            </div>
            <Button onClick={onAdd}>
              <Plus className="w-4 h-4 mr-2" />
              고객 추가
            </Button>
          </div>

          {configs.length === 0 ? (
            <div className="text-center py-12 text-gray-500">
              <Users className="w-12 h-12 mx-auto text-gray-300 mb-4" />
              <p>설정된 고객별 배송비가 없습니다.</p>
              <p className="text-sm mt-1">
                특정 고객에게 할인이나 맞춤 요금을 적용하려면 고객을 추가하세요.
              </p>
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full">
                <thead>
                  <tr className="border-b border-gray-200 bg-gray-50">
                    <th className="text-left py-3 px-4 text-sm font-medium text-gray-500">고객</th>
                    <th className="text-left py-3 px-4 text-sm font-medium text-gray-500">적용 방식</th>
                    <th className="text-left py-3 px-4 text-sm font-medium text-gray-500">할인/설정</th>
                    <th className="text-left py-3 px-4 text-sm font-medium text-gray-500">메모</th>
                    <th className="text-center py-3 px-4 text-sm font-medium text-gray-500 w-32">액션</th>
                  </tr>
                </thead>
                <tbody>
                  {configs.map((config) => (
                    <tr key={config.id} className="border-b border-gray-100 hover:bg-gray-50">
                      <td className="py-3 px-4">
                        <div className="flex items-center gap-3">
                          <div className="w-10 h-10 rounded-full bg-blue-100 flex items-center justify-center">
                            <User className="w-5 h-5 text-blue-600" />
                          </div>
                          <div>
                            <p className="font-medium text-gray-900">{config.customerName}</p>
                            <p className="text-sm text-gray-500">{config.customerEmail}</p>
                          </div>
                        </div>
                      </td>
                      <td className="py-3 px-4">
                        <span
                          className={`inline-flex items-center px-2 py-1 rounded text-xs font-medium ${
                            config.useCustomRates
                              ? "bg-purple-100 text-purple-700"
                              : "bg-green-100 text-green-700"
                          }`}
                        >
                          {config.useCustomRates ? "맞춤 요금" : "할인 적용"}
                        </span>
                      </td>
                      <td className="py-3 px-4">
                        {config.useCustomRates ? (
                          <div className="text-sm">
                            <p>기본: {config.customSettings?.baseFee.toLocaleString()}원</p>
                            <p className="text-gray-500">
                              검수: {config.customSettings?.inspectionFee.toLocaleString()}원
                            </p>
                          </div>
                        ) : (
                          <span className="text-lg font-semibold text-green-600">
                            {config.discountType === "percentage"
                              ? `${config.discountValue}% 할인`
                              : `${config.discountValue.toLocaleString()}원 할인`}
                          </span>
                        )}
                      </td>
                      <td className="py-3 px-4 text-sm text-gray-600">
                        {config.note || "-"}
                      </td>
                      <td className="py-3 px-4">
                        <div className="flex items-center justify-center gap-1">
                          <Button variant="ghost" size="sm" onClick={() => onEdit(config)}>
                            수정
                          </Button>
                          <Button
                            variant="ghost"
                            size="sm"
                            onClick={() => onDelete(config.id)}
                            className="text-red-500 hover:text-red-700"
                          >
                            <Trash2 className="w-4 h-4" />
                          </Button>
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </CardBody>
      </Card>

      <Alert variant="info">
        <strong>고객별 배송비 적용 우선순위:</strong> 고객별 설정이 있는
        경우 기본 설정 대신 적용됩니다. 할인 적용 시 기본 요금에서 할인이
        차감되고, 맞춤 요금 적용 시 해당 고객만의 요금 체계가 사용됩니다.
      </Alert>
    </>
  );
};
