"use client";

import { Search, User, Copy, Loader2 } from "lucide-react";
import { Button, Modal } from "@/components/ui";
import { CustomerShippingConfig, ShippingSettings } from "./types";

interface ConfigForm {
  useCustomRates: boolean;
  discountType: "percentage" | "fixed";
  discountValue: number;
  note: string;
  customSettings: ShippingSettings;
}

interface CustomerConfigModalProps {
  isOpen: boolean;
  onClose: () => void;
  editingConfig: CustomerShippingConfig | null;
  selectedCustomer: { id: string; name: string; email: string } | null;
  onSelectCustomer: (customer: { id: string; name: string; email: string } | null) => void;
  configForm: ConfigForm;
  onConfigFormChange: (form: ConfigForm) => void;
  onSave: () => void;
  onCopyFromDefault: () => void;
  customers: { id: string; name: string; email: string }[];
  customersLoading: boolean;
  filteredCustomers: { id: string; name: string; email: string }[];
  customerSearch: string;
  onCustomerSearchChange: (value: string) => void;
}

export const CustomerConfigModal = ({
  isOpen,
  onClose,
  editingConfig,
  selectedCustomer,
  onSelectCustomer,
  configForm,
  onConfigFormChange,
  onSave,
  onCopyFromDefault,
  customers: _customers,
  customersLoading,
  filteredCustomers,
  customerSearch,
  onCustomerSearchChange,
}: CustomerConfigModalProps) => {
  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      title={editingConfig ? "고객 배송비 설정 수정" : "고객 배송비 설정 추가"}
    >
      <div className="space-y-4">
        {!editingConfig && (
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-2">
              고객 선택
            </label>
            {selectedCustomer ? (
              <div className="flex items-center justify-between p-3 bg-blue-50 rounded-lg border border-blue-200">
                <div className="flex items-center gap-3">
                  <div className="w-10 h-10 rounded-full bg-blue-100 flex items-center justify-center">
                    <User className="w-5 h-5 text-blue-600" />
                  </div>
                  <div>
                    <p className="font-medium">{selectedCustomer.name}</p>
                    <p className="text-sm text-gray-500">{selectedCustomer.email}</p>
                  </div>
                </div>
                <Button variant="ghost" size="sm" onClick={() => onSelectCustomer(null)}>
                  변경
                </Button>
              </div>
            ) : (
              <>
                <div className="relative mb-2">
                  <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-400" />
                  <input
                    type="text"
                    placeholder="고객 이름 또는 이메일 검색"
                    value={customerSearch}
                    onChange={(e) => onCustomerSearchChange(e.target.value)}
                    className="w-full pl-10 pr-4 py-2 border border-gray-300 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
                  />
                </div>
                <div className="max-h-40 overflow-y-auto border border-gray-200 rounded-lg">
                  {customersLoading ? (
                    <div className="p-3 text-center">
                      <Loader2 className="w-5 h-5 animate-spin mx-auto text-gray-400" />
                      <p className="text-sm text-gray-500 mt-1">고객 목록 로딩 중...</p>
                    </div>
                  ) : filteredCustomers.length === 0 ? (
                    <p className="p-3 text-sm text-gray-500 text-center">
                      검색 결과가 없습니다
                    </p>
                  ) : (
                    filteredCustomers.map((customer) => (
                      <button
                        key={customer.id}
                        type="button"
                        onClick={() => onSelectCustomer(customer)}
                        className="w-full flex items-center gap-3 p-3 hover:bg-gray-50 text-left border-b border-gray-100 last:border-b-0"
                      >
                        <div className="w-8 h-8 rounded-full bg-gray-100 flex items-center justify-center">
                          <User className="w-4 h-4 text-gray-500" />
                        </div>
                        <div>
                          <p className="font-medium text-sm">{customer.name}</p>
                          <p className="text-xs text-gray-500">{customer.email}</p>
                        </div>
                      </button>
                    ))
                  )}
                </div>
              </>
            )}
          </div>
        )}

        <div>
          <label className="block text-sm font-medium text-gray-700 mb-2">
            적용 방식
          </label>
          <div className="flex gap-2">
            <button
              type="button"
              onClick={() => onConfigFormChange({ ...configForm, useCustomRates: false })}
              className={`flex-1 p-3 rounded-lg border-2 text-sm font-medium transition-colors ${
                !configForm.useCustomRates
                  ? "border-blue-500 bg-blue-50 text-blue-700"
                  : "border-gray-200 text-gray-600 hover:border-gray-300"
              }`}
            >
              할인 적용
            </button>
            <button
              type="button"
              onClick={() => onConfigFormChange({ ...configForm, useCustomRates: true })}
              className={`flex-1 p-3 rounded-lg border-2 text-sm font-medium transition-colors ${
                configForm.useCustomRates
                  ? "border-blue-500 bg-blue-50 text-blue-700"
                  : "border-gray-200 text-gray-600 hover:border-gray-300"
              }`}
            >
              맞춤 요금
            </button>
          </div>
        </div>

        {!configForm.useCustomRates && (
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-2">
              할인 설정
            </label>
            <div className="flex gap-2">
              <select
                value={configForm.discountType}
                onChange={(e) =>
                  onConfigFormChange({
                    ...configForm,
                    discountType: e.target.value as "percentage" | "fixed",
                  })
                }
                className="px-3 py-2 border border-gray-300 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
              >
                <option value="percentage">퍼센트 (%)</option>
                <option value="fixed">정액 (원)</option>
              </select>
              <div className="relative flex-1">
                <input
                  type="number"
                  value={configForm.discountValue}
                  onChange={(e) =>
                    onConfigFormChange({
                      ...configForm,
                      discountValue: Number(e.target.value),
                    })
                  }
                  className="w-full px-3 py-2 border border-gray-300 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
                />
                <span className="absolute right-3 top-1/2 -translate-y-1/2 text-sm text-gray-500">
                  {configForm.discountType === "percentage" ? "%" : "원"}
                </span>
              </div>
            </div>
          </div>
        )}

        {configForm.useCustomRates && (
          <div className="space-y-3">
            <div className="flex items-center justify-between">
              <label className="block text-sm font-medium text-gray-700">
                맞춤 요금 설정
              </label>
              <Button variant="ghost" size="sm" onClick={onCopyFromDefault}>
                <Copy className="w-4 h-4 mr-1" />
                기본값 복사
              </Button>
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-xs text-gray-500 mb-1">기본 수수료</label>
                <div className="relative">
                  <input
                    type="number"
                    value={configForm.customSettings.baseFee}
                    onChange={(e) =>
                      onConfigFormChange({
                        ...configForm,
                        customSettings: {
                          ...configForm.customSettings,
                          baseFee: Number(e.target.value),
                        },
                      })
                    }
                    className="w-full px-3 py-2 border border-gray-300 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
                  />
                  <span className="absolute right-3 top-1/2 -translate-y-1/2 text-xs text-gray-500">원</span>
                </div>
              </div>
              <div>
                <label className="block text-xs text-gray-500 mb-1">검수 수수료</label>
                <div className="relative">
                  <input
                    type="number"
                    value={configForm.customSettings.inspectionFee}
                    onChange={(e) =>
                      onConfigFormChange({
                        ...configForm,
                        customSettings: {
                          ...configForm.customSettings,
                          inspectionFee: Number(e.target.value),
                        },
                      })
                    }
                    className="w-full px-3 py-2 border border-gray-300 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
                  />
                  <span className="absolute right-3 top-1/2 -translate-y-1/2 text-xs text-gray-500">원</span>
                </div>
              </div>
              <div>
                <label className="block text-xs text-gray-500 mb-1">포장 수수료</label>
                <div className="relative">
                  <input
                    type="number"
                    value={configForm.customSettings.packingFee}
                    onChange={(e) =>
                      onConfigFormChange({
                        ...configForm,
                        customSettings: {
                          ...configForm.customSettings,
                          packingFee: Number(e.target.value),
                        },
                      })
                    }
                    className="w-full px-3 py-2 border border-gray-300 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
                  />
                  <span className="absolute right-3 top-1/2 -translate-y-1/2 text-xs text-gray-500">원</span>
                </div>
              </div>
              <div>
                <label className="block text-xs text-gray-500 mb-1">보험료율</label>
                <div className="relative">
                  <input
                    type="number"
                    step="0.1"
                    value={configForm.customSettings.insuranceRate}
                    onChange={(e) =>
                      onConfigFormChange({
                        ...configForm,
                        customSettings: {
                          ...configForm.customSettings,
                          insuranceRate: Number(e.target.value),
                        },
                      })
                    }
                    className="w-full px-3 py-2 border border-gray-300 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
                  />
                  <span className="absolute right-3 top-1/2 -translate-y-1/2 text-xs text-gray-500">%</span>
                </div>
              </div>
            </div>
          </div>
        )}

        <div>
          <label className="block text-sm font-medium text-gray-700 mb-1">
            메모 (선택)
          </label>
          <textarea
            value={configForm.note}
            onChange={(e) => onConfigFormChange({ ...configForm, note: e.target.value })}
            placeholder="이 고객에 대한 메모를 입력하세요"
            rows={2}
            className="w-full px-3 py-2 border border-gray-300 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
          />
        </div>

        <div className="flex gap-3 pt-4">
          <Button type="button" variant="secondary" className="flex-1" onClick={onClose}>
            취소
          </Button>
          <Button
            type="button"
            className="flex-1"
            onClick={onSave}
            disabled={!selectedCustomer && !editingConfig}
          >
            {editingConfig ? "수정" : "추가"}
          </Button>
        </div>
      </div>
    </Modal>
  );
};
