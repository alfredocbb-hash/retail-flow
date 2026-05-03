import { useEffect, useState, useCallback } from "react";

export type ThemeId = "cyan" | "purple" | "forest";

export const THEMES: { id: ThemeId; label: string; swatch: string }[] = [
  { id: "cyan", label: "Cyan Neon", swatch: "linear-gradient(135deg, oklch(0.82 0.15 210), oklch(0.78 0.2 155))" },
  { id: "purple", label: "Purple Dusk", swatch: "linear-gradient(135deg, oklch(0.78 0.2 330), oklch(0.85 0.17 85))" },
  { id: "forest", label: "Forest Light", swatch: "linear-gradient(135deg, oklch(0.5 0.13 150), oklch(0.7 0.17 50))" },
];

const STORAGE_KEY = "app-theme";

function readTheme(): ThemeId {
  if (typeof window === "undefined") return "cyan";
  const v = window.localStorage.getItem(STORAGE_KEY);
  return v === "purple" || v === "forest" || v === "cyan" ? v : "cyan";
}

function applyTheme(theme: ThemeId) {
  if (typeof document === "undefined") return;
  document.documentElement.setAttribute("data-theme", theme);
}

export function useTheme() {
  const [theme, setThemeState] = useState<ThemeId>(() => readTheme());

  useEffect(() => {
    applyTheme(theme);
  }, [theme]);

  const setTheme = useCallback((t: ThemeId) => {
    try {
      window.localStorage.setItem(STORAGE_KEY, t);
    } catch {
      /* ignore */
    }
    applyTheme(t);
    setThemeState(t);
  }, []);

  return { theme, setTheme, themes: THEMES };
}