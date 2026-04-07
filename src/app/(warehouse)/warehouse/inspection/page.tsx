"use client";

import { useState, useEffect, useCallback, useRef } from "react";
import Image from "next/image";
import { useForm } from "react-hook-form";
import {
  Package,
  Scale,
  Ruler,
  Camera,
  Check,
  AlertTriangle,
  ChevronRight,
  Upload,
  X,
  RefreshCw,
  AlertCircle,
} from "lucide-react";
import {
  Button,
  Card,
  CardHeader,
  CardTitle,
  CardBody,
  Input,
  Select,
  Alert,
  Badge,
} from "@/components/ui";
import { cn, calculateVolumeWeight, calculateCBM } from "@/lib/utils";
import { uploadFile, STORAGE_BUCKETS } from "@/lib/supabase";
import { DEFECT_TYPE_LABELS, ShippingMethod } from "@/types";
import { useToast } from "@/components/ui/Toast";

interface InspectionItem {
  id: string;
  productNameKo: string;
  productNameEn: string;
  category: string;
  quantity: number;
  unitPrice: number;
  normalQuantity: number;
  defectQuantity: number;
}

interface InspectionOrder {
  id: string;
  orderNumber: string;
  trackingNumber: string;
  status: string;
  shippingMethod: ShippingMethod | null;
  customer: {
    id: string;
    name: string;
    email: string;
  };
  warehouse: {
    code: string;
    name: string;
  };
  items: InspectionItem[];
  extraInspection: boolean;
  repackaging: boolean;
  extraPhotos: boolean;
  customerNote?: string;
  declaredValue: number;
  createdAt: string;
  inboundAt: string | null;
  inspectedAt: string | null;
  inspection: {
    id: string;
    weight: number;
    width: number;
    height: number;
    depth: number;
    cbm: number;
    volumeWeight: number;
    normalQty: number;
    defectQty: number;
    defectType: string | null;
    defectNote: string | null;
    inspectorNote: string | null;
  } | null;
}

interface InspectionFormData {
  weight: number;
  width: number;
  height: number;
  depth: number;
  defectType?: string;
  defectNote?: string;
  inspectorNote?: string;
}

const DEFECT_OPTIONS = Object.entries(DEFECT_TYPE_LABELS).map(([value, label]) => ({
  value,
  label,
}));

export default function InspectionPage() {
  const toast = useToast();
  const [orders, setOrders] = useState<InspectionOrder[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [selectedOrder, setSelectedOrder] = useState<InspectionOrder | null>(null);
  const [items, setItems] = useState<InspectionItem[]>([]);
  const [photos, setPhotos] = useState<string[]>([]);
  const [isSubmitting, setIsSubmitting] = useState(false);

  const { register, watch, reset } = useForm<InspectionFormData>({
    defaultValues: {
      weight: 0,
      width: 0,
      height: 0,
      depth: 0,
    },
  });

  const weight = watch("weight") || 0;
  const width = watch("width") || 0;
  const height = watch("height") || 0;
  const depth = watch("depth") || 0;

  const volumeWeight = calculateVolumeWeight(width, height, depth);
  const cbm = calculateCBM(width, height, depth);
  const chargeableWeight = Math.max(weight, volumeWeight);

  // 검수 대기 목록 로드
  const fetchOrders = useCallback(async () => {
    try {
      setLoading(true);
      setError(null);

      const res = await fetch("/api/warehouse/inspection?status=INSPECTING");
      const data = await res.json();

      if (!data.success) {
        throw new Error(data.error?.message || "데이터를 불러오는데 실패했습니다.");
      }

      setOrders(data.data);
    } catch (err) {
      setError(err instanceof Error ? err.message : "오류가 발생했습니다.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchOrders();
  }, [fetchOrders]);

  // 주문 선택 시
  const handleSelectOrder = useCallback((order: InspectionOrder) => {
    setSelectedOrder(order);
    setItems(order.items.map((item) => ({
      ...item,
      normalQuantity: item.normalQuantity ?? item.quantity,
      defectQuantity: item.defectQuantity ?? 0,
    })));
    setPhotos([]);
    reset({
      weight: order.inspection?.weight || 0,
      width: order.inspection?.width || 0,
      height: order.inspection?.height || 0,
      depth: order.inspection?.depth || 0,
      defectType: order.inspection?.defectType || undefined,
      defectNote: order.inspection?.defectNote || "",
      inspectorNote: order.inspection?.inspectorNote || "",
    });
  }, [reset]);

  // 수량 변경
  const handleQuantityChange = (itemId: string, field: "normalQuantity" | "defectQuantity", value: number) => {
    setItems((prev) =>
      prev.map((item) => {
        if (item.id === itemId) {
          const updated = { ...item, [field]: value };
          // 정상+불량 = 신청수량을 초과하지 않도록
          if (field === "normalQuantity") {
            updated.defectQuantity = Math.min(updated.defectQuantity, item.quantity - value);
          } else {
            updated.normalQuantity = Math.min(updated.normalQuantity, item.quantity - value);
          }
          return updated;
        }
        return item;
      })
    );
  };

  // 사진 업로드 (Supabase inspection-photos 버킷)
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [isUploading, setIsUploading] = useState(false);

  const handleAddPhoto = () => {
    if (photos.length >= 5) return;
    fileInputRef.current?.click();
  };

  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = e.target.files;
    if (!files || files.length === 0 || !selectedOrder) return;

    const remainingSlots = 5 - photos.length;
    const filesToUpload = Array.from(files).slice(0, remainingSlots);

    // 파일 크기 체크 (5MB)
    const oversized = filesToUpload.filter((f) => f.size > 5 * 1024 * 1024);
    if (oversized.length > 0) {
      toast.warning("파일 크기는 5MB 이하여야 합니다.");
      return;
    }

    setIsUploading(true);
    try {
      const uploadPromises = filesToUpload.map((file) =>
        uploadFile(STORAGE_BUCKETS.INSPECTION_PHOTOS, file, selectedOrder.id)
      );
      const results = await Promise.all(uploadPromises);

      const successUrls = results.filter((r) => !r.error && r.url).map((r) => r.url);
      const failCount = results.filter((r) => r.error).length;

      if (failCount > 0) {
        toast.error(`${failCount}개 파일 업로드에 실패했습니다.`);
      }

      if (successUrls.length > 0) {
        setPhotos((prev) => [...prev, ...successUrls]);
      }
    } catch {
      toast.error("업로드 중 오류가 발생했습니다.");
    } finally {
      setIsUploading(false);
      if (fileInputRef.current) {
        fileInputRef.current.value = "";
      }
    }
  };

  // 사진 삭제
  const handleRemovePhoto = (index: number) => {
    setPhotos((prev) => prev.filter((_, i) => i !== index));
  };

  // 검수 결과 계산
  const getInspectionResult = () => {
    const totalRequested = items.reduce((sum, item) => sum + item.quantity, 0);
    const totalNormal = items.reduce((sum, item) => sum + item.normalQuantity, 0);

    if (totalNormal === totalRequested) {
      return { status: "normal", label: "전체 정상", color: "bg-green-100 text-green-800" };
    } else if (totalNormal > 0) {
      return { status: "partial", label: "부분 이슈", color: "bg-orange-100 text-orange-800" };
    } else {
      return { status: "issue", label: "전체 불량", color: "bg-red-100 text-red-800" };
    }
  };

  // 검수 완료 처리
  const handleSubmit = async () => {
    if (!selectedOrder) return;

    if (photos.length < 2) {
      toast.warning("최소 2장의 사진을 업로드해주세요.");
      return;
    }

    if (weight <= 0 || width <= 0 || height <= 0 || depth <= 0) {
      toast.warning("중량과 치수를 모두 입력해주세요.");
      return;
    }

    const formValues = watch();

    setIsSubmitting(true);

    try {
      const res = await fetch(`/api/warehouse/inspection/${selectedOrder.id}/complete`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          weight: formValues.weight,
          width: formValues.width,
          height: formValues.height,
          depth: formValues.depth,
          items: items.map(item => ({
            itemId: item.id,
            normalQty: item.normalQuantity,
            defectQty: item.defectQuantity,
          })),
          defectType: formValues.defectType || undefined,
          defectNote: formValues.defectNote || undefined,
          inspectorNote: formValues.inspectorNote || undefined,
          photos,
        }),
      });

      const data = await res.json();

      if (!data.success) {
        throw new Error(data.error?.message || "검수 처리에 실패했습니다.");
      }

      toast.success(data.message || `검수 완료: ${selectedOrder.orderNumber}`);

      // 목록 새로고침
      await fetchOrders();

      // 선택 해제
      setSelectedOrder(null);
      setItems([]);
      setPhotos([]);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "검수 처리 중 오류가 발생했습니다.");
    } finally {
      setIsSubmitting(false);
    }
  };

  const inspectionResult = selectedOrder ? getInspectionResult() : null;

  return (
    <div className="flex gap-6 h-[calc(100vh-8rem)]">
      {/* 좌측: 검수 대기 큐 */}
      <div className="w-80 flex-shrink-0">
        <Card className="h-full flex flex-col">
          <CardHeader className="flex-shrink-0">
            <div className="flex items-center justify-between">
              <CardTitle className="flex items-center gap-2">
                <Package className="w-5 h-5" />
                검수 대기 ({orders.length})
              </CardTitle>
              <Button variant="ghost" size="sm" onClick={fetchOrders}>
                <RefreshCw className={cn("w-4 h-4", loading && "animate-spin")} />
              </Button>
            </div>
          </CardHeader>
          <div className="flex-1 overflow-y-auto">
            {error ? (
              <div className="p-4">
                <Alert variant="error">
                  <AlertCircle className="w-4 h-4" />
                  <span>{error}</span>
                </Alert>
              </div>
            ) : loading ? (
              <div className="p-6 text-center text-gray-500">
                <RefreshCw className="w-6 h-6 mx-auto mb-2 animate-spin text-gray-400" />
                로딩 중...
              </div>
            ) : orders.length === 0 ? (
              <div className="p-6 text-center text-gray-500 dark:text-gray-400">검수 대기 중인 주문이 없습니다.</div>
            ) : (
              <div className="divide-y divide-gray-100 dark:divide-gray-700">
                {orders.map((order) => (
                  <button
                    key={order.id}
                    onClick={() => handleSelectOrder(order)}
                    className={cn(
                      "w-full p-4 text-left hover:bg-gray-50 dark:hover:bg-gray-800 transition-colors",
                      selectedOrder?.id === order.id && "bg-blue-50 dark:bg-blue-900/30 border-l-4 border-blue-500"
                    )}
                  >
                    <div className="flex items-center justify-between mb-1">
                      <span className="font-medium text-gray-900 dark:text-white">{order.orderNumber}</span>
                      <ChevronRight className="w-4 h-4 text-gray-400" />
                    </div>
                    <p className="text-sm text-gray-500 dark:text-gray-400 mb-2">{order.trackingNumber}</p>
                    <div className="flex items-center gap-2 flex-wrap">
                      {order.shippingMethod ? (
                        <span
                          className={cn(
                            "text-xs px-2 py-0.5 rounded",
                            order.shippingMethod === ShippingMethod.AIR
                              ? "bg-sky-100 text-sky-800"
                              : "bg-teal-100 text-teal-800"
                          )}
                        >
                          {order.shippingMethod === ShippingMethod.AIR ? "✈️ 항공" : "🚢 해운"}
                        </span>
                      ) : (
                        <span className="text-xs px-2 py-0.5 rounded bg-gray-100 text-gray-600">보관</span>
                      )}
                      {order.extraInspection && (
                        <span className="text-xs bg-purple-100 text-purple-800 px-2 py-0.5 rounded">정밀검수</span>
                      )}
                      {order.repackaging && (
                        <span className="text-xs bg-orange-100 text-orange-800 px-2 py-0.5 rounded">재포장</span>
                      )}
                    </div>
                    <p className="text-xs text-gray-400 dark:text-gray-500 mt-2">{order.customer.name}</p>
                  </button>
                ))}
              </div>
            )}
          </div>
        </Card>
      </div>

      {/* 우측: 검수 폼 */}
      <div className="flex-1 overflow-y-auto">
        {!selectedOrder ? (
          <div className="h-full flex items-center justify-center">
            <div className="text-center text-gray-500 dark:text-gray-400">
              <Package className="w-16 h-16 mx-auto mb-4 text-gray-300 dark:text-gray-600" />
              <p>왼쪽에서 검수할 주문을 선택해주세요.</p>
            </div>
          </div>
        ) : (
          <div className="space-y-4 pb-6">
            {/* 주문 정보 */}
            <Card>
              <CardHeader>
                <CardTitle>📦 주문 정보</CardTitle>
                <Badge variant="info">{selectedOrder.orderNumber}</Badge>
              </CardHeader>
              <CardBody>
                <div className="grid grid-cols-2 gap-4 text-sm">
                  <div>
                    <span className="text-gray-500 dark:text-gray-400">트래킹번호:</span>
                    <span className="ml-2 font-medium text-gray-900 dark:text-white">{selectedOrder.trackingNumber}</span>
                  </div>
                  <div>
                    <span className="text-gray-500 dark:text-gray-400">고객명:</span>
                    <span className="ml-2 font-medium text-gray-900 dark:text-white">{selectedOrder.customer.name}</span>
                  </div>
                  <div>
                    <span className="text-gray-500 dark:text-gray-400">창고:</span>
                    <span className="ml-2 font-medium text-gray-900 dark:text-white">{selectedOrder.warehouse.name}</span>
                  </div>
                  <div>
                    <span className="text-gray-500 dark:text-gray-400">신고가액:</span>
                    <span className="ml-2 font-medium text-gray-900 dark:text-white">¥{selectedOrder.declaredValue.toLocaleString()}</span>
                  </div>
                </div>
                {selectedOrder.customerNote && (
                  <Alert variant="warning" className="mt-4">
                    <strong>고객 요청사항:</strong> {selectedOrder.customerNote}
                  </Alert>
                )}
              </CardBody>
            </Card>

            {/* 중량/치수 입력 */}
            <Card>
              <CardHeader>
                <CardTitle className="flex items-center gap-2">
                  <Scale className="w-5 h-5" />
                  중량/치수 측정
                </CardTitle>
              </CardHeader>
              <CardBody>
                <div className="grid grid-cols-4 gap-4 mb-4">
                  <Input
                    label="중량 (kg)"
                    type="number"
                    step="0.01"
                    min="0"
                    {...register("weight", { valueAsNumber: true })}
                  />
                  <Input
                    label="가로 (cm)"
                    type="number"
                    step="0.1"
                    min="0"
                    {...register("width", { valueAsNumber: true })}
                  />
                  <Input
                    label="세로 (cm)"
                    type="number"
                    step="0.1"
                    min="0"
                    {...register("height", { valueAsNumber: true })}
                  />
                  <Input
                    label="높이 (cm)"
                    type="number"
                    step="0.1"
                    min="0"
                    {...register("depth", { valueAsNumber: true })}
                  />
                </div>

                <div className="bg-gray-50 dark:bg-gray-800 rounded-lg p-4 grid grid-cols-3 gap-4 text-center">
                  <div>
                    <p className="text-xs text-gray-500 dark:text-gray-400 mb-1">부피중량</p>
                    <p className="text-lg font-semibold text-gray-900 dark:text-white">{volumeWeight.toFixed(2)} kg</p>
                  </div>
                  <div>
                    <p className="text-xs text-gray-500 dark:text-gray-400 mb-1">CBM</p>
                    <p className="text-lg font-semibold text-gray-900 dark:text-white">{cbm.toFixed(6)} m³</p>
                  </div>
                  <div>
                    <p className="text-xs text-gray-500 dark:text-gray-400 mb-1">적용중량</p>
                    <p className="text-lg font-semibold text-blue-600">{chargeableWeight.toFixed(2)} kg</p>
                  </div>
                </div>
              </CardBody>
            </Card>

            {/* 수량 확인 */}
            <Card>
              <CardHeader>
                <CardTitle className="flex items-center gap-2">
                  <Ruler className="w-5 h-5" />
                  수량 확인
                </CardTitle>
              </CardHeader>
              <CardBody>
                <div className="space-y-4">
                  {items.map((item) => (
                    <div key={item.id} className="flex items-center gap-4 p-4 bg-gray-50 dark:bg-gray-800 rounded-lg">
                      <div className="flex-1">
                        <p className="font-medium text-gray-900 dark:text-white">{item.productNameKo}</p>
                        <p className="text-sm text-gray-500 dark:text-gray-400">{item.productNameEn}</p>
                        <p className="text-sm text-blue-600 mt-1">신청수량: {item.quantity}개</p>
                      </div>
                      <div className="flex items-center gap-4">
                        <div className="w-24">
                          <label className="block text-xs text-gray-500 dark:text-gray-400 mb-1">정상</label>
                          <input
                            type="number"
                            min={0}
                            max={item.quantity}
                            value={item.normalQuantity}
                            onChange={(e) => handleQuantityChange(item.id, "normalQuantity", parseInt(e.target.value) || 0)}
                            className="w-full px-3 py-2 border border-gray-300 dark:border-gray-600 rounded-lg text-center text-green-600 font-semibold bg-white dark:bg-gray-700"
                          />
                        </div>
                        <div className="w-24">
                          <label className="block text-xs text-gray-500 dark:text-gray-400 mb-1">불량</label>
                          <input
                            type="number"
                            min={0}
                            max={item.quantity}
                            value={item.defectQuantity}
                            onChange={(e) => handleQuantityChange(item.id, "defectQuantity", parseInt(e.target.value) || 0)}
                            className="w-full px-3 py-2 border border-gray-300 dark:border-gray-600 rounded-lg text-center text-red-600 font-semibold bg-white dark:bg-gray-700"
                          />
                        </div>
                      </div>
                    </div>
                  ))}
                </div>

                {/* 불량 사유 */}
                {items.some((item) => item.defectQuantity > 0) && (
                  <div className="mt-4 p-4 border border-orange-200 bg-orange-50 dark:bg-orange-900/20 dark:border-orange-800 rounded-lg">
                    <div className="flex items-center gap-2 mb-3">
                      <AlertTriangle className="w-5 h-5 text-orange-500" />
                      <span className="font-medium text-orange-800 dark:text-orange-300">불량 정보 입력</span>
                    </div>
                    <div className="grid grid-cols-2 gap-4">
                      <Select
                        label="불량 유형"
                        options={DEFECT_OPTIONS}
                        placeholder="선택하세요"
                        {...register("defectType")}
                      />
                      <Input
                        label="불량 상세"
                        placeholder="불량 내용을 입력하세요"
                        {...register("defectNote")}
                      />
                    </div>
                  </div>
                )}
              </CardBody>
            </Card>

            {/* 사진 업로드 */}
            <Card>
              <CardHeader>
                <CardTitle className="flex items-center gap-2">
                  <Camera className="w-5 h-5" />
                  검수 사진 ({photos.length}/5)
                </CardTitle>
                <span className="text-sm text-gray-500 dark:text-gray-400">최소 2장 필수</span>
              </CardHeader>
              <CardBody>
                <div className="grid grid-cols-5 gap-4">
                  {photos.map((photo, index) => (
                    <div key={index} className="relative group aspect-square">
                      <Image
                        src={photo}
                        alt={`검수 사진 ${index + 1}`}
                        fill
                        className="object-cover rounded-lg border border-gray-200 dark:border-gray-700"
                      />
                      <button
                        type="button"
                        onClick={() => handleRemovePhoto(index)}
                        className="absolute -top-2 -right-2 w-6 h-6 bg-red-500 text-white rounded-full flex items-center justify-center opacity-0 group-hover:opacity-100 transition-opacity"
                      >
                        <X className="w-4 h-4" />
                      </button>
                    </div>
                  ))}
                  {photos.length < 5 && (
                    <button
                      type="button"
                      onClick={handleAddPhoto}
                      disabled={isUploading}
                      className="aspect-square border-2 border-dashed border-gray-300 dark:border-gray-600 rounded-lg flex flex-col items-center justify-center text-gray-400 hover:border-blue-400 hover:text-blue-400 transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
                    >
                      {isUploading ? (
                        <>
                          <RefreshCw className="w-8 h-8 mb-2 animate-spin" />
                          <span className="text-sm">업로드 중...</span>
                        </>
                      ) : (
                        <>
                          <Upload className="w-8 h-8 mb-2" />
                          <span className="text-sm">추가</span>
                        </>
                      )}
                    </button>
                  )}
                  <input
                    ref={fileInputRef}
                    type="file"
                    accept="image/*"
                    multiple
                    onChange={handleFileChange}
                    className="hidden"
                  />
                </div>
              </CardBody>
            </Card>

            {/* 검수자 메모 */}
            <Card>
              <CardHeader>
                <CardTitle>📝 검수자 메모</CardTitle>
              </CardHeader>
              <CardBody>
                <textarea
                  className="w-full px-3 py-2 border border-gray-300 dark:border-gray-600 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-blue-500 bg-white dark:bg-gray-800 text-gray-900 dark:text-white"
                  rows={3}
                  placeholder="검수 시 특이사항을 기록하세요."
                  {...register("inspectorNote")}
                />
              </CardBody>
            </Card>

            {/* 검수 결과 미리보기 및 완료 버튼 */}
            <Card>
              <CardBody>
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-4">
                    <span className="text-gray-600 dark:text-gray-400">검수 결과:</span>
                    {inspectionResult && (
                      <span className={cn("px-3 py-1 rounded-full text-sm font-medium", inspectionResult.color)}>
                        {inspectionResult.label}
                      </span>
                    )}
                  </div>
                  <Button
                    size="lg"
                    onClick={handleSubmit}
                    isLoading={isSubmitting}
                    disabled={photos.length < 2}
                  >
                    <Check className="w-5 h-5 mr-2" />
                    검수 완료
                  </Button>
                </div>
              </CardBody>
            </Card>
          </div>
        )}
      </div>
    </div>
  );
}
