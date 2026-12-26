"use client";

import { Moon, Sun, SunMoon } from "lucide-react";
import { useTheme, type ThemeMode } from "@/context/ThemeContext";

const OPTIONS: { id: ThemeMode; label: string; icon: typeof Sun }[] = [
  { id: "auto", label: "Auto", icon: SunMoon },
  { id: "light", label: "Día", icon: Sun },
  { id: "dark", label: "Noche", icon: Moon },
];

export function ThemeToggle({
  variant = "button",
}: {
  variant?: "button" | "segmented";
}) {
  const { mode, resolvedTheme, setMode, cycleMode } = useTheme();

  if (variant === "segmented") {
    return (
      <div className="space-y-1.5">
        <div className="flex items-center justify-between px-1 text-[11px] text-[var(--ink-muted)]">
          <span>Apariencia</span>
          <span className="font-mono">
            {mode === "auto"
              ? resolvedTheme === "dark"
                ? "Auto · Noche"
                : "Auto · Día"
              : mode === "dark"
              ? "Nocturno"
              : "Diurno"}
          </span>
        </div>
        <div
          role="group"
          aria-label="Seleccionar modo de apariencia"
          className="grid grid-cols-3 p-0.5 rounded-lg bg-[var(--bg-canvas)] border border-[var(--border-hairline)] text-xs"
        >
          {OPTIONS.map((opt) => {
            const Icon = opt.icon;
            const active = mode === opt.id;
            return (
              <button
                key={opt.id}
                type="button"
                aria-pressed={active}
                onClick={() => setMode(opt.id)}
                title={
                  opt.id === "auto"
                    ? "Automático: modo día de 7 a 20h, modo nocturno de 20 a 7h"
                    : opt.id === "light"
                    ? "Modo día"
                    : "Modo nocturno"
                }
                className={`inline-flex items-center justify-center gap-1 py-1.5 rounded-md font-medium transition-colors cursor-pointer ${
                  active
                    ? "bg-[var(--bg-surface)] text-[var(--ink)] font-semibold border border-[var(--border-hairline)]"
                    : "text-[var(--ink-muted)] hover:text-[var(--ink)] border border-transparent"
                }`}
              >
                <Icon
                  className={`w-3.5 h-3.5 shrink-0 ${
                    active ? "text-[var(--accent-text)]" : ""
                  }`}
                />
                <span>{opt.label}</span>
              </button>
            );
          })}
        </div>
      </div>
    );
  }

  const label =
    mode === "auto" ? "Auto" : mode === "light" ? "Día" : "Noche";

  const tooltip =
    mode === "auto"
      ? `Automático (Día 7–20h / Noche 20–7h) · Activo: ${
          resolvedTheme === "dark" ? "Nocturno" : "Día"
        }. Clic para cambiar.`
      : mode === "light"
      ? "Modo día activo. Clic para cambiar a modo nocturno."
      : "Modo nocturno activo. Clic para volver a automático.";

  return (
    <button
      type="button"
      onClick={cycleMode}
      title={tooltip}
      aria-label={tooltip}
      className="ledger-btn-secondary inline-flex items-center justify-center gap-1.5 h-8 sm:h-9 w-8 sm:w-auto sm:px-2.5 rounded-lg text-xs cursor-pointer shrink-0"
    >
      {mode === "auto" ? (
        <SunMoon className="w-3.5 h-3.5 text-[var(--accent-text)] shrink-0" />
      ) : mode === "light" ? (
        <Sun className="w-3.5 h-3.5 text-[var(--warning)] shrink-0" />
      ) : (
        <Moon className="w-3.5 h-3.5 text-[var(--accent-text)] shrink-0" />
      )}
      <span className="hidden sm:inline">{label}</span>
    </button>
  );
}
