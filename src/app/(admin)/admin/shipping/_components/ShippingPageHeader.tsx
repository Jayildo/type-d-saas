"use client";

import { Save } from "lucide-react";
import { Button } from "@/components/ui";

interface ShippingPageHeaderProps {
  onSave: () => void;
  isSaving: boolean;
}

export const ShippingPageHeader = ({ onSave, isSaving }: ShippingPageHeaderProps) => {
  return (
    <div className="flex items-center justify-between">
      <div>
        <h1 className="text-2xl font-bold text-gray-900">배송비 설정</h1>
        <p className="text-gray-600 mt-1">
          기본 배송비 및 고객별 맞춤 배송비를 설정합니다
        </p>
      </div>
      <Button onClick={onSave} isLoading={isSaving}>
        <Save className="w-4 h-4 mr-2" />
        저장
      </Button>
    </div>
  );
};
