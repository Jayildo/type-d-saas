"use client";

import { cn } from "@/lib/utils";
import { EXTRA_SERVICES } from "./constants";
import type { UseFormReturn } from "react-hook-form";
import type { CreateOrderInput } from "@/lib/validations";

interface ExtraServicesCardProps {
  form: UseFormReturn<CreateOrderInput>;
}

export function ExtraServicesCard({ form }: ExtraServicesCardProps) {
  return (
    <div className="space-y-3">
      {EXTRA_SERVICES.map((service) => {
        const isSelected = form.watch(service.key);
        return (
          <button
            key={service.key}
            type="button"
            onClick={() => form.setValue(service.key, !isSelected)}
            className={cn(
              "w-full flex items-center justify-between p-4 border rounded-lg transition-all text-left",
              isSelected
                ? "border-blue-500 bg-blue-50"
                : "border-gray-200 hover:border-blue-300"
            )}
          >
            <div className="flex items-center gap-3">
              <input
                type="checkbox"
                checked={isSelected}
                readOnly
                className="w-4 h-4 text-blue-600 rounded border-gray-300"
              />
              <div>
                <div className="font-medium text-gray-900">{service.name}</div>
                <div className="text-sm text-gray-500">{service.description}</div>
              </div>
            </div>
            <span className="font-semibold text-blue-600">
              +{service.price.toLocaleString()}원
            </span>
          </button>
        );
      })}
    </div>
  );
}
