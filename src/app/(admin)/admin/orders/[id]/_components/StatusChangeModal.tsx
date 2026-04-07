"use client";

import { Loader2 } from "lucide-react";
import { Button, StatusBadge, Modal, ModalBody, ModalFooter } from "@/components/ui";
import { OrderStatus, ORDER_STATUS_LABELS, ORDER_STATUS_COLORS } from "@/types";
import { OrderDetailData } from "./types";

interface StatusChangeModalProps {
  isOpen: boolean;
  onClose: () => void;
  order: Pick<OrderDetailData, "orderNumber" | "status">;
  targetStatus: OrderStatus | null;
  note: string;
  onNoteChange: (value: string) => void;
  onConfirm: () => void;
  isUpdating: boolean;
}

export default function StatusChangeModal({
  isOpen,
  onClose,
  order,
  targetStatus,
  note,
  onNoteChange,
  onConfirm,
  isUpdating,
}: StatusChangeModalProps) {
  return (
    <Modal isOpen={isOpen} onClose={onClose} title="주문 상태 변경">
      <ModalBody>
        <div className="space-y-4">
          <div>
            <p className="text-sm text-gray-600 dark:text-gray-400">
              <span className="font-medium text-gray-900 dark:text-white">{order.orderNumber}</span> 주문의 상태를 변경합니다.
            </p>
          </div>
          <div className="flex items-center gap-2">
            <StatusBadge status={order.status} />
            <span className="text-gray-400">→</span>
            {targetStatus && (
              <span className={`text-xs px-2 py-1 rounded-full font-medium ${ORDER_STATUS_COLORS[targetStatus]}`}>
                {ORDER_STATUS_LABELS[targetStatus]}
              </span>
            )}
          </div>
          <div>
            <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">
              메모 (선택)
            </label>
            <textarea
              value={note}
              onChange={(e) => onNoteChange(e.target.value)}
              rows={3}
              placeholder="상태 변경 사유를 입력하세요..."
              className="w-full px-3 py-2 border border-gray-300 dark:border-gray-600 dark:bg-gray-700 dark:text-white rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
            />
          </div>
        </div>
      </ModalBody>
      <ModalFooter>
        <Button variant="secondary" onClick={onClose} disabled={isUpdating}>
          취소
        </Button>
        <Button onClick={onConfirm} disabled={isUpdating}>
          {isUpdating ? (
            <>
              <Loader2 className="w-4 h-4 animate-spin mr-1" />
              변경 중...
            </>
          ) : (
            "상태 변경"
          )}
        </Button>
      </ModalFooter>
    </Modal>
  );
}
