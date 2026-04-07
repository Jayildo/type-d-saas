"use client";

import { Plus, Trash2, ExternalLink } from "lucide-react";
import { UseFormReturn, useFieldArray } from "react-hook-form";
import {
  Button,
  Input,
  Select,
  Card,
  CardHeader,
  CardTitle,
  CardBody,
  Alert,
} from "@/components/ui";
import { cn } from "@/lib/utils";
import type { CreatePurchaseOrderInput } from "@/lib/validations";
import { CATEGORIES } from "./constants";
import type { Warehouse } from "./constants";
import { StepBadge } from "./StepBadge";
import { StickyFooter } from "./StickyFooter";

interface PurchaseOrderFormProps {
  form: UseFormReturn<CreatePurchaseOrderInput>;
  warehouses: Warehouse[];
  isLoading: boolean;
  onSubmit: () => void;
  onCancel: () => void;
}

export function PurchaseOrderForm({
  form,
  warehouses,
  isLoading,
  onSubmit,
  onCancel,
}: PurchaseOrderFormProps) {
  const { fields: items, append, remove } = useFieldArray({
    control: form.control,
    name: "items",
  });

  return (
    <form
      onSubmit={(e) => {
        e.preventDefault();
        onSubmit();
      }}
    >
      <Alert variant="info" className="mb-6">
        <strong>구매대행 신청 안내</strong>
        <br />
        중국 쇼핑몰 상품 URL과 옵션, 수량을 입력해주세요. 담당자가 확인 후
        견적을 안내드립니다.
      </Alert>

      {/* Purchase items */}
      <Card className="mb-4">
        <CardHeader>
          <div className="flex items-center gap-3">
            <StepBadge step={1} />
            <CardTitle>구매 상품 정보</CardTitle>
          </div>
          <Button
            type="button"
            variant="secondary"
            size="sm"
            onClick={() =>
              append({
                productUrl: "",
                productName: "",
                productOptions: "",
                category: "",
                quantity: 1,
                note: "",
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
                  "space-y-4 p-4 bg-gray-50 rounded-lg",
                  index > 0 && "mt-4"
                )}
              >
                <div className="flex items-center justify-between">
                  <span className="font-semibold text-gray-900 flex items-center gap-2">
                    <span className="w-6 h-6 bg-blue-500 text-white rounded-full flex items-center justify-center text-sm">
                      {index + 1}
                    </span>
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

                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1.5">
                    상품 URL <span className="text-red-500">*</span>
                  </label>
                  <div className="flex gap-2">
                    <Input
                      placeholder="https://item.taobao.com/... 또는 1688, Tmall 링크"
                      className="flex-1"
                      {...form.register(`items.${index}.productUrl`)}
                      error={
                        form.formState.errors.items?.[index]?.productUrl
                          ?.message
                      }
                    />
                    {form.watch(`items.${index}.productUrl`) && (
                      <Button
                        type="button"
                        variant="secondary"
                        size="sm"
                        onClick={() =>
                          window.open(
                            form.getValues(`items.${index}.productUrl`),
                            "_blank"
                          )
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
                    {...form.register(`items.${index}.productName`)}
                    error={
                      form.formState.errors.items?.[index]?.productName?.message
                    }
                  />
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
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <Input
                    label="옵션 (색상, 사이즈 등)"
                    placeholder="예: 색상: 검정, 사이즈: M"
                    {...form.register(`items.${index}.productOptions`)}
                  />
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
                </div>

                <Input
                  label="비고 (선택)"
                  placeholder="상품 관련 추가 요청사항"
                  {...form.register(`items.${index}.note`)}
                />
              </div>
            ))}
          </div>
        </CardBody>
      </Card>

      {/* Warehouse */}
      <Card className="mb-4">
        <CardHeader>
          <div className="flex items-center gap-3">
            <StepBadge step={2} />
            <CardTitle>도착 창고</CardTitle>
          </div>
        </CardHeader>
        <CardBody>
          <Select
            options={warehouses
              .filter((w) => w.location === "WEIHAI")
              .map((w) => ({
                value: w.id,
                label: `${w.name} (${w.city})`,
              }))}
            placeholder="창고 선택"
            {...form.register("destinationWarehouseId")}
            error={form.formState.errors.destinationWarehouseId?.message}
          />
          <p className="mt-1.5 text-xs text-gray-500">
            구매대행 상품은 중국 웨이하이 창고로 도착합니다.
          </p>
        </CardBody>
      </Card>

      {/* Note */}
      <Card className="mb-4">
        <CardHeader>
          <div className="flex items-center gap-3">
            <StepBadge step={3} />
            <CardTitle>요청사항</CardTitle>
          </div>
        </CardHeader>
        <CardBody>
          <textarea
            className="w-full px-3 py-2 border border-gray-300 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
            rows={3}
            placeholder="구매 시 요청사항이 있으시면 입력해주세요."
            {...form.register("customerNote")}
          />
        </CardBody>
      </Card>

      <StickyFooter
        leftContent={
          <>
            <span>총 </span>
            <span className="font-semibold text-gray-900">{items.length}</span>
            <span>개 상품</span>
          </>
        }
        onCancel={onCancel}
        submitLabel="구매대행 신청"
        isLoading={isLoading}
      />
    </form>
  );
}
