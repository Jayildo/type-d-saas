"use client";

import { Loader2 } from "lucide-react";
import { Button, Modal, ModalBody, ModalFooter } from "@/components/ui";
import { SHIPPING_METHOD_LABELS } from "@/types";
import { formatCurrency } from "@/lib/utils";
import { OrderDetailData } from "./types";

interface PricingModalProps {
  isOpen: boolean;
  onClose: () => void;
  order: Pick<OrderDetailData, "orderNumber" | "inspection" | "shippingMethod">;
  shippingFeeInput: string;
  extraServiceFeeInput: string;
  onShippingFeeChange: (value: string) => void;
  onExtraServiceFeeChange: (value: string) => void;
  onConfirm: () => void;
  isSettingPrice: boolean;
}

export default function PricingModal({
  isOpen,
  onClose,
  order,
  shippingFeeInput,
  extraServiceFeeInput,
  onShippingFeeChange,
  onExtraServiceFeeChange,
  onConfirm,
  isSettingPrice,
}: PricingModalProps) {
  return (
    <Modal isOpen={isOpen} onClose={onClose} title="배송비 금액 설정">
      <ModalBody>
        <div className="space-y-4">
          <p className="text-sm text-gray-600 dark:text-gray-400">
            <span className="font-medium text-gray-900 dark:text-white">{order.orderNumber}</span> 주문의 배송비를 설정합니다.
          </p>

          {order.inspection && (
            <div className="bg-gray-50 dark:bg-gray-700 rounded-lg p-3 space-y-1">
              <p className="text-xs font-medium text-gray-500 dark:text-gray-400">검수 참고 정보</p>
              <div className="grid grid-cols-3 gap-2 text-sm">
                <div>
                  <span className="text-gray-500 dark:text-gray-400">실측:</span>{" "}
                  <span className="font-medium text-gray-900 dark:text-white">{order.inspection.weight}kg</span>
                </div>
                <div>
                  <span className="text-gray-500 dark:text-gray-400">부피:</span>{" "}
                  <span className="font-medium text-gray-900 dark:text-white">{order.inspection.volumeWeight}kg</span>
                </div>
                <div>
                  <span className="text-gray-500 dark:text-gray-400">배송:</span>{" "}
                  <span className="font-medium text-gray-900 dark:text-white">{SHIPPING_METHOD_LABELS[order.shippingMethod]}</span>
                </div>
              </div>
            </div>
          )}

          <div>
            <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">
              배송비 (KRW) <span className="text-red-500">*</span>
            </label>
            <input
              type="number"
              min="0"
              value={shippingFeeInput}
              onChange={(e) => onShippingFeeChange(e.target.value)}
              placeholder="배송비를 입력하세요"
              className="w-full px-3 py-2 border border-gray-300 dark:border-gray-600 dark:bg-gray-700 dark:text-white rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
            />
          </div>

          <div>
            <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">
              부가서비스비 (KRW)
            </label>
            <input
              type="number"
              min="0"
              value={extraServiceFeeInput}
              onChange={(e) => onExtraServiceFeeChange(e.target.value)}
              placeholder="0"
              className="w-full px-3 py-2 border border-gray-300 dark:border-gray-600 dark:bg-gray-700 dark:text-white rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
            />
          </div>

          {shippingFeeInput && (
            <div className="bg-blue-50 dark:bg-blue-900/20 rounded-lg p-3">
              <p className="text-xs text-blue-600 dark:text-blue-400">총 결제금액</p>
              <p className="text-lg font-bold text-blue-900 dark:text-blue-200">
                {formatCurrency(
                  (Number(shippingFeeInput) || 0) + (Number(extraServiceFeeInput) || 0)
                )}
              </p>
            </div>
          )}
        </div>
      </ModalBody>
      <ModalFooter>
        <Button variant="secondary" onClick={onClose} disabled={isSettingPrice}>
          취소
        </Button>
        <Button onClick={onConfirm} disabled={isSettingPrice || !shippingFeeInput}>
          {isSettingPrice ? (
            <>
              <Loader2 className="w-4 h-4 animate-spin mr-1" />
              설정 중...
            </>
          ) : (
            "금액 확정"
          )}
        </Button>
      </ModalFooter>
    </Modal>
  );
}
