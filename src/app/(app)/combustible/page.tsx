"use client";

import { useMemo } from "react";
import dynamic from "next/dynamic";
import { Fuel, MapPin, Plus } from "lucide-react";
import { useFinance } from "@/context/FinanceContext";
import {
  formatCurrency,
  formatDateShort,
  formatMonthLabel,
  toDisplayAmount,
} from "@/lib/format";
import type { Currency, Transaction } from "@/types/database";

const FuelPriceChart = dynamic(
  () => import("@/components/FuelPriceChart").then((m) => m.FuelPriceChart),
  {
    ssr: false,
    loading: () => (
      <div className="h-52 flex-1 rounded-lg bg-[var(--bg-subtle)] animate-pulse" />
    ),
  }
);

interface EnrichedFuelEntry {
  tx: Transaction;
  liters: number;
  pricePerLiter: number;
  odometerKm: number | null;
  fuelType: string;
  station: string | null;
  fullTank: boolean;
  kmDelta: number | null;
  litersPer100Km: number | null;
  kmPerLiter: number | null;
  costPerKm: number | null;
}

export default function CombustiblePage() {
  const {
    selectedMonth,
    currencyView,
    settings,
    transactions,
    openQuickAdd,
    openEditTransaction,
  } = useFinance();

  const rate = settings?.usd_to_ars_rate ?? 1200;
  const displayCurrency: Currency = currencyView === "USD" ? "USD" : "ARS";

  const {
    enrichedChronological,
    monthSpent,
    monthLiters,
    monthCount,
    avgPricePerLiter,
    avgLitersPer100,
    avgKmPerLiter,
    avgCostPerKm,
    priceTrend,
  } = useMemo(() => {
    const fuelTxs = transactions.filter(
      (tx) =>
        tx.type === "expense" &&
        (tx.fuel_log != null || tx.category?.slug === "combustible")
    );

    const asc = [...fuelTxs].sort((a, b) => {
      const cmp = a.date.localeCompare(b.date);
      if (cmp !== 0) return cmp;
      return a.created_at.localeCompare(b.created_at);
    });

    let lastOdo: number | null = null;
    const enriched: EnrichedFuelEntry[] = [];

    for (const tx of asc) {
      const fl = tx.fuel_log;
      const odo = fl?.odometer_km ?? null;
      const liters = fl?.liters ?? 0;
      const ppl = fl?.price_per_liter ?? 0;

      let kmDelta: number | null = null;
      let litersPer100Km: number | null = null;
      let kmPerLiter: number | null = null;
      let costPerKm: number | null = null;

      if (odo !== null && lastOdo !== null && odo > lastOdo) {
        kmDelta = odo - lastOdo;
        if (liters > 0) {
          litersPer100Km = (liters / kmDelta) * 100;
          kmPerLiter = kmDelta / liters;
        }
        const amtDisplay =
          toDisplayAmount(tx.amount, tx.currency, currencyView, rate) ??
          tx.amount;
        costPerKm = amtDisplay / kmDelta;
      }

      if (odo !== null) lastOdo = odo;

      enriched.push({
        tx,
        liters,
        pricePerLiter: ppl,
        odometerKm: odo,
        fuelType: fl?.fuel_type ?? "Combustible",
        station: fl?.station ?? null,
        fullTank: fl?.full_tank ?? true,
        kmDelta,
        litersPer100Km,
        kmPerLiter,
        costPerKm,
      });
    }

    let mSpent = 0;
    let mLiters = 0;
    let mCount = 0;
    let priceSum = 0;
    let priceCount = 0;

    for (const item of enriched) {
      if (item.tx.date.slice(0, 7) === selectedMonth) {
        const val = toDisplayAmount(
          item.tx.amount,
          item.tx.currency,
          currencyView,
          rate
        );
        if (val !== null) {
          mSpent += val;
          mCount += 1;
        }
        if (item.liters > 0) mLiters += item.liters;
      }
      if (item.pricePerLiter > 0) {
        priceSum += item.pricePerLiter;
        priceCount += 1;
      }
    }

    const withEfficiency = enriched.filter((e) => e.litersPer100Km !== null);
    const avgL100 =
      withEfficiency.length > 0
        ? withEfficiency.reduce((acc, e) => acc + (e.litersPer100Km ?? 0), 0) /
          withEfficiency.length
        : null;
    const avgKml = avgL100 ? 100 / avgL100 : null;
    const avgCpk =
      withEfficiency.length > 0
        ? withEfficiency.reduce((acc, e) => acc + (e.costPerKm ?? 0), 0) /
          withEfficiency.length
        : null;

    const trend = enriched
      .filter((e) => e.pricePerLiter > 0)
      .slice(-12)
      .map((e) => ({
        date: formatDateShort(e.tx.date),
        precio: Math.round(e.pricePerLiter),
      }));

    return {
      enrichedChronological: enriched.reverse(),
      monthSpent: mSpent,
      monthLiters: mLiters,
      monthCount: mCount,
      avgPricePerLiter: priceCount > 0 ? priceSum / priceCount : null,
      avgLitersPer100: avgL100,
      avgKmPerLiter: avgKml,
      avgCostPerKm: avgCpk,
      priceTrend: trend,
    };
  }, [transactions, selectedMonth, currencyView, rate]);

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <p className="text-sm text-[var(--ink-secondary)]">
          Control de cargas, litros, evolución del precio por litro y
          rendimiento en {formatMonthLabel(selectedMonth)}.
        </p>

        <button
          type="button"
          onClick={() =>
            openQuickAdd({
              type: "expense",
              categorySlug: "combustible",
              title: "Registrar carga de combustible",
            })
          }
          className="ledger-btn-primary inline-flex items-center justify-center gap-1.5 px-3.5 py-2 rounded-lg text-xs sm:text-sm cursor-pointer shrink-0"
        >
          <Plus className="w-4 h-4" />
          Nueva carga
        </button>
      </div>

      {/* Resumen del vehículo + curva de precio */}
      <section className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <div className="lg:col-span-5 ledger-panel rounded-xl overflow-hidden flex flex-col justify-between">
          <div className="p-6 space-y-2">
            <p className="text-xs font-semibold uppercase tracking-[0.06em] text-[var(--ink-muted)]">
              Gasto del mes
            </p>
            <p className="font-editorial text-4xl font-medium tracking-[-0.025em] text-[var(--ink)] tabular-nums">
              {formatCurrency(monthSpent, displayCurrency)}
            </p>
            <p className="text-xs text-[var(--ink-secondary)] tabular-nums">
              {monthLiters.toLocaleString("es-AR", {
                maximumFractionDigits: 1,
              })}{" "}
              L en {monthCount} {monthCount === 1 ? "carga" : "cargas"}
            </p>
          </div>

          <div className="grid grid-cols-3 divide-x divide-[var(--border-hairline)] border-t border-[var(--border-hairline)] bg-[var(--bg-subtle)]">
            <div className="p-4">
              <p className="text-sm font-semibold text-[var(--ink)] tabular-nums">
                {avgPricePerLiter
                  ? formatCurrency(avgPricePerLiter, "ARS")
                  : "s/d"}
              </p>
              <p className="text-[11px] text-[var(--ink-muted)] mt-0.5">
                prom. $/litro
              </p>
            </div>
            <div className="p-4">
              <p className="text-sm font-semibold text-[var(--ink)] tabular-nums">
                {avgLitersPer100 !== null
                  ? `${avgLitersPer100.toFixed(1)} L`
                  : "s/d"}
              </p>
              <p className="text-[11px] text-[var(--ink-muted)] mt-0.5">
                {avgKmPerLiter
                  ? `${avgKmPerLiter.toFixed(1)} km/L`
                  : "cada 100 km"}
              </p>
            </div>
            <div className="p-4">
              <p className="text-sm font-semibold text-[var(--accent-text)] tabular-nums">
                {avgCostPerKm !== null
                  ? formatCurrency(avgCostPerKm, displayCurrency)
                  : "s/d"}
              </p>
              <p className="text-[11px] text-[var(--ink-muted)] mt-0.5">
                costo / km
              </p>
            </div>
          </div>
        </div>

        {/* Gráfico de precio por litro */}
        <div className="lg:col-span-7 ledger-panel rounded-xl p-5 flex flex-col">
          <div className="mb-3">
            <h2 className="text-[15px] font-semibold text-[var(--ink)]">
              Evolución del precio por litro
            </h2>
            <p className="text-xs text-[var(--ink-muted)] mt-0.5">
              {priceTrend.length >= 2
                ? `Últimas ${priceTrend.length} cargas registradas`
                : "Cargá al menos 2 tickets con litros para trazar la curva de precios."}
            </p>
          </div>

          {priceTrend.length >= 2 ? (
            <FuelPriceChart data={priceTrend} />
          ) : (
            <div className="flex-1 flex flex-col items-center justify-center py-8 text-center">
              <p className="text-xs text-[var(--ink-muted)] max-w-xs">
                Podés escanear el ticket de YPF, Shell o Axion para completar
                los litros y el precio por litro automáticamente.
              </p>
            </div>
          )}
        </div>
      </section>

      {/* Historial de cargas */}
      <section className="ledger-panel rounded-xl overflow-hidden">
        <div className="px-5 py-4 border-b border-[var(--border-hairline)] flex items-center justify-between">
          <div>
            <h2 className="text-[15px] font-semibold text-[var(--ink)]">
              Historial de cargas
            </h2>
            <p className="text-xs text-[var(--ink-muted)]">
              Seleccioná una carga para editar litros u odómetro.
            </p>
          </div>
          <span className="text-xs text-[var(--ink-muted)] tabular-nums">
            {enrichedChronological.length} total
          </span>
        </div>

        {enrichedChronological.length === 0 ? (
          <div className="p-10 text-center">
            <p className="text-sm font-semibold text-[var(--ink)]">
              Todavía no registraste cargas de combustible
            </p>
            <button
              type="button"
              onClick={() =>
                openQuickAdd({
                  type: "expense",
                  categorySlug: "combustible",
                  title: "Registrar carga de combustible",
                })
              }
              className="ledger-btn-primary mt-4 inline-flex items-center gap-1.5 px-4 py-2 rounded-lg text-xs cursor-pointer"
            >
              <Plus className="w-4 h-4" />
              Cargar combustible
            </button>
          </div>
        ) : (
          <div className="divide-y divide-[var(--border-hairline)]">
            {enrichedChronological.map((entry) => (
              <button
                key={entry.tx.id}
                type="button"
                onClick={() => openEditTransaction(entry.tx)}
                className="w-full px-5 py-3.5 hover:bg-[var(--bg-subtle)] flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-left transition-colors cursor-pointer"
              >
                <div className="flex items-start gap-3 min-w-0">
                  <span className="w-9 h-9 rounded-lg bg-[var(--warning-soft)] text-[var(--warning)] border border-[var(--warning-border)] flex items-center justify-center shrink-0">
                    <Fuel className="w-4 h-4" />
                  </span>
                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="text-sm font-medium text-[var(--ink)]">
                        {entry.tx.description || entry.fuelType}
                      </span>
                      <span className="px-1.5 py-0.5 rounded-md bg-[var(--bg-rail)] text-[var(--ink-secondary)] text-[11px] font-medium">
                        {entry.fuelType}
                      </span>
                      {entry.station && (
                        <span className="inline-flex items-center gap-0.5 text-xs text-[var(--ink-secondary)]">
                          <MapPin className="w-3 h-3 text-[var(--ink-muted)]" />
                          {entry.station}
                        </span>
                      )}
                    </div>
                    <div className="flex flex-wrap items-center gap-x-3 gap-y-0.5 text-xs text-[var(--ink-muted)] mt-1 tabular-nums">
                      <span>{formatDateShort(entry.tx.date)}</span>
                      {entry.liters > 0 && (
                        <span>
                          <strong className="font-semibold text-[var(--ink)]">
                            {entry.liters} L
                          </strong>{" "}
                          a{" "}
                          {formatCurrency(
                            entry.pricePerLiter,
                            entry.tx.currency
                          )}
                          /L
                        </span>
                      )}
                      {entry.odometerKm !== null && (
                        <span>
                          {entry.odometerKm.toLocaleString("es-AR")} km
                          {entry.kmDelta !== null
                            ? ` (+${entry.kmDelta.toLocaleString("es-AR")} km)`
                            : ""}
                        </span>
                      )}
                      {entry.litersPer100Km !== null && (
                        <span className="text-[var(--positive)] font-semibold">
                          {entry.litersPer100Km.toFixed(1)} L/100 km
                        </span>
                      )}
                    </div>
                  </div>
                </div>

                <div className="text-right shrink-0">
                  <p className="text-sm font-semibold text-[var(--ink)] tabular-nums">
                    {formatCurrency(entry.tx.amount, entry.tx.currency)}
                  </p>
                  <p className="text-xs text-[var(--ink-muted)]">
                    {entry.tx.account?.name ?? "Sin cuenta"}
                  </p>
                </div>
              </button>
            ))}
          </div>
        )}
      </section>
    </div>
  );
}
