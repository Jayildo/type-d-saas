"use client";

import Image from "next/image";
import { FileText, Camera } from "lucide-react";
import { DEFECT_TYPE_LABELS } from "@/types";
import { OrderDetailData } from "./types";

interface InspectionInfoProps {
  inspection: NonNullable<OrderDetailData["inspection"]>;
}

export default function InspectionInfo({ inspection }: InspectionInfoProps) {
  return (
    <div className="bg-white dark:bg-gray-800 rounded-xl shadow-sm border dark:border-gray-700">
      <div className="px-6 py-4 border-b dark:border-gray-700 flex items-center gap-2">
        <FileText className="w-5 h-5 text-gray-600 dark:text-gray-400" />
        <h2 className="font-semibold text-gray-900 dark:text-white">검수 정보</h2>
      </div>
      <div className="p-6 space-y-4">
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
          <div>
            <p className="text-xs text-gray-500 dark:text-gray-400">실측 중량</p>
            <p className="text-sm font-medium text-gray-900 dark:text-white">{inspection.weight}kg</p>
          </div>
          <div>
            <p className="text-xs text-gray-500 dark:text-gray-400">부피중량</p>
            <p className="text-sm font-medium text-gray-900 dark:text-white">{inspection.volumeWeight}kg</p>
          </div>
          <div>
            <p className="text-xs text-gray-500 dark:text-gray-400">크기 (WxHxD)</p>
            <p className="text-sm font-medium text-gray-900 dark:text-white">
              {inspection.width} x {inspection.height} x {inspection.depth} cm
            </p>
          </div>
          <div>
            <p className="text-xs text-gray-500 dark:text-gray-400">CBM</p>
            <p className="text-sm font-medium text-gray-900 dark:text-white">{inspection.cbm}</p>
          </div>
        </div>

        <div className="grid grid-cols-3 gap-4">
          <div>
            <p className="text-xs text-gray-500 dark:text-gray-400">요청 수량</p>
            <p className="text-sm font-medium text-gray-900 dark:text-white">{inspection.requestedQty}</p>
          </div>
          <div>
            <p className="text-xs text-gray-500 dark:text-gray-400">정상 수량</p>
            <p className="text-sm font-medium text-green-600">{inspection.normalQty}</p>
          </div>
          <div>
            <p className="text-xs text-gray-500 dark:text-gray-400">불량 수량</p>
            <p className="text-sm font-medium text-red-600">{inspection.defectQty}</p>
          </div>
        </div>

        {inspection.defectType && (
          <div className="bg-red-50 dark:bg-red-900/20 rounded-lg p-3">
            <p className="text-xs text-red-600 dark:text-red-400 font-medium">
              불량 유형: {DEFECT_TYPE_LABELS[inspection.defectType]}
            </p>
            {inspection.defectNote && (
              <p className="text-sm text-red-700 dark:text-red-300 mt-1">{inspection.defectNote}</p>
            )}
          </div>
        )}

        {inspection.inspectorNote && (
          <div className="bg-gray-50 dark:bg-gray-700 rounded-lg p-3">
            <p className="text-xs text-gray-500 dark:text-gray-400 mb-1">검수 메모</p>
            <p className="text-sm text-gray-700 dark:text-gray-300">{inspection.inspectorNote}</p>
          </div>
        )}

        {inspection.photos.length > 0 && (
          <div>
            <p className="text-xs text-gray-500 dark:text-gray-400 mb-2 flex items-center gap-1">
              <Camera className="w-3 h-3" />
              검수 사진 ({inspection.photos.length}장)
            </p>
            <div className="flex gap-2 overflow-x-auto">
              {inspection.photos.map((photo) => (
                <a
                  key={photo.id}
                  href={photo.url}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="flex-shrink-0"
                >
                  <Image
                    src={photo.url}
                    alt={photo.type || "검수 사진"}
                    width={80}
                    height={80}
                    className="w-20 h-20 object-cover rounded-lg border dark:border-gray-600"
                  />
                </a>
              ))}
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
