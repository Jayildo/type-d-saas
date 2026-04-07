"use client";

import { ShoppingCart, Package } from "lucide-react";
import { Alert } from "@/components/ui";
import { cn } from "@/lib/utils";
import type { ServiceMode } from "./constants";

interface ServiceSelectorProps {
  purchaseChecked: boolean;
  shippingChecked: boolean;
  onPurchaseToggle: () => void;
  onShippingToggle: () => void;
  serviceMode: ServiceMode | null;
}

export function ServiceSelector({
  purchaseChecked,
  shippingChecked,
  onPurchaseToggle,
  onShippingToggle,
  serviceMode,
}: ServiceSelectorProps) {
  return (
    <>
      <p className="text-sm text-gray-500 mb-4">
        이용할 서비스를 선택해주세요. 복수 선택 가능합니다.
      </p>
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
        <button
          type="button"
          onClick={onPurchaseToggle}
          className={cn(
            "flex items-center gap-4 p-5 border-2 rounded-xl transition-all text-left",
            purchaseChecked
              ? "border-blue-500 bg-blue-50"
              : "border-gray-200 hover:border-blue-300"
          )}
        >
          <input
            type="checkbox"
            checked={purchaseChecked}
            readOnly
            className="w-5 h-5 text-blue-600 rounded border-gray-300"
          />
          <div>
            <div className="flex items-center gap-2">
              <ShoppingCart
                className={cn(
                  "w-5 h-5",
                  purchaseChecked ? "text-blue-600" : "text-gray-400"
                )}
              />
              <span className="font-semibold text-gray-900">구매대행</span>
            </div>
            <p className="text-sm text-gray-500 mt-1">
              중국 쇼핑몰 상품을 대신 구매
            </p>
          </div>
        </button>

        <button
          type="button"
          onClick={onShippingToggle}
          className={cn(
            "flex items-center gap-4 p-5 border-2 rounded-xl transition-all text-left",
            shippingChecked
              ? "border-blue-500 bg-blue-50"
              : "border-gray-200 hover:border-blue-300"
          )}
        >
          <input
            type="checkbox"
            checked={shippingChecked}
            readOnly
            className="w-5 h-5 text-blue-600 rounded border-gray-300"
          />
          <div>
            <div className="flex items-center gap-2">
              <Package
                className={cn(
                  "w-5 h-5",
                  shippingChecked ? "text-blue-600" : "text-gray-400"
                )}
              />
              <span className="font-semibold text-gray-900">배송대행</span>
            </div>
            <p className="text-sm text-gray-500 mt-1">
              중국에서 한국으로 배송 대행
            </p>
          </div>
        </button>
      </div>

      {!serviceMode && (
        <p className="mt-3 text-sm text-amber-600">
          최소 하나의 서비스를 선택해주세요.
        </p>
      )}

      {serviceMode === "both" && (
        <Alert variant="info" className="mt-4">
          구매대행 + 배송대행을 동시에 신청합니다. 구매 완료 후 창고 도착 시
          배송대행 주문이 자동으로 생성됩니다.
        </Alert>
      )}
    </>
  );
}
