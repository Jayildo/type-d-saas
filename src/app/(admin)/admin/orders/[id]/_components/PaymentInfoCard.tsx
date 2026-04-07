"use client";

import { CreditCard, Banknote } from "lucide-react";
import { Button } from "@/components/ui";
import { OrderStatus } from "@/types";
import { formatCurrency, formatDate } from "@/lib/utils";
import { OrderDetailData, PAYMENT_METHOD_LABELS, PAYMENT_STATUS_LABELS } from "./types";

interface PaymentInfoCardProps {
  order: Pick<
    OrderDetailData,
    | "totalAmount"
    | "shippingFee"
    | "extraServiceFee"
    | "payment"
    | "status"
    | "extraInspection"
    | "repackaging"
    | "extraPhotos"
  >;
  onSetPrice: () => void;
}

export default function PaymentInfoCard({ order, onSetPrice }: PaymentInfoCardProps) {
  return (
    <div className="bg-white dark:bg-gray-800 rounded-xl shadow-sm border dark:border-gray-700">
      <div className="px-6 py-4 border-b dark:border-gray-700 flex items-center gap-2">
        <CreditCard className="w-5 h-5 text-gray-600 dark:text-gray-400" />
        <h2 className="font-semibold text-gray-900 dark:text-white">결제 정보</h2>
      </div>
      <div className="p-6 space-y-3">
        {order.totalAmount !== null ? (
          <>
            <div>
              <p className="text-xs text-gray-500 dark:text-gray-400">총 결제금액</p>
              <p className="text-lg font-bold text-gray-900 dark:text-white">
                {formatCurrency(order.totalAmount)}
              </p>
            </div>
            <div className="grid grid-cols-2 gap-3">
              {order.shippingFee !== null && (
                <div>
                  <p className="text-xs text-gray-500 dark:text-gray-400">배송비</p>
                  <p className="text-sm text-gray-900 dark:text-white">{formatCurrency(order.shippingFee)}</p>
                </div>
              )}
              {order.extraServiceFee !== null && (
                <div>
                  <p className="text-xs text-gray-500 dark:text-gray-400">부가서비스</p>
                  <p className="text-sm text-gray-900 dark:text-white">{formatCurrency(order.extraServiceFee)}</p>
                </div>
              )}
            </div>
          </>
        ) : (
          <div className="text-center py-2">
            <p className="text-sm text-gray-400 dark:text-gray-500 mb-2">금액 미설정</p>
            {order.status === OrderStatus.INSPECTED && (
              <Button variant="secondary" onClick={onSetPrice}>
                <Banknote className="w-4 h-4 mr-1" />
                금액 설정
              </Button>
            )}
          </div>
        )}
        {order.payment && (
          <>
            <div className="pt-2 border-t dark:border-gray-700">
              <p className="text-xs text-gray-500 dark:text-gray-400">결제수단</p>
              <p className="text-sm text-gray-900 dark:text-white">
                {PAYMENT_METHOD_LABELS[order.payment.method] || order.payment.method}
              </p>
            </div>
            <div>
              <p className="text-xs text-gray-500 dark:text-gray-400">결제상태</p>
              <p className="text-sm text-gray-900 dark:text-white">
                {PAYMENT_STATUS_LABELS[order.payment.status] || order.payment.status}
              </p>
            </div>
            {order.payment.paidAt && (
              <div>
                <p className="text-xs text-gray-500 dark:text-gray-400">결제일시</p>
                <p className="text-sm text-gray-900 dark:text-white">{formatDate(order.payment.paidAt, "long")}</p>
              </div>
            )}
          </>
        )}
        <div className="pt-2 border-t dark:border-gray-700 space-y-1">
          <p className="text-xs text-gray-500 dark:text-gray-400">부가서비스</p>
          <div className="flex flex-wrap gap-1">
            {order.extraInspection && (
              <span className="text-xs bg-blue-100 text-blue-700 px-2 py-0.5 rounded">정밀검수</span>
            )}
            {order.repackaging && (
              <span className="text-xs bg-green-100 text-green-700 px-2 py-0.5 rounded">재포장</span>
            )}
            {order.extraPhotos && (
              <span className="text-xs bg-purple-100 text-purple-700 px-2 py-0.5 rounded">추가사진</span>
            )}
            {!order.extraInspection && !order.repackaging && !order.extraPhotos && (
              <span className="text-xs text-gray-400">없음</span>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
