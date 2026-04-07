"use client";

import { createContext, useContext, useState, useEffect, useCallback, type ReactNode } from "react";
import { getPresetById, type ThemeColors } from "@/lib/theme-presets";

type Theme = "light" | "dark";

interface ThemeContextType {
  theme: Theme;
  toggleTheme: () => void;
  mounted: boolean;
  presetId: string;
  applyPreset: (presetId: string) => void;
}

const ThemeContext = createContext<ThemeContextType | undefined>(undefined);

function applyPresetColors(colors: ThemeColors) {
  const root = document.documentElement.style;
  root.setProperty("--primary", colors.primary);
  root.setProperty("--primary-hover", colors.primaryHover);
  root.setProperty("--primary-light", colors.primaryLight);
  root.setProperty("--brand", colors.brand);
  root.setProperty("--brand-hover", colors.brandHover);
  root.setProperty("--ring-primary", colors.ringPrimary);
  root.setProperty("--sidebar-active-bg", colors.sidebarActiveBg);
  root.setProperty("--sidebar-active-text", colors.sidebarActiveText);
  root.setProperty("--sidebar-active-border", colors.sidebarActiveBorder);
}

export function ThemeProvider({ children }: { children: ReactNode }) {
  const [theme, setTheme] = useState<Theme>("light");
  const [mounted, setMounted] = useState(false);
  const [presetId, setPresetId] = useState<string>("blue");

  useEffect(() => {
    const stored = localStorage.getItem("theme") as Theme | null;
    const systemDark = window.matchMedia("(prefers-color-scheme: dark)").matches;
    const initial = stored || (systemDark ? "dark" : "light");
    document.documentElement.classList.toggle("dark", initial === "dark");

    const storedPreset = localStorage.getItem("theme-preset") || "blue";
    const preset = getPresetById(storedPreset);
    if (preset) {
      applyPresetColors(initial === "dark" ? preset.dark : preset.light);
    }

    queueMicrotask(() => {
      setTheme(initial);
      if (preset) setPresetId(storedPreset);
      setMounted(true);
    });
  }, []);

  const applyPreset = useCallback(
    (id: string) => {
      const preset = getPresetById(id);
      if (!preset) return;
      applyPresetColors(theme === "dark" ? preset.dark : preset.light);
      localStorage.setItem("theme-preset", id);
      setPresetId(id);
    },
    [theme]
  );

  const toggleTheme = useCallback(() => {
    setTheme((prev) => {
      const next = prev === "light" ? "dark" : "light";
      document.documentElement.classList.toggle("dark", next === "dark");
      localStorage.setItem("theme", next);

      // Re-apply current preset colors for the new theme mode
      const currentPresetId = localStorage.getItem("theme-preset") || "blue";
      const preset = getPresetById(currentPresetId);
      if (preset) {
        applyPresetColors(next === "dark" ? preset.dark : preset.light);
      }

      return next;
    });
  }, []);

  useEffect(() => {
    if (!mounted) return;
    const mq = window.matchMedia("(prefers-color-scheme: dark)");
    const handler = (e: MediaQueryListEvent) => {
      if (!localStorage.getItem("theme")) {
        const next = e.matches ? "dark" : "light";
        document.documentElement.classList.toggle("dark", next === "dark");

        const currentPresetId = localStorage.getItem("theme-preset") || "blue";
        const preset = getPresetById(currentPresetId);
        if (preset) {
          applyPresetColors(next === "dark" ? preset.dark : preset.light);
        }

        queueMicrotask(() => setTheme(next));
      }
    };
    mq.addEventListener("change", handler);
    return () => mq.removeEventListener("change", handler);
  }, [mounted]);

  return (
    <ThemeContext.Provider value={{ theme, toggleTheme, mounted, presetId, applyPreset }}>
      {children}
    </ThemeContext.Provider>
  );
}

export function useTheme() {
  const ctx = useContext(ThemeContext);
  if (!ctx) throw new Error("useTheme must be used within ThemeProvider");
  return ctx;
}
