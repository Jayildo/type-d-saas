"use client";

import {
  Button,
  Modal,
  ModalBody,
  ModalFooter,
} from "@/components/ui";

export interface ArriveModalWarehouse {
  id: string;
  name: string;
  code: string;
  location: string;
}

export interface ArriveModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSubmit: () => void;
  isProcessing: boolean;
  warehouses: ArriveModalWarehouse[];
  selectedWarehouseId: string;
  onWarehouseChange: (id: string) => void;
}

export function ArriveModal({
  isOpen,
  onClose,
  onSubmit,
  isProcessing,
  warehouses,
  selectedWarehouseId,
  onWarehouseChange,
}: ArriveModalProps) {
  return (
    <Modal isOpen={isOpen} onClose={onClose} title="입고 완료 - 창고 선택" size="md">
      <ModalBody>
        <div className="space-y-4">
          <p className="text-sm text-gray-500">상품이 도착한 창고를 선택해주세요.</p>
          <div>
            <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">
              창고
            </label>
            <select
              value={selectedWarehouseId}
              onChange={(e) => onWarehouseChange(e.target.value)}
              className="w-full px-3 py-2 border border-gray-300 dark:border-gray-600 dark:bg-gray-700 dark:text-white rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
            >
              <option value="">창고를 선택하세요</option>
              {warehouses.map((wh) => (
                <option key={wh.id} value={wh.id}>
                  {wh.name} ({wh.code}) - {wh.location}
                </option>
              ))}
            </select>
          </div>
        </div>
      </ModalBody>
      <ModalFooter>
        <Button variant="ghost" onClick={onClose}>
          취소
        </Button>
        <Button
          onClick={onSubmit}
          isLoading={isProcessing}
          disabled={!selectedWarehouseId}
        >
          입고 확정
        </Button>
      </ModalFooter>
    </Modal>
  );
}
