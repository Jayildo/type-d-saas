"use client";

import { useState, useCallback, useRef } from "react";
import { Upload, X, Loader2, ImageIcon } from "lucide-react";
import Image from "next/image";
import { uploadFile, type StorageBucket } from "@/lib/supabase";

interface ImageUploadProps {
  bucket: StorageBucket;
  path: string;
  value?: string[];
  onChange: (urls: string[]) => void;
  maxFiles?: number;
  maxSizeMB?: number;
  accept?: string;
  disabled?: boolean;
  className?: string;
}

export function ImageUpload({
  bucket,
  path,
  value = [],
  onChange,
  maxFiles = 5,
  maxSizeMB = 5,
  accept = "image/*",
  disabled = false,
  className = "",
}: ImageUploadProps) {
  const [isUploading, setIsUploading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const inputRef = useRef<HTMLInputElement>(null);

  const handleFileSelect = useCallback(
    async (files: FileList | null) => {
      if (!files || files.length === 0) return;

      setError(null);

      // 파일 개수 체크
      const remainingSlots = maxFiles - value.length;
      if (remainingSlots <= 0) {
        setError(`최대 ${maxFiles}개까지 업로드할 수 있습니다.`);
        return;
      }

      const filesToUpload = Array.from(files).slice(0, remainingSlots);

      // 파일 크기 체크
      const maxSizeBytes = maxSizeMB * 1024 * 1024;
      const oversizedFiles = filesToUpload.filter((f) => f.size > maxSizeBytes);
      if (oversizedFiles.length > 0) {
        setError(`파일 크기는 ${maxSizeMB}MB 이하여야 합니다.`);
        return;
      }

      setIsUploading(true);

      try {
        const uploadPromises = filesToUpload.map((file) =>
          uploadFile(bucket, file, path)
        );
        const results = await Promise.all(uploadPromises);

        const successUrls = results
          .filter((r) => !r.error && r.url)
          .map((r) => r.url);
        const failCount = results.filter((r) => r.error).length;

        if (failCount > 0) {
          setError(`${failCount}개 파일 업로드에 실패했습니다.`);
        }

        if (successUrls.length > 0) {
          onChange([...value, ...successUrls]);
        }
      } catch (err) {
        setError("업로드 중 오류가 발생했습니다.");
        console.error("Upload error:", err);
      } finally {
        setIsUploading(false);
        if (inputRef.current) {
          inputRef.current.value = "";
        }
      }
    },
    [bucket, path, value, onChange, maxFiles, maxSizeMB]
  );

  const handleDrop = useCallback(
    (e: React.DragEvent<HTMLDivElement>) => {
      e.preventDefault();
      if (disabled || isUploading) return;
      handleFileSelect(e.dataTransfer.files);
    },
    [disabled, isUploading, handleFileSelect]
  );

  const handleDragOver = useCallback((e: React.DragEvent<HTMLDivElement>) => {
    e.preventDefault();
  }, []);

  const removeImage = useCallback(
    (index: number) => {
      const newUrls = value.filter((_, i) => i !== index);
      onChange(newUrls);
    },
    [value, onChange]
  );

  return (
    <div className={className}>
      {/* 업로드 영역 */}
      {value.length < maxFiles && (
        <div
          onDrop={handleDrop}
          onDragOver={handleDragOver}
          className={`
            relative border-2 border-dashed rounded-lg p-6 text-center
            transition-colors cursor-pointer
            ${
              disabled || isUploading
                ? "border-gray-200 bg-gray-50 cursor-not-allowed"
                : "border-gray-300 hover:border-blue-400 hover:bg-blue-50"
            }
          `}
          onClick={() => !disabled && !isUploading && inputRef.current?.click()}
        >
          <input
            ref={inputRef}
            type="file"
            accept={accept}
            multiple
            onChange={(e) => handleFileSelect(e.target.files)}
            disabled={disabled || isUploading}
            className="hidden"
          />

          {isUploading ? (
            <div className="flex flex-col items-center">
              <Loader2 className="w-8 h-8 text-blue-500 animate-spin mb-2" />
              <p className="text-sm text-gray-600">업로드 중...</p>
            </div>
          ) : (
            <div className="flex flex-col items-center">
              <Upload className="w-8 h-8 text-gray-400 mb-2" />
              <p className="text-sm text-gray-600">
                클릭하거나 파일을 드래그하여 업로드
              </p>
              <p className="text-xs text-gray-400 mt-1">
                최대 {maxFiles}개, 각 {maxSizeMB}MB 이하
              </p>
            </div>
          )}
        </div>
      )}

      {/* 에러 메시지 */}
      {error && (
        <p className="text-sm text-red-500 mt-2">{error}</p>
      )}

      {/* 이미지 미리보기 */}
      {value.length > 0 && (
        <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-3 mt-4">
          {value.map((url, index) => (
            <div
              key={url}
              className="relative aspect-square rounded-lg overflow-hidden bg-gray-100 group"
            >
              <Image
                src={url}
                alt={`업로드 이미지 ${index + 1}`}
                fill
                className="object-cover"
                sizes="(max-width: 640px) 50vw, (max-width: 768px) 33vw, 25vw"
              />
              {!disabled && (
                <button
                  type="button"
                  onClick={() => removeImage(index)}
                  className="absolute top-1 right-1 p-1 bg-red-500 text-white rounded-full opacity-70 hover:opacity-100 transition-opacity"
                >
                  <X className="w-4 h-4" />
                </button>
              )}
            </div>
          ))}
        </div>
      )}

      {/* 빈 상태 */}
      {value.length === 0 && !isUploading && (
        <div className="flex items-center justify-center text-gray-400 text-sm mt-2">
          <ImageIcon className="w-4 h-4 mr-1" />
          아직 업로드된 이미지가 없습니다
        </div>
      )}
    </div>
  );
}
