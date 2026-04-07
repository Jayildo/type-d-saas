"use client";

import { Plane, Ship } from "lucide-react";
import { cn } from "@/lib/utils";

interface ShippingMethodPickerProps {
  value: "AIR" | "SEA";
  onChange: (method: "AIR" | "SEA") => void;
}

export function ShippingMethodPicker({ value, onChange }: ShippingMethodPickerProps) {
  return (
    <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
      <button
        type="button"
        onClick={() => onChange("AIR")}
        className={cn(
          "flex flex-col items-center p-6 border-2 rounded-xl transition-all",
          value === "AIR"
            ? "border-blue-500 bg-blue-50"
            : "border-gray-200 hover:border-blue-300"
        )}
      >
        <Plane
          className={cn(
            "w-10 h-10 mb-3",
            value === "AIR" ? "text-blue-600" : "text-gray-400"
          )}
        />
        <span className="font-semibold text-gray-900">항공 배송</span>
        <span className="text-sm text-gray-500 mt-1">영업일 기준 3~5일</span>
      </button>

      <button
        type="button"
        onClick={() => onChange("SEA")}
        className={cn(
          "flex flex-col items-center p-6 border-2 rounded-xl transition-all",
          value === "SEA"
            ? "border-blue-500 bg-blue-50"
            : "border-gray-200 hover:border-blue-300"
        )}
      >
        <Ship
          className={cn(
            "w-10 h-10 mb-3",
            value === "SEA" ? "text-blue-600" : "text-gray-400"
          )}
        />
        <span className="font-semibold text-gray-900">해운 배송</span>
        <span className="text-sm text-gray-500 mt-1">영업일 기준 7~14일</span>
      </button>
    </div>
  );
}
