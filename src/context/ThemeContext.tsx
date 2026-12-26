"use client";

import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
} from "react";

export type ThemeMode = "auto" | "light" | "dark";
export type ResolvedTheme = "light" | "dark";

export const THEME_STORAGE_KEY = "controlatuti_theme";
export const DAY_START_HOUR = 7; // 07:00 → Modo Día
export const NIGHT_START_HOUR = 20; // 20:00 → Modo Nocturno

export function getTimeBasedTheme(date: Date = new Date()): ResolvedTheme {
  const hour = date.getHours();
  return hour >= DAY_START_HOUR && hour < NIGHT_START_HOUR ? "light" : "dark";
}

export function resolveTheme(mode: ThemeMode, date?: Date): ResolvedTheme {
  if (mode === "light") return "light";
  if (mode === "dark") return "dark";
  return getTimeBasedTheme(date);
}

interface ThemeContextValue {
  mode: ThemeMode;
  resolvedTheme: ResolvedTheme;
  setMode: (mode: ThemeMode) => void;
  cycleMode: () => void;
}

const ThemeContext = createContext<ThemeContextValue | null>(null);

const CYCLE_ORDER: ThemeMode[] = ["auto", "light", "dark"];

export function ThemeProvider({ children }: { children: React.ReactNode }) {
  // Deterministic SSR initial state; pre-paint script in layout.tsx sets data-theme before hydration
  const [mode, setModeState] = useState<ThemeMode>("auto");
  const [resolvedTheme, setResolvedTheme] = useState<ResolvedTheme>("light");

  const applyTheme = useCallback((nextMode: ThemeMode) => {
    const nextResolved = resolveTheme(nextMode);
    setResolvedTheme(nextResolved);
    if (typeof document !== "undefined") {
      document.documentElement.dataset.theme = nextResolved;
      document.documentElement.style.colorScheme = nextResolved;
      const metaTheme = document.querySelector('meta[name="theme-color"]');
      if (metaTheme) {
        metaTheme.setAttribute(
          "content",
          nextResolved === "dark" ? "#0f1311" : "#f5f6f4"
        );
      }
    }
  }, []);

  // Hydrate saved preference from localStorage on client mount
  useEffect(() => {
    const saved = window.localStorage.getItem(THEME_STORAGE_KEY);
    const initialMode: ThemeMode =
      saved === "auto" || saved === "light" || saved === "dark"
        ? saved
        : "auto";
    setModeState(initialMode);
    applyTheme(initialMode);
  }, [applyTheme]);

  const setMode = useCallback(
    (nextMode: ThemeMode) => {
      setModeState(nextMode);
      if (typeof window !== "undefined") {
        window.localStorage.setItem(THEME_STORAGE_KEY, nextMode);
      }
      applyTheme(nextMode);
    },
    [applyTheme]
  );

  const cycleMode = useCallback(() => {
    const idx = CYCLE_ORDER.indexOf(mode);
    const next = CYCLE_ORDER[(idx + 1) % CYCLE_ORDER.length];
    setMode(next);
  }, [mode, setMode]);

  // Re-evaluate local time every minute and on tab focus when in "auto" mode
  useEffect(() => {
    if (mode !== "auto") return;

    const tick = () => applyTheme("auto");
    const interval = window.setInterval(tick, 60_000);
    const onVisible = () => {
      if (document.visibilityState === "visible") tick();
    };
    document.addEventListener("visibilitychange", onVisible);

    return () => {
      window.clearInterval(interval);
      document.removeEventListener("visibilitychange", onVisible);
    };
  }, [mode, applyTheme]);

  // Sync theme changes across browser tabs
  useEffect(() => {
    const onStorage = (e: StorageEvent) => {
      if (e.key !== THEME_STORAGE_KEY) return;
      const next = e.newValue;
      if (next === "auto" || next === "light" || next === "dark") {
        setModeState(next);
        applyTheme(next);
      }
    };
    window.addEventListener("storage", onStorage);
    return () => window.removeEventListener("storage", onStorage);
  }, [applyTheme]);

  const value = useMemo(
    () => ({ mode, resolvedTheme, setMode, cycleMode }),
    [mode, resolvedTheme, setMode, cycleMode]
  );

  return (
    <ThemeContext.Provider value={value}>{children}</ThemeContext.Provider>
  );
}

export function useTheme() {
  const ctx = useContext(ThemeContext);
  if (!ctx) {
    throw new Error("useTheme debe usarse dentro de ThemeProvider");
  }
  return ctx;
}
