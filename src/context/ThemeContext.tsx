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

function applyThemeToDom(nextResolved: ResolvedTheme) {
  if (typeof document === "undefined") return;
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

export function ThemeProvider({ children }: { children: React.ReactNode }) {
  // Deterministic SSR initial state; pre-paint script in layout.tsx sets data-theme before hydration
  const [mode, setModeState] = useState<ThemeMode>("auto");
  const [resolvedTheme, setResolvedTheme] = useState<ResolvedTheme>("light");

  const applyTheme = useCallback(
    (nextMode: ThemeMode, { animate = false }: { animate?: boolean } = {}) => {
      const nextResolved = resolveTheme(nextMode);

      if (typeof document === "undefined") {
        setResolvedTheme(nextResolved);
        return;
      }

      const currentDomTheme = document.documentElement.dataset.theme;
      const shouldCrossfade =
        animate &&
        currentDomTheme !== nextResolved &&
        typeof document.startViewTransition === "function" &&
        !window.matchMedia("(prefers-reduced-motion: reduce)").matches;

      if (!shouldCrossfade) {
        applyThemeToDom(nextResolved);
        setResolvedTheme(nextResolved);
        return;
      }

      const root = document.documentElement;
      root.classList.add("theme-crossfading");

      try {
        const transition = document.startViewTransition(() => {
          applyThemeToDom(nextResolved);
          setResolvedTheme(nextResolved);
        });
        transition.finished
          .catch(() => {})
          .finally(() => {
            root.classList.remove("theme-crossfading");
          });
      } catch {
        root.classList.remove("theme-crossfading");
        applyThemeToDom(nextResolved);
        setResolvedTheme(nextResolved);
      }
    },
    []
  );

  // Hydrate saved preference from localStorage on client mount (without animating initial paint)
  useEffect(() => {
    const saved = window.localStorage.getItem(THEME_STORAGE_KEY);
    const initialMode: ThemeMode =
      saved === "auto" || saved === "light" || saved === "dark"
        ? saved
        : "auto";
    setModeState(initialMode);
    applyTheme(initialMode, { animate: false });
  }, [applyTheme]);

  const setMode = useCallback(
    (nextMode: ThemeMode) => {
      setModeState(nextMode);
      if (typeof window !== "undefined") {
        window.localStorage.setItem(THEME_STORAGE_KEY, nextMode);
      }
      applyTheme(nextMode, { animate: true });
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

    const tick = () => applyTheme("auto", { animate: true });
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
        applyTheme(next, { animate: true });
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
