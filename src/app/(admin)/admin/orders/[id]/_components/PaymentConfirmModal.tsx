"use client";

import { Loader2 } from "lucide-react";
import { Button, Modal, ModalBody, ModalFooter } from "@/components/ui";
import { formatCurrency } from "@/lib/utils";
import { OrderDetailData } from "./types";

interface PaymentConfirmModalProps {
  isOpen: boolean;
  onClose: () => void;
  order: Pick<OrderDetailData, "orderNumber" | "totalAmount">;
  depositorName: string;
  onDepositorChange: (value: string) => void;
  onConfirm: () => void;
  isConfirming: boolean;
}

export default function PaymentConfirmModal({
  isOpen,
  onClose,
  order,
  depositorName,
  onDepositorChange,
  onConfirm,
  isConfirming,
}: PaymentConfirmModalProps) {
  return (
    <Modal isOpen={isOpen} onClose={onClose} title="입금 확인">
      <ModalBody>
        <div className="space-y-4">
          <p className="text-sm text-gray-600 dark:text-gray-400">
            <span className="font-medium text-gray-900 dark:text-white">{order.orderNumber}</span> 주문의 입금을 확인합니다.
          </p>
          {order.totalAmount !== null && (
            <div className="bg-blue-50 dark:bg-blue-900/20 rounded-lg p-3">
              <p className="text-xs text-blue-600 dark:text-blue-400">결제 금액</p>
              <p className="text-lg font-bold text-blue-900 dark:text-blue-200">
                {formatCurrency(order.totalAmount)}
              </p>
            </div>
          )}
          <div>
            <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">
              입금자명 <span className="text-red-500">*</span>
            </label>
            <input
              type="text"
              value={depositorName}
              onChange={(e) => onDepositorChange(e.target.value)}
              placeholder="입금자명을 입력하세요"
              className="w-full px-3 py-2 border border-gray-300 dark:border-gray-600 dark:bg-gray-700 dark:text-white rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
            />
          </div>
        </div>
      </ModalBody>
      <ModalFooter>
        <Button variant="secondary" onClick={onClose} disabled={isConfirming}>
          취소
        </Button>
        <Button onClick={onConfirm} disabled={isConfirming || !depositorName.trim()}>
          {isConfirming ? (
            <>
              <Loader2 className="w-4 h-4 animate-spin mr-1" />
              처리 중...
            </>
          ) : (
            "입금 확인"
          )}
        </Button>
      </ModalFooter>
    </Modal>
  );
}
