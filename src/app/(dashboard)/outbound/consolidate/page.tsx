"use client";

import { useState, useEffect } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { ArrowLeft, Package, MapPin, Boxes } from "lucide-react";
import { Button, Input, Card, CardBody, CardHeader, Alert } from "@/components/ui";
import { cn } from "@/lib/utils";

interface Stock {
  id: string;
  product: {
    id: string;
    sku: string;
    name: string;
    images: string[];
  };
  warehouse: {
    id: string;
    name: string;
    code: string;
  };
  location?: {
    code: string;
  };
  availableQty: number;
  totalQty: number;
}

interface Address {
  id: string;
  recipientName: string;
  phone: string;
  postalCode: string;
  address1: string;
  address2?: string;
  isDefault: boolean;
}

interface SelectedItem {
  stockId: string;
  productId: string;
  productName: string;
  sku: string;
  availableQty: number;
  requestedQty: number;
  warehouseId: string;
  warehouseName: string;
}

const SHIPPING_METHODS = [
  { key: "AIR", label: "항공", description: "빠른 배송 (3-5일)" },
  { key: "SEA_MON_WED_FRI", label: "해운 (월/수/금)", description: "85,000원 / CBM" },
  { key: "SEA_TUE_THU_SUN", label: "해운 (화/목/일)", description: "97,000원 / CBM" },
];

export default function ConsolidatePage() {
  const router = useRouter();

  const [step, setStep] = useState(1);
  const [isLoading, setIsLoading] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // Step 1: 물품 선택
  const [stocks, setStocks] = useState<Stock[]>([]);
  const [selectedItems, setSelectedItems] = useState<SelectedItem[]>([]);

  // Step 2: 배송 정보
  const [shippingMethod, setShippingMethod] = useState("");
  const [addresses, setAddresses] = useState<Address[]>([]);
  const [selectedAddressId, setSelectedAddressId] = useState("");
  const [consolidationNote, setConsolidationNote] = useState("");

  // 전체 재고 로드 (모든 창고)
  useEffect(() => {
    const loadStocks = async () => {
      setIsLoading(true);
      try {
        const response = await fetch("/api/stocks?hasStock=true");
        const result = await response.json();
        if (result.success) {
          setStocks(result.data);
        }
      } catch {
        console.error("Failed to load stocks");
      } finally {
        setIsLoading(false);
      }
    };

    loadStocks();
  }, []);

  // 배송지 로드
  useEffect(() => {
    if (step !== 2) return;

    const loadAddresses = async () => {
      try {
        const response = await fetch("/api/addresses");
        const result = await response.json();
        if (result.success) {
          setAddresses(result.data);
          const defaultAddr = result.data.find((a: Address) => a.isDefault);
          if (defaultAddr) {
            setSelectedAddressId(defaultAddr.id);
          }
        }
      } catch {
        console.error("Failed to load addresses");
      }
    };

    loadAddresses();
  }, [step]);

  // 창고별 그룹핑
  const stocksByWarehouse = stocks.reduce<Record<string, { name: string; stocks: Stock[] }>>(
    (acc, stock) => {
      const whId = stock.warehouse.id;
      if (!acc[whId]) {
        acc[whId] = { name: stock.warehouse.name, stocks: [] };
      }
      acc[whId].stocks.push(stock);
      return acc;
    },
    {}
  );

  // 상품 선택/해제
  const toggleItem = (stock: Stock) => {
    const existing = selectedItems.find((item) => item.stockId === stock.id);
    if (existing) {
      setSelectedItems(selectedItems.filter((item) => item.stockId !== stock.id));
    } else {
      setSelectedItems([
        ...selectedItems,
        {
          stockId: stock.id,
          productId: stock.product.id,
          productName: stock.product.name,
          sku: stock.product.sku,
          availableQty: stock.availableQty,
          requestedQty: 1,
          warehouseId: stock.warehouse.id,
          warehouseName: stock.warehouse.name,
        },
      ]);
    }
  };

  const updateItemQty = (stockId: string, qty: number) => {
    setSelectedItems(
      selectedItems.map((item) =>
        item.stockId === stockId
          ? { ...item, requestedQty: Math.min(Math.max(1, qty), item.availableQty) }
          : item
      )
    );
  };

  const removeItem = (stockId: string) => {
    setSelectedItems(selectedItems.filter((item) => item.stockId !== stockId));
  };

  // 다중 창고 여부
  const uniqueWarehouseIds = [...new Set(selectedItems.map((item) => item.warehouseId))];
  const isMultiWarehouse = uniqueWarehouseIds.length > 1;

  // 제출
  const handleSubmit = async () => {
    if (selectedItems.length === 0 || !selectedAddressId) {
      setError("필수 정보를 모두 입력해주세요.");
      return;
    }

    setIsSubmitting(true);
    setError(null);

    try {
      let notePrefix = "합포장 요청";
      if (isMultiWarehouse) {
        notePrefix = "다중 창고 합포장";
      }
      const fullNote = consolidationNote
        ? `${notePrefix} | ${consolidationNote}`
        : notePrefix;

      const response = await fetch("/api/outbound-requests", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          serviceType: "STORAGE_SHIPPING",
          fromWarehouseId: selectedItems[0].warehouseId,
          intlShippingMethod: shippingMethod || undefined,
          addressId: selectedAddressId,
          items: selectedItems.map((item) => ({
            productId: item.productId,
            stockId: item.stockId,
            requestedQty: item.requestedQty,
          })),
          customerNote: fullNote,
        }),
      });

      const result = await response.json();

      if (result.success) {
        router.push(`/outbound?created=${result.data.outboundNumber}`);
      } else {
        setError(result.error?.message || "합포장 요청에 실패했습니다.");
      }
    } catch {
      setError("서버 오류가 발생했습니다.");
    } finally {
      setIsSubmitting(false);
    }
  };

  const totalQty = selectedItems.reduce((sum, item) => sum + item.requestedQty, 0);
  const canProceedToStep2 = selectedItems.length > 0;
  const canSubmit = selectedAddressId !== "";

  return (
    <div className="max-w-4xl mx-auto">
      <div className="flex items-center gap-4 mb-6">
        <Link href="/outbound">
          <Button variant="ghost" size="sm">
            <ArrowLeft className="w-4 h-4" />
          </Button>
        </Link>
        <div className="flex items-center gap-2">
          <Boxes className="w-6 h-6 text-blue-600" />
          <h1 className="text-2xl font-bold text-gray-900">합포장 요청</h1>
        </div>
      </div>

      {/* 단계 표시 */}
      <div className="flex items-center gap-2 mb-8">
        {[1, 2].map((s) => (
          <div key={s} className="flex items-center">
            <div
              className={cn(
                "w-8 h-8 rounded-full flex items-center justify-center text-sm font-medium",
                step >= s ? "bg-blue-600 text-white" : "bg-gray-200 text-gray-500"
              )}
            >
              {s}
            </div>
            {s < 2 && (
              <div className={cn("w-16 h-1 mx-2", step > s ? "bg-blue-600" : "bg-gray-200")} />
            )}
          </div>
        ))}
      </div>

      {error && (
        <Alert variant="error" className="mb-6">
          {error}
        </Alert>
      )}

      {/* Step 1: 합포장할 물품 선택 */}
      {step === 1 && (
        <div>
          <h2 className="text-lg font-semibold text-gray-900 mb-4">합포장할 물품 선택</h2>

          {/* 선택된 상품 요약 */}
          {selectedItems.length > 0 && (
            <Card className="mb-6 border-blue-200 bg-blue-50">
              <CardHeader>
                <span className="font-medium text-blue-900">
                  선택한 상품 ({selectedItems.length}종 / {totalQty}개)
                </span>
              </CardHeader>
              <CardBody>
                <div className="space-y-2">
                  {selectedItems.map((item) => (
                    <div
                      key={item.stockId}
                      className="flex items-center justify-between p-3 bg-white rounded-lg"
                    >
                      <div>
                        <p className="font-medium text-gray-900">{item.productName}</p>
                        <p className="text-xs text-gray-500">
                          SKU: {item.sku} · {item.warehouseName}
                        </p>
                      </div>
                      <div className="flex items-center gap-3">
                        <div className="flex items-center gap-2">
                          <button
                            onClick={() => updateItemQty(item.stockId, item.requestedQty - 1)}
                            className="w-8 h-8 rounded border border-gray-300 flex items-center justify-center hover:bg-gray-100"
                          >
                            -
                          </button>
                          <Input
                            type="number"
                            value={item.requestedQty}
                            onChange={(e) =>
                              updateItemQty(item.stockId, parseInt(e.target.value) || 1)
                            }
                            className="w-16 text-center"
                            min={1}
                            max={item.availableQty}
                          />
                          <button
                            onClick={() => updateItemQty(item.stockId, item.requestedQty + 1)}
                            className="w-8 h-8 rounded border border-gray-300 flex items-center justify-center hover:bg-gray-100"
                          >
                            +
                          </button>
                          <span className="text-xs text-gray-500">/ {item.availableQty}</span>
                        </div>
                        <button
                          onClick={() => removeItem(item.stockId)}
                          className="p-2 text-red-500 hover:bg-red-50 rounded text-sm"
                        >
                          제거
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
                {isMultiWarehouse && (
                  <div className="mt-3 p-2 bg-yellow-50 border border-yellow-200 rounded text-xs text-yellow-800">
                    여러 창고의 물품이 선택되었습니다. 합포장 처리 시 추가 시간이 소요될 수 있습니다.
                  </div>
                )}
              </CardBody>
            </Card>
          )}

          {/* 재고 목록 (창고별 그룹) */}
          {isLoading ? (
            <div className="text-center py-12 text-gray-500">재고를 불러오는 중...</div>
          ) : Object.keys(stocksByWarehouse).length === 0 ? (
            <Card>
              <CardBody>
                <div className="text-center py-12">
                  <Package className="w-12 h-12 mx-auto text-gray-300 mb-4" />
                  <p className="text-gray-500">보관 중인 재고가 없습니다.</p>
                </div>
              </CardBody>
            </Card>
          ) : (
            <div className="space-y-6">
              {Object.entries(stocksByWarehouse).map(([warehouseId, group]) => (
                <Card key={warehouseId}>
                  <CardHeader>
                    <div className="flex items-center gap-2">
                      <Package className="w-5 h-5 text-gray-600" />
                      <span className="font-medium">{group.name}</span>
                      <span className="text-xs text-gray-500">({group.stocks.length}건)</span>
                    </div>
                  </CardHeader>
                  <CardBody>
                    <div className="space-y-2">
                      {group.stocks.map((stock) => {
                        const isSelected = selectedItems.some(
                          (item) => item.stockId === stock.id
                        );
                        return (
                          <div
                            key={stock.id}
                            className={cn(
                              "flex items-center justify-between p-3 rounded-lg border transition-colors",
                              isSelected
                                ? "border-blue-200 bg-blue-50"
                                : "border-gray-100 hover:border-gray-200"
                            )}
                          >
                            <div className="flex items-center gap-3">
                              <input
                                type="checkbox"
                                checked={isSelected}
                                onChange={() => toggleItem(stock)}
                                className="w-4 h-4 text-blue-600 rounded border-gray-300"
                              />
                              <div>
                                <p className="font-medium text-gray-900">{stock.product.name}</p>
                                <p className="text-xs text-gray-500">
                                  SKU: {stock.product.sku}
                                  {stock.location && ` · 위치: ${stock.location.code}`}
                                </p>
                              </div>
                            </div>
                            <span className="text-sm text-gray-600">
                              가용: <span className="font-medium">{stock.availableQty}</span>개
                            </span>
                          </div>
                        );
                      })}
                    </div>
                  </CardBody>
                </Card>
              ))}
            </div>
          )}

          <div className="flex justify-end mt-8">
            <Button onClick={() => setStep(2)} disabled={!canProceedToStep2}>
              다음
            </Button>
          </div>
        </div>
      )}

      {/* Step 2: 배송 정보 */}
      {step === 2 && (
        <div>
          <h2 className="text-lg font-semibold text-gray-900 mb-4">배송 정보</h2>

          {/* 배송 방법 */}
          <Card className="mb-6">
            <CardHeader>
              <span className="font-medium">국제 배송 방법</span>
            </CardHeader>
            <CardBody>
              <div className="space-y-2">
                {SHIPPING_METHODS.map((method) => (
                  <label
                    key={method.key}
                    className={cn(
                      "flex items-center gap-3 p-3 rounded-lg border cursor-pointer transition-colors",
                      shippingMethod === method.key
                        ? "border-blue-500 bg-blue-50"
                        : "border-gray-200 hover:border-gray-300"
                    )}
                  >
                    <input
                      type="radio"
                      name="shippingMethod"
                      value={method.key}
                      checked={shippingMethod === method.key}
                      onChange={(e) => setShippingMethod(e.target.value)}
                      className="text-blue-600"
                    />
                    <div>
                      <p className="font-medium text-gray-900">{method.label}</p>
                      <p className="text-sm text-gray-500">{method.description}</p>
                    </div>
                  </label>
                ))}
              </div>
            </CardBody>
          </Card>

          {/* 배송지 선택 */}
          <Card className="mb-6">
            <CardHeader>
              <div className="flex items-center gap-2">
                <MapPin className="w-5 h-5 text-gray-600" />
                <span className="font-medium">배송지</span>
              </div>
            </CardHeader>
            <CardBody>
              {addresses.length === 0 ? (
                <div className="text-center py-6 text-gray-500">
                  등록된 배송지가 없습니다.
                </div>
              ) : (
                <div className="space-y-2">
                  {addresses.map((addr) => (
                    <label
                      key={addr.id}
                      className={cn(
                        "flex items-start gap-3 p-3 rounded-lg border cursor-pointer transition-colors",
                        selectedAddressId === addr.id
                          ? "border-blue-500 bg-blue-50"
                          : "border-gray-200 hover:border-gray-300"
                      )}
                    >
                      <input
                        type="radio"
                        name="address"
                        value={addr.id}
                        checked={selectedAddressId === addr.id}
                        onChange={(e) => setSelectedAddressId(e.target.value)}
                        className="mt-1 text-blue-600"
                      />
                      <div>
                        <div className="flex items-center gap-2">
                          <p className="font-medium text-gray-900">{addr.recipientName}</p>
                          {addr.isDefault && (
                            <span className="text-xs bg-blue-100 text-blue-700 px-2 py-0.5 rounded">
                              기본
                            </span>
                          )}
                        </div>
                        <p className="text-sm text-gray-600 mt-1">
                          {addr.address1} {addr.address2}
                        </p>
                        <p className="text-sm text-gray-500">{addr.phone}</p>
                      </div>
                    </label>
                  ))}
                </div>
              )}
            </CardBody>
          </Card>

          {/* 합포장 요청 사항 */}
          <Card className="mb-6">
            <CardHeader>
              <span className="font-medium">합포장 요청 사항 (선택)</span>
            </CardHeader>
            <CardBody>
              <textarea
                className="w-full p-3 border border-gray-200 rounded-lg resize-none focus:outline-none focus:ring-2 focus:ring-blue-500"
                rows={3}
                placeholder="합포장 시 요청사항을 입력해주세요. 예: 원 포장 제거, 최소 부피로 재포장"
                value={consolidationNote}
                onChange={(e) => setConsolidationNote(e.target.value)}
              />
            </CardBody>
          </Card>

          {/* 요약 */}
          <Card className="mb-6 bg-gray-50">
            <CardBody>
              <h3 className="font-medium text-gray-900 mb-3">합포장 요청 요약</h3>
              <div className="space-y-2 text-sm">
                <div className="flex justify-between">
                  <span className="text-gray-600">선택 상품</span>
                  <span className="font-medium">
                    {selectedItems.length}종 / {totalQty}개
                  </span>
                </div>
                <div className="flex justify-between">
                  <span className="text-gray-600">출고 창고</span>
                  <span className="font-medium">
                    {uniqueWarehouseIds.length > 1
                      ? `${uniqueWarehouseIds.length}개 창고 (다중)`
                      : selectedItems[0]?.warehouseName}
                  </span>
                </div>
                {shippingMethod && (
                  <div className="flex justify-between">
                    <span className="text-gray-600">배송 방법</span>
                    <span className="font-medium">
                      {SHIPPING_METHODS.find((m) => m.key === shippingMethod)?.label}
                    </span>
                  </div>
                )}
              </div>
            </CardBody>
          </Card>

          <div className="flex justify-between mt-8">
            <Button variant="secondary" onClick={() => setStep(1)}>
              이전
            </Button>
            <Button onClick={handleSubmit} disabled={!canSubmit || isSubmitting}>
              {isSubmitting ? "처리 중..." : "합포장 요청하기"}
            </Button>
          </div>
        </div>
      )}
    </div>
  );
}
