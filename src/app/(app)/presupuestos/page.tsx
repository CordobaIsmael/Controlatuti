"use client";

import { startTransition, useMemo, useState, ViewTransition } from "react";
import {
  AlertTriangle,
  CheckCircle2,
  Loader2,
  Plus,
  Trash2,
  X,
} from "lucide-react";
import { useFinance } from "@/context/FinanceContext";
import {
  formatCurrency,
  formatMonthLabel,
  toDisplayAmount,
} from "@/lib/format";
import { CategoryIcon } from "@/lib/icons";
import { LedgerProgressBar } from "@/components/EditorialCharts";
import type { Currency } from "@/types/database";

export default function PresupuestosPage() {
  const {
    selectedMonth,
    currencyView,
    settings,
    categories,
    transactions,
    budgets,
    upsertBudget,
    deleteBudget,
  } = useFinance();

  const rate = settings?.usd_to_ars_rate ?? 1200;
  const displayCurrency: Currency = currencyView === "USD" ? "USD" : "ARS";

  const expenseCategories = useMemo(
    () => categories.filter((c) => c.type === "expense"),
    [categories]
  );

  const [showModal, setShowModal] = useState(false);
  const [catId, setCatId] = useState("");
  const [limitAmount, setLimitAmount] = useState("");
  const [budgetCurrency, setBudgetCurrency] = useState<Currency>("ARS");
  const [scope, setScope] = useState<"default" | "month">("default");
  const [alertPct, setAlertPct] = useState(80);
  const [saving, setSaving] = useState(false);

  const budgetCards = useMemo(() => {
    const byCategory = new Map<string, (typeof budgets)[number]>();
    for (const b of budgets) {
      if (b.month_year !== "default" && b.month_year !== selectedMonth) continue;
      const existing = byCategory.get(b.category_id);
      if (!existing || b.month_year === selectedMonth) {
        byCategory.set(b.category_id, b);
      }
    }

    const spentByCat = new Map<string, number>();
    for (const tx of transactions) {
      if (
        tx.type !== "expense" ||
        !tx.category_id ||
        tx.date.slice(0, 7) !== selectedMonth
      ) {
        continue;
      }
      const val = toDisplayAmount(tx.amount, tx.currency, currencyView, rate);
      if (val === null) continue;
      spentByCat.set(tx.category_id, (spentByCat.get(tx.category_id) ?? 0) + val);
    }

    return Array.from(byCategory.values())
      .map((b) => {
        const limitDisplay =
          toDisplayAmount(b.limit_amount, b.currency, currencyView, rate) ??
          b.limit_amount;
        const spent = spentByCat.get(b.category_id) ?? 0;
        const pct = limitDisplay > 0 ? (spent / limitDisplay) * 100 : 0;
        return {
          ...b,
          limitDisplay,
          spent,
          remaining: limitDisplay - spent,
          pct,
        };
      })
      .sort((a, b) => b.pct - a.pct);
  }, [budgets, selectedMonth, transactions, currencyView, rate]);

  const totalBudgeted = budgetCards.reduce((acc, b) => acc + b.limitDisplay, 0);
  const totalSpentBudgeted = budgetCards.reduce((acc, b) => acc + b.spent, 0);
  const overallPct =
    totalBudgeted > 0 ? (totalSpentBudgeted / totalBudgeted) * 100 : 0;
  const alertsCount = budgetCards.filter(
    (b) => b.pct >= b.alert_threshold_pct
  ).length;

  function openNewModal(presetCatId?: string) {
    startTransition(() => {
      setCatId(presetCatId ?? expenseCategories[0]?.id ?? "");
      const existing = budgetCards.find((b) => b.category_id === presetCatId);
      setLimitAmount(existing ? String(existing.limit_amount) : "");
      setBudgetCurrency(existing?.currency ?? "ARS");
      setScope(existing?.month_year === selectedMonth ? "month" : "default");
      setAlertPct(existing?.alert_threshold_pct ?? 80);
      setShowModal(true);
    });
  }

  async function handleSave(e: React.FormEvent) {
    e.preventDefault();
    const limit = parseFloat(limitAmount);
    if (!catId || !limit || limit <= 0) return;

    setSaving(true);
    try {
      await upsertBudget({
        category_id: catId,
        month_year: scope === "default" ? "default" : selectedMonth,
        limit_amount: limit,
        currency: budgetCurrency,
        alert_threshold_pct: alertPct,
      });
      setShowModal(false);
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <p className="text-sm text-[var(--ink-secondary)]">
          Topes mensuales por rubro en {formatMonthLabel(selectedMonth)} con
          alertas al acercarse al límite.
        </p>

        <button
          type="button"
          onClick={() => openNewModal()}
          className="ledger-btn-primary inline-flex items-center justify-center gap-1.5 px-3.5 py-2 rounded-lg text-xs sm:text-sm cursor-pointer shrink-0"
        >
          <Plus className="w-4 h-4" />
          Nuevo presupuesto
        </button>
      </div>

      {/* Resumen unificado */}
      <section className="ledger-panel rounded-xl overflow-hidden grid grid-cols-1 lg:grid-cols-12 divide-y lg:divide-y-0 lg:divide-x divide-[var(--border-hairline)]">
        <div className="lg:col-span-6 p-6 space-y-3">
          <div className="flex items-baseline justify-between gap-2">
            <p className="text-xs font-semibold uppercase tracking-[0.06em] text-[var(--ink-muted)]">
              Total presupuestado
            </p>
            <span className="text-xs font-semibold text-[var(--ink-secondary)] tabular-nums">
              {Math.round(overallPct)}% usado
            </span>
          </div>
          <p className="font-editorial text-4xl font-medium tracking-[-0.025em] text-[var(--ink)] tabular-nums">
            {formatCurrency(totalBudgeted, displayCurrency)}
          </p>
          <LedgerProgressBar
            percent={overallPct}
            tone={
              overallPct >= 100
                ? "negative"
                : overallPct >= 80
                ? "warning"
                : "accent"
            }
          />
          <p className="text-xs text-[var(--ink-muted)] tabular-nums">
            Gastado en rubros con tope:{" "}
            {formatCurrency(totalSpentBudgeted, displayCurrency)}
          </p>
        </div>

        <div className="lg:col-span-6 grid grid-cols-2 divide-x divide-[var(--border-hairline)] bg-[var(--bg-subtle)]">
          <div className="p-6 flex flex-col justify-center">
            <p className="text-2xl font-semibold text-[var(--ink)] tabular-nums">
              {budgetCards.length}
            </p>
            <p className="text-xs text-[var(--ink-muted)] mt-1">
              categorías con límite
            </p>
          </div>
          <div className="p-6 flex flex-col justify-center">
            <p
              className={`text-xl font-semibold ${
                alertsCount > 0
                  ? "text-[var(--warning)]"
                  : "text-[var(--positive)]"
              }`}
            >
              {alertsCount === 0
                ? "Bajo control"
                : `${alertsCount} ${alertsCount === 1 ? "alerta" : "alertas"}`}
            </p>
            <p className="text-xs text-[var(--ink-muted)] mt-1">
              estado del mes
            </p>
          </div>
        </div>
      </section>

      {/* Lista / Grilla de presupuestos */}
      {budgetCards.length === 0 ? (
        <div className="ledger-panel rounded-xl p-10 text-center">
          <p className="text-sm font-semibold text-[var(--ink)]">
            Todavía no definiste presupuestos mensuales
          </p>
          <p className="text-xs text-[var(--ink-muted)] mt-1 max-w-md mx-auto">
            Fijá topes para Comidas, Combustible o Supermercado y revisá el
            disponible en todo momento.
          </p>
          <button
            type="button"
            onClick={() => openNewModal()}
            className="ledger-btn-primary mt-4 inline-flex items-center gap-1.5 px-4 py-2 rounded-lg text-xs cursor-pointer"
          >
            <Plus className="w-4 h-4" />
            Crear primer presupuesto
          </button>
        </div>
      ) : (
        <section className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {budgetCards.map((b) => {
            const isOver = b.pct >= 100;
            const isWarn = !isOver && b.pct >= b.alert_threshold_pct;

            return (
              <div
                key={b.id}
                className="ledger-panel rounded-xl p-5 space-y-4"
              >
                <div className="flex items-start justify-between gap-3">
                  <div className="flex items-center gap-3">
                    <span
                      className="w-9 h-9 rounded-lg flex items-center justify-center shrink-0 border border-[var(--border-hairline)] bg-[var(--bg-canvas)]"
                      style={{ color: b.category?.color ?? "#4b5259" }}
                    >
                      <CategoryIcon
                        name={b.category?.icon}
                        className="w-4 h-4"
                      />
                    </span>
                    <div>
                      <h3 className="text-sm font-semibold text-[var(--ink)]">
                        {b.category?.name ?? "Categoría"}
                      </h3>
                      <p className="text-xs text-[var(--ink-muted)]">
                        {b.month_year === "default"
                          ? "Tope mensual fijo"
                          : `Solo ${formatMonthLabel(b.month_year, true)}`}{" "}
                        · Alerta {b.alert_threshold_pct}%
                      </p>
                    </div>
                  </div>

                  <div className="flex items-center gap-1">
                    <button
                      type="button"
                      onClick={() => openNewModal(b.category_id)}
                      className="ledger-btn-ghost px-2.5 py-1.5 rounded-lg text-xs cursor-pointer"
                    >
                      Editar
                    </button>
                    <button
                      type="button"
                      onClick={() => deleteBudget(b.id)}
                      title="Eliminar presupuesto"
                      aria-label={`Eliminar presupuesto de ${b.category?.name}`}
                      className="p-1.5 rounded-lg text-[var(--ink-muted)] hover:text-[var(--negative)] hover:bg-[var(--negative-soft)] cursor-pointer"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                </div>

                <div className="space-y-2">
                  <div className="flex items-baseline justify-between text-xs tabular-nums">
                    <span className="font-semibold text-[var(--ink)] text-base">
                      {formatCurrency(b.spent, displayCurrency)}
                    </span>
                    <span className="text-[var(--ink-muted)]">
                      de {formatCurrency(b.limitDisplay, displayCurrency)} (
                      {Math.round(b.pct)}%)
                    </span>
                  </div>
                  <LedgerProgressBar
                    percent={b.pct}
                    tone={isOver ? "negative" : isWarn ? "warning" : "accent"}
                  />
                </div>

                <div className="text-xs">
                  {isOver ? (
                    <span className="inline-flex items-center gap-1.5 font-medium text-[var(--negative)]">
                      <AlertTriangle className="w-3.5 h-3.5" />
                      Excedido por{" "}
                      {formatCurrency(Math.abs(b.remaining), displayCurrency)}
                    </span>
                  ) : isWarn ? (
                    <span className="inline-flex items-center gap-1.5 font-medium text-[var(--warning)]">
                      <AlertTriangle className="w-3.5 h-3.5" />
                      Atención: queda{" "}
                      {formatCurrency(b.remaining, displayCurrency)}
                    </span>
                  ) : (
                    <span className="inline-flex items-center gap-1.5 font-medium text-[var(--positive)]">
                      <CheckCircle2 className="w-3.5 h-3.5" />
                      Disponible: {formatCurrency(b.remaining, displayCurrency)}
                    </span>
                  )}
                </div>
              </div>
            );
          })}
        </section>
      )}

      {/* Modal: Configurar presupuesto */}
      {showModal && (
        <ViewTransition
          name="budget-modal"
          enter="vt-modal"
          exit="vt-modal"
          share="vt-modal"
          update="vt-modal"
        >
          <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-[var(--backdrop)] p-0 sm:p-4 modal-crossfade-enter">
          <div className="ledger-modal w-full sm:max-w-md rounded-t-xl sm:rounded-xl overflow-hidden">
            <div className="px-6 py-4 border-b border-[var(--border-hairline)] flex items-center justify-between">
              <h3 className="text-base font-semibold text-[var(--ink)]">
                Configurar presupuesto
              </h3>
              <button
                type="button"
                aria-label="Cerrar"
                onClick={() => startTransition(() => setShowModal(false))}
                className="p-1.5 rounded-lg text-[var(--ink-muted)] hover:text-[var(--ink)] hover:bg-[var(--bg-hover)] cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            <form onSubmit={handleSave} className="p-6 space-y-4">
              <div>
                <label className="block text-xs font-semibold text-[var(--ink-secondary)] mb-1.5">
                  Categoría de gasto
                </label>
                <select
                  value={catId}
                  onChange={(e) => setCatId(e.target.value)}
                  className="ledger-input w-full px-3.5 py-2.5 rounded-lg text-sm"
                >
                  {expenseCategories.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.name}
                    </option>
                  ))}
                </select>
              </div>

              <div className="grid grid-cols-3 gap-2.5">
                <div className="col-span-2">
                  <label className="block text-xs font-semibold text-[var(--ink-secondary)] mb-1.5">
                    Tope mensual
                  </label>
                  <input
                    type="number"
                    step="0.01"
                    min="1"
                    required
                    value={limitAmount}
                    onChange={(e) => setLimitAmount(e.target.value)}
                    placeholder="Ej. 150000"
                    className="ledger-input w-full px-3.5 py-2.5 rounded-lg text-sm font-semibold tabular-nums"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-[var(--ink-secondary)] mb-1.5">
                    Moneda
                  </label>
                  <select
                    value={budgetCurrency}
                    onChange={(e) =>
                      setBudgetCurrency(e.target.value as Currency)
                    }
                    className="ledger-input w-full px-3 py-2.5 rounded-lg text-sm"
                  >
                    <option value="ARS">ARS</option>
                    <option value="USD">USD</option>
                  </select>
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-[var(--ink-secondary)] mb-1.5">
                  Aplicar a
                </label>
                <div className="grid grid-cols-2 gap-2">
                  <button
                    type="button"
                    onClick={() => setScope("default")}
                    className={`py-2 px-3 rounded-lg text-xs font-semibold border transition-colors cursor-pointer ${
                      scope === "default"
                        ? "bg-[var(--accent)] text-[var(--accent-ink)] border-transparent"
                        : "bg-[var(--bg-subtle)] border-[var(--border-hairline)] text-[var(--ink-secondary)] hover:text-[var(--ink)]"
                    }`}
                  >
                    Todos los meses
                  </button>
                  <button
                    type="button"
                    onClick={() => setScope("month")}
                    className={`py-2 px-3 rounded-lg text-xs font-semibold border transition-colors cursor-pointer ${
                      scope === "month"
                        ? "bg-[var(--accent)] text-[var(--accent-ink)] border-transparent"
                        : "bg-[var(--bg-subtle)] border-[var(--border-hairline)] text-[var(--ink-secondary)] hover:text-[var(--ink)]"
                    }`}
                  >
                    Solo {formatMonthLabel(selectedMonth, true)}
                  </button>
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-[var(--ink-secondary)] mb-1.5">
                  Avisar en alerta al llegar al{" "}
                  <strong className="text-[var(--ink)]">{alertPct}%</strong>
                </label>
                <div className="flex gap-2">
                  {[70, 80, 90].map((v) => (
                    <button
                      key={v}
                      type="button"
                      onClick={() => setAlertPct(v)}
                      className={`flex-1 py-2 rounded-lg text-xs font-semibold border transition-colors cursor-pointer ${
                        alertPct === v
                          ? "bg-[var(--accent)] text-[var(--accent-ink)] border-transparent"
                          : "bg-[var(--bg-subtle)] border-[var(--border-hairline)] text-[var(--ink-secondary)] hover:text-[var(--ink)]"
                      }`}
                    >
                      {v}%
                    </button>
                  ))}
                </div>
              </div>

              <div className="flex justify-end gap-2 pt-2 border-t border-[var(--border-hairline)]">
                <button
                  type="button"
                  onClick={() => startTransition(() => setShowModal(false))}
                  className="ledger-btn-ghost px-4 py-2 rounded-lg text-xs sm:text-sm cursor-pointer"
                >
                  Cancelar
                </button>
                <button
                  type="submit"
                  disabled={saving}
                  className="ledger-btn-primary px-4 py-2 rounded-lg text-xs sm:text-sm flex items-center gap-2 cursor-pointer"
                >
                  {saving && <Loader2 className="w-4 h-4 animate-spin" />}
                  Guardar tope
                </button>
              </div>
            </form>
          </div>
        </div>
        </ViewTransition>
      )}
    </div>
  );
}
