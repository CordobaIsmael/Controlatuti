"use client";

import { startTransition, useMemo, useState, ViewTransition } from "react";
import Link from "next/link";
import {
  ArrowDownRight,
  ArrowUpRight,
  Fuel,
  ShoppingCart,
  Utensils,
  Zap,
} from "lucide-react";
import { useFinance } from "@/context/FinanceContext";
import {
  formatCurrency,
  formatDateShort,
  formatMonthLabel,
  getLastNMonths,
  shiftMonthYear,
  toDisplayAmount,
} from "@/lib/format";
import { CategoryIcon } from "@/lib/icons";
import {
  ActivityColumnChart,
  LedgerProgressBar,
} from "@/components/EditorialCharts";
import type { Currency } from "@/types/database";

export default function DashboardPage() {
  const {
    user,
    selectedMonth,
    currencyView,
    settings,
    transactions,
    servicePayments,
    budgets,
    openQuickAdd,
    openEditTransaction,
  } = useFinance();

  const [activityMode, setActivityMode] = useState<"expense" | "income">(
    "expense"
  );
  const [selectedBarIdx, setSelectedBarIdx] = useState<number>(5);
  const [breakdownTab, setBreakdownTab] = useState<"categories" | "budgets">(
    "categories"
  );

  const rate = settings?.usd_to_ars_rate ?? 1200;
  const displayCurrency: Currency = currencyView === "USD" ? "USD" : "ARS";
  const prevMonth = useMemo(
    () => shiftMonthYear(selectedMonth, -1),
    [selectedMonth]
  );

  const userName =
    settings?.display_name ||
    user?.user_metadata?.display_name ||
    user?.email?.split("@")[0] ||
    "Usuario";

  // Movimientos del mes, totales, litros y rubros
  const {
    monthTx,
    totalIncome,
    totalExpense,
    prevMonthExpense,
    monthFuelLiters,
    categoryBreakdown,
  } = useMemo(() => {
    let income = 0;
    let expense = 0;
    let prevExpense = 0;
    let liters = 0;
    const currentList = [];
    const catTotals = new Map<
      string,
      { id: string; name: string; color: string; icon: string; total: number }
    >();

    for (const tx of transactions) {
      const ym = tx.date.slice(0, 7);
      const val = toDisplayAmount(tx.amount, tx.currency, currencyView, rate);
      if (val === null) continue;

      if (ym === selectedMonth) {
        currentList.push(tx);
        if (tx.fuel_log?.liters) liters += tx.fuel_log.liters;
        if (tx.type === "income") {
          income += val;
        } else {
          expense += val;
          const catId = tx.category?.id ?? "uncategorized";
          const existing = catTotals.get(catId);
          if (existing) {
            existing.total += val;
          } else {
            catTotals.set(catId, {
              id: catId,
              name: tx.category?.name ?? "Sin categoría",
              color: tx.category?.color ?? "#5d646c",
              icon: tx.category?.icon ?? "tag",
              total: val,
            });
          }
        }
      } else if (ym === prevMonth && tx.type === "expense") {
        prevExpense += val;
      }
    }

    return {
      monthTx: currentList,
      totalIncome: income,
      totalExpense: expense,
      prevMonthExpense: prevExpense,
      monthFuelLiters: liters,
      categoryBreakdown: Array.from(catTotals.values()).sort(
        (a, b) => b.total - a.total
      ),
    };
  }, [transactions, selectedMonth, prevMonth, currencyView, rate]);

  const balance = totalIncome - totalExpense;
  const savingsRate =
    totalIncome > 0
      ? Math.max(
          0,
          Math.min(100, ((totalIncome - totalExpense) / totalIncome) * 100)
        )
      : 0;

  const expenseDeltaPct =
    prevMonthExpense > 0
      ? ((totalExpense - prevMonthExpense) / prevMonthExpense) * 100
      : null;

  // Servicios del mes
  const servicesStats = useMemo(() => {
    const monthList = servicePayments.filter(
      (p) => p.month_year === selectedMonth && p.service != null
    );
    const paid = monthList.filter((p) => p.status === "paid");
    const pending = monthList.filter((p) => p.status === "pending");
    let pendingAmount = 0;
    for (const p of pending) {
      pendingAmount +=
        toDisplayAmount(p.amount, p.currency, currencyView, rate) ?? 0;
    }
    const pct =
      monthList.length > 0 ? (paid.length / monthList.length) * 100 : 100;
    return {
      total: monthList.length,
      paidCount: paid.length,
      pendingCount: pending.length,
      pendingAmount,
      pct,
    };
  }, [servicePayments, selectedMonth, currencyView, rate]);

  // Serie de 6 meses
  const chartData = useMemo(() => {
    const months = getLastNMonths(selectedMonth, 6);
    const map = new Map(
      months.map((m) => [
        m,
        {
          label: formatMonthLabel(m, true).split(" ")[0],
          expense: 0,
          income: 0,
        },
      ])
    );

    for (const tx of transactions) {
      const ym = tx.date.slice(0, 7);
      const bucket = map.get(ym);
      if (!bucket) continue;
      const val = toDisplayAmount(tx.amount, tx.currency, currencyView, rate);
      if (val === null) continue;
      if (tx.type === "income") bucket.income += val;
      else bucket.expense += val;
    }

    return Array.from(map.values()).map((b) => ({
      label: b.label,
      value: activityMode === "expense" ? b.expense : b.income,
    }));
  }, [transactions, selectedMonth, currencyView, rate, activityMode]);

  const sixMonthTotal = chartData.reduce((s, d) => s + d.value, 0);

  // Presupuestos activos
  const activeBudgets = useMemo(() => {
    const byCategory = new Map<string, (typeof budgets)[number]>();
    for (const b of budgets) {
      if (b.month_year !== "default" && b.month_year !== selectedMonth) continue;
      const existing = byCategory.get(b.category_id);
      if (!existing || b.month_year === selectedMonth) {
        byCategory.set(b.category_id, b);
      }
    }

    const spentByCat = new Map<string, number>();
    for (const tx of monthTx) {
      if (tx.type !== "expense" || !tx.category_id) continue;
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
        return { ...b, limitDisplay, spent, pct };
      })
      .sort((a, b) => b.pct - a.pct);
  }, [budgets, selectedMonth, monthTx, currencyView, rate]);

  const totalBudgetLimit = activeBudgets.reduce(
    (s, b) => s + b.limitDisplay,
    0
  );
  const totalBudgetSpent = activeBudgets.reduce((s, b) => s + b.spent, 0);
  const budgetUsagePct =
    totalBudgetLimit > 0
      ? (totalBudgetSpent / totalBudgetLimit) * 100
      : totalIncome > 0
      ? (totalExpense / totalIncome) * 100
      : 0;

  return (
    <div className="space-y-6">
      {/* ============================================================
          CONTEXTO DEL MES + CARGA RAPIDA
          ============================================================ */}
      <section className="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
        <p className="text-sm text-[var(--ink-secondary)]">
          Hola, <strong className="font-semibold text-[var(--ink)]">{userName}</strong>.{" "}
          {monthTx.length}{" "}
          {monthTx.length === 1 ? "movimiento registrado" : "movimientos registrados"}
          {servicesStats.pendingCount > 0
            ? `, ${servicesStats.pendingCount} ${
                servicesStats.pendingCount === 1
                  ? "servicio pendiente"
                  : "servicios pendientes"
              }.`
            : ", servicios al día."}
        </p>

        <div className="flex flex-wrap items-center gap-1.5">
          <button
            type="button"
            onClick={() =>
              openQuickAdd({
                type: "expense",
                categorySlug: "combustible",
                title: "Cargar combustible",
              })
            }
            className="ledger-btn-secondary inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs cursor-pointer"
          >
            <Fuel className="w-3.5 h-3.5 text-[var(--ink-muted)]" />
            Combustible
          </button>

          <button
            type="button"
            onClick={() =>
              openQuickAdd({
                type: "expense",
                categorySlug: "comidas",
                title: "Cargar comida o delivery",
              })
            }
            className="ledger-btn-secondary inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs cursor-pointer"
          >
            <Utensils className="w-3.5 h-3.5 text-[var(--ink-muted)]" />
            Comida
          </button>

          <button
            type="button"
            onClick={() =>
              openQuickAdd({
                type: "expense",
                categorySlug: "supermercado",
                title: "Cargar supermercado",
              })
            }
            className="ledger-btn-secondary inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs cursor-pointer"
          >
            <ShoppingCart className="w-3.5 h-3.5 text-[var(--ink-muted)]" />
            Súper
          </button>

          <button
            type="button"
            onClick={() =>
              openQuickAdd({
                type: "expense",
                categorySlug: "servicios",
                title: "Cargar pago de servicio",
              })
            }
            className="ledger-btn-secondary inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs cursor-pointer"
          >
            <Zap className="w-3.5 h-3.5 text-[var(--ink-muted)]" />
            Servicio
          </button>

          <button
            type="button"
            onClick={() =>
              openQuickAdd({
                type: "income",
                categorySlug: "sueldo",
                title: "Registrar ingreso",
              })
            }
            className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-[var(--positive-soft)] hover:bg-[var(--positive-hover)] border border-[var(--positive-border)] text-[var(--positive)] text-xs font-semibold transition-colors cursor-pointer"
          >
            <ArrowUpRight className="w-3.5 h-3.5" />
            Ingreso
          </button>
        </div>
      </section>

      {/* ============================================================
          ESTADO DE CUENTA MENSUAL (HOJA CONTABLE UNIFICADA)
          ============================================================ */}
      <section className="ledger-panel rounded-xl overflow-hidden">
        <div className="grid grid-cols-1 lg:grid-cols-12 divide-y lg:divide-y-0 lg:divide-x divide-[var(--border-hairline)]">
          {/* Balance neto principal */}
          <div className="lg:col-span-5 p-6 flex flex-col justify-between gap-4">
            <div className="flex items-start justify-between gap-3">
              <div>
                <h2 className="text-xs font-semibold uppercase tracking-[0.06em] text-[var(--ink-muted)]">
                  Balance neto del mes
                </h2>
                <p
                  className={`font-editorial text-4xl sm:text-[42px] font-medium tracking-[-0.025em] leading-tight tabular-nums mt-2 ${
                    balance >= 0
                      ? "text-[var(--ink)]"
                      : "text-[var(--negative)]"
                  }`}
                >
                  {formatCurrency(balance, displayCurrency)}
                </p>
              </div>
              <Link href="/cuentas" className="ledger-link text-xs font-medium shrink-0">
                Ver cuentas
              </Link>
            </div>

            <p className="text-xs text-[var(--ink-secondary)]">
              {expenseDeltaPct !== null ? (
                <>
                  Gastos{" "}
                  <strong className="font-semibold text-[var(--ink)] tabular-nums">
                    {expenseDeltaPct > 0 ? "+" : ""}
                    {expenseDeltaPct.toFixed(0)}%
                  </strong>{" "}
                  frente al mes anterior.
                </>
              ) : (
                `Disponible acumulado en ${formatMonthLabel(selectedMonth)}.`
              )}
            </p>
          </div>

          {/* Cifras contables + estado operativo */}
          <div className="lg:col-span-7 flex flex-col divide-y divide-[var(--border-hairline)]">
            <div className="grid grid-cols-3 divide-x divide-[var(--border-hairline)]">
              <div className="p-5">
                <p className="text-xs text-[var(--ink-muted)]">Ingresos</p>
                <p className="text-lg sm:text-xl font-semibold text-[var(--positive)] tabular-nums mt-1 truncate">
                  {formatCurrency(totalIncome, displayCurrency, true)}
                </p>
              </div>
              <div className="p-5">
                <p className="text-xs text-[var(--ink-muted)]">Gastos</p>
                <p className="text-lg sm:text-xl font-semibold text-[var(--ink)] tabular-nums mt-1 truncate">
                  {formatCurrency(totalExpense, displayCurrency, true)}
                </p>
              </div>
              <div className="p-5">
                <p className="text-xs text-[var(--ink-muted)]">Ahorro</p>
                <p className="text-lg sm:text-xl font-semibold text-[var(--accent-text)] tabular-nums mt-1">
                  {Math.round(savingsRate)}%
                </p>
              </div>
            </div>

            {/* Indicadores operativos: Servicios, Presupuesto y Combustible */}
            <div className="grid grid-cols-1 sm:grid-cols-3 divide-y sm:divide-y-0 sm:divide-x divide-[var(--border-hairline)] bg-[var(--bg-subtle)]">
              <Link
                href="/servicios"
                className="p-4 hover:bg-[var(--bg-hover)] transition-colors space-y-2"
              >
                <div className="flex items-center justify-between text-xs">
                  <span className="font-semibold text-[var(--ink)]">
                    Servicios
                  </span>
                  <span className="tabular-nums text-[var(--ink-secondary)]">
                    {servicesStats.total > 0
                      ? `${servicesStats.paidCount}/${servicesStats.total}`
                      : "Sin cargar"}
                  </span>
                </div>
                <LedgerProgressBar
                  percent={servicesStats.total > 0 ? servicesStats.pct : 0}
                  tone={servicesStats.pendingCount > 0 ? "warning" : "positive"}
                />
                <p className="text-[11px] text-[var(--ink-muted)] tabular-nums">
                  {servicesStats.pendingCount > 0
                    ? `Resta ${formatCurrency(
                        servicesStats.pendingAmount,
                        displayCurrency,
                        true
                      )}`
                    : "Al día este mes"}
                </p>
              </Link>

              <Link
                href="/presupuestos"
                className="p-4 hover:bg-[var(--bg-hover)] transition-colors space-y-2"
              >
                <div className="flex items-center justify-between text-xs">
                  <span className="font-semibold text-[var(--ink)]">
                    {totalBudgetLimit > 0 ? "Presupuestos" : "Consumo"}
                  </span>
                  <span className="tabular-nums text-[var(--ink-secondary)]">
                    {Math.round(budgetUsagePct)}%
                  </span>
                </div>
                <LedgerProgressBar
                  percent={budgetUsagePct}
                  tone={
                    budgetUsagePct >= 100
                      ? "negative"
                      : budgetUsagePct >= 80
                      ? "warning"
                      : "accent"
                  }
                />
                <p className="text-[11px] text-[var(--ink-muted)] tabular-nums truncate">
                  {totalBudgetLimit > 0
                    ? `Tope ${formatCurrency(
                        totalBudgetLimit,
                        displayCurrency,
                        true
                      )}`
                    : "Sin topes activos"}
                </p>
              </Link>

              <Link
                href="/combustible"
                className="p-4 hover:bg-[var(--bg-hover)] transition-colors flex flex-col justify-between"
              >
                <div className="flex items-center justify-between text-xs">
                  <span className="font-semibold text-[var(--ink)]">
                    Combustible
                  </span>
                  <span className="text-[11px] text-[var(--ink-muted)]">
                    Mes actual
                  </span>
                </div>
                <p className="text-base font-semibold text-[var(--ink)] tabular-nums mt-1.5">
                  {monthFuelLiters.toLocaleString("es-AR", {
                    maximumFractionDigits: 1,
                  })}{" "}
                  L
                </p>
              </Link>
            </div>
          </div>
        </div>
      </section>

      {/* ============================================================
          CUERPO PRINCIPAL: LIBRO DE MOVIMIENTOS + ANALISIS
          ============================================================ */}
      <section className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Izquierda (7 cols): Últimos movimientos */}
        <div className="lg:col-span-7 ledger-panel rounded-xl overflow-hidden">
          <div className="px-5 py-4 border-b border-[var(--border-hairline)] flex items-center justify-between gap-3">
            <div>
              <h2 className="text-[15px] font-semibold text-[var(--ink)]">
                Últimos movimientos
              </h2>
              <p className="text-xs text-[var(--ink-muted)] mt-0.5">
                Seleccioná una fila para editar o revisar el detalle.
              </p>
            </div>
            <Link
              href="/movimientos"
              className="ledger-btn-secondary px-3 py-1.5 rounded-lg text-xs shrink-0"
            >
              Ver todos
            </Link>
          </div>

          {monthTx.length === 0 ? (
            <div className="px-6 py-12 text-center">
              <p className="text-sm font-semibold text-[var(--ink)]">
                Todavía no hay movimientos en {formatMonthLabel(selectedMonth)}
              </p>
              <p className="text-xs text-[var(--ink-muted)] mt-1">
                Usá Nuevo gasto o Escanear ticket para registrar el primero.
              </p>
            </div>
          ) : (
            <div className="divide-y divide-[var(--border-hairline)]">
              {monthTx.slice(0, 8).map((tx) => (
                <button
                  key={tx.id}
                  type="button"
                  onClick={() => openEditTransaction(tx)}
                  className="w-full px-5 py-3.5 hover:bg-[var(--bg-subtle)] flex items-center justify-between gap-3 text-left transition-colors cursor-pointer"
                >
                  <div className="flex items-center gap-3 min-w-0">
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
                      <div className="flex items-center gap-2">
                        <p className="text-sm font-medium text-[var(--ink)] truncate">
                          {tx.description || tx.category?.name || "Movimiento"}
                        </p>
                        {tx.installment_total && tx.installment_total > 1 && (
                          <span className="px-1.5 py-0.5 rounded-md bg-[var(--bg-rail)] text-[var(--ink-secondary)] text-[11px] font-medium tabular-nums shrink-0">
                            {tx.installment_number}/{tx.installment_total}
                          </span>
                        )}
                        {tx.fuel_log && (
                          <span className="px-1.5 py-0.5 rounded-md bg-[var(--warning-soft)] text-[var(--warning)] border border-[var(--warning-border)] text-[11px] font-medium tabular-nums shrink-0">
                            {tx.fuel_log.liters} L
                          </span>
                        )}
                      </div>
                      <p className="text-xs text-[var(--ink-muted)] truncate mt-0.5">
                        {tx.category?.name ?? "Sin categoría"} ·{" "}
                        {formatDateShort(tx.date)} ·{" "}
                        {tx.account?.name ?? "Sin cuenta"}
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
          )}
        </div>

        {/* Derecha (5 cols): Serie de 6 meses + Distribución/Topes */}
        <div className="lg:col-span-5 space-y-6">
          {/* Evolución de 6 meses */}
          <div className="ledger-panel rounded-xl p-5">
            <div className="flex items-start justify-between gap-2 mb-4">
              <div>
                <h2 className="text-[15px] font-semibold text-[var(--ink)]">
                  Evolución (6 meses)
                </h2>
                <p className="text-xs text-[var(--ink-muted)] mt-0.5 tabular-nums">
                  Acumulado: {formatCurrency(sixMonthTotal, displayCurrency, true)}
                </p>
              </div>

              <div className="inline-flex rounded-lg bg-[var(--bg-rail)] border border-[var(--border-hairline)] p-0.5 text-xs font-medium">
                <button
                  type="button"
                  onClick={() => startTransition(() => setActivityMode("expense"))}
                  className={`px-2.5 py-1 rounded-md transition-colors cursor-pointer ${
                    activityMode === "expense"
                      ? "bg-[var(--bg-surface)] text-[var(--ink)] font-semibold border border-[var(--border-hairline)]"
                      : "text-[var(--ink-secondary)] hover:text-[var(--ink)] border border-transparent"
                  }`}
                >
                  Gastos
                </button>
                <button
                  type="button"
                  onClick={() => startTransition(() => setActivityMode("income"))}
                  className={`px-2.5 py-1 rounded-md transition-colors cursor-pointer ${
                    activityMode === "income"
                      ? "bg-[var(--bg-surface)] text-[var(--ink)] font-semibold border border-[var(--border-hairline)]"
                      : "text-[var(--ink-secondary)] hover:text-[var(--ink)] border border-transparent"
                  }`}
                >
                  Ingresos
                </button>
              </div>
            </div>

            <ViewTransition
              key={activityMode}
              name="dashboard-activity"
              enter="vt-crossfade"
              exit="vt-crossfade"
              share="vt-crossfade"
              update="vt-crossfade"
            >
              <div className="crossfade-enter">
                <ActivityColumnChart
                  data={chartData}
                  activeIndex={selectedBarIdx}
                  onSelect={setSelectedBarIdx}
                  formatValue={(v) => formatCurrency(v, displayCurrency, true)}
                />
              </div>
            </ViewTransition>
          </div>

          {/* Rubros y Presupuestos */}
          <div className="ledger-panel rounded-xl p-5">
            <div className="flex items-start justify-between gap-3 mb-5">
              <div>
                <h2 className="text-[15px] font-semibold text-[var(--ink)]">
                  {breakdownTab === "categories"
                    ? "Distribución por rubro"
                    : "Topes del mes"}
                </h2>
                <p className="text-xs text-[var(--ink-muted)] mt-0.5 tabular-nums">
                  {breakdownTab === "categories"
                    ? `${formatCurrency(totalExpense, displayCurrency)} gastados`
                    : `${activeBudgets.length} presupuestos activos`}
                </p>
              </div>

              <div className="inline-flex rounded-lg bg-[var(--bg-rail)] border border-[var(--border-hairline)] p-0.5 text-xs font-medium">
                <button
                  type="button"
                  onClick={() =>
                    startTransition(() => setBreakdownTab("categories"))
                  }
                  className={`px-2.5 py-1 rounded-md transition-colors cursor-pointer ${
                    breakdownTab === "categories"
                      ? "bg-[var(--bg-surface)] text-[var(--ink)] font-semibold border border-[var(--border-hairline)]"
                      : "text-[var(--ink-secondary)] hover:text-[var(--ink)] border border-transparent"
                  }`}
                >
                  Rubros
                </button>
                <button
                  type="button"
                  onClick={() =>
                    startTransition(() => setBreakdownTab("budgets"))
                  }
                  className={`px-2.5 py-1 rounded-md transition-colors cursor-pointer ${
                    breakdownTab === "budgets"
                      ? "bg-[var(--bg-surface)] text-[var(--ink)] font-semibold border border-[var(--border-hairline)]"
                      : "text-[var(--ink-secondary)] hover:text-[var(--ink)] border border-transparent"
                  }`}
                >
                  Topes
                </button>
              </div>
            </div>

            <ViewTransition
              key={breakdownTab}
              name="dashboard-breakdown"
              enter="vt-crossfade"
              exit="vt-crossfade"
              share="vt-crossfade"
              update="vt-crossfade"
            >
              <div className="crossfade-enter">
                {breakdownTab === "categories" ? (
                  categoryBreakdown.length === 0 ? (
                    <p className="text-xs text-[var(--ink-muted)] py-6 text-center">
                      Cargá tus primeros gastos del mes para ver el desglose por
                      rubro.
                    </p>
                  ) : (
                    <div className="space-y-3.5">
                      {categoryBreakdown.slice(0, 6).map((cat) => {
                        const pct =
                          totalExpense > 0
                            ? (cat.total / totalExpense) * 100
                            : 0;
                        return (
                          <div key={cat.id} className="space-y-1.5">
                            <div className="flex items-center justify-between text-xs">
                              <span className="font-medium text-[var(--ink)] truncate">
                                {cat.name}
                              </span>
                              <span className="tabular-nums text-[var(--ink-secondary)] shrink-0">
                                {formatCurrency(
                                  cat.total,
                                  displayCurrency,
                                  true
                                )}{" "}
                                <span className="text-[var(--ink-muted)] ml-1">
                                  {pct.toFixed(0)}%
                                </span>
                              </span>
                            </div>
                            <LedgerProgressBar percent={Math.max(4, pct)} />
                          </div>
                        );
                      })}
                    </div>
                  )
                ) : activeBudgets.length === 0 ? (
                  <div className="py-6 text-center">
                    <p className="text-xs text-[var(--ink-muted)]">
                      Todavía no definiste topes mensuales.
                    </p>
                    <Link
                      href="/presupuestos"
                      className="ledger-btn-primary inline-flex items-center mt-3 px-3.5 py-2 rounded-lg text-xs"
                    >
                      Crear presupuesto
                    </Link>
                  </div>
                ) : (
                  <div className="space-y-3.5">
                    {activeBudgets.slice(0, 5).map((b) => {
                      const isOver = b.pct >= 100;
                      const isWarn = !isOver && b.pct >= b.alert_threshold_pct;
                      return (
                        <div key={b.id} className="space-y-1.5">
                          <div className="flex items-center justify-between text-xs">
                            <span className="font-medium text-[var(--ink)] truncate">
                              {b.category?.name ?? "Categoría"}
                            </span>
                            <span className="tabular-nums text-[var(--ink-secondary)] shrink-0">
                              {formatCurrency(b.spent, displayCurrency, true)} /{" "}
                              {formatCurrency(
                                b.limitDisplay,
                                displayCurrency,
                                true
                              )}
                            </span>
                          </div>
                          <LedgerProgressBar
                            percent={b.pct}
                            tone={
                              isOver ? "negative" : isWarn ? "warning" : "accent"
                            }
                          />
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>
            </ViewTransition>

            <div className="pt-4 mt-5 border-t border-[var(--border-hairline)] flex items-center justify-between text-xs">
              <span className="text-[var(--ink-muted)] font-mono">
                USD = $ {(settings?.usd_to_ars_rate ?? 1200).toLocaleString("es-AR")}
              </span>
              <Link
                href={breakdownTab === "budgets" ? "/presupuestos" : "/movimientos"}
                className="ledger-link font-medium"
              >
                {breakdownTab === "budgets" ? "Administrar topes" : "Ver detalle"}
              </Link>
            </div>
          </div>
        </div>
      </section>
    </div>
  );
}
