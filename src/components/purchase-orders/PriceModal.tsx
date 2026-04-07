"use client";

import {
  Button,
  Input,
  Modal,
  ModalBody,
  ModalFooter,
} from "@/components/ui";
import { formatCurrency } from "@/lib/utils";

export interface PriceModalItem {
  itemId: string;
  unitPriceCNY: string;
}

export interface PriceModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSubmit: () => void;
  isProcessing: boolean;
  orderItems: Array<{
    id: string;
    productName: string;
    quantity: number;
  }>;
  items: PriceModalItem[];
  onItemChange: (itemId: string, value: string) => void;
  domesticShippingCNY: string;
  onDomesticShippingChange: (value: string) => void;
  purchaseFeeKRW: string;
  onPurchaseFeeChange: (value: string) => void;
  exchangeRate: string;
  onExchangeRateChange: (value: string) => void;
}

export function PriceModal({
  isOpen,
  onClose,
  onSubmit,
  isProcessing,
  orderItems,
  items,
  onItemChange,
  domesticShippingCNY,
  onDomesticShippingChange,
  purchaseFeeKRW,
  onPurchaseFeeChange,
  exchangeRate,
  onExchangeRateChange,
}: PriceModalProps) {
  const totalProductCost = items.reduce((sum, item) => {
    const orderItem = orderItems.find((i) => i.id === item.itemId);
    return sum + (parseFloat(item.unitPriceCNY) || 0) * (orderItem?.quantity || 0);
  }, 0);

  const rate = parseFloat(exchangeRate) || 0;
  const shipping = parseFloat(domesticShippingCNY) || 0;
  const fee = parseFloat(purchaseFeeKRW) || 0;
  const totalKRW = (totalProductCost + shipping) * rate + fee;

  return (
    <Modal isOpen={isOpen} onClose={onClose} title="가격 설정" size="lg">
      <ModalBody>
        <div className="space-y-4">
          <p className="text-sm text-gray-500">각 상품의 단가(CNY)를 입력하세요.</p>

          <div className="space-y-2">
            {items.map((item) => {
              const orderItem = orderItems.find((i) => i.id === item.itemId);
              return (
                <div key={item.itemId} className="flex items-center gap-3">
                  <span className="text-sm text-gray-600 flex-1 min-w-0 truncate">
                    {orderItem?.productName} (x{orderItem?.quantity})
                  </span>
                  <div className="w-32">
                    <Input
                      type="number"
                      min="0"
                      step="0.01"
                      placeholder="단가 (CNY)"
                      value={item.unitPriceCNY}
                      onChange={(e) => onItemChange(item.itemId, e.target.value)}
                    />
                  </div>
                </div>
              );
            })}
          </div>

          <hr className="border-gray-200 dark:border-gray-700" />

          <Input
            label="중국 내 배송비 (CNY)"
            type="number"
            min="0"
            step="0.01"
            value={domesticShippingCNY}
            onChange={(e) => onDomesticShippingChange(e.target.value)}
          />
          <Input
            label="구매수수료 (KRW)"
            type="number"
            min="0"
            step="100"
            value={purchaseFeeKRW}
            onChange={(e) => onPurchaseFeeChange(e.target.value)}
          />
          <Input
            label="적용 환율 (1 CNY = ? KRW)"
            type="number"
            min="0"
            step="0.01"
            value={exchangeRate}
            onChange={(e) => onExchangeRateChange(e.target.value)}
          />

          {rate > 0 && (
            <div className="bg-gray-50 dark:bg-gray-800 rounded-lg p-3 text-sm space-y-1">
              <div className="flex justify-between text-gray-500">
                <span>상품 총액</span>
                <span>{formatCurrency(totalProductCost, "CNY")}</span>
              </div>
              <div className="flex justify-between font-semibold text-blue-600">
                <span>예상 총 결제액</span>
                <span>{formatCurrency(totalKRW)}</span>
              </div>
            </div>
          )}
        </div>
      </ModalBody>
      <ModalFooter>
        <Button variant="secondary" onClick={onClose}>
          취소
        </Button>
        <Button onClick={onSubmit} isLoading={isProcessing}>
          가격 설정
        </Button>
      </ModalFooter>
    </Modal>
  );
}
