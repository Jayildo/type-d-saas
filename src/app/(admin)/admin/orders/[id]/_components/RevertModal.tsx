"use client";

import { Loader2 } from "lucide-react";
import { Button, StatusBadge, Modal, ModalBody, ModalFooter } from "@/components/ui";
import { OrderStatus, ORDER_STATUS_LABELS, ORDER_STATUS_COLORS } from "@/types";
import { OrderDetailData } from "./types";

interface RevertModalProps {
  isOpen: boolean;
  onClose: () => void;
  order: Pick<OrderDetailData, "orderNumber" | "status">;
  prevStatus: OrderStatus | undefined;
  reason: string;
  onReasonChange: (value: string) => void;
  onConfirm: () => void;
  isReverting: boolean;
}

export default function RevertModal({
  isOpen,
  onClose,
  order,
  prevStatus,
  reason,
  onReasonChange,
  onConfirm,
  isReverting,
}: RevertModalProps) {
  return (
    <Modal isOpen={isOpen} onClose={onClose} title="이전 단계로 되돌리기">
      <ModalBody>
        <div className="space-y-4">
          <p className="text-sm text-gray-600 dark:text-gray-400">
            <span className="font-medium text-gray-900 dark:text-white">{order.orderNumber}</span> 주문을 이전 단계로 되돌립니다.
          </p>
          <div className="flex items-center gap-2">
            <StatusBadge status={order.status} />
            <span className="text-gray-400">→</span>
            {prevStatus && (
              <span className={`text-xs px-2 py-1 rounded-full font-medium ${ORDER_STATUS_COLORS[prevStatus]}`}>
                {ORDER_STATUS_LABELS[prevStatus]}
              </span>
            )}
          </div>
          <div className="bg-yellow-50 dark:bg-yellow-900/20 rounded-lg p-3">
            <p className="text-xs text-yellow-700 dark:text-yellow-400">
              관련 타임스탬프가 초기화될 수 있습니다. 신중하게 진행해 주세요.
            </p>
          </div>
          <div>
            <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">
              되돌리기 사유 <span className="text-red-500">*</span>
            </label>
            <textarea
              value={reason}
              onChange={(e) => onReasonChange(e.target.value)}
              rows={3}
              placeholder="되돌리기 사유를 입력하세요..."
              className="w-full px-3 py-2 border border-gray-300 dark:border-gray-600 dark:bg-gray-700 dark:text-white rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
            />
          </div>
        </div>
      </ModalBody>
      <ModalFooter>
        <Button variant="secondary" onClick={onClose} disabled={isReverting}>
          취소
        </Button>
        <Button onClick={onConfirm} disabled={isReverting || !reason.trim()}>
          {isReverting ? (
            <>
              <Loader2 className="w-4 h-4 animate-spin mr-1" />
              되돌리는 중...
            </>
          ) : (
            "되돌리기 확인"
          )}
        </Button>
      </ModalFooter>
    </Modal>
  );
}
