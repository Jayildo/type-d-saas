"use client";

import { useState, useEffect, use } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import Image from "next/image";
import {
  ArrowLeft,
  Package,
  Edit,
  Trash2,
  Box,
  MapPin,
  Tag,
  Scale,
  Ruler,
} from "lucide-react";
import { ConfirmDialog } from "@/components/ui/ConfirmDialog";
import { useToast } from "@/components/ui/Toast";

interface Stock {
  id: string;
  warehouse: {
    id: string;
    name: string;
    code: string;
    location: string;
  };
  location: {
    id: string;
    code: string;
  } | null;
  availableQty: number;
  reservedQty: number;
  totalQty: number;
  storageStatus: string;
  storedAt: string;
}

interface Product {
  id: string;
  sku: string;
  barcode: string | null;
  name: string;
  nameEn: string | null;
  category: string;
  hsCode: string | null;
  options: Record<string, string> | null;
  images: string[];
  weight: number | null;
  width: number | null;
  height: number | null;
  depth: number | null;
  isCompanyOwned: boolean;
  isNoData: boolean;
  isActive: boolean;
  user: {
    id: string;
    name: string | null;
    email: string;
  } | null;
  stocks: Stock[];
  createdAt: string;
  updatedAt: string;
}

const STORAGE_STATUS_LABELS: Record<string, string> = {
  PENDING_ARRIVAL: "도착 대기",
  STORED: "보관 중",
  OUTBOUND_REQUESTED: "출고 요청",
  OUTBOUND_PROCESSING: "출고 처리 중",
  OUTBOUND_COMPLETED: "출고 완료",
};

export default function ProductDetailPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = use(params);
  const router = useRouter();
  const { addToast } = useToast();
  const [product, setProduct] = useState<Product | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [selectedImage, setSelectedImage] = useState<number>(0);
  const [confirmDelete, setConfirmDelete] = useState(false);

  useEffect(() => {
    const fetchProduct = async () => {
      try {
        const res = await fetch(`/api/products/${id}`);
        const data = await res.json();

        if (data.success) {
          setProduct(data.data);
        } else {
          setError(data.error?.message || "상품을 불러올 수 없습니다.");
        }
      } catch (err) {
        console.error("Failed to fetch product:", err);
        setError("상품을 불러오는 중 오류가 발생했습니다.");
      } finally {
        setLoading(false);
      }
    };

    fetchProduct();
  }, [id]);

  const handleDelete = async () => {
    try {
      const res = await fetch(`/api/products/${id}`, {
        method: "DELETE",
      });
      const data = await res.json();

      if (data.success) {
        router.push("/products");
      } else {
        addToast(data.error?.message || "삭제에 실패했습니다.", "error");
      }
    } catch (err) {
      console.error("Failed to delete product:", err);
      addToast("삭제 중 오류가 발생했습니다.", "error");
    }
  };

  if (loading) {
    return (
      <div className="p-6 max-w-5xl mx-auto">
        <div className="flex justify-center items-center py-20">
          <div className="animate-spin rounded-full h-10 w-10 border-b-2 border-blue-600"></div>
        </div>
      </div>
    );
  }

  if (error || !product) {
    return (
      <div className="p-6 max-w-5xl mx-auto">
        <div className="bg-red-50 border border-red-200 rounded-lg p-6 text-center">
          <p className="text-red-700">{error || "상품을 찾을 수 없습니다."}</p>
          <Link href="/products" className="mt-4 inline-block text-blue-600 hover:underline">
            상품 목록으로 돌아가기
          </Link>
        </div>
      </div>
    );
  }

  const totalStock = product.stocks.reduce((sum, s) => sum + s.totalQty, 0);
  const availableStock = product.stocks.reduce((sum, s) => sum + s.availableQty, 0);
  const reservedStock = product.stocks.reduce((sum, s) => sum + s.reservedQty, 0);

  return (
    <div className="p-6 max-w-5xl mx-auto">
      {/* 헤더 */}
      <div className="flex justify-between items-start mb-6">
        <div className="flex items-center gap-4">
          <Link href="/products" className="p-2 hover:bg-gray-100 rounded-lg">
            <ArrowLeft className="w-5 h-5" />
          </Link>
          <div>
            <div className="flex items-center gap-2">
              <h1 className="text-2xl font-bold text-gray-900">{product.name}</h1>
              {!product.isActive && (
                <span className="px-2 py-0.5 bg-gray-100 text-gray-600 text-xs rounded-full">
                  비활성
                </span>
              )}
              {product.isNoData && (
                <span className="px-2 py-0.5 bg-yellow-100 text-yellow-700 text-xs rounded-full">
                  노데이터
                </span>
              )}
            </div>
            <p className="text-gray-500 font-mono">{product.sku}</p>
          </div>
        </div>
        <div className="flex gap-2">
          <Link
            href={`/products/${id}/edit`}
            className="flex items-center gap-2 px-4 py-2 border border-gray-300 text-gray-700 rounded-lg hover:bg-gray-50"
          >
            <Edit className="w-4 h-4" />
            수정
          </Link>
          <button
            onClick={() => setConfirmDelete(true)}
            className="flex items-center gap-2 px-4 py-2 bg-red-600 text-white rounded-lg hover:bg-red-700"
          >
            <Trash2 className="w-4 h-4" />
            삭제
          </button>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* 왼쪽: 이미지 */}
        <div className="lg:col-span-1">
          <div className="bg-white rounded-xl shadow-sm border p-4">
            <div className="aspect-square bg-gray-100 rounded-lg overflow-hidden mb-4 relative">
              {product.images && product.images.length > 0 ? (
                <Image
                  src={product.images[selectedImage]}
                  alt={product.name}
                  fill
                  className="object-contain"
                />
              ) : (
                <div className="w-full h-full flex items-center justify-center">
                  <Package className="w-20 h-20 text-gray-300" />
                </div>
              )}
            </div>
            {product.images && product.images.length > 1 && (
              <div className="flex gap-2 overflow-x-auto">
                {product.images.map((img, idx) => (
                  <button
                    key={idx}
                    onClick={() => setSelectedImage(idx)}
                    className={`flex-shrink-0 w-16 h-16 rounded-lg overflow-hidden border-2 relative ${
                      selectedImage === idx ? "border-blue-500" : "border-transparent"
                    }`}
                  >
                    <Image src={img} alt="" fill className="object-cover" />
                  </button>
                ))}
              </div>
            )}
          </div>
        </div>

        {/* 오른쪽: 상세 정보 */}
        <div className="lg:col-span-2 space-y-6">
          {/* 기본 정보 */}
          <div className="bg-white rounded-xl shadow-sm border p-6">
            <h2 className="text-lg font-semibold text-gray-900 mb-4">기본 정보</h2>
            <dl className="grid grid-cols-2 gap-4">
              <div>
                <dt className="text-sm text-gray-500">상품명</dt>
                <dd className="font-medium">{product.name}</dd>
              </div>
              {product.nameEn && (
                <div>
                  <dt className="text-sm text-gray-500">영문명</dt>
                  <dd className="font-medium">{product.nameEn}</dd>
                </div>
              )}
              <div>
                <dt className="text-sm text-gray-500">SKU</dt>
                <dd className="font-mono">{product.sku}</dd>
              </div>
              {product.barcode && (
                <div>
                  <dt className="text-sm text-gray-500">바코드</dt>
                  <dd className="font-mono">{product.barcode}</dd>
                </div>
              )}
              <div>
                <dt className="text-sm text-gray-500">카테고리</dt>
                <dd className="flex items-center gap-1">
                  <Tag className="w-4 h-4 text-gray-400" />
                  {product.category}
                </dd>
              </div>
              {product.hsCode && (
                <div>
                  <dt className="text-sm text-gray-500">HS Code</dt>
                  <dd className="font-mono">{product.hsCode}</dd>
                </div>
              )}
            </dl>
          </div>

          {/* 규격 정보 */}
          {(product.weight || product.width || product.height || product.depth) && (
            <div className="bg-white rounded-xl shadow-sm border p-6">
              <h2 className="text-lg font-semibold text-gray-900 mb-4">규격</h2>
              <div className="grid grid-cols-4 gap-4">
                {product.weight && (
                  <div className="text-center p-3 bg-gray-50 rounded-lg">
                    <Scale className="w-5 h-5 text-gray-400 mx-auto mb-1" />
                    <p className="text-xs text-gray-500">무게</p>
                    <p className="font-medium">{product.weight} kg</p>
                  </div>
                )}
                {product.width && (
                  <div className="text-center p-3 bg-gray-50 rounded-lg">
                    <Ruler className="w-5 h-5 text-gray-400 mx-auto mb-1" />
                    <p className="text-xs text-gray-500">가로</p>
                    <p className="font-medium">{product.width} cm</p>
                  </div>
                )}
                {product.height && (
                  <div className="text-center p-3 bg-gray-50 rounded-lg">
                    <Ruler className="w-5 h-5 text-gray-400 mx-auto mb-1" />
                    <p className="text-xs text-gray-500">세로</p>
                    <p className="font-medium">{product.height} cm</p>
                  </div>
                )}
                {product.depth && (
                  <div className="text-center p-3 bg-gray-50 rounded-lg">
                    <Ruler className="w-5 h-5 text-gray-400 mx-auto mb-1" />
                    <p className="text-xs text-gray-500">높이</p>
                    <p className="font-medium">{product.depth} cm</p>
                  </div>
                )}
              </div>
            </div>
          )}

          {/* 옵션 */}
          {product.options && Object.keys(product.options).length > 0 && (
            <div className="bg-white rounded-xl shadow-sm border p-6">
              <h2 className="text-lg font-semibold text-gray-900 mb-4">옵션</h2>
              <div className="flex flex-wrap gap-2">
                {Object.entries(product.options).map(([key, value]) => (
                  <span
                    key={key}
                    className="inline-flex items-center gap-1 px-3 py-1 bg-gray-100 rounded-full text-sm"
                  >
                    <span className="text-gray-500">{key}:</span>
                    <span className="font-medium">{value}</span>
                  </span>
                ))}
              </div>
            </div>
          )}

          {/* 재고 현황 */}
          <div className="bg-white rounded-xl shadow-sm border p-6">
            <h2 className="text-lg font-semibold text-gray-900 mb-4">재고 현황</h2>

            {/* 재고 요약 */}
            <div className="grid grid-cols-3 gap-4 mb-6">
              <div className="text-center p-4 bg-blue-50 rounded-lg">
                <p className="text-sm text-blue-600">총 재고</p>
                <p className="text-2xl font-bold text-blue-700">{totalStock}</p>
              </div>
              <div className="text-center p-4 bg-green-50 rounded-lg">
                <p className="text-sm text-green-600">가용</p>
                <p className="text-2xl font-bold text-green-700">{availableStock}</p>
              </div>
              <div className="text-center p-4 bg-orange-50 rounded-lg">
                <p className="text-sm text-orange-600">예약</p>
                <p className="text-2xl font-bold text-orange-700">{reservedStock}</p>
              </div>
            </div>

            {/* 창고별 재고 */}
            {product.stocks.length === 0 ? (
              <p className="text-gray-500 text-center py-4">보관 중인 재고가 없습니다.</p>
            ) : (
              <div className="space-y-3">
                {product.stocks.map((stock) => (
                  <div
                    key={stock.id}
                    className="flex items-center justify-between p-3 bg-gray-50 rounded-lg"
                  >
                    <div className="flex items-center gap-3">
                      <div className="p-2 bg-white rounded-lg">
                        <Box className="w-5 h-5 text-gray-600" />
                      </div>
                      <div>
                        <p className="font-medium">{stock.warehouse.name}</p>
                        <div className="flex items-center gap-2 text-sm text-gray-500">
                          <span>{stock.warehouse.code}</span>
                          {stock.location && (
                            <>
                              <span>·</span>
                              <span className="flex items-center gap-1">
                                <MapPin className="w-3 h-3" />
                                {stock.location.code}
                              </span>
                            </>
                          )}
                        </div>
                      </div>
                    </div>
                    <div className="text-right">
                      <div className="flex items-center gap-4">
                        <div>
                          <p className="text-xs text-gray-500">가용</p>
                          <p className="font-medium text-green-600">{stock.availableQty}</p>
                        </div>
                        <div>
                          <p className="text-xs text-gray-500">예약</p>
                          <p className="font-medium text-orange-600">{stock.reservedQty}</p>
                        </div>
                        <div>
                          <p className="text-xs text-gray-500">총</p>
                          <p className="font-bold">{stock.totalQty}</p>
                        </div>
                      </div>
                      <span className="text-xs text-gray-400">
                        {STORAGE_STATUS_LABELS[stock.storageStatus] || stock.storageStatus}
                      </span>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      </div>

      <ConfirmDialog
        isOpen={confirmDelete}
        onClose={() => setConfirmDelete(false)}
        onConfirm={handleDelete}
        title="상품 삭제"
        message="정말로 이 상품을 삭제하시겠습니까?"
        confirmText="삭제"
        variant="danger"
      />
    </div>
  );
}
