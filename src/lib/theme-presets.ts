export interface ThemeColors {
  primary: string;
  primaryHover: string;
  primaryLight: string;
  brand: string;
  brandHover: string;
  ringPrimary: string;
  sidebarActiveBg: string;
  sidebarActiveText: string;
  sidebarActiveBorder: string;
}

export interface ThemePreset {
  id: string;
  name: string;
  description: string;
  light: ThemeColors;
  dark: ThemeColors;
}

export const THEME_PRESETS: ThemePreset[] = [
  {
    id: "blue",
    name: "블루",
    description: "기본 테마",
    light: {
      primary: "#3b82f6",
      primaryHover: "#2563eb",
      primaryLight: "#dbeafe",
      brand: "#3b82f6",
      brandHover: "#2563eb",
      ringPrimary: "#3b82f6",
      sidebarActiveBg: "#eff6ff",
      sidebarActiveText: "#2563eb",
      sidebarActiveBorder: "#2563eb",
    },
    dark: {
      primary: "#FF6B35",
      primaryHover: "#FF8C5A",
      primaryLight: "rgba(255, 107, 53, 0.15)",
      brand: "#FF6B35",
      brandHover: "#FF8C5A",
      ringPrimary: "#FF6B35",
      sidebarActiveBg: "rgba(255, 107, 53, 0.15)",
      sidebarActiveText: "#FF6B35",
      sidebarActiveBorder: "#FF6B35",
    },
  },
  {
    id: "orange",
    name: "오렌지",
    description: "에너지/활력",
    light: {
      primary: "#f97316",
      primaryHover: "#ea580c",
      primaryLight: "#fff7ed",
      brand: "#f97316",
      brandHover: "#ea580c",
      ringPrimary: "#f97316",
      sidebarActiveBg: "#fff7ed",
      sidebarActiveText: "#ea580c",
      sidebarActiveBorder: "#ea580c",
    },
    dark: {
      primary: "#fb923c",
      primaryHover: "#fdba74",
      primaryLight: "rgba(249, 115, 22, 0.15)",
      brand: "#fb923c",
      brandHover: "#fdba74",
      ringPrimary: "#fb923c",
      sidebarActiveBg: "rgba(249, 115, 22, 0.15)",
      sidebarActiveText: "#fb923c",
      sidebarActiveBorder: "#fb923c",
    },
  },
  {
    id: "green",
    name: "그린",
    description: "친환경/안전",
    light: {
      primary: "#10b981",
      primaryHover: "#059669",
      primaryLight: "#ecfdf5",
      brand: "#10b981",
      brandHover: "#059669",
      ringPrimary: "#10b981",
      sidebarActiveBg: "#ecfdf5",
      sidebarActiveText: "#059669",
      sidebarActiveBorder: "#059669",
    },
    dark: {
      primary: "#34d399",
      primaryHover: "#6ee7b7",
      primaryLight: "rgba(16, 185, 129, 0.15)",
      brand: "#34d399",
      brandHover: "#6ee7b7",
      ringPrimary: "#34d399",
      sidebarActiveBg: "rgba(16, 185, 129, 0.15)",
      sidebarActiveText: "#34d399",
      sidebarActiveBorder: "#34d399",
    },
  },
  {
    id: "purple",
    name: "퍼플",
    description: "프리미엄/럭셔리",
    light: {
      primary: "#8b5cf6",
      primaryHover: "#7c3aed",
      primaryLight: "#f5f3ff",
      brand: "#8b5cf6",
      brandHover: "#7c3aed",
      ringPrimary: "#8b5cf6",
      sidebarActiveBg: "#f5f3ff",
      sidebarActiveText: "#7c3aed",
      sidebarActiveBorder: "#7c3aed",
    },
    dark: {
      primary: "#a78bfa",
      primaryHover: "#c4b5fd",
      primaryLight: "rgba(139, 92, 246, 0.15)",
      brand: "#a78bfa",
      brandHover: "#c4b5fd",
      ringPrimary: "#a78bfa",
      sidebarActiveBg: "rgba(139, 92, 246, 0.15)",
      sidebarActiveText: "#a78bfa",
      sidebarActiveBorder: "#a78bfa",
    },
  },
  {
    id: "red",
    name: "레드",
    description: "강렬/비즈니스",
    light: {
      primary: "#ef4444",
      primaryHover: "#dc2626",
      primaryLight: "#fef2f2",
      brand: "#ef4444",
      brandHover: "#dc2626",
      ringPrimary: "#ef4444",
      sidebarActiveBg: "#fef2f2",
      sidebarActiveText: "#dc2626",
      sidebarActiveBorder: "#dc2626",
    },
    dark: {
      primary: "#f87171",
      primaryHover: "#fca5a5",
      primaryLight: "rgba(239, 68, 68, 0.15)",
      brand: "#f87171",
      brandHover: "#fca5a5",
      ringPrimary: "#f87171",
      sidebarActiveBg: "rgba(239, 68, 68, 0.15)",
      sidebarActiveText: "#f87171",
      sidebarActiveBorder: "#f87171",
    },
  },
];

export function getPresetById(id: string): ThemePreset | undefined {
  return THEME_PRESETS.find((p) => p.id === id);
}
