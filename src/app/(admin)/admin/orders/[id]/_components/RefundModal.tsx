"use client";

import { Button, Modal, ModalBody, ModalFooter } from "@/components/ui";
import { OrderDetailData } from "./types";

interface RefundModalProps {
  isOpen: boolean;
  onClose: () => void;
  order: Pick<OrderDetailData, "orderNumber">;
  reason: string;
  onReasonChange: (value: string) => void;
  onConfirm: () => void;
  isRefunding: boolean;
}

export default function RefundModal({
  isOpen,
  onClose,
  order,
  reason,
  onReasonChange,
  onConfirm,
  isRefunding,
}: RefundModalProps) {
  return (
    <Modal isOpen={isOpen} onClose={onClose} title="환불 처리">
      <ModalBody>
        <p className="text-sm text-gray-600 dark:text-gray-400 mb-4">
          주문 <span className="font-semibold">{order.orderNumber}</span>을(를) 환불 처리합니다.
        </p>
        <div>
          <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">
            환불 사유 *
          </label>
          <textarea
            value={reason}
            onChange={(e) => onReasonChange(e.target.value)}
            className="w-full px-3 py-2 border border-gray-300 dark:border-gray-600 dark:bg-gray-700 dark:text-white rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-orange-500"
            rows={3}
            placeholder="환불 사유를 입력해주세요"
          />
        </div>
      </ModalBody>
      <ModalFooter>
        <Button variant="secondary" onClick={onClose}>
          취소
        </Button>
        <Button
          className="bg-orange-600 hover:bg-orange-700"
          onClick={onConfirm}
          disabled={isRefunding || !reason.trim()}
        >
          {isRefunding ? "처리 중..." : "환불 처리"}
        </Button>
      </ModalFooter>
    </Modal>
  );
}
