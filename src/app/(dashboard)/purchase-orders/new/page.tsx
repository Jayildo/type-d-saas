"use client";

import { useState, useEffect } from "react";
import { useRouter } from "next/navigation";
import { useForm, useFieldArray } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { Plus, Trash2, ExternalLink, ShoppingCart, Truck } from "lucide-react";
import useSWR from "swr";
import { createPurchaseOrderSchema, type CreatePurchaseOrderInput } from "@/lib/validations";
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

const CATEGORIES = [
  { value: "electronics", label: "전자제품" },
  { value: "clothing", label: "의류" },
  { value: "cosmetics", label: "화장품" },
  { value: "food", label: "식품" },
  { value: "toys", label: "완구" },
  { value: "accessories", label: "잡화" },
  { value: "furniture", label: "가구" },
  { value: "other", label: "기타" },
];

interface Warehouse {
  id: string;
  code: string;
  name: string;
  city: string;
  location: string;
}

interface Address {
  id: string;
  recipientName: string;
  phone: string;
  address1: string;
  address2?: string;
  postalCode: string;
  isDefault: boolean;
}

export default function NewPurchaseOrderPage() {
  const router = useRouter();
  const [isLoading, setIsLoading] = useState(false);
  const [warehouses, setWarehouses] = useState<Warehouse[]>([]);
  const [error, setError] = useState<string | null>(null);
  const { data: addressesRes } = useSWR<{ success: boolean; data: Address[] }>("/api/addresses");
  const addresses = addressesRes?.data ?? [];

  const {
    register,
    control,
    handleSubmit,
    watch,
    setValue,
    formState: { errors },
  } = useForm<CreatePurchaseOrderInput>({
    resolver: zodResolver(createPurchaseOrderSchema),
    defaultValues: {
      items: [
        {
          productUrl: "",
          productName: "",
          productOptions: "",
          category: "",
          quantity: 1,
          note: "",
        },
      ],
      destinationWarehouseId: "",
      customerNote: "",
      includeShipping: false,
      shippingMethod: undefined,
      shippingAddressId: undefined,
    },
  });

  const { fields, append, remove } = useFieldArray({
    control,
    name: "items",
  });

  // 창고 목록 로드
  useEffect(() => {
    const loadWarehouses = async () => {
      try {
        const response = await fetch("/api/warehouses");
        const result = await response.json();
        if (result.success && result.data.length > 0) {
          setWarehouses(result.data);
        }
      } catch {
        console.error("Failed to load warehouses");
      }
    };

    loadWarehouses();
  }, []);

  // 기본 창고 선택 (웨이하이)
  useEffect(() => {
    const weihaiWarehouse = warehouses.find((w) => w.location === "WEIHAI");
    if (weihaiWarehouse) {
      setValue("destinationWarehouseId", weihaiWarehouse.id);
    }
  }, [warehouses, setValue]);

  const onSubmit = async (data: CreatePurchaseOrderInput) => {
    setIsLoading(true);
    setError(null);

    try {
      const response = await fetch("/api/purchase-orders", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(data),
      });

      const result = await response.json();

      if (!result.success) {
        setError(result.error.message);
        return;
      }

      router.push(`/purchase-orders/${result.data.id}?created=true`);
    } catch {
      setError("구매대행 신청 중 오류가 발생했습니다.");
    } finally {
      setIsLoading(false);
    }
  };

  const watchItems = watch("items");
  const watchIncludeShipping = watch("includeShipping");
  const totalQuantity = watchItems?.reduce((sum, item) => sum + (item.quantity || 0), 0) || 0;

  return (
    <div className="max-w-4xl mx-auto pb-24">
      <h1 className="text-2xl font-bold text-gray-900 mb-6">구매대행 신청</h1>

      <Alert variant="info" className="mb-6">
        <strong>구매대행 신청 안내</strong>
        <br />
        중국 쇼핑몰 상품 URL과 옵션, 수량을 입력해주세요. 담당자가 확인 후 견적을 안내드립니다.
      </Alert>

      {error && (
        <Alert variant="error" className="mb-6">
          {error}
        </Alert>
      )}

      <form onSubmit={handleSubmit(onSubmit)}>
        {/* 상품 정보 */}
        <Card className="mb-4">
          <CardHeader>
            <CardTitle>
              <ShoppingCart className="w-5 h-5 inline-block mr-2" />
              구매 상품 정보
            </CardTitle>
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
              {fields.map((field, index) => (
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
                    {fields.length > 1 && (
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
                        {...register(`items.${index}.productUrl`)}
                        error={errors.items?.[index]?.productUrl?.message}
                      />
                      {watchItems[index]?.productUrl && (
                        <Button
                          type="button"
                          variant="secondary"
                          size="sm"
                          onClick={() => window.open(watchItems[index].productUrl, "_blank")}
                        >
                          <ExternalLink className="w-4 h-4" />
                        </Button>
                      )}
                    </div>
                    <p className="mt-1 text-xs text-gray-500">타오바오, 1688, 티몰 등 중국 쇼핑몰 상품 링크</p>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    <Input
                      label="상품명"
                      required
                      placeholder="예: 무선 이어폰"
                      {...register(`items.${index}.productName`)}
                      error={errors.items?.[index]?.productName?.message}
                    />
                    <Select
                      label="카테고리"
                      required
                      options={CATEGORIES}
                      placeholder="선택하세요"
                      {...register(`items.${index}.category`)}
                      error={errors.items?.[index]?.category?.message}
                    />
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    <Input
                      label="옵션 (색상, 사이즈 등)"
                      placeholder="예: 색상: 검정, 사이즈: M"
                      {...register(`items.${index}.productOptions`)}
                    />
                    <Input
                      label="수량"
                      required
                      type="number"
                      min={1}
                      {...register(`items.${index}.quantity`, { valueAsNumber: true })}
                      error={errors.items?.[index]?.quantity?.message}
                    />
                  </div>

                  <Input
                    label="비고 (선택)"
                    placeholder="상품 관련 추가 요청사항"
                    {...register(`items.${index}.note`)}
                  />
                </div>
              ))}
            </div>

            {fields.length === 0 && (
              <div className="text-center py-8 text-gray-500">
                <p className="mb-4">상품을 추가해주세요.</p>
                <Button
                  type="button"
                  variant="secondary"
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
              </div>
            )}
          </CardBody>
        </Card>

        {/* 도착 창고 선택 */}
        <Card className="mb-4">
          <CardHeader>
            <CardTitle>🏭 도착 창고</CardTitle>
          </CardHeader>
          <CardBody>
            <div className="space-y-4">
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1.5">
                  상품 도착 창고 <span className="text-red-500">*</span>
                </label>
                <Select
                  options={warehouses
                    .filter((w) => w.location === "WEIHAI")
                    .map((w) => ({ value: w.id, label: `${w.name} (${w.city})` }))}
                  placeholder="창고 선택"
                  {...register("destinationWarehouseId")}
                  error={errors.destinationWarehouseId?.message}
                />
                <p className="mt-1.5 text-xs text-gray-500">
                  구매대행 상품은 중국 웨이하이 창고로 도착합니다.
                </p>
              </div>
            </div>
          </CardBody>
        </Card>

        {/* 한국 배송 옵션 */}
        <Card className="mb-4">
          <CardHeader>
            <CardTitle>
              <Truck className="w-5 h-5 inline-block mr-2" />
              한국 배송 옵션
            </CardTitle>
          </CardHeader>
          <CardBody>
            <div className="space-y-4">
              <label className="flex items-center gap-3 cursor-pointer">
                <input
                  type="checkbox"
                  className="w-5 h-5 rounded border-gray-300 text-blue-600 focus:ring-blue-500"
                  {...register("includeShipping")}
                />
                <div>
                  <span className="font-medium text-gray-900">한국 배송도 함께 신청</span>
                  <p className="text-xs text-gray-500">체크하면 창고 도착 후 자동으로 한국 배송이 진행됩니다.</p>
                </div>
              </label>

              {watchIncludeShipping && (
                <div className="space-y-4 pl-8 border-l-2 border-blue-200">
                  <Select
                    label="배송 방법"
                    required
                    options={[
                      { value: "AIR", label: "항공 배송" },
                      { value: "SEA", label: "해운 배송" },
                    ]}
                    placeholder="선택하세요"
                    {...register("shippingMethod")}
                    error={errors.shippingAddressId?.message}
                  />
                  <div>
                    <label className="block text-sm font-medium text-gray-700 mb-1.5">
                      배송지 <span className="text-red-500">*</span>
                    </label>
                    {addresses.length > 0 ? (
                      <Select
                        options={addresses.map((a) => ({
                          value: a.id,
                          label: `${a.recipientName} - ${a.address1}${a.address2 ? ` ${a.address2}` : ""} (${a.postalCode})`,
                        }))}
                        placeholder="배송지 선택"
                        {...register("shippingAddressId")}
                        error={errors.shippingAddressId?.message}
                      />
                    ) : (
                      <div className="text-sm text-gray-500 bg-gray-50 rounded-lg p-3">
                        등록된 배송지가 없습니다.{" "}
                        <button
                          type="button"
                          onClick={() => router.push("/settings/addresses")}
                          className="text-blue-600 hover:underline"
                        >
                          배송지 등록하기
                        </button>
                      </div>
                    )}
                  </div>
                </div>
              )}
            </div>
          </CardBody>
        </Card>

        {/* 요청사항 */}
        <Card className="mb-4">
          <CardHeader>
            <CardTitle>📝 요청사항</CardTitle>
          </CardHeader>
          <CardBody>
            <textarea
              className="w-full px-3 py-2 border border-gray-300 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
              rows={3}
              placeholder="구매 시 요청사항이 있으시면 입력해주세요. (예: 여러 색상 섞어서 구매, 특정 옵션 우선 등)"
              {...register("customerNote")}
            />
          </CardBody>
        </Card>

        {/* 안내사항 */}
        <Card className="mb-4">
          <CardHeader>
            <CardTitle>📋 구매대행 진행 안내</CardTitle>
          </CardHeader>
          <CardBody>
            <div className="space-y-3 text-sm text-gray-600">
              <div className="flex items-start gap-3">
                <span className="flex-shrink-0 w-6 h-6 bg-blue-100 text-blue-600 rounded-full flex items-center justify-center text-xs font-semibold">1</span>
                <div>
                  <strong className="text-gray-900">신청 접수</strong>
                  <p>담당자가 상품 URL을 확인하고 구매 가능 여부를 확인합니다.</p>
                </div>
              </div>
              <div className="flex items-start gap-3">
                <span className="flex-shrink-0 w-6 h-6 bg-blue-100 text-blue-600 rounded-full flex items-center justify-center text-xs font-semibold">2</span>
                <div>
                  <strong className="text-gray-900">견적 안내</strong>
                  <p>상품 가격, 중국 내 배송비, 구매대행 수수료가 포함된 견적을 안내드립니다.</p>
                </div>
              </div>
              <div className="flex items-start gap-3">
                <span className="flex-shrink-0 w-6 h-6 bg-blue-100 text-blue-600 rounded-full flex items-center justify-center text-xs font-semibold">3</span>
                <div>
                  <strong className="text-gray-900">결제 및 구매</strong>
                  <p>결제 완료 후 구매를 진행하며, 창고 도착 시 알림을 보내드립니다.</p>
                </div>
              </div>
              <div className="flex items-start gap-3">
                <span className="flex-shrink-0 w-6 h-6 bg-blue-100 text-blue-600 rounded-full flex items-center justify-center text-xs font-semibold">4</span>
                <div>
                  <strong className="text-gray-900">검수 및 보관/배송</strong>
                  <p>창고 도착 후 검수를 진행하며, 보관 또는 배송 출고를 선택할 수 있습니다.</p>
                </div>
              </div>
            </div>
          </CardBody>
        </Card>

        {/* Sticky Footer */}
        <div className="fixed bottom-0 left-0 lg:left-64 right-0 bg-white border-t border-gray-200 px-4 lg:px-6 py-4 flex flex-col sm:flex-row items-center justify-between gap-3 z-30">
          <div className="text-sm text-gray-500">
            <span>총 </span>
            <span className="font-semibold text-gray-900">{fields.length}</span>
            <span>개 상품, </span>
            <span className="font-semibold text-gray-900">{totalQuantity}</span>
            <span>개 수량</span>
          </div>
          <div className="flex gap-3">
            <Button type="button" variant="secondary" onClick={() => router.back()}>
              취소
            </Button>
            <Button type="submit" size="lg" isLoading={isLoading}>
              구매대행 신청
            </Button>
          </div>
        </div>
      </form>
    </div>
  );
}
