"use client";

import { useState, useEffect } from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { addressSchema, type AddressInput } from "@/lib/validations";
import { Modal, ModalBody, ModalFooter } from "./modal";
import { Input } from "./input";
import { Button } from "./button";
import { AddressSearch } from "./AddressSearch";

interface AddressFormModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSuccess: () => void;
  editData?: {
    id: string;
    recipientName: string;
    phone: string;
    postalCode: string;
    address1: string;
    address2?: string | null;
    customsCode: string;
    isDefault: boolean;
  } | null;
}

export function AddressFormModal({ isOpen, onClose, onSuccess, editData }: AddressFormModalProps) {
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const {
    register,
    handleSubmit,
    reset,
    setValue,
    watch,
    formState: { errors },
  } = useForm<AddressInput>({
    resolver: zodResolver(addressSchema),
  });

  const postalCode = watch("postalCode");
  const address1 = watch("address1");

  useEffect(() => {
    if (isOpen) {
      setError(null);
      if (editData) {
        reset({
          recipientName: editData.recipientName,
          phone: editData.phone,
          postalCode: editData.postalCode,
          address1: editData.address1,
          address2: editData.address2 || "",
          customsCode: editData.customsCode,
          isDefault: editData.isDefault,
        });
      } else {
        reset({
          recipientName: "",
          phone: "",
          postalCode: "",
          address1: "",
          address2: "",
          customsCode: "",
          isDefault: false,
        });
      }
    }
  }, [isOpen, editData, reset]);

  const onSubmit = async (data: AddressInput) => {
    setIsLoading(true);
    setError(null);

    try {
      const url = editData ? `/api/addresses/${editData.id}` : "/api/addresses";
      const method = editData ? "PUT" : "POST";

      const res = await fetch(url, {
        method,
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(data),
      });

      const result = await res.json();

      if (!result.success) {
        setError(result.error?.message || "저장에 실패했습니다.");
        return;
      }

      onSuccess();
    } catch {
      setError("서버 오류가 발생했습니다.");
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      title={editData ? "배송지 수정" : "새 배송지 추가"}
      size="lg"
    >
      <form onSubmit={handleSubmit(onSubmit)}>
        <ModalBody>
          <div className="space-y-4">
            <Input
              label="수취인명"
              required
              placeholder="홍길동"
              error={errors.recipientName?.message}
              {...register("recipientName")}
            />

            <Input
              label="연락처"
              required
              placeholder="010-1234-5678"
              error={errors.phone?.message}
              {...register("phone")}
            />

            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1.5">
                주소 검색 <span className="text-red-500">*</span>
              </label>
              <AddressSearch
                onSelect={(addr) => {
                  setValue("postalCode", addr.zipNo, { shouldValidate: true });
                  setValue("address1", addr.roadAddr, { shouldValidate: true });
                }}
              />
            </div>

            <div className="grid grid-cols-3 gap-3">
              <Input
                label="우편번호"
                readOnly
                value={postalCode || ""}
                placeholder="자동입력"
                error={errors.postalCode?.message}
                {...register("postalCode")}
              />
              <div className="col-span-2">
                <Input
                  label="기본 주소"
                  readOnly
                  value={address1 || ""}
                  placeholder="주소를 검색해주세요"
                  error={errors.address1?.message}
                  {...register("address1")}
                />
              </div>
            </div>

            <Input
              label="상세 주소"
              placeholder="동/호수 입력 (선택사항)"
              error={errors.address2?.message}
              {...register("address2")}
            />

            <Input
              label="개인통관고유부호"
              required
              placeholder="P123456789012"
              hint="관세청에서 발급받은 P로 시작하는 13자리 코드"
              error={errors.customsCode?.message}
              {...register("customsCode")}
            />

            <label className="flex items-center gap-2">
              <input
                type="checkbox"
                className="h-4 w-4 text-blue-600 focus:ring-blue-500 border-gray-300 rounded"
                {...register("isDefault")}
              />
              <span className="text-sm text-gray-700">기본 배송지로 설정</span>
            </label>

            {error && (
              <p className="text-sm text-red-600 bg-red-50 px-3 py-2 rounded-lg">{error}</p>
            )}
          </div>
        </ModalBody>
        <ModalFooter>
          <Button type="button" variant="secondary" onClick={onClose}>
            취소
          </Button>
          <Button type="submit" isLoading={isLoading}>
            {editData ? "수정" : "저장"}
          </Button>
        </ModalFooter>
      </form>
    </Modal>
  );
}
