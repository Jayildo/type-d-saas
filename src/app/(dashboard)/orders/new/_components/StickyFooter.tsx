"use client";

import { ReactNode } from "react";
import { Button } from "@/components/ui";

interface StickyFooterProps {
  leftContent: ReactNode;
  onCancel: () => void;
  submitLabel: string;
  isLoading: boolean;
}

export function StickyFooter({
  leftContent,
  onCancel,
  submitLabel,
  isLoading,
}: StickyFooterProps) {
  return (
    <div className="fixed bottom-0 left-0 lg:left-64 right-0 bg-white border-t border-gray-200 px-4 lg:px-6 py-4 flex flex-col sm:flex-row items-center justify-between gap-3 z-30">
      <div className="text-sm text-gray-500">{leftContent}</div>
      <div className="flex gap-3">
        <Button type="button" variant="secondary" onClick={onCancel}>
          취소
        </Button>
        <Button type="submit" size="lg" isLoading={isLoading}>
          {submitLabel}
        </Button>
      </div>
    </div>
  );
}
