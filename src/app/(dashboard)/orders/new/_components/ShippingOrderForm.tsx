"use client";

import { Plus, Trash2, Check, AlertCircle } from "lucide-react";
import { UseFormReturn, useFieldArray } from "react-hook-form";
import {
  Button,
  Input,
  Select,
  Card,
  CardHeader,
  CardTitle,
  CardBody,
} from "@/components/ui";
import { CustomsAlert } from "@/components/ui/CustomsAlert";
import { cn } from "@/lib/utils";
import type { CreateOrderInput } from "@/lib/validations";
import { CATEGORIES } from "./constants";
import type { Address, Warehouse } from "./constants";
import { StepBadge } from "./StepBadge";
import { ShippingMethodPicker } from "./ShippingMethodPicker";
import { AddressSelector, AddressSelectorHeader } from "./AddressSelector";
import { ExtraServicesCard } from "./ExtraServicesCard";
import { StickyFooter } from "./StickyFooter";

interface ShippingOrderFormProps {
  form: UseFormReturn<CreateOrderInput>;
  addresses: Address[];
  warehouses: Warehouse[];
  selectedAddress: Address | null;
  onAddressSelect: (addressId: string) => void;
  onNewAddress: () => void;
  trackingStatus: "idle" | "checking" | "available" | "duplicate" | "error";
  trackingError: string | null;
  checkTrackingNumber: () => void;
  isLoading: boolean;
  onSubmit: () => void;
  onCancel: () => void;
}

export function ShippingOrderForm({
  form,
  addresses,
  warehouses,
  selectedAddress,
  onAddressSelect,
  onNewAddress,
  trackingStatus,
  trackingError,
  checkTrackingNumber,
  isLoading,
  onSubmit,
  onCancel,
}: ShippingOrderFormProps) {
  const { fields: items, append, remove } = useFieldArray({
    control: form.control,
    name: "items",
  });

  const shippingMethod = form.watch("shippingMethod");

  const calculateTotalDeclaredValue = () => {
    const watchedItems = form.watch("items");
    return watchedItems.reduce(
      (sum, item) => sum + (item.quantity || 0) * (item.unitPrice || 0),
      0
    );
  };

  const calculateExtraServiceFee = () => {
    let total = 0;
    if (form.watch("extraInspection")) total += 3000;
    if (form.watch("repackaging")) total += 2000;
    if (form.watch("extraPhotos")) total += 1000;
    return total;
  };

  return (
    <form
      onSubmit={(e) => {
        e.preventDefault();
        onSubmit();
      }}
    >
      {/* Tracking */}
      <Card className="mb-4">
        <CardHeader>
          <div className="flex items-center gap-3">
            <StepBadge step={1} />
            <CardTitle>트래킹 정보</CardTitle>
          </div>
        </CardHeader>
        <CardBody>
          <div className="space-y-4">
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1.5">
                중국 내 트래킹번호 <span className="text-red-500">*</span>
              </label>
              <div className="flex gap-2">
                <Input
                  placeholder="예: SF1234567890"
                  className="flex-1"
                  {...form.register("trackingNumber")}
                  error={form.formState.errors.trackingNumber?.message}
                />
                <Button
                  type="button"
                  variant="secondary"
                  onClick={checkTrackingNumber}
                  isLoading={trackingStatus === "checking"}
                >
                  중복확인
                </Button>
              </div>
              <p className="mt-1.5 text-xs text-gray-500">
                쇼핑몰에서 받은 운송장 번호를 입력해주세요
              </p>

              {trackingStatus === "available" && (
                <div className="mt-2 flex items-center gap-2 text-sm text-green-600 bg-green-50 px-3 py-2 rounded-lg">
                  <Check className="w-4 h-4" />
                  사용 가능한 트래킹번호입니다.
                </div>
              )}
              {trackingStatus === "duplicate" && (
                <div className="mt-2 flex items-center gap-2 text-sm text-red-600 bg-red-50 px-3 py-2 rounded-lg">
                  <AlertCircle className="w-4 h-4" />
                  이미 등록된 트래킹번호입니다.
                </div>
              )}
              {trackingStatus === "error" && (
                <div className="mt-2 flex items-center gap-2 text-sm text-red-600 bg-red-50 px-3 py-2 rounded-lg">
                  <AlertCircle className="w-4 h-4" />
                  {trackingError}
                </div>
              )}
            </div>

            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1.5">
                입고 창고 <span className="text-red-500">*</span>
              </label>
              <Select
                options={warehouses.map((w) => ({
                  value: w.id,
                  label: `${w.name} (${w.city})`,
                }))}
                placeholder="창고 선택"
                {...form.register("warehouseId")}
                error={form.formState.errors.warehouseId?.message}
              />
            </div>
          </div>
        </CardBody>
      </Card>

      {/* Items */}
      <Card className="mb-4">
        <CardHeader>
          <div className="flex items-center gap-3">
            <StepBadge step={2} />
            <CardTitle>상품 정보</CardTitle>
          </div>
          <Button
            type="button"
            variant="secondary"
            size="sm"
            onClick={() =>
              append({
                productNameKo: "",
                productNameEn: "",
                category: "",
                hsCode: "",
                quantity: 1,
                unitPrice: 0,
              })
            }
          >
            <Plus className="w-4 h-4 mr-1" /> 상품 추가
          </Button>
        </CardHeader>
        <CardBody>
          <div className="space-y-6">
            {items.map((field, index) => (
              <div
                key={field.id}
                className={cn(
                  "space-y-4",
                  index > 0 && "pt-6 border-t border-gray-200"
                )}
              >
                <div className="flex items-center justify-between">
                  <span className="font-semibold text-gray-900">
                    상품 {index + 1}
                  </span>
                  {items.length > 1 && (
                    <Button
                      type="button"
                      variant="ghost"
                      size="sm"
                      onClick={() => remove(index)}
                      className="text-red-500 hover:text-red-700 hover:bg-red-50"
                    >
                      <Trash2 className="w-4 h-4 mr-1" /> 삭제
                    </Button>
                  )}
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <Input
                    label="상품명 (한글)"
                    required
                    placeholder="예: 무선 이어폰"
                    {...form.register(`items.${index}.productNameKo`)}
                    error={
                      form.formState.errors.items?.[index]?.productNameKo
                        ?.message
                    }
                  />
                  <Input
                    label="상품명 (영문)"
                    required
                    placeholder="예: Wireless Earbuds"
                    {...form.register(`items.${index}.productNameEn`)}
                    error={
                      form.formState.errors.items?.[index]?.productNameEn
                        ?.message
                    }
                  />
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <Select
                    label="카테고리"
                    required
                    options={CATEGORIES}
                    placeholder="선택하세요"
                    {...form.register(`items.${index}.category`)}
                    error={
                      form.formState.errors.items?.[index]?.category?.message
                    }
                  />
                  <Input
                    label="HS Code (선택)"
                    placeholder="모르시면 비워두세요"
                    {...form.register(`items.${index}.hsCode`)}
                  />
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <Input
                    label="수량"
                    required
                    type="number"
                    min={1}
                    {...form.register(`items.${index}.quantity`, {
                      valueAsNumber: true,
                    })}
                    error={
                      form.formState.errors.items?.[index]?.quantity?.message
                    }
                  />
                  <Input
                    label="단가 (CNY)"
                    required
                    type="number"
                    step="0.01"
                    min={0}
                    {...form.register(`items.${index}.unitPrice`, {
                      valueAsNumber: true,
                    })}
                    error={
                      form.formState.errors.items?.[index]?.unitPrice?.message
                    }
                  />
                </div>
              </div>
            ))}
          </div>

          {(() => {
            const totalDeclaredValue = form.watch("items").reduce(
              (sum: number, item: { unitPrice: number; quantity: number }) =>
                sum + (item.unitPrice || 0) * (item.quantity || 0),
              0
            );
            return totalDeclaredValue > 0 ? (
              <CustomsAlert
                declaredValueCNY={totalDeclaredValue}
                className="mt-4"
              />
            ) : null;
          })()}
        </CardBody>
      </Card>

      {/* Shipping method */}
      <Card className="mb-4">
        <CardHeader>
          <div className="flex items-center gap-3">
            <StepBadge step={3} />
            <CardTitle>배송 옵션</CardTitle>
          </div>
        </CardHeader>
        <CardBody>
          <label className="block text-sm font-medium text-gray-700 mb-3">
            배송 방법 선택 <span className="text-red-500">*</span>
          </label>
          <ShippingMethodPicker
            value={shippingMethod}
            onChange={(method) => form.setValue("shippingMethod", method)}
          />
        </CardBody>
      </Card>

      {/* Extra services */}
      <Card className="mb-4">
        <CardHeader>
          <div className="flex items-center gap-3">
            <StepBadge step={4} />
            <CardTitle>부가 서비스 (선택)</CardTitle>
          </div>
        </CardHeader>
        <CardBody>
          <ExtraServicesCard form={form} />
        </CardBody>
      </Card>

      {/* Address */}
      <Card className="mb-4">
        <CardHeader>
          <div className="flex items-center gap-3">
            <StepBadge step={5} />
            <CardTitle>수취인 정보</CardTitle>
          </div>
          <AddressSelectorHeader onNewAddress={onNewAddress} />
        </CardHeader>
        <CardBody>
          <AddressSelector
            addresses={addresses}
            selectedAddress={selectedAddress}
            registerProps={form.register("addressId")}
            onSelect={onAddressSelect}
            onNewAddress={onNewAddress}
          />
        </CardBody>
      </Card>

      {/* Note */}
      <Card className="mb-4">
        <CardHeader>
          <div className="flex items-center gap-3">
            <StepBadge step={6} />
            <CardTitle>요청사항</CardTitle>
          </div>
        </CardHeader>
        <CardBody>
          <textarea
            className="w-full px-3 py-2 border border-gray-300 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
            rows={3}
            placeholder="배송 시 요청사항이 있으시면 입력해주세요."
            {...form.register("customerNote")}
          />
        </CardBody>
      </Card>

      <StickyFooter
        leftContent={
          <>
            <span>상품 신고가액: </span>
            <span className="font-semibold text-gray-900">
              ¥{calculateTotalDeclaredValue().toFixed(2)}
            </span>
            {calculateExtraServiceFee() > 0 && (
              <>
                <span className="mx-2">|</span>
                <span>부가서비스: </span>
                <span className="font-semibold text-gray-900">
                  ₩{calculateExtraServiceFee().toLocaleString()}
                </span>
              </>
            )}
          </>
        }
        onCancel={onCancel}
        submitLabel="배송대행 신청"
        isLoading={isLoading}
      />
    </form>
  );
}
