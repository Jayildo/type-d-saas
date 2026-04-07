"use client";

import {
  Button,
  Input,
  Modal,
  ModalBody,
  ModalFooter,
} from "@/components/ui";

export interface TrackingModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSubmit: () => void;
  isProcessing: boolean;
  cnCarrier: string;
  onCarrierChange: (value: string) => void;
  cnTrackingNumber: string;
  onTrackingNumberChange: (value: string) => void;
}

export function TrackingModal({
  isOpen,
  onClose,
  onSubmit,
  isProcessing,
  cnCarrier,
  onCarrierChange,
  cnTrackingNumber,
  onTrackingNumberChange,
}: TrackingModalProps) {
  return (
    <Modal isOpen={isOpen} onClose={onClose} title="운송장 입력" size="md">
      <ModalBody>
        <div className="space-y-4">
          <Input
            label="택배사"
            placeholder="예: 순풍, 중통, 원통"
            value={cnCarrier}
            onChange={(e) => onCarrierChange(e.target.value)}
          />
          <Input
            label="운송장 번호"
            placeholder="운송장 번호를 입력하세요"
            value={cnTrackingNumber}
            onChange={(e) => onTrackingNumberChange(e.target.value)}
          />
        </div>
      </ModalBody>
      <ModalFooter>
        <Button variant="ghost" onClick={onClose}>
          취소
        </Button>
        <Button
          onClick={onSubmit}
          isLoading={isProcessing}
          disabled={!cnTrackingNumber.trim()}
        >
          등록
        </Button>
      </ModalFooter>
    </Modal>
  );
}
