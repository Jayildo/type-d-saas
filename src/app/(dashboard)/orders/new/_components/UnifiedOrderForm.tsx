"use client";

import { ExternalLink } from "lucide-react";
import { UseFormReturn } from "react-hook-form";
import {
  Button,
  Input,
  Select,
  Card,
  CardHeader,
  CardTitle,
  CardBody,
} from "@/components/ui";
import type { UnifiedOrderInput } from "@/lib/validations";
import { CATEGORIES } from "./constants";
import type { Address, Warehouse } from "./constants";
import { StepBadge } from "./StepBadge";
import { ShippingMethodPicker } from "./ShippingMethodPicker";
import { AddressSelector, AddressSelectorHeader } from "./AddressSelector";
import { StickyFooter } from "./StickyFooter";

interface UnifiedOrderFormProps {
  form: UseFormReturn<UnifiedOrderInput>;
  addresses: Address[];
  warehouses: Warehouse[];
  selectedAddress: Address | null;
  onAddressSelect: (addressId: string) => void;
  onNewAddress: () => void;
  isLoading: boolean;
  onSubmit: () => void;
  onCancel: () => void;
}

export function UnifiedOrderForm({
  form,
  addresses,
  warehouses: _warehouses,
  selectedAddress,
  onAddressSelect,
  onNewAddress,
  isLoading,
  onSubmit,
  onCancel,
}: UnifiedOrderFormProps) {
  const shippingMethod = form.watch("shippingMethod");

  return (
    <form
      onSubmit={(e) => {
        e.preventDefault();
        onSubmit();
      }}
    >
      {/* Purchase section */}
      <Card className="mb-4">
        <CardHeader>
          <div className="flex items-center gap-3">
            <StepBadge step={1} />
            <CardTitle>구매 상품 정보</CardTitle>
          </div>
        </CardHeader>
        <CardBody>
          <div className="space-y-4">
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1.5">
                상품 URL <span className="text-red-500">*</span>
              </label>
              <div className="flex gap-2">
                <Input
                  placeholder="https://item.taobao.com/... 또는 1688, Tmall 링크"
                  className="flex-1"
                  {...form.register("productUrl")}
                  error={form.formState.errors.productUrl?.message}
                />
                {form.watch("productUrl") && (
                  <Button
                    type="button"
                    variant="secondary"
                    size="sm"
                    onClick={() =>
                      window.open(form.getValues("productUrl"), "_blank")
                    }
                  >
                    <ExternalLink className="w-4 h-4" />
                  </Button>
                )}
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <Input
                label="상품명"
                required
                placeholder="예: 무선 이어폰"
                {...form.register("productName")}
                error={form.formState.errors.productName?.message}
              />
              <Select
                label="카테고리"
                required
                options={CATEGORIES}
                placeholder="선택하세요"
                {...form.register("category")}
                error={form.formState.errors.category?.message}
              />
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <Input
                label="옵션 (색상, 사이즈 등)"
                placeholder="예: 색상: 검정, 사이즈: M"
                {...form.register("productOptions")}
              />
              <Input
                label="수량"
                required
                type="number"
                min={1}
                {...form.register("quantity", { valueAsNumber: true })}
                error={form.formState.errors.quantity?.message}
              />
            </div>

            <textarea
              className="w-full px-3 py-2 border border-gray-300 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
              rows={2}
              placeholder="구매 관련 요청사항 (선택)"
              {...form.register("customerNote")}
            />
          </div>
        </CardBody>
      </Card>

      {/* Shipping method */}
      <Card className="mb-4">
        <CardHeader>
          <div className="flex items-center gap-3">
            <StepBadge step={2} />
            <CardTitle>배송 방법</CardTitle>
          </div>
        </CardHeader>
        <CardBody>
          <p className="text-sm text-gray-500 mb-4">
            구매 완료 후 창고 도착 시 선택한 배송 방법으로 자동 출고됩니다.
          </p>
          <ShippingMethodPicker
            value={shippingMethod}
            onChange={(method) => form.setValue("shippingMethod", method)}
          />
        </CardBody>
      </Card>

      {/* Address selection */}
      <Card className="mb-4">
        <CardHeader>
          <div className="flex items-center gap-3">
            <StepBadge step={3} />
            <CardTitle>배송지 선택</CardTitle>
          </div>
          <AddressSelectorHeader onNewAddress={onNewAddress} />
        </CardHeader>
        <CardBody>
          <AddressSelector
            addresses={addresses}
            selectedAddress={selectedAddress}
            registerProps={form.register("shippingAddressId")}
            onSelect={onAddressSelect}
            onNewAddress={onNewAddress}
          />
        </CardBody>
      </Card>

      <StickyFooter
        leftContent={<span>구매대행 + 배송대행 통합 주문</span>}
        onCancel={onCancel}
        submitLabel="통합 주문 신청"
        isLoading={isLoading}
      />
    </form>
  );
}
