"use client";

import React from "react";

/**
 * Gráfico de columnas editorial de 6 meses.
 * Lectura directa sin tooltips flotantes en pastilla ni halos de color.
 */
export function ActivityColumnChart({
  data,
  activeIndex,
  onSelect,
  formatValue,
}: {
  data: { label: string; value: number }[];
  activeIndex: number;
  onSelect: (index: number) => void;
  formatValue: (value: number) => string;
}) {
  const maxVal = Math.max(...data.map((d) => d.value), 1);
  const activeItem = data[activeIndex] ?? data[data.length - 1];

  return (
    <div className="space-y-4">
      {/* Lectura explícita del mes seleccionado */}
      <div className="flex items-baseline justify-between gap-3 border-b border-[var(--border-hairline)] pb-3">
        <span className="text-xs font-medium uppercase tracking-[0.06em] text-[var(--ink-muted)]">
          {activeItem?.label ?? ""}
        </span>
        <span className="text-lg font-semibold text-[var(--ink)] tabular-nums">
          {formatValue(activeItem?.value ?? 0)}
        </span>
      </div>

      {/* Columnas limpias con línea base hairline */}
      <div className="grid grid-cols-6 gap-2.5 sm:gap-3 items-end h-40 pt-3 border-b border-[var(--border-hairline)] pb-2">
        {data.map((item, idx) => {
          const isActive = idx === activeIndex;
          const heightPct =
            item.value > 0 ? Math.max(8, (item.value / maxVal) * 100) : 3;

          return (
            <button
              key={item.label}
              type="button"
              onClick={() => onSelect(idx)}
              onMouseEnter={() => onSelect(idx)}
              aria-pressed={isActive}
              aria-label={`${item.label}: ${formatValue(item.value)}`}
              className="group flex flex-col items-center justify-end h-full cursor-pointer"
            >
              <div className="w-full flex-1 flex items-end justify-center">
                <span
                  className={`w-full max-w-[34px] rounded-t-[4px] transition-colors ${
                    isActive
                      ? "bg-[var(--accent)]"
                      : "bg-[var(--bar-muted)] group-hover:bg-[var(--bar-muted-hover)]"
                  }`}
                  style={{ height: `${heightPct}%` }}
                />
              </div>
              <span
                className={`mt-2 text-[11px] uppercase tracking-[0.04em] transition-colors ${
                  isActive
                    ? "font-semibold text-[var(--accent-text)]"
                    : "font-medium text-[var(--ink-muted)] group-hover:text-[var(--ink)]"
                }`}
              >
                {item.label}
              </span>
            </button>
          );
        })}
      </div>
    </div>
  );
}

/**
 * Barra de progreso lineal contable (reemplaza anillos circulares decorativos).
 */
export function LedgerProgressBar({
  percent,
  tone = "accent",
}: {
  percent: number;
  tone?: "accent" | "positive" | "warning" | "negative";
}) {
  const clamped = Math.max(0, Math.min(100, percent));
  const fillClass =
    tone === "negative"
      ? "bg-[var(--negative)]"
      : tone === "warning"
      ? "bg-[var(--warning)]"
      : tone === "positive"
      ? "bg-[var(--positive)]"
      : "bg-[var(--accent)]";

  return (
    <div className="h-1.5 w-full rounded-full bg-[var(--bg-rail)] overflow-hidden">
      <div
        className={`h-full rounded-full transition-[width] duration-300 ${fillClass}`}
        style={{ width: `${clamped}%` }}
      />
    </div>
  );
}
