"use client";

import { Plus } from "lucide-react";
import { Button, Select } from "@/components/ui";
import type { Address } from "./constants";

interface AddressSelectorProps {
  addresses: Address[];
  selectedAddress: Address | null;
  registerProps: React.InputHTMLAttributes<HTMLSelectElement>;
  onSelect: (addressId: string) => void;
  onNewAddress: () => void;
}

export function AddressSelector({
  addresses,
  selectedAddress,
  registerProps,
  onSelect,
  onNewAddress,
}: AddressSelectorProps) {
  if (addresses.length === 0) {
    return (
      <div className="text-center py-8 text-gray-500">
        <p className="mb-4">저장된 배송지가 없습니다.</p>
        <Button type="button" variant="secondary" onClick={onNewAddress}>
          배송지 추가하기
        </Button>
      </div>
    );
  }

  return (
    <>
      <Select
        options={addresses.map((a) => ({
          value: a.id,
          label: `${a.recipientName}${a.isDefault ? " (기본)" : ""}`,
        }))}
        placeholder="저장된 배송지 선택"
        {...registerProps}
        onChange={(e) => onSelect(e.target.value)}
      />
      {selectedAddress && (
        <div className="mt-4 p-4 bg-gray-50 rounded-lg border border-gray-200">
          <div className="flex items-center justify-between mb-2">
            <span className="font-semibold text-gray-900">
              {selectedAddress.recipientName}
            </span>
            {selectedAddress.isDefault && (
              <span className="text-xs bg-blue-100 text-blue-700 px-2 py-0.5 rounded">
                기본 배송지
              </span>
            )}
          </div>
          <div className="text-sm text-gray-600 space-y-1">
            <p>{selectedAddress.phone}</p>
            <p>
              {selectedAddress.address1}
              {selectedAddress.address2 && `, ${selectedAddress.address2}`}
            </p>
            <p>통관부호: {selectedAddress.customsCode}</p>
          </div>
        </div>
      )}
    </>
  );
}

export function AddressSelectorHeader({ onNewAddress }: { onNewAddress: () => void }) {
  return (
    <Button type="button" variant="secondary" size="sm" onClick={onNewAddress}>
      <Plus className="w-4 h-4 mr-1" /> 새 배송지
    </Button>
  );
}
