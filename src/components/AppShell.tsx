"use client";

import { startTransition, ViewTransition } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  ChevronLeft,
  ChevronRight,
  CreditCard,
  Crown,
  Fuel,
  LayoutDashboard,
  ListOrdered,
  LogOut,
  PieChart,
  Plus,
  RefreshCw,
  ScanLine,
  ShoppingCart,
  Zap,
} from "lucide-react";
import { useFinance } from "@/context/FinanceContext";
import { formatMonthLabel, shiftMonthYear } from "@/lib/format";
import { QuickAddModal } from "@/components/QuickAddModal";
import { ReceiptScannerModal } from "@/components/ReceiptScannerModal";
import { FamilyExpenseModal } from "@/components/FamilyExpenseModal";
import { ThemeToggle } from "@/components/ThemeToggle";
import type { CurrencyView } from "@/types/database";

const PAGE_TITLES: Record<string, string> = {
  "/": "Resumen",
  "/movimientos": "Movimientos",
  "/combustible": "Combustible",
  "/servicios": "Servicios",
  "/compras": "Compras",
  "/presupuestos": "Presupuestos",
  "/cuentas": "Cuentas",
  "/plan": "Mi plan",
};

const NAV_ITEMS = [
  { href: "/", label: "Resumen", mobileLabel: "Resumen", icon: LayoutDashboard },
  { href: "/movimientos", label: "Movimientos", mobileLabel: "Movs", icon: ListOrdered },
  { href: "/combustible", label: "Combustible", mobileLabel: "Nafta", icon: Fuel },
  { href: "/servicios", label: "Servicios", mobileLabel: "Servicios", icon: Zap },
  { href: "/compras", label: "Compras", mobileLabel: "Compras", icon: ShoppingCart },
  { href: "/presupuestos", label: "Presupuestos", mobileLabel: "Topes", icon: PieChart },
  { href: "/cuentas", label: "Cuentas", mobileLabel: "Cuentas", icon: CreditCard },
];

const CURRENCY_OPTIONS: { id: CurrencyView; label: string; short: string }[] = [
  { id: "CONSOLIDATED_ARS", label: "Todo ARS", short: "ARS+" },
  { id: "ARS", label: "Solo ARS", short: "ARS" },
  { id: "USD", label: "Solo USD", short: "USD" },
];

export function AppShell({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const {
    user,
    loading,
    refreshing,
    selectedMonth,
    setSelectedMonth,
    currencyView,
    setCurrencyView,
    settings,
    servicePayments,
    shoppingItems,
    planState,
    openQuickAdd,
    openReceiptScanner,
    openFamilyQuick,
    refreshAll,
    signOut,
  } = useFinance();

  const pageTitle = PAGE_TITLES[pathname] ?? "ControlaTuti";

  const pendingServicesCount = servicePayments.filter(
    (p) => p.month_year === selectedMonth && p.status === "pending"
  ).length;

  const pendingShoppingCount = shoppingItems.filter((i) => !i.is_checked).length;

  const userName =
    settings?.display_name ||
    user?.user_metadata?.display_name ||
    user?.email?.split("@")[0] ||
    "Usuario";

  const currentCurrencyIdx = CURRENCY_OPTIONS.findIndex(
    (c) => c.id === currencyView
  );
  const currentCurrencyObj =
    CURRENCY_OPTIONS[currentCurrencyIdx] ?? CURRENCY_OPTIONS[0];

  function cycleCurrency() {
    const next =
      CURRENCY_OPTIONS[(currentCurrencyIdx + 1) % CURRENCY_OPTIONS.length];
    startTransition(() => setCurrencyView(next.id));
  }

  return (
    <div className="min-h-screen flex bg-[var(--bg-canvas)] text-[var(--ink)]">
      {/* ============================================================
          SIDEBAR EDITORIAL FIJA (Desktop lg+)
          ============================================================ */}
      <aside
        aria-label="Navegación principal"
        style={{ viewTransitionName: "app-sidebar" }}
        className="hidden lg:flex lg:flex-col lg:w-60 lg:fixed lg:inset-y-0 lg:left-0 bg-[var(--bg-rail)] border-r border-[var(--border-hairline)] z-30"
      >
        {/* Marca */}
        <div className="px-5 pt-6 pb-5 border-b border-[var(--border-hairline)]">
          <Link href="/" className="flex items-baseline justify-between group">
            <span className="font-editorial text-[22px] font-medium tracking-[-0.02em] text-[var(--ink)]">
              ControlaTuti
            </span>
            <span className="font-mono text-[11px] text-[var(--ink-muted)]">
              ARS/USD
            </span>
          </Link>
        </div>

        {/* Navegación principal */}
        <nav className="flex-1 px-3 py-4 space-y-1 overflow-y-auto">
          {NAV_ITEMS.map((item) => {
            const Icon = item.icon;
            const active = pathname === item.href;
            return (
              <Link
                key={item.href}
                href={item.href}
                aria-current={active ? "page" : undefined}
                className={`flex items-center justify-between gap-2.5 px-3 py-2.5 rounded-lg text-[14px] transition-colors ${
                  active
                    ? "bg-[var(--bg-surface)] text-[var(--accent-text)] font-semibold border border-[var(--border-hairline)]"
                    : "text-[var(--ink-secondary)] font-medium hover:bg-[var(--bg-rail-hover)] hover:text-[var(--ink)] border border-transparent"
                }`}
              >
                <span className="flex items-center gap-2.5 min-w-0">
                  <Icon
                    className={`w-4 h-4 shrink-0 ${
                      active
                        ? "text-[var(--accent)]"
                        : "text-[var(--ink-muted)]"
                    }`}
                  />
                  <span className="truncate">{item.label}</span>
                </span>
                {item.href === "/servicios" && pendingServicesCount > 0 && (
                  <span
                    className="px-1.5 py-0.5 rounded-md text-[11px] font-semibold tabular-nums bg-[var(--warning-soft)] text-[var(--warning)] border border-[var(--warning-border)]"
                    title={`${pendingServicesCount} servicios pendientes`}
                  >
                    {pendingServicesCount}
                  </span>
                )}
                {item.href === "/compras" && pendingShoppingCount > 0 && (
                  <span
                    className="px-1.5 py-0.5 rounded-md text-[11px] font-semibold tabular-nums bg-[var(--accent-soft)] text-[var(--accent-text)] border border-[var(--accent-border)]"
                    title={`${pendingShoppingCount} productos por comprar`}
                  >
                    {pendingShoppingCount}
                  </span>
                )}
              </Link>
            );
          })}
        </nav>

        {/* Pie de barra lateral: apariencia + plan + cotización + usuario */}
        <div className="p-3 border-t border-[var(--border-hairline)] space-y-2.5">
          <ThemeToggle variant="segmented" />

          <Link
            href="/plan"
            className={`px-3 py-2 rounded-lg border flex items-center justify-between text-xs transition-colors ${
              pathname === "/plan"
                ? "bg-[var(--bg-surface)] border-[var(--accent-border)] text-[var(--accent-text)] font-semibold"
                : planState.isPro
                ? "bg-[var(--bg-canvas)] border-[var(--border-hairline)] text-[var(--ink)] hover:border-[var(--accent-border)]"
                : "bg-[var(--accent-soft)] border-[var(--accent-border)] text-[var(--accent-text)] font-medium hover:opacity-90"
            }`}
          >
            <span className="inline-flex items-center gap-1.5 min-w-0 truncate">
              <Crown className="w-3.5 h-3.5 text-[var(--accent)] shrink-0" />
              <span className="truncate">{planState.statusLabel}</span>
            </span>
            <span className="font-mono text-[11px] shrink-0 ml-1">
              {planState.isPro ? "Ver" : "Pro"}
            </span>
          </Link>

          <div className="px-3 py-2 rounded-lg bg-[var(--bg-canvas)] border border-[var(--border-hairline)] flex items-center justify-between text-xs">
            <span className="text-[var(--ink-muted)]">Dólar ref.</span>
            <Link
              href="/cuentas"
              className="font-mono font-medium text-[var(--ink)] hover:text-[var(--accent-text)] tabular-nums"
            >
              $ {(settings?.usd_to_ars_rate ?? 1200).toLocaleString("es-AR")}
            </Link>
          </div>

          <div className="flex items-center justify-between gap-2 px-2 py-1">
            <div className="flex items-center gap-2.5 min-w-0">
              <span className="w-8 h-8 rounded-full bg-[var(--accent)] text-[var(--accent-ink)] text-xs font-semibold flex items-center justify-center uppercase shrink-0">
                {userName.slice(0, 2)}
              </span>
              <div className="min-w-0">
                <p className="text-xs font-semibold text-[var(--ink)] truncate">
                  {userName}
                </p>
                <p className="text-[11px] text-[var(--ink-muted)] truncate">
                  {user?.email ?? ""}
                </p>
              </div>
            </div>

            <button
              type="button"
              onClick={signOut}
              title="Cerrar sesión"
              aria-label="Cerrar sesión"
              className="p-2 rounded-lg text-[var(--ink-muted)] hover:text-[var(--negative)] hover:bg-[var(--negative-soft)] transition-colors cursor-pointer shrink-0"
            >
              <LogOut className="w-4 h-4" />
            </button>
          </div>
        </div>
      </aside>

      {/* ============================================================
          COLUMNA DE CONTENIDO PRINCIPAL
          ============================================================ */}
      <div className="flex-1 lg:pl-60 min-w-0 flex flex-col">
        {/* Cabecera móvil compacta (< lg) */}
        <header className="lg:hidden sticky top-0 z-30 bg-[var(--bg-canvas)] border-b border-[var(--border-hairline)] px-4 h-14 flex items-center justify-between gap-2">
          <Link
            href="/"
            className="font-editorial text-xl font-medium tracking-[-0.02em] text-[var(--ink)]"
          >
            ControlaTuti
          </Link>

          <div className="flex items-center gap-1.5">
            <ThemeToggle />
            <button
              type="button"
              onClick={cycleCurrency}
              title="Cambiar vista de moneda"
              className="ledger-btn-secondary h-9 px-2.5 rounded-lg font-mono text-xs cursor-pointer"
            >
              {currentCurrencyObj.short}
            </button>
            <button
              type="button"
              onClick={openReceiptScanner}
              aria-label="Escanear ticket"
              className="ledger-btn-secondary w-9 h-9 rounded-lg flex items-center justify-center cursor-pointer"
            >
              <ScanLine className="w-4 h-4 text-[var(--accent)]" />
            </button>
            <button
              type="button"
              onClick={signOut}
              aria-label="Cerrar sesión"
              className="ledger-btn-ghost w-9 h-9 rounded-lg flex items-center justify-center cursor-pointer"
            >
              <LogOut className="w-4 h-4" />
            </button>
          </div>
        </header>

        {/* Contenedor central limpio directo sobre papel */}
        <main className="flex-1 w-full max-w-[1160px] mx-auto px-4 sm:px-8 pt-6 sm:pt-8 pb-24 lg:pb-12">
          {/* Barra de encabezado operativo de página */}
          <div className="flex flex-col gap-4 pb-6 mb-6 border-b border-[var(--border-hairline)]">
            <div className="flex flex-wrap items-end justify-between gap-4">
              <div className="flex flex-wrap items-center gap-4">
                <ViewTransition
                  key={pathname}
                  name="page-title"
                  enter="vt-crossfade"
                  exit="vt-crossfade"
                  share="vt-crossfade"
                  update="vt-crossfade"
                >
                  <h1 className="font-editorial text-3xl sm:text-[34px] font-medium tracking-[-0.025em] leading-none text-[var(--ink)] crossfade-enter">
                    {pageTitle}
                  </h1>
                </ViewTransition>

                {/* Selector de mes integrado */}
                <div className="inline-flex items-center rounded-lg bg-[var(--bg-surface)] border border-[var(--border-hairline)] p-0.5">
                  <button
                    type="button"
                    aria-label="Mes anterior"
                    onClick={() =>
                      startTransition(() =>
                        setSelectedMonth(shiftMonthYear(selectedMonth, -1))
                      )
                    }
                    className="w-8 h-8 rounded-md flex items-center justify-center text-[var(--ink-secondary)] hover:bg-[var(--bg-hover)] hover:text-[var(--ink)] transition-colors cursor-pointer"
                  >
                    <ChevronLeft className="w-4 h-4" />
                  </button>
                  <span className="px-2.5 text-sm font-medium text-[var(--ink)] min-w-[132px] text-center select-none capitalize">
                    {formatMonthLabel(selectedMonth)}
                  </span>
                  <button
                    type="button"
                    aria-label="Mes siguiente"
                    onClick={() =>
                      startTransition(() =>
                        setSelectedMonth(shiftMonthYear(selectedMonth, 1))
                      )
                    }
                    className="w-8 h-8 rounded-md flex items-center justify-center text-[var(--ink-secondary)] hover:bg-[var(--bg-hover)] hover:text-[var(--ink)] transition-colors cursor-pointer"
                  >
                    <ChevronRight className="w-4 h-4" />
                  </button>
                </div>
              </div>

              {/* Controles de moneda + acciones primarias */}
              <div className="flex flex-wrap items-center gap-2">
                {/* Segmentado de moneda (desktop / tablet) */}
                <div
                  role="group"
                  aria-label="Vista de moneda"
                  className="hidden sm:inline-flex items-center rounded-lg bg-[var(--bg-rail)] border border-[var(--border-hairline)] p-0.5 text-xs font-medium"
                >
                  {CURRENCY_OPTIONS.map((opt) => (
                    <button
                      key={opt.id}
                      type="button"
                      onClick={() =>
                        startTransition(() => setCurrencyView(opt.id))
                      }
                      aria-pressed={currencyView === opt.id}
                      className={`px-2.5 py-1.5 rounded-md transition-colors cursor-pointer ${
                        currencyView === opt.id
                          ? "bg-[var(--bg-surface)] text-[var(--ink)] font-semibold border border-[var(--border-hairline)]"
                          : "text-[var(--ink-secondary)] hover:text-[var(--ink)] border border-transparent"
                      }`}
                    >
                      {opt.label}
                    </button>
                  ))}
                </div>

                <button
                  type="button"
                  onClick={refreshAll}
                  disabled={refreshing}
                  title="Actualizar datos"
                  aria-label="Actualizar datos"
                  className="hidden sm:inline-flex ledger-btn-secondary w-9 h-9 rounded-lg items-center justify-center text-[var(--ink-secondary)] cursor-pointer disabled:opacity-50"
                >
                  <RefreshCw
                    className={`w-4 h-4 ${refreshing ? "animate-spin" : ""}`}
                  />
                </button>

                <button
                  type="button"
                  onClick={openReceiptScanner}
                  className="ledger-btn-secondary inline-flex items-center gap-1.5 h-9 px-3.5 rounded-lg text-xs sm:text-sm cursor-pointer"
                >
                  <ScanLine className="w-4 h-4 text-[var(--accent)]" />
                  <span>Escanear ticket</span>
                </button>

                <button
                  type="button"
                  onClick={() => openQuickAdd({ type: "expense" })}
                  className="ledger-btn-primary inline-flex items-center gap-1.5 h-9 px-3.5 rounded-lg text-xs sm:text-sm cursor-pointer"
                >
                  <Plus className="w-4 h-4 stroke-[2.2]" />
                  <span>Nuevo gasto</span>
                </button>

                <button
                  type="button"
                  onClick={() => openFamilyQuick("list")}
                  title="Lista de compras familiar o subir ticket del súper"
                  className="ledger-btn-positive inline-flex items-center gap-1.5 h-9 px-3.5 rounded-lg text-xs sm:text-sm cursor-pointer"
                >
                  <Plus className="w-4 h-4 stroke-[2.2]" />
                  <span>G. Familiar</span>
                </button>
              </div>
            </div>
          </div>

          {/* Contenido de la vista activa */}
          <div className="relative">
            {loading && (
              <div className="mb-4 px-4 py-2.5 rounded-lg bg-[var(--bg-rail)] border border-[var(--border-hairline)] text-xs font-medium text-[var(--ink-secondary)] flex items-center gap-2">
                <span className="w-3.5 h-3.5 rounded-full border-2 border-[var(--accent)] border-t-transparent animate-spin" />
                Actualizando movimientos del mes...
              </div>
            )}

            <ViewTransition
              key={`${pathname}-${selectedMonth}-${currencyView}`}
              name="page-content"
              enter="vt-crossfade"
              exit="vt-crossfade"
              share="vt-crossfade"
              update="vt-crossfade"
            >
              <div
                className={
                  loading
                    ? "opacity-55 pointer-events-none"
                    : "crossfade-enter"
                }
              >
                {children}
              </div>
            </ViewTransition>
          </div>
        </main>
      </div>

      {/* ============================================================
          NAVEGACION INFERIOR MOVIL (< lg) - SOLIDA Y NATIVA
          ============================================================ */}
      <nav
        aria-label="Navegación móvil"
        style={{ viewTransitionName: "app-mobile-nav" }}
        className="lg:hidden fixed bottom-0 inset-x-0 z-40 bg-[var(--bg-surface)] border-t border-[var(--border-hairline)] pb-[env(safe-area-inset-bottom)]"
      >
        <div className="grid grid-cols-7 h-15">
          {NAV_ITEMS.map((item) => {
            const Icon = item.icon;
            const active = pathname === item.href;
            return (
              <Link
                key={item.href}
                href={item.href}
                aria-current={active ? "page" : undefined}
                className={`relative flex flex-col items-center justify-center gap-1 text-[10px] font-medium transition-colors ${
                  active
                    ? "text-[var(--accent-text)] font-semibold"
                    : "text-[var(--ink-muted)] hover:text-[var(--ink)]"
                }`}
              >
                <span className="relative">
                  <Icon className="w-[18px] h-[18px]" />
                  {item.href === "/servicios" &&
                    pendingServicesCount > 0 &&
                    !active && (
                      <span className="absolute -top-0.5 -right-1 w-2 h-2 rounded-full bg-[var(--warning)]" />
                    )}
                  {item.href === "/compras" &&
                    pendingShoppingCount > 0 &&
                    !active && (
                      <span className="absolute -top-0.5 -right-1 w-2 h-2 rounded-full bg-[var(--accent)]" />
                    )}
                </span>
                <span className="truncate max-w-full px-0.5">
                  {item.mobileLabel}
                </span>
                {active && (
                  <span className="absolute top-0 inset-x-2 h-[2px] bg-[var(--accent)]" />
                )}
              </Link>
            );
          })}
        </div>
      </nav>

      {/* Modales globales */}
      <QuickAddModal />
      <ReceiptScannerModal />
      <FamilyExpenseModal />
    </div>
  );
}
