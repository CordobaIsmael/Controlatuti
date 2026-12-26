"use client";

import { startTransition, useMemo, useState, ViewTransition } from "react";
import {
  ArrowDownRight,
  ArrowUpRight,
  Plus,
  ScanLine,
  Search,
} from "lucide-react";
import { useFinance } from "@/context/FinanceContext";
import {
  formatCurrency,
  formatDateFull,
  formatMonthLabel,
  toDisplayAmount,
} from "@/lib/format";
import { CategoryIcon } from "@/lib/icons";
import type { Currency, Transaction } from "@/types/database";

export default function MovimientosPage() {
  const {
    selectedMonth,
    currencyView,
    settings,
    transactions,
    categories,
    accounts,
    openQuickAdd,
    openEditTransaction,
    openReceiptScanner,
  } = useFinance();

  const [search, setSearch] = useState("");
  const [scope, setScope] = useState<"month" | "all">("month");
  const [typeFilter, setTypeFilter] = useState<"all" | "expense" | "income">(
    "all"
  );
  const [categoryFilter, setCategoryFilter] = useState<string>("all");
  const [accountFilter, setAccountFilter] = useState<string>("all");

  const rate = settings?.usd_to_ars_rate ?? 1200;
  const displayCurrency: Currency = currencyView === "USD" ? "USD" : "ARS";

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return transactions.filter((tx) => {
      if (scope === "month" && tx.date.slice(0, 7) !== selectedMonth) {
        return false;
      }
      if (
        currencyView !== "CONSOLIDATED_ARS" &&
        tx.currency !== currencyView
      ) {
        return false;
      }
      if (typeFilter !== "all" && tx.type !== typeFilter) return false;
      if (categoryFilter !== "all" && tx.category_id !== categoryFilter) {
        return false;
      }
      if (accountFilter !== "all" && tx.account_id !== accountFilter) {
        return false;
      }
      if (q) {
        const haystack = [
          tx.description,
          tx.notes,
          tx.category?.name,
          tx.account?.name,
          tx.fuel_log?.station,
          tx.fuel_log?.fuel_type,
        ]
          .filter(Boolean)
          .join(" ")
          .toLowerCase();
        if (!haystack.includes(q)) return false;
      }
      return true;
    });
  }, [
    transactions,
    scope,
    selectedMonth,
    currencyView,
    typeFilter,
    categoryFilter,
    accountFilter,
    search,
  ]);

  const { sumIncome, sumExpense, groupedByDate } = useMemo(() => {
    let inc = 0;
    let exp = 0;
    const groups = new Map<string, Transaction[]>();

    for (const tx of filtered) {
      const val =
        toDisplayAmount(tx.amount, tx.currency, currencyView, rate) ?? 0;
      if (tx.type === "income") inc += val;
      else exp += val;

      const list = groups.get(tx.date);
      if (list) list.push(tx);
      else groups.set(tx.date, [tx]);
    }

    return {
      sumIncome: inc,
      sumExpense: exp,
      groupedByDate: Array.from(groups.entries()),
    };
  }, [filtered, currencyView, rate]);

  return (
    <div className="space-y-6">
      {/* Encabezado contextual + resumen numérico reconciliado */}
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-4">
        <div>
          <p className="text-sm text-[var(--ink-secondary)]">
            {scope === "month"
              ? `Libro diario de ${formatMonthLabel(selectedMonth)}.`
              : "Historial completo de todos los meses."}
          </p>

          <div className="flex items-center gap-6 mt-3 border-b border-[var(--border-hairline)]">
            {(
              [
                { id: "all", label: "Todos" },
                { id: "expense", label: "Gastos" },
                { id: "income", label: "Ingresos" },
              ] as const
            ).map((tab) => (
              <button
                key={tab.id}
                type="button"
                onClick={() => startTransition(() => setTypeFilter(tab.id))}
                className={`pb-2.5 text-sm font-medium transition-colors border-b-2 -mb-px cursor-pointer ${
                  typeFilter === tab.id
                    ? "border-[var(--accent)] text-[var(--accent-text)] font-semibold"
                    : "border-transparent text-[var(--ink-muted)] hover:text-[var(--ink)]"
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-6">
          <div>
            <p className="text-base font-semibold text-[var(--ink)] tabular-nums">
              {filtered.length}
            </p>
            <p className="text-xs text-[var(--ink-muted)]">registros</p>
          </div>
          <div>
            <p className="text-base font-semibold text-[var(--positive)] tabular-nums">
              +{formatCurrency(sumIncome, displayCurrency, true)}
            </p>
            <p className="text-xs text-[var(--ink-muted)]">ingresos</p>
          </div>
          <div>
            <p className="text-base font-semibold text-[var(--ink)] tabular-nums">
              -{formatCurrency(sumExpense, displayCurrency, true)}
            </p>
            <p className="text-xs text-[var(--ink-muted)]">gastos</p>
          </div>
        </div>
      </div>

      {/* Barra de filtros */}
      <div className="grid grid-cols-2 sm:flex sm:flex-wrap items-center gap-2.5">
        <div className="relative col-span-2 sm:flex-1 sm:min-w-[220px]">
          <Search className="w-4 h-4 text-[var(--ink-muted)] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
          <input
            type="text"
            aria-label="Buscar movimientos"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Buscar comercio, estación o nota..."
            className="ledger-input w-full pl-9 pr-3.5 py-2 rounded-lg text-sm"
          />
        </div>

        <select
          aria-label="Período"
          value={scope}
          onChange={(e) =>
            startTransition(() => setScope(e.target.value as "month" | "all"))
          }
          className="ledger-input px-3 py-2 rounded-lg text-xs sm:text-sm font-medium w-full sm:w-auto"
        >
          <option value="month">Mes actual</option>
          <option value="all">Todos los meses</option>
        </select>

        <select
          aria-label="Categoría"
          value={categoryFilter}
          onChange={(e) =>
            startTransition(() => setCategoryFilter(e.target.value))
          }
          className="ledger-input px-3 py-2 rounded-lg text-xs sm:text-sm font-medium w-full sm:w-auto"
        >
          <option value="all">Todas las categorías</option>
          {categories.map((c) => (
            <option key={c.id} value={c.id}>
              {c.name}
            </option>
          ))}
        </select>

        <select
          aria-label="Cuenta"
          value={accountFilter}
          onChange={(e) =>
            startTransition(() => setAccountFilter(e.target.value))
          }
          className="ledger-input col-span-2 sm:col-span-1 px-3 py-2 rounded-lg text-xs sm:text-sm font-medium w-full sm:w-auto"
        >
          <option value="all">Todas las cuentas</option>
          {accounts.map((a) => (
            <option key={a.id} value={a.id}>
              {a.name}
            </option>
          ))}
        </select>
      </div>

      {/* Movimientos agrupados por fecha con crossfade al cambiar filtros/pestañas */}
      <ViewTransition
        key={`${typeFilter}-${scope}-${categoryFilter}-${accountFilter}`}
        name="movimientos-list"
        enter="vt-crossfade"
        exit="vt-crossfade"
        share="vt-crossfade"
        update="vt-crossfade"
      >
        <div className="crossfade-enter">
          {groupedByDate.length === 0 ? (
            <div className="ledger-panel rounded-xl p-12 text-center">
              <p className="text-sm font-semibold text-[var(--ink)]">
                No encontramos movimientos con estos filtros
              </p>
              <p className="text-xs text-[var(--ink-muted)] mt-1">
                Probá cambiar el mes, limpiar la búsqueda o cargar un comprobante.
              </p>
              <div className="flex flex-wrap items-center justify-center gap-2.5 mt-5">
                <button
                  type="button"
                  onClick={openReceiptScanner}
                  className="ledger-btn-secondary inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg text-xs cursor-pointer"
                >
                  <ScanLine className="w-4 h-4 text-[var(--accent)]" />
                  Escanear ticket
                </button>
                <button
                  type="button"
                  onClick={() => openQuickAdd({ type: "expense" })}
                  className="ledger-btn-primary inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg text-xs cursor-pointer"
                >
                  <Plus className="w-4 h-4" />
                  Nuevo gasto
                </button>
              </div>
            </div>
          ) : (
            <div className="space-y-4">
              {groupedByDate.map(([dateKey, items]) => (
                <section
                  key={dateKey}
                  className="ledger-panel rounded-xl overflow-hidden"
                >
                  <div className="px-5 py-2.5 bg-[var(--bg-rail)] border-b border-[var(--border-hairline)] flex items-center justify-between">
                    <span className="text-xs font-semibold uppercase tracking-[0.05em] text-[var(--ink-secondary)]">
                      {formatDateFull(dateKey)}
                    </span>
                    <span className="text-xs text-[var(--ink-muted)] tabular-nums">
                      {items.length} {items.length === 1 ? "registro" : "registros"}
                    </span>
                  </div>

                  <div className="divide-y divide-[var(--border-hairline)]">
                    {items.map((tx) => (
                      <button
                        key={tx.id}
                        type="button"
                        onClick={() => openEditTransaction(tx)}
                        className="w-full px-5 py-3.5 hover:bg-[var(--bg-subtle)] flex items-center justify-between gap-3 text-left transition-colors cursor-pointer"
                      >
                        <div className="flex items-center gap-3.5 min-w-0">
                          <span
                            className="w-9 h-9 rounded-lg flex items-center justify-center shrink-0 border border-[var(--border-hairline)] bg-[var(--bg-canvas)]"
                            style={{ color: tx.category?.color ?? "#4b5259" }}
                          >
                            <CategoryIcon
                              name={tx.category?.icon}
                              className="w-4 h-4"
                            />
                          </span>
                          <div className="min-w-0">
                            <div className="flex flex-wrap items-center gap-2">
                              <span className="text-sm font-medium text-[var(--ink)] truncate">
                                {tx.description ||
                                  tx.category?.name ||
                                  "Movimiento"}
                              </span>
                              {tx.installment_total && tx.installment_total > 1 && (
                                <span className="px-1.5 py-0.5 rounded-md bg-[var(--bg-rail)] text-[var(--ink-secondary)] text-[11px] font-medium tabular-nums">
                                  Cuota {tx.installment_number}/
                                  {tx.installment_total}
                                </span>
                              )}
                              {tx.fuel_log && (
                                <span className="px-1.5 py-0.5 rounded-md bg-[var(--warning-soft)] text-[var(--warning)] border border-[var(--warning-border)] text-[11px] font-medium tabular-nums">
                                  {tx.fuel_log.liters} L · {tx.fuel_log.fuel_type}
                                </span>
                              )}
                            </div>
                            <p className="text-xs text-[var(--ink-muted)] truncate mt-0.5">
                              {tx.category?.name ?? "Sin categoría"} ·{" "}
                              {tx.account?.name ?? "Sin cuenta"}
                              {tx.notes ? ` · ${tx.notes}` : ""}
                            </p>
                          </div>
                        </div>

                        <span
                          className={`text-sm font-semibold tabular-nums inline-flex items-center gap-0.5 shrink-0 ${
                            tx.type === "income"
                              ? "text-[var(--positive)]"
                              : "text-[var(--ink)]"
                          }`}
                        >
                          {tx.type === "income" ? (
                            <ArrowUpRight className="w-3.5 h-3.5" />
                          ) : (
                            <ArrowDownRight className="w-3.5 h-3.5 text-[var(--ink-muted)]" />
                          )}
                          {tx.type === "income" ? "+" : "-"}
                          {formatCurrency(tx.amount, tx.currency)}
                        </span>
                      </button>
                    ))}
                  </div>
                </section>
              ))}
            </div>
          )}
        </div>
      </ViewTransition>
    </div>
  );
}
