"use client";

import { useState, useEffect, use } from "react";
import Image from "next/image";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { ArrowLeft, Package, Warehouse, MapPin, Plus, Minus, AlertTriangle } from "lucide-react";

interface Stock {
  id: string;
  product: {
    id: string;
    sku: string;
    barcode: string | null;
    name: string;
    images: string[];
  };
  warehouse: {
    id: string;
    name: string;
    code: string;
  };
  location: {
    id: string;
    code: string;
  } | null;
  user: {
    id: string;
    name: string | null;
    email: string;
  } | null;
  availableQty: number;
  reservedQty: number;
  totalQty: number;
  storageStatus: string;
}

const ADJUSTMENT_TYPES = [
  { value: "ADJUSTMENT_PLUS", label: "수량 증가", icon: Plus, color: "text-green-600" },
  { value: "ADJUSTMENT_MINUS", label: "수량 감소", icon: Minus, color: "text-red-600" },
  { value: "DAMAGED", label: "파손/폐기", icon: AlertTriangle, color: "text-orange-600" },
];

export default function StockAdjustPage({ params }: { params: Promise<{ stockId: string }> }) {
  const { stockId } = use(params);
  const router = useRouter();
  const [stock, setStock] = useState<Stock | null>(null);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const [adjustmentType, setAdjustmentType] = useState("ADJUSTMENT_PLUS");
  const [quantity, setQuantity] = useState("");
  const [reason, setReason] = useState("");

  useEffect(() => {
    const fetchStock = async () => {
      try {
        // 개별 재고 조회 API가 없으므로 목록에서 필터링
        const res = await fetch(`/api/stocks?limit=1000`);
        const data = await res.json();
        if (data.success) {
          const foundStock = data.data.find((s: Stock) => s.id === stockId);
          if (foundStock) {
            setStock(foundStock);
          } else {
            setError("재고를 찾을 수 없습니다.");
          }
        }
      } catch (err) {
        console.error("Failed to fetch stock:", err);
        setError("재고를 불러오는 중 오류가 발생했습니다.");
      } finally {
        setLoading(false);
      }
    };
    fetchStock();
  }, [stockId]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!quantity || !reason) {
      setError("수량과 사유는 필수입니다.");
      return;
    }

    const qty = parseInt(quantity);

    // 감소 조정 시 가용 수량 확인
    if ((adjustmentType === "ADJUSTMENT_MINUS" || adjustmentType === "DAMAGED") && stock) {
      if (qty > stock.availableQty) {
        setError(`가용 수량(${stock.availableQty})을 초과하여 감소할 수 없습니다.`);
        return;
      }
    }

    setSaving(true);
    setError(null);

    try {
      const res = await fetch("/api/stocks/adjustment", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          stockId,
          type: adjustmentType,
          quantity: qty,
          reason,
        }),
      });

      const data = await res.json();

      if (data.success) {
        router.push("/warehouse/inventory");
      } else {
        setError(data.error?.message || "조정에 실패했습니다.");
      }
    } catch (err) {
      console.error("Failed to adjust stock:", err);
      setError("조정 처리 중 오류가 발생했습니다.");
    } finally {
      setSaving(false);
    }
  };

  if (loading) {
    return (
      <div className="p-6 max-w-3xl mx-auto">
        <div className="flex justify-center items-center py-20">
          <div className="animate-spin rounded-full h-10 w-10 border-b-2 border-blue-600"></div>
        </div>
      </div>
    );
  }

  if (!stock) {
    return (
      <div className="p-6 max-w-3xl mx-auto">
        <div className="bg-red-50 border border-red-200 rounded-lg p-6 text-center">
          <p className="text-red-700">{error || "재고를 찾을 수 없습니다."}</p>
          <Link href="/warehouse/inventory" className="mt-4 inline-block text-blue-600 hover:underline">
            재고 목록으로 돌아가기
          </Link>
        </div>
      </div>
    );
  }

  return (
    <div className="p-6 max-w-3xl mx-auto">
      {/* 헤더 */}
      <div className="flex items-center gap-4 mb-6">
        <Link href="/warehouse/inventory" className="p-2 hover:bg-gray-100 rounded-lg">
          <ArrowLeft className="w-5 h-5" />
        </Link>
        <div>
          <h1 className="text-2xl font-bold text-gray-900">재고 조정</h1>
          <p className="text-gray-600 mt-1">재고 수량을 조정합니다</p>
        </div>
      </div>

      {error && (
        <div className="mb-6 p-4 bg-red-50 border border-red-200 rounded-lg text-red-700">
          {error}
        </div>
      )}

      {/* 재고 정보 */}
      <div className="bg-white rounded-xl shadow-sm border p-6 mb-6">
        <h2 className="text-lg font-semibold text-gray-900 mb-4">재고 정보</h2>
        <div className="flex items-start gap-4">
          <div className="w-20 h-20 bg-gray-100 rounded-lg flex items-center justify-center overflow-hidden">
            {stock.product.images && stock.product.images[0] ? (
              <Image
                src={stock.product.images[0]}
                alt={stock.product.name}
                width={80}
                height={80}
                className="w-full h-full object-cover"
              />
            ) : (
              <Package className="w-10 h-10 text-gray-400" />
            )}
          </div>
          <div className="flex-1">
            <h3 className="font-semibold text-lg">{stock.product.name}</h3>
            <p className="text-gray-500 font-mono">{stock.product.sku}</p>
            <div className="flex items-center gap-4 mt-2 text-sm">
              <span className="flex items-center gap-1 text-gray-600">
                <Warehouse className="w-4 h-4" />
                {stock.warehouse.name}
              </span>
              {stock.location && (
                <span className="flex items-center gap-1 text-gray-600">
                  <MapPin className="w-4 h-4" />
                  {stock.location.code}
                </span>
              )}
            </div>
            {stock.user && (
              <p className="text-sm text-gray-500 mt-1">
                소유자: {stock.user.name || stock.user.email}
              </p>
            )}
          </div>
        </div>

        {/* 현재 수량 */}
        <div className="grid grid-cols-3 gap-4 mt-6 pt-4 border-t">
          <div className="text-center">
            <p className="text-sm text-gray-500">가용 수량</p>
            <p className="text-2xl font-bold text-green-600">{stock.availableQty}</p>
          </div>
          <div className="text-center">
            <p className="text-sm text-gray-500">예약 수량</p>
            <p className="text-2xl font-bold text-orange-600">{stock.reservedQty}</p>
          </div>
          <div className="text-center">
            <p className="text-sm text-gray-500">총 수량</p>
            <p className="text-2xl font-bold">{stock.totalQty}</p>
          </div>
        </div>
      </div>

      {/* 조정 폼 */}
      <form onSubmit={handleSubmit} className="space-y-6">
        <div className="bg-white rounded-xl shadow-sm border p-6">
          <h2 className="text-lg font-semibold text-gray-900 mb-4">조정 내용</h2>

          {/* 조정 유형 */}
          <div className="mb-4">
            <label className="block text-sm font-medium text-gray-700 mb-2">
              조정 유형 <span className="text-red-500">*</span>
            </label>
            <div className="grid grid-cols-3 gap-3">
              {ADJUSTMENT_TYPES.map((type) => {
                const Icon = type.icon;
                return (
                  <button
                    key={type.value}
                    type="button"
                    onClick={() => setAdjustmentType(type.value)}
                    className={`flex flex-col items-center gap-2 p-4 rounded-lg border-2 transition-colors ${
                      adjustmentType === type.value
                        ? "border-blue-500 bg-blue-50"
                        : "border-gray-200 hover:border-gray-300"
                    }`}
                  >
                    <Icon className={`w-6 h-6 ${type.color}`} />
                    <span className="text-sm font-medium">{type.label}</span>
                  </button>
                );
              })}
            </div>
          </div>

          {/* 수량 */}
          <div className="mb-4">
            <label className="block text-sm font-medium text-gray-700 mb-1">
              조정 수량 <span className="text-red-500">*</span>
            </label>
            <input
              type="number"
              min="1"
              max={
                adjustmentType === "ADJUSTMENT_MINUS" || adjustmentType === "DAMAGED"
                  ? stock.availableQty
                  : undefined
              }
              value={quantity}
              onChange={(e) => setQuantity(e.target.value)}
              required
              placeholder="수량 입력"
              className="w-full px-4 py-2 border rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-blue-500"
            />
            {(adjustmentType === "ADJUSTMENT_MINUS" || adjustmentType === "DAMAGED") && (
              <p className="text-sm text-gray-500 mt-1">
                최대 감소 가능 수량: {stock.availableQty}
              </p>
            )}
          </div>

          {/* 사유 */}
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">
              조정 사유 <span className="text-red-500">*</span>
            </label>
            <textarea
              value={reason}
              onChange={(e) => setReason(e.target.value)}
              required
              rows={3}
              placeholder="조정 사유를 입력하세요"
              className="w-full px-4 py-2 border rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-blue-500"
            />
          </div>

          {/* 예상 결과 */}
          {quantity && (
            <div className="mt-4 p-4 bg-gray-50 rounded-lg">
              <p className="text-sm font-medium text-gray-700 mb-2">조정 후 예상 수량</p>
              <div className="flex items-center gap-4">
                <div>
                  <span className="text-gray-500">가용:</span>{" "}
                  <span className="font-bold">
                    {adjustmentType === "ADJUSTMENT_PLUS"
                      ? stock.availableQty + parseInt(quantity || "0")
                      : stock.availableQty - parseInt(quantity || "0")}
                  </span>
                </div>
                <div>
                  <span className="text-gray-500">총:</span>{" "}
                  <span className="font-bold">
                    {adjustmentType === "ADJUSTMENT_PLUS"
                      ? stock.totalQty + parseInt(quantity || "0")
                      : stock.totalQty - parseInt(quantity || "0")}
                  </span>
                </div>
              </div>
            </div>
          )}
        </div>

        {/* 버튼 */}
        <div className="flex justify-end gap-3">
          <Link
            href="/warehouse/inventory"
            className="px-6 py-2 border border-gray-300 text-gray-700 rounded-lg hover:bg-gray-50 transition-colors"
          >
            취소
          </Link>
          <button
            type="submit"
            disabled={saving || !quantity || !reason}
            className="px-6 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700 disabled:opacity-50 transition-colors flex items-center gap-2"
          >
            {saving && <div className="animate-spin rounded-full h-4 w-4 border-b-2 border-white"></div>}
            조정 처리
          </button>
        </div>
      </form>
    </div>
  );
}
