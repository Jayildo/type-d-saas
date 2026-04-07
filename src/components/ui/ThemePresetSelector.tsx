"use client";

import { useTheme } from "@/hooks/useTheme";
import { THEME_PRESETS } from "@/lib/theme-presets";
import { Check } from "lucide-react";

interface ThemePresetSelectorProps {
  selectedId?: string;
  onSelect?: (id: string) => void;
}

export function ThemePresetSelector({ selectedId, onSelect }: ThemePresetSelectorProps) {
  const { presetId, applyPreset } = useTheme();

  // Controlled mode (from admin settings) vs uncontrolled mode (standalone)
  const currentId = selectedId ?? presetId;
  const handleSelect = (id: string) => {
    applyPreset(id); // Always apply visually
    onSelect?.(id); // Also notify parent if controlled
  };

  return (
    <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-3">
      {THEME_PRESETS.map((preset) => {
        const isSelected = preset.id === currentId;
        return (
          <button
            key={preset.id}
            type="button"
            onClick={() => handleSelect(preset.id)}
            className={`relative p-4 rounded-xl border-2 transition-all ${
              isSelected
                ? "border-[var(--primary)] ring-2 ring-[var(--primary)]/20"
                : "border-gray-200 hover:border-gray-300"
            }`}
          >
            <div className="flex gap-1.5 mb-3 justify-center">
              <div
                className="w-6 h-6 rounded-full"
                style={{ backgroundColor: preset.light.primary }}
              />
              <div
                className="w-6 h-6 rounded-full"
                style={{ backgroundColor: preset.dark.primary }}
              />
            </div>
            <p className="text-sm font-medium text-center text-gray-900">
              {preset.name}
            </p>
            <p className="text-xs text-center text-gray-500 mt-0.5">
              {preset.description}
            </p>
            {isSelected && (
              <div className="absolute top-2 right-2 w-5 h-5 rounded-full bg-[var(--primary)] flex items-center justify-center">
                <Check className="w-3 h-3 text-white" />
              </div>
            )}
          </button>
        );
      })}
    </div>
  );
}
