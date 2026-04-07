"use client";

import {
  Button,
  Input,
  Modal,
  ModalBody,
  ModalFooter,
} from "@/components/ui";
import { formatCurrency } from "@/lib/utils";

export interface PaymentModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSubmit: () => void;
  isProcessing: boolean;
  totalAmountKRW: number | null;
  depositorName: string;
  onDepositorNameChange: (value: string) => void;
}

export function PaymentModal({
  isOpen,
  onClose,
  onSubmit,
  isProcessing,
  totalAmountKRW,
  depositorName,
  onDepositorNameChange,
}: PaymentModalProps) {
  return (
    <Modal isOpen={isOpen} onClose={onClose} title="입금 확인">
      <ModalBody>
        <div className="space-y-4">
          {totalAmountKRW != null && (
            <div className="bg-blue-50 dark:bg-blue-900/20 rounded-lg p-3 text-sm">
              <span className="text-blue-600">결제 금액: </span>
              <span className="font-semibold text-blue-800 dark:text-blue-300">
                {formatCurrency(totalAmountKRW)}
              </span>
            </div>
          )}
          <Input
            label="입금자명"
            required
            value={depositorName}
            onChange={(e) => onDepositorNameChange(e.target.value)}
            placeholder="입금자명을 입력하세요"
          />
        </div>
      </ModalBody>
      <ModalFooter>
        <Button variant="secondary" onClick={onClose}>
          취소
        </Button>
        <Button
          onClick={onSubmit}
          isLoading={isProcessing}
          disabled={!depositorName.trim()}
        >
          입금 확인
        </Button>
      </ModalFooter>
    </Modal>
  );
}
