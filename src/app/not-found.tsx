import type { Metadata } from "next";
import Link from "next/link";
import {
  ArrowLeft,
  CreditCard,
  Fuel,
  LayoutDashboard,
  ListOrdered,
  PieChart,
  Zap,
} from "lucide-react";
import { ThemeToggle } from "@/components/ThemeToggle";

export const metadata: Metadata = {
  title: "Página no encontrada",
  description:
    "El enlace solicitado no figura en tu libro de ControlaTuti. Volvé al resumen o elegí una sección.",
  robots: {
    index: false,
    follow: false,
  },
};

const QUICK_LINKS = [
  { href: "/", label: "Resumen", detail: "Balance del mes", icon: LayoutDashboard },
  { href: "/movimientos", label: "Movimientos", detail: "Libro diario", icon: ListOrdered },
  { href: "/combustible", label: "Combustible", detail: "Cargas y L/100 km", icon: Fuel },
  { href: "/servicios", label: "Servicios", detail: "Checklist mensual", icon: Zap },
  { href: "/presupuestos", label: "Presupuestos", detail: "Topes por rubro", icon: PieChart },
  { href: "/cuentas", label: "Cuentas", detail: "Tarjetas y dólar", icon: CreditCard },
];

export default function NotFound() {
  return (
    <div className="min-h-screen bg-[var(--bg-canvas)] text-[var(--ink)] flex flex-col">
      {/* Cabecera editorial coherente con Login y Landing */}
      <header className="w-full max-w-[1040px] mx-auto px-5 sm:px-8 pt-6 pb-4 flex items-center justify-between border-b border-[var(--border-hairline)]">
        <Link
          href="/"
          className="font-editorial text-2xl font-medium tracking-[-0.02em] text-[var(--ink)]"
        >
          ControlaTuti
        </Link>
        <div className="flex items-center gap-3">
          <span className="hidden sm:inline font-mono text-xs text-[var(--ink-muted)]">
            FOLIO 404
          </span>
          <ThemeToggle />
        </div>
      </header>

      {/* Cuerpo editorial asimétrico */}
      <main className="flex-1 w-full max-w-[1040px] mx-auto px-5 sm:px-8 py-12 sm:py-20 grid grid-cols-1 lg:grid-cols-12 gap-10 lg:gap-12 items-center">
        {/* Columna izquierda: mensaje principal y acciones */}
        <section className="lg:col-span-6 space-y-6">
          <div className="inline-flex items-center gap-2 px-2.5 py-1 rounded-md bg-[var(--bg-rail)] border border-[var(--border-hairline)] font-mono text-xs text-[var(--ink-secondary)]">
            <span className="w-1.5 h-1.5 rounded-full bg-[var(--warning)]" />
            ERROR 404 · ASIENTO INEXISTENTE
          </div>

          <div className="space-y-3">
            <h1 className="font-editorial text-4xl sm:text-[50px] font-medium leading-[1.06] tracking-[-0.028em] text-[var(--ink)]">
              Esta página no figura en tu libro.
            </h1>
            <p className="text-[15px] sm:text-base text-[var(--ink-secondary)] leading-relaxed max-w-[48ch]">
              El enlace puede estar mal escrito o corresponder a una ruta que se
              movió. Tus movimientos, cuentas y saldos siguen intactos.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-3 pt-1">
            <Link
              href="/"
              className="ledger-btn-primary inline-flex items-center gap-2 px-5 py-2.5 rounded-lg text-sm"
            >
              <ArrowLeft className="w-4 h-4" />
              Volver al resumen
            </Link>
            <Link
              href="/landing"
              className="ledger-btn-secondary inline-flex items-center gap-2 px-4 py-2.5 rounded-lg text-sm"
            >
              Ver presentación
            </Link>
          </div>
        </section>

        {/* Columna derecha: extracto contable 404 + accesos directos */}
        <section
          aria-label="Accesos directos de ControlaTuti"
          className="lg:col-span-6 ledger-panel rounded-xl overflow-hidden"
        >
          {/* Encabezado del asiento */}
          <div className="px-5 py-4 bg-[var(--bg-rail)] border-b border-[var(--border-hairline)] flex items-center justify-between gap-3">
            <div className="flex items-baseline gap-2.5">
              <span className="font-editorial text-2xl font-medium tracking-[-0.02em] text-[var(--ink)] tabular-nums">
                404
              </span>
              <span className="text-xs text-[var(--ink-muted)]">
                Página no encontrada
              </span>
            </div>
            <span className="px-2 py-0.5 rounded-md bg-[var(--positive-soft)] border border-[var(--positive-border)] text-[var(--positive)] font-mono text-[11px] font-medium whitespace-nowrap shrink-0">
              Saldos intactos
            </span>
          </div>

          {/* Lista de rutas válidas estilo libro diario */}
          <div className="px-5 py-3 border-b border-[var(--border-hairline)] bg-[var(--bg-subtle)]">
            <p className="text-[11px] font-semibold uppercase tracking-[0.06em] text-[var(--ink-muted)]">
              Ir directo a una sección
            </p>
          </div>

          <nav className="grid grid-cols-1 sm:grid-cols-2 divide-y sm:divide-y-0 border-b border-[var(--border-hairline)]">
            {QUICK_LINKS.map((item, idx) => {
              const Icon = item.icon;
              return (
                <Link
                  key={item.href}
                  href={item.href}
                  className={`px-5 py-3.5 hover:bg-[var(--bg-subtle)] flex items-center gap-3 transition-colors group ${
                    idx % 2 === 0 ? "sm:border-r sm:border-[var(--border-hairline)]" : ""
                  } ${idx >= 2 ? "sm:border-t sm:border-[var(--border-hairline)]" : ""}`}
                >
                  <span className="w-8 h-8 rounded-lg bg-[var(--bg-canvas)] border border-[var(--border-hairline)] text-[var(--accent-text)] flex items-center justify-center shrink-0 group-hover:border-[var(--accent-border)] transition-colors">
                    <Icon className="w-4 h-4" />
                  </span>
                  <div className="min-w-0">
                    <p className="text-sm font-semibold text-[var(--ink)] group-hover:text-[var(--accent-text)] transition-colors truncate">
                      {item.label}
                    </p>
                    <p className="text-xs text-[var(--ink-muted)] truncate">
                      {item.detail}
                    </p>
                  </div>
                </Link>
              );
            })}
          </nav>

          {/* Pie técnico sutil */}
          <div className="px-5 py-3 flex items-center justify-between text-xs text-[var(--ink-muted)] font-mono">
            <span>HTTP 404</span>
            <span>ControlaTuti · ARS/USD</span>
          </div>
        </section>
      </main>
    </div>
  );
}
