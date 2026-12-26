"use client";

import { startTransition, useEffect, useMemo, useRef, useState, ViewTransition } from "react";
import Link from "next/link";
import {
  Check,
  Clock,
  CreditCard,
  Fuel,
  Plus,
  RotateCcw,
  ScanLine,
} from "lucide-react";
import { formatCurrency, toDisplayAmount } from "@/lib/format";
import { LedgerProgressBar } from "@/components/EditorialCharts";
import { ThemeToggle } from "@/components/ThemeToggle";
import type { Currency, CurrencyView } from "@/types/database";
import {
  CHAPTERS,
  FUEL_HISTORY_POINTS,
  INITIAL_SAMPLE_RATE,
  INITIAL_SAMPLE_SERVICES,
  INITIAL_SAMPLE_TXS,
  RECEIPT_SPECIMENS,
  type SampleService,
  type SampleTx,
} from "./sample-data";

const QUICK_TEST_ACTIONS: {
  id: string;
  label: string;
  tx: Omit<SampleTx, "id" | "chapter">;
}[] = [
  {
    id: "add-fuel",
    label: "+ Nafta ($ 58.000)",
    tx: {
      date: "19 oct",
      description: "Shell V-Power (prueba)",
      category: "Combustible",
      account: "Débito",
      type: "expense",
      amount: 58000,
      currency: "ARS",
      meta: "43,0 L",
    },
  },
  {
    id: "add-dinner",
    label: "+ Comida ($ 34.000)",
    tx: {
      date: "20 oct",
      description: "Cena afuera (prueba)",
      category: "Comidas",
      account: "Mercado Pago",
      type: "expense",
      amount: 34000,
      currency: "ARS",
    },
  },
  {
    id: "add-usd",
    label: "+ Gasto USD (US$ 18)",
    tx: {
      date: "21 oct",
      description: "Servicio exterior (prueba)",
      category: "Suscripciones",
      account: "Tarjeta USD",
      type: "expense",
      amount: 18,
      currency: "USD",
      meta: "USD",
    },
  },
  {
    id: "add-quota",
    label: "+ Cuota 1/3 ($ 30.000)",
    tx: {
      date: "22 oct",
      description: "Electrodoméstico (prueba)",
      category: "Hogar",
      account: "Visa Crédito",
      type: "expense",
      amount: 30000,
      currency: "ARS",
      meta: "Cuota 1/3",
    },
  },
];

export function LandingExperience() {
  // Referencias para movimiento real por scroll (rAF, transform/stroke-dashoffset)
  const heroRef = useRef<HTMLElement | null>(null);
  const fuelSectionRef = useRef<HTMLElement | null>(null);
  const planeBackRef = useRef<HTMLDivElement | null>(null);
  const planeMidRef = useRef<HTMLDivElement | null>(null);
  const planeFrontRef = useRef<HTMLDivElement | null>(null);
  const fuelPathRef = useRef<SVGPathElement | null>(null);

  // Estado editorial de seguimiento de capítulo (Signature Move: Running Ledger Folio)
  const [activeChapter, setActiveChapter] = useState<number>(0);
  const [furthestChapter, setFurthestChapter] = useState<number>(0);

  // Estado operable real del Escenario de Ejemplo (Cap. III y Cap. IV Pico)
  const [usdRate, setUsdRate] = useState<number>(INITIAL_SAMPLE_RATE);
  const [currencyView, setCurrencyView] =
    useState<CurrencyView>("CONSOLIDATED_ARS");
  const [sampleTxs, setSampleTxs] = useState<SampleTx[]>(INITIAL_SAMPLE_TXS);
  const [sampleServices, setSampleServices] = useState<SampleService[]>(
    INITIAL_SAMPLE_SERVICES
  );
  const [customDesc, setCustomDesc] = useState("");
  const [customAmount, setCustomAmount] = useState("");
  const [activeSpecimenId, setActiveSpecimenId] = useState<string>(
    RECEIPT_SPECIMENS[0].id
  );

  const displayCurrency: Currency = currencyView === "USD" ? "USD" : "ARS";

  // Observador de capítulos + rAF para profundidad del héroe y trazo SVG de combustible
  useEffect(() => {
    const prefersReduced = window.matchMedia(
      "(prefers-reduced-motion: reduce)"
    ).matches;

    // 1. IntersectionObserver para saber en qué capítulo está el lector
    const chapterEls = CHAPTERS.map((c) => document.getElementById(c.id)).filter(
      (el): el is HTMLElement => Boolean(el)
    );

    const observer = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) {
          if (entry.isIntersecting) {
            const idx = CHAPTERS.findIndex((c) => c.id === entry.target.id);
            if (idx !== -1) {
              setActiveChapter(idx);
              setFurthestChapter((prev) => Math.max(prev, idx));
            }
          }
        }
      },
      { rootMargin: "-28% 0px -48% 0px", threshold: 0.05 }
    );

    for (const el of chapterEls) observer.observe(el);

    // 2. Scroll rAF ligero: 3 planos del héroe (solo desktop fine-pointer) + trazo SVG
    let rafId = 0;

    const updateScrollEffects = () => {
      rafId = 0;

      // Héroe: 3 planos con desplazamiento diferencial real
      if (!prefersReduced && window.innerWidth >= 1024 && heroRef.current) {
        const rect = heroRef.current.getBoundingClientRect();
        const travel = Math.max(rect.height, 1);
        const progress = Math.max(0, Math.min(1, -rect.top / travel));

        if (planeBackRef.current) {
          planeBackRef.current.style.transform = `translate3d(0, ${
            progress * 18
          }px, 0)`;
        }
        if (planeMidRef.current) {
          planeMidRef.current.style.transform = `translate3d(${
            -progress * 14
          }px, ${-progress * 32}px, 0)`;
        }
        if (planeFrontRef.current) {
          planeFrontRef.current.style.transform = `translate3d(${
            progress * 18
          }px, ${-progress * 54}px, 0)`;
        }
      } else {
        if (planeBackRef.current) planeBackRef.current.style.transform = "";
        if (planeMidRef.current) planeMidRef.current.style.transform = "";
        if (planeFrontRef.current) planeFrontRef.current.style.transform = "";
      }

      // Cap. II Combustible: dibujo progresivo del trazado de precio por litro
      if (fuelPathRef.current && fuelSectionRef.current) {
        const totalLen = fuelPathRef.current.getTotalLength();
        if (prefersReduced) {
          fuelPathRef.current.style.strokeDasharray = `${totalLen}`;
          fuelPathRef.current.style.strokeDashoffset = "0";
        } else {
          const rect = fuelSectionRef.current.getBoundingClientRect();
          const vh = window.innerHeight || 900;
          const p = Math.max(
            0,
            Math.min(1, (vh * 0.88 - rect.top) / (vh * 0.65))
          );
          fuelPathRef.current.style.strokeDasharray = `${totalLen}`;
          fuelPathRef.current.style.strokeDashoffset = `${totalLen * (1 - p)}`;
        }
      }
    };

    const onScroll = () => {
      if (!rafId) rafId = window.requestAnimationFrame(updateScrollEffects);
    };

    updateScrollEffects();
    window.addEventListener("scroll", onScroll, { passive: true });
    window.addEventListener("resize", onScroll, { passive: true });

    return () => {
      observer.disconnect();
      window.removeEventListener("scroll", onScroll);
      window.removeEventListener("resize", onScroll);
      if (rafId) window.cancelAnimationFrame(rafId);
    };
  }, []);

  // Cálculos reales del escenario de ejemplo
  const {
    totalIncome,
    totalExpense,
    balance,
    savingsRate,
    categoryTotals,
    folioItems,
    folioBalance,
  } = useMemo(() => {
    let inc = 0;
    let exp = 0;
    const catMap = new Map<string, number>();

    for (const tx of sampleTxs) {
      const val = toDisplayAmount(tx.amount, tx.currency, currencyView, usdRate);
      if (val === null) continue;
      if (tx.type === "income") {
        inc += val;
      } else {
        exp += val;
        catMap.set(tx.category, (catMap.get(tx.category) ?? 0) + val);
      }
    }

    // Líneas acumuladas en el Folio según el avance del lector
    const visibleFolio = sampleTxs.filter(
      (tx) => tx.chapter <= Math.max(furthestChapter, 1)
    );
    let fBal = 0;
    for (const tx of visibleFolio) {
      const val =
        toDisplayAmount(tx.amount, tx.currency, "CONSOLIDATED_ARS", usdRate) ??
        0;
      fBal += tx.type === "income" ? val : -val;
    }

    const cats = Array.from(catMap.entries())
      .map(([name, total]) => ({ name, total }))
      .sort((a, b) => b.total - a.total);

    return {
      totalIncome: inc,
      totalExpense: exp,
      balance: inc - exp,
      savingsRate:
        inc > 0 ? Math.max(0, Math.min(100, ((inc - exp) / inc) * 100)) : 0,
      categoryTotals: cats,
      folioItems: visibleFolio,
      folioBalance: fBal,
    };
  }, [sampleTxs, currencyView, usdRate, furthestChapter]);

  const paidServicesCount = sampleServices.filter((s) => s.paid).length;
  const activeSpecimen =
    RECEIPT_SPECIMENS.find((s) => s.id === activeSpecimenId) ??
    RECEIPT_SPECIMENS[0];

  function handleQuickSampleAdd(item: (typeof QUICK_TEST_ACTIONS)[number]) {
    setSampleTxs((prev) => [
      {
        ...item.tx,
        id: `${item.id}-${Date.now()}`,
        chapter: 4,
      },
      ...prev,
    ]);
    setFurthestChapter((prev) => Math.max(prev, 4));
  }

  function handleCustomAdd(e: React.FormEvent) {
    e.preventDefault();
    const num = parseFloat(customAmount);
    if (!num || num <= 0) return;
    setSampleTxs((prev) => [
      {
        id: `custom-${Date.now()}`,
        date: "Hoy",
        description: customDesc.trim() || "Gasto de prueba",
        category: "Otros",
        account: "Efectivo",
        type: "expense",
        amount: num,
        currency: displayCurrency,
        chapter: 4,
      },
      ...prev,
    ]);
    setCustomDesc("");
    setCustomAmount("");
    setFurthestChapter((prev) => Math.max(prev, 4));
  }

  function handleToggleSampleService(id: string) {
    const target = sampleServices.find((s) => s.id === id);
    if (!target) return;
    const nextPaid = !target.paid;

    setSampleServices((prev) =>
      prev.map((s) => (s.id === id ? { ...s, paid: nextPaid } : s))
    );

    const txId = `srv-tx-${id}`;
    if (nextPaid) {
      setSampleTxs((prev) => {
        if (prev.some((t) => t.id === txId)) return prev;
        return [
          {
            id: txId,
            date: "Hoy",
            description: `${target.name} (servicio)`,
            category: "Servicios",
            account: "Débito",
            type: "expense",
            amount: target.amount,
            currency: target.currency,
            chapter: 3,
          },
          ...prev,
        ];
      });
    } else {
      setSampleTxs((prev) => prev.filter((t) => t.id !== txId));
    }
  }

  function handleResetSample() {
    setUsdRate(INITIAL_SAMPLE_RATE);
    setCurrencyView("CONSOLIDATED_ARS");
    setSampleTxs(INITIAL_SAMPLE_TXS);
    setSampleServices(INITIAL_SAMPLE_SERVICES);
    setCustomDesc("");
    setCustomAmount("");
  }

  // Coordenadas SVG de la curva de combustible (Cap. II)
  const fuelSvgPoints = useMemo(() => {
    const prices = FUEL_HISTORY_POINTS.map((p) => p.price);
    const min = Math.min(...prices) - 40;
    const max = Math.max(...prices) + 40;
    const w = 520;
    const h = 170;
    const padX = 24;
    const padY = 18;

    return FUEL_HISTORY_POINTS.map((pt, idx) => {
      const x =
        padX + (idx / (FUEL_HISTORY_POINTS.length - 1)) * (w - padX * 2);
      const y = h - padY - ((pt.price - min) / (max - min)) * (h - padY * 2);
      return { ...pt, x, y };
    });
  }, []);

  const fuelPathD = useMemo(() => {
    return fuelSvgPoints
      .map((pt, i) => `${i === 0 ? "M" : "L"} ${pt.x.toFixed(1)} ${pt.y.toFixed(1)}`)
      .join(" ");
  }, [fuelSvgPoints]);

  return (
    <div className="min-h-screen bg-[var(--bg-canvas)] text-[var(--ink)]">
      {/* ====================================================================
          CABECERA MOVIL / TABLET (< xl): compacta y editorial, sin clutter
          ==================================================================== */}
      <header className="xl:hidden sticky top-0 z-40 bg-[var(--bg-canvas)]/95 backdrop-blur-md border-b border-[var(--border-hairline)] px-3.5 sm:px-5 h-14 flex items-center justify-between gap-2">
        <a
          href="#portada"
          className="font-editorial text-lg sm:text-xl font-medium tracking-[-0.02em] text-[var(--ink)] shrink-0"
        >
          ControlaTuti
        </a>
        <div className="flex items-center gap-1.5 sm:gap-2 shrink-0">
          <ThemeToggle />
          <Link
            href="/login"
            className="ledger-btn-secondary px-2.5 sm:px-3 py-1.5 sm:py-2 rounded-lg text-xs whitespace-nowrap"
          >
            <span className="hidden sm:inline">Iniciar sesión</span>
            <span className="sm:hidden">Ingresar</span>
          </Link>
          <Link
            href="/login?mode=signup"
            className="ledger-btn-primary px-2.5 sm:px-3 py-1.5 sm:py-2 rounded-lg text-xs whitespace-nowrap"
          >
            <span className="hidden sm:inline">Crear mi cuenta</span>
            <span className="sm:hidden">Crear cuenta</span>
          </Link>
        </div>
      </header>

      <div className="xl:grid xl:grid-cols-[276px_minmax(0,1fr)]">
        {/* ====================================================================
            SIGNATURE MOVE: FOLIO EDITORIAL VIVO EN EL MARGEN (Desktop xl+)
            Reemplaza la barra fija SaaS; acumula el extracto al scrollear.
            ==================================================================== */}
        <aside
          aria-label="Folio editorial y extracto de ejemplo"
          className="hidden xl:flex xl:flex-col xl:sticky xl:top-0 xl:h-screen bg-[var(--bg-rail)] border-r border-[var(--border-hairline)] px-6 py-7 justify-between overflow-y-auto"
        >
          <div className="space-y-7">
            {/* Marca */}
            <div className="pb-5 border-b border-[var(--border-hairline)] flex items-baseline justify-between">
              <a
                href="#portada"
                className="font-editorial text-2xl font-medium tracking-[-0.02em] text-[var(--ink)]"
              >
                ControlaTuti
              </a>
              <span className="font-mono text-[11px] text-[var(--ink-muted)]">
                ARS · USD
              </span>
            </div>

            {/* Índice de capítulos */}
            <nav aria-label="Capítulos" className="space-y-1">
              {CHAPTERS.map((chap, idx) => {
                const isCurrent = activeChapter === idx;
                return (
                  <a
                    key={chap.id}
                    href={`#${chap.id}`}
                    className={`flex items-baseline gap-3 px-2.5 py-1.5 rounded-md text-xs transition-colors ${
                      isCurrent
                        ? "bg-[var(--bg-surface)] text-[var(--accent-text)] font-semibold border border-[var(--border-hairline)]"
                        : "text-[var(--ink-secondary)] hover:text-[var(--ink)] border border-transparent"
                    }`}
                  >
                    <span className="font-mono text-[11px] text-[var(--ink-muted)] w-5 shrink-0">
                      {chap.roman}
                    </span>
                    <span className="truncate">{chap.label}</span>
                  </a>
                );
              })}
            </nav>

            {/* Extracto vivo que se va llenando al leer y al probar en Cap. IV */}
            <div className="pt-5 border-t border-[var(--border-hairline)] space-y-3">
              <div className="flex items-baseline justify-between">
                <span className="text-xs font-semibold uppercase tracking-[0.05em] text-[var(--ink-muted)]">
                  Extracto de ejemplo
                </span>
                <span className="font-mono text-xs text-[var(--ink-muted)] tabular-nums">
                  $ {usdRate.toLocaleString("es-AR")}
                </span>
              </div>

              <ul className="space-y-1.5 text-xs">
                {folioItems.slice(0, 6).map((item) => {
                  const arsVal =
                    toDisplayAmount(
                      item.amount,
                      item.currency,
                      "CONSOLIDATED_ARS",
                      usdRate
                    ) ?? 0;
                  return (
                    <li
                      key={item.id}
                      className="flex items-baseline justify-between gap-2 text-[var(--ink-secondary)]"
                    >
                      <span className="truncate">{item.description}</span>
                      <span
                        className={`font-mono text-[11px] tabular-nums shrink-0 ${
                          item.type === "income"
                            ? "text-[var(--positive)]"
                            : "text-[var(--ink)]"
                        }`}
                      >
                        {item.type === "income" ? "+" : "-"}
                        {formatCurrency(arsVal, "ARS", true)}
                      </span>
                    </li>
                  );
                })}
              </ul>

              <div className="pt-2.5 border-t border-[var(--border-strong)] flex items-baseline justify-between">
                <span className="text-xs font-semibold text-[var(--ink)]">
                  Saldo ejemplo
                </span>
                <span
                  className={`font-mono text-xs font-semibold tabular-nums ${
                    folioBalance >= 0
                      ? "text-[var(--accent-text)]"
                      : "text-[var(--negative)]"
                  }`}
                >
                  {formatCurrency(folioBalance, "ARS", true)}
                </span>
              </div>
            </div>
          </div>

          {/* Apariencia + acción única en el pie del folio */}
          <div className="pt-5 border-t border-[var(--border-hairline)] space-y-3">
            <ThemeToggle variant="segmented" />
            <div className="space-y-2">
              <Link
                href="/login?mode=signup"
                className="ledger-btn-primary w-full py-2.5 px-4 rounded-lg text-xs text-center block"
              >
                Crear mi cuenta
              </Link>
              <Link
                href="/login"
                className="block text-center text-xs text-[var(--ink-secondary)] hover:text-[var(--ink)] py-1"
              >
                Ya tengo cuenta
              </Link>
            </div>
          </div>
        </aside>

        {/* ====================================================================
            CONTENIDO PRINCIPAL POR CAPITULOS
            ==================================================================== */}
        <main className="min-w-0">
          {/* Barra superior fija en escritorio (xl+): navegación rápida + acceso */}
          <header className="hidden xl:block sticky top-0 z-30 bg-[var(--bg-canvas)]/90 backdrop-blur-md border-b border-[var(--border-hairline)]">
            <div className="max-w-[1060px] mx-auto px-10 h-16 flex items-center justify-between gap-4">
              <nav
                aria-label="Accesos rápidos de portada"
                className="flex items-center gap-5 text-xs font-medium"
              >
                {CHAPTERS.slice(1).map((ch, i) => {
                  const isActive = activeChapter === i + 1;
                  return (
                    <a
                      key={ch.id}
                      href={`#${ch.id}`}
                      className={`transition-colors whitespace-nowrap ${
                        isActive
                          ? "text-[var(--accent-text)] font-semibold"
                          : "text-[var(--ink-secondary)] hover:text-[var(--ink)]"
                      }`}
                    >
                      {ch.label}
                    </a>
                  );
                })}
              </nav>

              <div className="flex items-center gap-2.5 shrink-0">
                <Link
                  href="/login"
                  className="ledger-btn-secondary px-4 py-2 rounded-lg text-xs whitespace-nowrap"
                >
                  Iniciar sesión
                </Link>
                <Link
                  href="/login?mode=signup"
                  className="ledger-btn-primary px-4 py-2 rounded-lg text-xs whitespace-nowrap"
                >
                  Crear mi cuenta
                </Link>
              </div>
            </div>
          </header>

          {/* ================================================================
              PORTADA: PROFUNDIDAD REAL EN 3 PLANOS DE PAPEL Y TIPOGRAFIA
              ================================================================ */}
          <section
            id="portada"
            ref={heroRef}
            className="relative overflow-hidden border-b border-[var(--border-hairline)] bg-[var(--bg-canvas)]"
          >
            <div className="max-w-[1060px] mx-auto px-5 sm:px-10 pt-10 pb-14 lg:pt-20 lg:pb-24 grid grid-cols-1 lg:grid-cols-12 gap-10 lg:gap-10 items-center">
              {/* Plano 2: Titular editorial + oferta en 3 segundos + acción */}
              <div className="lg:col-span-6 space-y-6 relative z-10">
                <h1 className="font-editorial text-4xl sm:text-5xl lg:text-[56px] font-medium leading-[1.04] tracking-[-0.03em] text-[var(--ink)]">
                  Un solo libro para tus pesos, dólares y gastos del mes.
                </h1>

                <p className="text-base sm:text-[17px] text-[var(--ink-secondary)] leading-relaxed max-w-[48ch]">
                  ControlaTuti reúne tus movimientos diarios, cargas de
                  combustible con rendimiento, cuotas de tarjeta y servicios
                  mensuales en una sola cuenta personal.
                </p>

                <div className="flex flex-wrap items-center gap-4 pt-1">
                  <Link
                    href="/login?mode=signup"
                    className="ledger-btn-primary px-5 py-3 rounded-lg text-sm"
                  >
                    Crear mi cuenta
                  </Link>
                  <a
                    href="#prueba"
                    className="ledger-link text-sm font-medium"
                  >
                    Probar el libro interactivo
                  </a>
                </div>
              </div>

              {/* Plano 3: Composición en 3 planos físicos que se separan al scrollear */}
              <div
                aria-label="Muestra en capas del libro mensual de ControlaTuti"
                className="lg:col-span-6 relative lg:min-h-[400px] flex flex-col gap-3 lg:block"
              >
                {/* Plano posterior: Hoja de balance del mes */}
                <div
                  ref={planeBackRef}
                  className="ledger-panel rounded-xl p-5 sm:p-6 lg:w-[88%] lg:ml-auto will-change-transform"
                >
                  <div className="flex items-baseline justify-between gap-2 pb-4 border-b border-[var(--border-hairline)]">
                    <div>
                      <span className="block text-xs font-semibold uppercase tracking-[0.05em] text-[var(--ink-muted)]">
                        Resumen de ejemplo · Octubre
                      </span>
                      <p className="font-editorial text-3xl font-medium text-[var(--ink)] tabular-nums mt-1">
                        {formatCurrency(balance, displayCurrency)}
                      </p>
                    </div>
                    <span className="font-mono text-xs text-[var(--accent-text)] bg-[var(--accent-soft)] border border-[var(--accent-border)] px-2 py-0.5 rounded-md tabular-nums whitespace-nowrap shrink-0">
                      Ahorro {Math.round(savingsRate)}%
                    </span>
                  </div>

                  <div className="grid grid-cols-3 gap-3 pt-4 text-xs">
                    <div>
                      <p className="text-[var(--ink-muted)]">Ingresos</p>
                      <p className="font-semibold text-[var(--positive)] tabular-nums mt-0.5">
                        {formatCurrency(totalIncome, displayCurrency, true)}
                      </p>
                    </div>
                    <div>
                      <p className="text-[var(--ink-muted)]">Gastos</p>
                      <p className="font-semibold text-[var(--ink)] tabular-nums mt-0.5">
                        {formatCurrency(totalExpense, displayCurrency, true)}
                      </p>
                    </div>
                    <div>
                      <p className="text-[var(--ink-muted)]">Dólar ref.</p>
                      <p className="font-mono font-medium text-[var(--ink)] tabular-nums mt-0.5">
                        $ {usdRate.toLocaleString("es-AR")}
                      </p>
                    </div>
                  </div>
                </div>

                {/* Plano medio: Boleta de combustible con desplazamiento propio */}
                <div
                  ref={planeMidRef}
                  className="ledger-panel rounded-xl p-4 sm:p-5 lg:w-[70%] lg:mt-4 lg:ml-2 will-change-transform"
                  style={{
                    boxShadow: "0 14px 32px -18px rgba(22, 24, 26, 0.16)",
                  }}
                >
                  <div className="flex items-center justify-between gap-3">
                    <div className="flex items-center gap-2.5">
                      <span className="w-8 h-8 rounded-lg bg-[var(--warning-soft)] text-[var(--warning)] border border-[var(--warning-border)] flex items-center justify-center shrink-0">
                        <Fuel className="w-4 h-4" />
                      </span>
                      <div>
                        <p className="text-sm font-semibold text-[var(--ink)]">
                          YPF Infinia · 42,5 L
                        </p>
                        <p className="text-xs text-[var(--ink-muted)] tabular-nums">
                          8,1 L/100 km · $ 1.320/L
                        </p>
                      </div>
                    </div>
                    <span className="text-sm font-semibold text-[var(--ink)] tabular-nums">
                      $ 56.100
                    </span>
                  </div>
                </div>

                {/* Plano delantero: Aviso de vencimiento anclado abajo a la derecha */}
                <div
                  ref={planeFrontRef}
                  className="ledger-panel-tinted rounded-xl p-4 lg:w-[62%] lg:ml-auto lg:-mt-3 relative z-10 will-change-transform"
                  style={{
                    boxShadow: "0 18px 36px -18px rgba(22, 24, 26, 0.18)",
                  }}
                >
                  <div className="flex items-center justify-between gap-3">
                    <div className="flex items-center gap-2.5 min-w-0">
                      <Clock className="w-4 h-4 text-[var(--warning)] shrink-0" />
                      <div className="min-w-0">
                        <p className="text-xs font-semibold text-[var(--ink)] truncate">
                          Luz (Edesur) · Vence día 15
                        </p>
                        <p className="text-xs text-[var(--ink-muted)]">
                          Al marcar pago se anota el gasto
                        </p>
                      </div>
                    </div>
                    <span className="font-mono text-xs font-semibold text-[var(--ink)] tabular-nums shrink-0">
                      $ 41.800
                    </span>
                  </div>
                </div>
              </div>
            </div>
          </section>

          {/* ================================================================
              CAPITULO I: PESOS, DOLARES Y CUOTAS (Sticky Split Editorial)
              ================================================================ */}
          <section
            id="libro"
            className="border-b border-[var(--border-hairline)] bg-[var(--bg-surface)]"
          >
            <div className="max-w-[1060px] mx-auto px-5 sm:px-10 py-16 lg:py-24 grid grid-cols-1 lg:grid-cols-12 gap-10 lg:gap-12 items-start">
              <div className="lg:col-span-5 lg:sticky lg:top-12 space-y-4">
                <p className="font-mono text-xs text-[var(--ink-muted)]">
                  Capítulo I
                </p>
                <h2 className="font-editorial text-3xl sm:text-4xl font-medium leading-[1.12] tracking-[-0.025em] text-[var(--ink)]">
                  Pesos, dólares y cuotas en el mismo renglón.
                </h2>
                <p className="text-sm sm:text-[15px] text-[var(--ink-secondary)] leading-relaxed max-w-[44ch]">
                  Cuando comprás en 6 cuotas con tarjeta o pagás una suscripción
                  en dólares, no hace falta abrir tres planillas distintas. Cada
                  cuota cae en el mes que corresponde y la vista consolidada usa
                  la cotización que vos elegís.
                </p>
              </div>

              <div className="lg:col-span-7 divide-y divide-[var(--border-hairline)] border-t border-b border-[var(--border-hairline)]">
                <article className="py-6 grid grid-cols-1 sm:grid-cols-12 gap-4 items-start">
                  <div className="sm:col-span-5 space-y-1">
                    <h3 className="text-sm font-semibold text-[var(--ink)]">
                      Cuotas repartidas mes a mes
                    </h3>
                    <p className="text-xs text-[var(--ink-secondary)] leading-relaxed">
                      Indicás el total o el valor de cada cuota y el sistema
                      proyecta automáticamente los meses siguientes.
                    </p>
                  </div>
                  <div className="sm:col-span-7 rounded-lg bg-[var(--bg-canvas)] border border-[var(--border-hairline)] p-4 space-y-2.5 text-xs">
                    <div className="flex items-center justify-between font-medium text-[var(--ink)]">
                      <span className="inline-flex items-center gap-1.5">
                        <CreditCard className="w-3.5 h-3.5 text-[var(--accent)]" />
                        Zapatillas urbanas · Visa Crédito
                      </span>
                      <span className="font-mono tabular-nums">$ 135.000</span>
                    </div>
                    <div className="grid grid-cols-3 gap-2 pt-2 border-t border-[var(--border-hairline)] tabular-nums">
                      <div>
                        <p className="text-[var(--ink-muted)]">Oct (1/3)</p>
                        <p className="font-semibold text-[var(--ink)]">$ 45.000</p>
                      </div>
                      <div>
                        <p className="text-[var(--ink-muted)]">Nov (2/3)</p>
                        <p className="font-semibold text-[var(--ink)]">$ 45.000</p>
                      </div>
                      <div>
                        <p className="text-[var(--ink-muted)]">Dic (3/3)</p>
                        <p className="font-semibold text-[var(--ink)]">$ 45.000</p>
                      </div>
                    </div>
                  </div>
                </article>

                <article className="py-6 grid grid-cols-1 sm:grid-cols-12 gap-4 items-start">
                  <div className="sm:col-span-5 space-y-1">
                    <h3 className="text-sm font-semibold text-[var(--ink)]">
                      Consolidación bimoneda real
                    </h3>
                    <p className="text-xs text-[var(--ink-secondary)] leading-relaxed">
                      Alterná en un clic entre Todo en ARS, solo pesos o solo
                      dólares sin perder el monto original de cada compra.
                    </p>
                  </div>
                  <div className="sm:col-span-7 rounded-lg bg-[var(--bg-canvas)] border border-[var(--border-hairline)] p-4 flex items-center justify-between gap-3 text-xs tabular-nums">
                    <div>
                      <p className="font-semibold text-[var(--ink)]">
                        Almacenamiento nube
                      </p>
                      <p className="text-[var(--ink-muted)] mt-0.5">
                        Original: US$ 20 · Ref. $ {usdRate.toLocaleString("es-AR")}
                      </p>
                    </div>
                    <div className="text-right">
                      <p className="font-semibold text-[var(--accent-text)]">
                        {formatCurrency(20 * usdRate, "ARS")}
                      </p>
                      <p className="text-xs text-[var(--ink-muted)]">
                        consolidado
                      </p>
                    </div>
                  </div>
                </article>

                <article className="py-6 grid grid-cols-1 sm:grid-cols-12 gap-4 items-start">
                  <div className="sm:col-span-5 space-y-1">
                    <h3 className="text-sm font-semibold text-[var(--ink)]">
                      Topes por rubro con aviso
                    </h3>
                    <p className="text-xs text-[var(--ink-secondary)] leading-relaxed">
                      Fijá un límite fijo o solo para un mes especial y elegí al
                      qué porcentaje querés que aparezca la alerta.
                    </p>
                  </div>
                  <div className="sm:col-span-7 rounded-lg bg-[var(--bg-canvas)] border border-[var(--border-hairline)] p-4 space-y-2 text-xs">
                    <div className="flex items-baseline justify-between tabular-nums">
                      <span className="font-semibold text-[var(--ink)]">
                        Supermercado (ejemplo)
                      </span>
                      <span className="text-[var(--ink-secondary)]">
                        $ 84.300 de $ 120.000 (70%)
                      </span>
                    </div>
                    <LedgerProgressBar percent={70} tone="accent" />
                  </div>
                </article>
              </div>
            </div>
          </section>

          {/* ================================================================
              CAPITULO II: COMBUSTIBLE Y ODOMETRO (Corte duro + SVG scroll draw)
              ================================================================ */}
          <section
            id="combustible"
            ref={fuelSectionRef}
            className="border-b border-[var(--border-hairline)] bg-[var(--bg-rail)]"
          >
            <div className="max-w-[1060px] mx-auto px-5 sm:px-10 py-16 lg:py-24 space-y-10">
              <div className="max-w-[62ch] space-y-3">
                <p className="font-mono text-xs text-[var(--ink-muted)]">
                  Capítulo II
                </p>
                <h2 className="font-editorial text-3xl sm:text-4xl font-medium leading-[1.12] tracking-[-0.025em] text-[var(--ink)]">
                  Cada carga de combustible calcula cuánto te cuesta el kilómetro.
                </h2>
                <p className="text-sm sm:text-[15px] text-[var(--ink-secondary)] leading-relaxed">
                  Al anotar litros y odómetro (o escanear el ticket de la
                  estación), ControlaTuti traza la evolución del precio por
                  litro y calcula el rendimiento real entre tanque y tanque.
                </p>
              </div>

              <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-stretch">
                {/* Curva SVG con trazo dibujado por el scroll */}
                <div className="lg:col-span-7 ledger-panel rounded-xl p-6 flex flex-col justify-between gap-4">
                  <div className="flex items-baseline justify-between gap-3">
                    <div>
                      <h3 className="text-sm font-semibold text-[var(--ink)]">
                        Precio por litro (ejemplo 6 meses)
                      </h3>
                      <p className="text-xs text-[var(--ink-muted)]">
                        Nafta premium · valores ilustrativos en ARS
                      </p>
                    </div>
                    <span className="font-mono text-xs font-medium text-[var(--accent-text)] tabular-nums">
                      $ 1.120 → $ 1.320
                    </span>
                  </div>

                  <div className="w-full overflow-hidden">
                    <svg
                      viewBox="0 0 520 196"
                      className="w-full h-auto block"
                      role="img"
                      aria-label="Curva ilustrativa de precio por litro de mayo a octubre"
                    >
                      {/* Líneas guía horizontales */}
                      {[35, 90, 145].map((y) => (
                        <line
                          key={y}
                          x1="20"
                          y1={y}
                          x2="500"
                          y2={y}
                          stroke="var(--border-hairline)"
                          strokeDasharray="3 4"
                        />
                      ))}

                      {/* Trazo conducido por scroll */}
                      <path
                        ref={fuelPathRef}
                        d={fuelPathD}
                        fill="none"
                        stroke="var(--accent)"
                        strokeWidth="2.5"
                        strokeLinecap="round"
                        strokeLinejoin="round"
                      />

                      {/* Puntos y etiquetas */}
                      {fuelSvgPoints.map((pt) => (
                        <g key={pt.label}>
                          <circle
                            cx={pt.x}
                            cy={pt.y}
                            r="4"
                            fill="var(--bg-surface)"
                            stroke="var(--accent)"
                            strokeWidth="2"
                          />
                          <text
                            x={pt.x}
                            y="188"
                            textAnchor="middle"
                            fontSize="11"
                            fill="var(--ink-muted)"
                          >
                            {pt.label}
                          </text>
                        </g>
                      ))}
                    </svg>
                  </div>
                </div>

                {/* Tabla de lectura técnica del vehículo */}
                <div className="lg:col-span-5 ledger-panel rounded-xl overflow-hidden flex flex-col justify-between">
                  <div className="p-6 border-b border-[var(--border-hairline)]">
                    <p className="text-xs text-[var(--ink-muted)]">
                      Última carga del ejemplo
                    </p>
                    <p className="font-editorial text-3xl font-medium text-[var(--ink)] tabular-nums mt-1">
                      8,1 L / 100 km
                    </p>
                    <p className="text-xs text-[var(--ink-secondary)] mt-1 tabular-nums">
                      Equivale a 12,3 km por litro · 524 km recorridos
                    </p>
                  </div>

                  <dl className="divide-y divide-[var(--border-hairline)] text-xs flex-1">
                    <div className="px-6 py-3.5 flex items-center justify-between">
                      <dt className="text-[var(--ink-muted)]">Estación</dt>
                      <dd className="font-medium text-[var(--ink)]">
                        YPF · Infinia
                      </dd>
                    </div>
                    <div className="px-6 py-3.5 flex items-center justify-between">
                      <dt className="text-[var(--ink-muted)]">Volumen cargado</dt>
                      <dd className="font-semibold text-[var(--ink)] tabular-nums">
                        42,5 litros
                      </dd>
                    </div>
                    <div className="px-6 py-3.5 flex items-center justify-between">
                      <dt className="text-[var(--ink-muted)]">Costo por kilómetro</dt>
                      <dd className="font-semibold text-[var(--accent-text)] tabular-nums">
                        $ 107 / km
                      </dd>
                    </div>
                  </dl>
                </div>
              </div>
            </div>
          </section>

          {/* ================================================================
              CAPITULO III: SERVICIOS DEL MES (Pausa calma antes del Pico)
              ================================================================ */}
          <section
            id="servicios"
            className="border-b border-[var(--border-hairline)] bg-[var(--bg-canvas)]"
          >
            <div className="max-w-[1060px] mx-auto px-5 sm:px-10 py-14 lg:py-20 grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
              <div className="lg:col-span-5 space-y-3">
                <p className="font-mono text-xs text-[var(--ink-muted)]">
                  Capítulo III
                </p>
                <h2 className="font-editorial text-3xl font-medium leading-[1.15] tracking-[-0.025em] text-[var(--ink)]">
                  Servicios recurrentes sin olvidarte un vencimiento.
                </h2>
                <p className="text-sm text-[var(--ink-secondary)] leading-relaxed">
                  Cargás Luz, Agua, Internet o Expensas una sola vez. Probá
                  marcar uno como pagado acá mismo: automáticamente se descuenta
                  del saldo de ejemplo.
                </p>
              </div>

              <div className="lg:col-span-7 ledger-panel rounded-xl overflow-hidden">
                <div className="px-5 py-3.5 bg-[var(--bg-subtle)] border-b border-[var(--border-hairline)] flex items-center justify-between text-xs">
                  <span className="font-semibold text-[var(--ink)]">
                    Checklist de ejemplo ({paidServicesCount}/{sampleServices.length} pagos)
                  </span>
                  <span className="text-[var(--ink-muted)]">
                    Tocá para alternar
                  </span>
                </div>

                <div className="divide-y divide-[var(--border-hairline)]">
                  {sampleServices.map((srv) => (
                    <div
                      key={srv.id}
                      className="px-5 py-3.5 flex items-center justify-between gap-3"
                    >
                      <div className="min-w-0">
                        <p
                          className={`text-sm font-medium ${
                            srv.paid
                              ? "line-through text-[var(--ink-muted)]"
                              : "text-[var(--ink)]"
                          }`}
                        >
                          {srv.name}
                        </p>
                        <p className="text-xs text-[var(--ink-muted)]">
                          {srv.dueLabel}
                        </p>
                      </div>

                      <div className="flex items-center gap-3 shrink-0">
                        <span className="text-sm font-semibold text-[var(--ink)] tabular-nums">
                          {formatCurrency(srv.amount, srv.currency)}
                        </span>
                        <button
                          type="button"
                          onClick={() => handleToggleSampleService(srv.id)}
                          aria-pressed={srv.paid}
                          className={`px-3 py-1.5 rounded-lg text-xs font-semibold border transition-colors inline-flex items-center gap-1.5 cursor-pointer ${
                            srv.paid
                              ? "bg-[var(--positive-soft)] text-[var(--positive)] border-[var(--positive-border)]"
                              : "bg-[var(--bg-surface)] text-[var(--ink)] border-[var(--border-strong)] hover:bg-[var(--bg-subtle)]"
                          }`}
                        >
                          <Check className="w-3.5 h-3.5" />
                          {srv.paid ? "Pagado" : "Marcar pago"}
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          </section>

          {/* ================================================================
              CAPITULO IV (EL PICO): LIBRO INTERACTIVO EN VIVO
              Mayor espacio visual, lógica real, datos claramente etiquetados.
              ================================================================ */}
          <section
            id="prueba"
            className="border-b border-[var(--border-hairline)] bg-[var(--bg-surface)]"
          >
            <div className="max-w-[1060px] mx-auto px-5 sm:px-10 py-20 lg:py-28 space-y-8">
              <div className="flex flex-col md:flex-row md:items-end justify-between gap-4">
                <div className="max-w-[58ch] space-y-3">
                  <p className="font-mono text-xs text-[var(--accent-text)] font-medium">
                    Capítulo IV · Escenario de ejemplo interactivo
                  </p>
                  <h2 className="font-editorial text-3xl sm:text-5xl font-medium leading-[1.08] tracking-[-0.028em] text-[var(--ink)]">
                    Probá cómo responde el libro antes de crear tu cuenta.
                  </h2>
                  <p className="text-sm sm:text-[15px] text-[var(--ink-secondary)] leading-relaxed">
                    Mové la cotización del dólar, alterná monedas o sumá un
                    gasto de prueba. Todos los totales y rubros se recalculan en
                    el acto con las mismas reglas de la aplicación real.
                  </p>
                </div>

                <button
                  type="button"
                  onClick={handleResetSample}
                  className="ledger-btn-secondary inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg text-xs cursor-pointer self-start md:self-auto"
                >
                  <RotateCcw className="w-3.5 h-3.5" />
                  Reiniciar ejemplo
                </button>
              </div>

              {/* Superficie operable del Pico */}
              <div className="rounded-xl border border-[var(--border-strong)] bg-[var(--bg-canvas)] overflow-hidden">
                {/* Barra de controles reales: moneda + dólar editable */}
                <div className="px-5 sm:px-6 py-4 bg-[var(--bg-rail)] border-b border-[var(--border-hairline)] flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                  <div
                    role="group"
                    aria-label="Cambiar moneda del ejemplo"
                    className="inline-flex rounded-lg bg-[var(--bg-canvas)] border border-[var(--border-hairline)] p-0.5 text-xs font-medium self-start"
                  >
                    {(
                      [
                        { id: "CONSOLIDATED_ARS", label: "Todo ARS" },
                        { id: "ARS", label: "Solo ARS" },
                        { id: "USD", label: "Solo USD" },
                      ] as const
                    ).map((opt) => (
                      <button
                        key={opt.id}
                        type="button"
                        onClick={() =>
                          startTransition(() => setCurrencyView(opt.id))
                        }
                        aria-pressed={currencyView === opt.id}
                        className={`px-3 py-1.5 rounded-md transition-colors cursor-pointer ${
                          currencyView === opt.id
                            ? "bg-[var(--bg-surface)] text-[var(--ink)] font-semibold border border-[var(--border-hairline)]"
                            : "text-[var(--ink-secondary)] hover:text-[var(--ink)] border border-transparent"
                        }`}
                      >
                        {opt.label}
                      </button>
                    ))}
                  </div>

                  {/* Control real de dólar USD -> ARS */}
                  <div className="flex flex-wrap items-center gap-3 text-xs">
                    <label
                      htmlFor="sample-usd-rate"
                      className="font-medium text-[var(--ink-secondary)]"
                    >
                      Dólar de referencia:
                    </label>
                    <input
                      id="sample-usd-rate"
                      type="range"
                      min={1050}
                      max={1600}
                      step={10}
                      value={usdRate}
                      onChange={(e) => setUsdRate(Number(e.target.value))}
                      className="w-32 accent-[var(--accent)] cursor-pointer"
                    />
                    <span className="font-mono font-semibold text-[var(--ink)] bg-[var(--bg-surface)] border border-[var(--border-hairline)] px-2.5 py-1 rounded-md tabular-nums">
                      $ {usdRate.toLocaleString("es-AR")}
                    </span>
                  </div>
                </div>

                {/* Banda de balance en vivo */}
                <div className="grid grid-cols-2 lg:grid-cols-4 divide-y lg:divide-y-0 divide-x divide-[var(--border-hairline)] bg-[var(--bg-surface)] border-b border-[var(--border-hairline)]">
                  <div className="p-5">
                    <p className="text-xs text-[var(--ink-muted)]">
                      Balance neto
                    </p>
                    <p
                      className={`font-editorial text-2xl sm:text-3xl font-medium tabular-nums mt-1 ${
                        balance >= 0
                          ? "text-[var(--ink)]"
                          : "text-[var(--negative)]"
                      }`}
                    >
                      {formatCurrency(balance, displayCurrency)}
                    </p>
                  </div>
                  <div className="p-5">
                    <p className="text-xs text-[var(--ink-muted)]">Ingresos</p>
                    <p className="text-xl font-semibold text-[var(--positive)] tabular-nums mt-1">
                      {formatCurrency(totalIncome, displayCurrency, true)}
                    </p>
                  </div>
                  <div className="p-5">
                    <p className="text-xs text-[var(--ink-muted)]">Gastos</p>
                    <p className="text-xl font-semibold text-[var(--ink)] tabular-nums mt-1">
                      {formatCurrency(totalExpense, displayCurrency, true)}
                    </p>
                  </div>
                  <div className="p-5">
                    <p className="text-xs text-[var(--ink-muted)]">
                      Tasa de ahorro
                    </p>
                    <p className="text-xl font-semibold text-[var(--accent-text)] tabular-nums mt-1">
                      {Math.round(savingsRate)}%
                    </p>
                  </div>
                </div>

                {/* Acciones rápidas + formulario libre */}
                <div className="p-5 sm:p-6 space-y-5 border-b border-[var(--border-hairline)]">
                  {/* Botones para cargar movimientos de prueba en un clic */}
                  <div className="space-y-2.5">
                    <p className="text-xs font-semibold text-[var(--ink-secondary)]">
                      Sumá un movimiento de prueba:
                    </p>
                    <div className="flex flex-wrap gap-2">
                      {QUICK_TEST_ACTIONS.map((act) => (
                        <button
                          key={act.id}
                          type="button"
                          onClick={() => handleQuickSampleAdd(act)}
                          className="ledger-btn-secondary px-3 py-1.5 rounded-lg text-xs cursor-pointer"
                        >
                          {act.label}
                        </button>
                      ))}
                    </div>
                  </div>

                  {/* Formulario rápido para probar un monto propio */}
                  <form
                    onSubmit={handleCustomAdd}
                    className="grid grid-cols-1 sm:grid-cols-12 gap-2.5"
                  >
                    <input
                      type="text"
                      aria-label="Descripción del gasto de prueba"
                      value={customDesc}
                      onChange={(e) => setCustomDesc(e.target.value)}
                      placeholder="Ej. Farmacia, café o peaje"
                      className="ledger-input sm:col-span-6 px-3.5 py-2 rounded-lg text-sm"
                    />
                    <input
                      type="number"
                      min="1"
                      step="0.01"
                      aria-label="Monto del gasto de prueba"
                      value={customAmount}
                      onChange={(e) => setCustomAmount(e.target.value)}
                      placeholder={`Monto en ${displayCurrency}`}
                      className="ledger-input sm:col-span-3 px-3.5 py-2 rounded-lg text-sm tabular-nums"
                    />
                    <button
                      type="submit"
                      className="ledger-btn-primary sm:col-span-3 px-4 py-2 rounded-lg text-xs sm:text-sm inline-flex items-center justify-center gap-1.5 cursor-pointer"
                    >
                      <Plus className="w-4 h-4" />
                      Anotar gasto
                    </button>
                  </form>
                </div>

                {/* Dos columnas planas divididas por hairline (sin tarjetas anidadas) */}
                <div className="grid grid-cols-1 lg:grid-cols-12 divide-y lg:divide-y-0 lg:divide-x divide-[var(--border-hairline)] bg-[var(--bg-surface)]">
                  <div className="lg:col-span-7">
                    <div className="px-5 py-3 bg-[var(--bg-subtle)] border-b border-[var(--border-hairline)] flex items-center justify-between text-xs">
                      <span className="font-semibold text-[var(--ink)]">
                        Movimientos del mes ({sampleTxs.length})
                      </span>
                      <span className="text-[var(--ink-muted)]">
                        Datos de ejemplo
                      </span>
                    </div>
                    <div className="divide-y divide-[var(--border-hairline)] max-h-72 overflow-y-auto">
                      {sampleTxs.map((tx) => {
                        const shown = toDisplayAmount(
                          tx.amount,
                          tx.currency,
                          currencyView,
                          usdRate
                        );
                        if (shown === null) return null;
                        return (
                          <div
                            key={tx.id}
                            className="px-5 py-3 flex items-center justify-between gap-3 text-xs sm:text-sm"
                          >
                            <div className="min-w-0">
                              <div className="flex flex-wrap items-center gap-1.5">
                                <span className="font-medium text-[var(--ink)] truncate">
                                  {tx.description}
                                </span>
                                {tx.meta && (
                                  <span className="px-1.5 py-0.5 rounded bg-[var(--bg-rail)] text-[var(--ink-secondary)] text-xs font-medium">
                                    {tx.meta}
                                  </span>
                                )}
                              </div>
                              <p className="text-xs text-[var(--ink-muted)]">
                                {tx.category} · {tx.date} · {tx.account}
                              </p>
                            </div>
                            <span
                              className={`font-semibold tabular-nums shrink-0 ${
                                tx.type === "income"
                                  ? "text-[var(--positive)]"
                                  : "text-[var(--ink)]"
                              }`}
                            >
                              {tx.type === "income" ? "+" : "-"}
                              {formatCurrency(shown, displayCurrency)}
                            </span>
                          </div>
                        );
                      })}
                    </div>
                  </div>

                  <div className="lg:col-span-5 p-5 sm:p-6 space-y-4">
                    <div>
                      <h3 className="text-sm font-semibold text-[var(--ink)]">
                        Distribución por rubro
                      </h3>
                      <p className="text-xs text-[var(--ink-muted)] mt-0.5 tabular-nums">
                        Total gastos:{" "}
                        {formatCurrency(totalExpense, displayCurrency)}
                      </p>
                    </div>

                    <div className="space-y-3">
                      {categoryTotals.slice(0, 6).map((cat) => {
                        const pct =
                          totalExpense > 0
                            ? (cat.total / totalExpense) * 100
                            : 0;
                        return (
                          <div key={cat.name} className="space-y-1.5">
                            <div className="flex items-center justify-between text-xs">
                              <span className="font-medium text-[var(--ink)]">
                                {cat.name}
                              </span>
                              <span className="tabular-nums text-[var(--ink-secondary)]">
                                {formatCurrency(
                                  cat.total,
                                  displayCurrency,
                                  true
                                )}{" "}
                                ({pct.toFixed(0)}%)
                              </span>
                            </div>
                            <LedgerProgressBar percent={Math.max(4, pct)} />
                          </div>
                        );
                      })}
                    </div>
                  </div>
                </div>
              </div>
            </div>
          </section>

          {/* ================================================================
              CAPITULO V: LECTURA DE COMPROBANTES (Espécimen anotado)
              ================================================================ */}
          <section
            id="comprobantes"
            className="border-b border-[var(--border-hairline)] bg-[var(--bg-canvas)]"
          >
            <div className="max-w-[1060px] mx-auto px-5 sm:px-10 py-16 lg:py-24 space-y-8">
              <div className="flex flex-col md:flex-row md:items-end justify-between gap-4">
                <div className="max-w-[56ch] space-y-3">
                  <p className="font-mono text-xs text-[var(--ink-muted)]">
                    Capítulo V
                  </p>
                  <h2 className="font-editorial text-3xl sm:text-4xl font-medium leading-[1.12] tracking-[-0.025em] text-[var(--ink)]">
                    De la foto del ticket al asiento listo para confirmar.
                  </h2>
                  <p className="text-sm sm:text-[15px] text-[var(--ink-secondary)] leading-relaxed">
                    Podés sacar una foto, subir un PDF o pegar una captura con
                    Ctrl+V. Elegí una muestra para ver qué campos se completan
                    solos antes de guardar.
                  </p>
                </div>

                <div
                  role="tablist"
                  aria-label="Muestras de comprobante"
                  className="inline-flex rounded-lg bg-[var(--bg-rail)] border border-[var(--border-hairline)] p-0.5 text-xs font-medium self-start"
                >
                  {RECEIPT_SPECIMENS.map((spec) => (
                    <button
                      key={spec.id}
                      type="button"
                      role="tab"
                      aria-selected={activeSpecimenId === spec.id}
                      onClick={() =>
                        startTransition(() => setActiveSpecimenId(spec.id))
                      }
                      className={`px-3 py-1.5 rounded-md transition-colors cursor-pointer ${
                        activeSpecimenId === spec.id
                          ? "bg-[var(--bg-surface)] text-[var(--ink)] font-semibold border border-[var(--border-hairline)]"
                          : "text-[var(--ink-secondary)] hover:text-[var(--ink)] border border-transparent"
                      }`}
                    >
                      {spec.label}
                    </button>
                  ))}
                </div>
              </div>

              <ViewTransition
                key={activeSpecimenId}
                name="landing-specimen"
                enter="vt-crossfade"
                exit="vt-crossfade"
                share="vt-crossfade"
                update="vt-crossfade"
              >
                <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-stretch crossfade-enter">
                {/* Espécimen de recibo original */}
                <div className="lg:col-span-6 ledger-panel rounded-xl p-6 flex flex-col justify-between gap-4">
                  <div className="flex items-center justify-between text-xs border-b border-[var(--border-hairline)] pb-3">
                    <span className="font-semibold text-[var(--ink)] inline-flex items-center gap-1.5">
                      <ScanLine className="w-4 h-4 text-[var(--accent)]" />
                      Documento original (muestra)
                    </span>
                    <span className="font-mono text-[11px] text-[var(--ink-muted)]">
                      Foto / PDF / Ctrl+V
                    </span>
                  </div>
                  <pre className="font-mono text-xs leading-6 text-[var(--ink)] bg-[var(--bg-subtle)] border border-[var(--border-hairline)] rounded-lg p-4 overflow-x-auto">
                    {activeSpecimen.lines.join("\n")}
                  </pre>
                </div>

                {/* Campos estructurados extraídos */}
                <div className="lg:col-span-6 ledger-panel rounded-xl overflow-hidden flex flex-col justify-between">
                  <div className="px-6 py-4 bg-[var(--bg-subtle)] border-b border-[var(--border-hairline)] text-xs font-semibold text-[var(--ink)]">
                    Asiento detectado para confirmar o editar
                  </div>
                  <dl className="divide-y divide-[var(--border-hairline)] text-sm flex-1">
                    <div className="px-6 py-3.5 flex items-baseline justify-between gap-3">
                      <dt className="text-xs text-[var(--ink-muted)]">
                        Comercio
                      </dt>
                      <dd className="font-semibold text-[var(--ink)] text-right">
                        {activeSpecimen.extracted.merchant}
                      </dd>
                    </div>
                    <div className="px-6 py-3.5 flex items-baseline justify-between gap-3">
                      <dt className="text-xs text-[var(--ink-muted)]">Fecha</dt>
                      <dd className="text-[var(--ink)] text-right">
                        {activeSpecimen.extracted.date}
                      </dd>
                    </div>
                    <div className="px-6 py-3.5 flex items-baseline justify-between gap-3">
                      <dt className="text-xs text-[var(--ink-muted)]">Monto</dt>
                      <dd className="font-semibold text-[var(--accent-text)] tabular-nums text-right">
                        {activeSpecimen.extracted.amount}
                      </dd>
                    </div>
                    <div className="px-6 py-3.5 flex items-baseline justify-between gap-3">
                      <dt className="text-xs text-[var(--ink-muted)]">
                        Categoría
                      </dt>
                      <dd className="text-[var(--ink)] text-right">
                        {activeSpecimen.extracted.category}
                      </dd>
                    </div>
                    <div className="px-6 py-3.5 flex items-baseline justify-between gap-3">
                      <dt className="text-xs text-[var(--ink-muted)]">
                        Detalle
                      </dt>
                      <dd className="text-xs text-[var(--ink-secondary)] text-right">
                        {activeSpecimen.extracted.detail}
                      </dd>
                    </div>
                  </dl>
                </div>
              </div>
              </ViewTransition>
            </div>
          </section>

          {/* ================================================================
              CAPITULO VI: PLANES (GRATIS vs PRO $5.500/MES · 7 DIAS GRATIS)
              ================================================================ */}
          <section
            id="planes"
            className="border-b border-[var(--border-hairline)] bg-[var(--bg-canvas)]"
          >
            <div className="max-w-[1060px] mx-auto px-5 sm:px-10 py-16 lg:py-24 space-y-10">
              <div className="max-w-[58ch] space-y-3">
                <p className="font-mono text-xs text-[var(--ink-muted)]">
                  Capítulo VI · Precios claros en pesos
                </p>
                <h2 className="font-editorial text-3xl sm:text-4xl font-medium leading-[1.12] tracking-[-0.025em] text-[var(--ink)]">
                  Empezá gratis y probá el plan completo por 7 días.
                </h2>
                <p className="text-sm sm:text-[15px] text-[var(--ink-secondary)] leading-relaxed">
                  Sin cargos sorpresa en dólares. Si decidís sumar IA ilimitada
                  y modo familia para tu casa, pagás en pesos por Mercado Pago y
                  cancelás en un clic cuando quieras.
                </p>
              </div>

              <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 items-stretch">
                {/* Plan Gratis */}
                <div className="ledger-panel rounded-xl p-6 sm:p-8 flex flex-col justify-between space-y-6">
                  <div className="space-y-4">
                    <div className="flex items-center justify-between">
                      <span className="font-mono text-xs uppercase tracking-[0.08em] text-[var(--ink-muted)]">
                        Plan Gratis
                      </span>
                      <span className="text-xs text-[var(--ink-muted)]">
                        Sin tarjeta
                      </span>
                    </div>
                    <div className="flex items-baseline gap-1.5 pb-4 border-b border-[var(--border-hairline)]">
                      <span className="font-editorial text-4xl font-medium tabular-nums text-[var(--ink)]">
                        $ 0
                      </span>
                      <span className="text-xs text-[var(--ink-muted)]">
                        / para siempre
                      </span>
                    </div>
                    <ul className="space-y-2.5 text-sm text-[var(--ink-secondary)]">
                      {[
                        "Movimientos ilimitados en ARS, USD y cuotas",
                        "Hasta 3 cuentas y 3 presupuestos activos",
                        "Combustible con L/100 km y servicios personales",
                        "Lista de compras personal por comercio",
                        "5 escaneos de tickets / chat IA por mes",
                      ].map((item) => (
                        <li key={item} className="flex items-start gap-2.5">
                          <Check className="w-4 h-4 text-[var(--ink-muted)] shrink-0 mt-0.5" />
                          <span>{item}</span>
                        </li>
                      ))}
                    </ul>
                  </div>

                  <Link
                    href="/login?mode=signup"
                    className="ledger-btn-secondary inline-flex items-center justify-center h-10 px-5 rounded-lg text-sm"
                  >
                    Crear cuenta gratis
                  </Link>
                </div>

                {/* Plan Pro */}
                <div className="ledger-panel rounded-xl p-6 sm:p-8 border-[var(--accent)] flex flex-col justify-between space-y-6">
                  <div className="space-y-4">
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-mono text-xs uppercase tracking-[0.08em] text-[var(--accent-text)] font-semibold">
                        ControlaTuti Pro
                      </span>
                      <span className="px-2.5 py-0.5 rounded-md text-xs font-semibold bg-[var(--accent-soft)] text-[var(--accent-text)] border border-[var(--accent-border)]">
                        7 días gratis
                      </span>
                    </div>
                    <div className="flex items-baseline gap-2 pb-4 border-b border-[var(--border-hairline)]">
                      <span className="font-editorial text-4xl font-medium tabular-nums text-[var(--ink)]">
                        $ 5.500
                      </span>
                      <span className="text-xs text-[var(--ink-muted)]">
                        ARS / mes · Mercado Pago
                      </span>
                    </div>
                    <ul className="space-y-2.5 text-sm text-[var(--ink)]">
                      {[
                        "Cuentas, tarjetas y presupuestos ilimitados",
                        "Escaneo de tickets y chat IA sin límite diario",
                        "Familias / Casa compartida en tiempo real (paga 1 por hogar)",
                        "Servicios compartidos del hogar y alertas por correo",
                        "Cancelás en 1 clic sin permanencia",
                      ].map((item) => (
                        <li key={item} className="flex items-start gap-2.5">
                          <Check className="w-4 h-4 text-[var(--accent)] shrink-0 mt-0.5" />
                          <span>{item}</span>
                        </li>
                      ))}
                    </ul>
                  </div>

                  <Link
                    href="/login?mode=signup"
                    className="ledger-btn-primary inline-flex items-center justify-center h-10 px-5 rounded-lg text-sm"
                  >
                    Empezar 7 días gratis
                  </Link>
                </div>
              </div>
            </div>
          </section>

          {/* ================================================================
              CIERRE COLOFON EDITORIAL (Corte firme sobre verde pino)
              ================================================================ */}
          <footer className="bg-[var(--footer-bg)] text-[#F5F6F4]">
            <div className="max-w-[1060px] mx-auto px-5 sm:px-10 py-16 lg:py-24 grid grid-cols-1 lg:grid-cols-12 gap-8 items-end">
              <div className="lg:col-span-8 space-y-4">
                <p className="font-mono text-xs text-[#C7DDD4]">
                  ControlaTuti · Cuenta personal ARS y USD
                </p>
                <h2 className="font-editorial text-3xl sm:text-5xl font-medium leading-[1.08] tracking-[-0.025em] text-[#FAF9F6]">
                  Empezá tu mes con las cuentas claras desde hoy.
                </h2>
                <p className="text-sm sm:text-base text-[#DCEAE4] max-w-[50ch] leading-relaxed">
                  Al abrir tu cuenta se cargan automáticamente las categorías
                  habituales para que anotes tu primer movimiento en menos de un
                  minuto.
                </p>
              </div>

              <div className="lg:col-span-4 flex flex-col sm:flex-row lg:flex-col items-start lg:items-end gap-3">
                <Link
                  href="/login?mode=signup"
                  className="ledger-btn-inverse inline-flex items-center justify-center px-6 py-3 rounded-lg text-sm"
                >
                  Crear mi cuenta
                </Link>
                <Link
                  href="/login"
                  className="text-sm text-[#DCEAE4] hover:text-white underline underline-offset-4 decoration-[#89B7A5]"
                >
                  Ya tengo cuenta, ingresar
                </Link>
                <div className="flex items-center gap-4 pt-2 text-xs text-[#C7DDD4]">
                  <Link href="/terminos" className="hover:text-white underline-offset-4 hover:underline">
                    Términos
                  </Link>
                  <Link href="/privacidad" className="hover:text-white underline-offset-4 hover:underline">
                    Privacidad
                  </Link>
                </div>
              </div>
            </div>
          </footer>
        </main>
      </div>
    </div>
  );
}
