"use client";

import { ArrowLeft, Banknote, RotateCcw, CreditCard, XCircle } from "lucide-react";
import { Button, StatusBadge } from "@/components/ui";
import { OrderStatus, ORDER_STATUS_LABELS } from "@/types";
import { OrderDetailData } from "./types";

interface OrderDetailHeaderProps {
  order: OrderDetailData;
  nextStatus: OrderStatus | undefined;
  isRevertible: boolean;
  isFinalOrCancelled: boolean;
  onBack: () => void;
  onStatusChange: (status: OrderStatus) => void;
  onPaymentConfirm: () => void;
  onRevert: () => void;
  onRefund: () => void;
  onCancel: () => void;
  onSetPrice: () => void;
}

export default function OrderDetailHeader({
  order,
  nextStatus,
  isRevertible,
  isFinalOrCancelled,
  onBack,
  onStatusChange,
  onPaymentConfirm,
  onRevert,
  onRefund,
  onCancel,
}: OrderDetailHeaderProps) {
  return (
    <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
      <div className="flex items-center gap-3">
        <button
          onClick={onBack}
          className="p-2 hover:bg-gray-100 dark:hover:bg-gray-700 rounded-lg transition-colors"
        >
          <ArrowLeft className="w-5 h-5 text-gray-600 dark:text-gray-400" />
        </button>
        <div>
          <h1 className="text-xl font-bold text-gray-900 dark:text-white">
            주문 {order.orderNumber}
          </h1>
          <p className="text-sm text-gray-500 dark:text-gray-400">
            트래킹: {order.trackingNumber}
          </p>
        </div>
        <StatusBadge status={order.status} />
      </div>
      {!isFinalOrCancelled && (
        <div className="flex items-center gap-2">
          {order.status === OrderStatus.PAYMENT_PENDING ? (
            <Button onClick={onPaymentConfirm}>
              <Banknote className="w-4 h-4 mr-1" />
              입금 확인
            </Button>
          ) : (
            nextStatus && (
              <Button onClick={() => onStatusChange(nextStatus)}>
                {ORDER_STATUS_LABELS[nextStatus]}(으)로 변경
              </Button>
            )
          )}
          {isRevertible && (
            <Button variant="secondary" onClick={onRevert}>
              <RotateCcw className="w-4 h-4 mr-1" />
              이전 단계로 되돌리기
            </Button>
          )}
          {["PAYMENT_COMPLETED", "PACKING", "SHIPPED", "DELIVERED"].includes(order.status) && (
            <Button
              variant="secondary"
              className="text-orange-600 hover:text-orange-700 border-orange-200 dark:border-orange-800"
              onClick={onRefund}
            >
              <CreditCard className="w-4 h-4 mr-1" />
              환불 처리
            </Button>
          )}
          <Button
            variant="secondary"
            className="text-red-600 hover:text-red-700 border-red-200 dark:border-red-800"
            onClick={onCancel}
          >
            <XCircle className="w-4 h-4 mr-1" />
            취소
          </Button>
        </div>
      )}
    </div>
  );
}
