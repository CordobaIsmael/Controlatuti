"use client";

import { Suspense, useState } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import {
  AlertCircle,
  Check,
  CheckCircle2,
  Crown,
  ExternalLink,
  Loader2,
  ShieldCheck,
  Sparkles,
} from "lucide-react";
import { useFinance } from "@/context/FinanceContext";
import { formatCurrency } from "@/lib/format";
import {
  PLAN_LIMITS,
  PRO_MONTHLY_PRICE_ARS,
  PRO_TRIAL_DAYS,
} from "@/lib/plans";

const FREE_FEATURES = [
  "Movimientos ilimitados en pesos, dólares y cuotas",
  `Hasta ${PLAN_LIMITS.free.maxAccounts} cuentas / billeteras y ${PLAN_LIMITS.free.maxBudgets} presupuestos`,
  "Control de combustible (L/100 km) y servicios personales",
  "Lista de compras personal por comercio",
  `${PLAN_LIMITS.free.maxAiRequestsPerMonth} escaneos de tickets o consultas IA por mes`,
];

const PRO_FEATURES = [
  "Cuentas, tarjetas y presupuestos ilimitados",
  `Escaneo de tickets y chat IA ilimitado (hasta ${PLAN_LIMITS.pro.maxAiRequestsPerMonth}/mes uso justo)`,
  "Familias / Casa compartida: pagás 1 sola cuenta e invitás a tu casa",
  "Lista de compras compartida en tiempo real por WhatsApp",
  "Servicios compartidos del hogar y alertas por correo (próximamente)",
  "Cancelás en 1 clic cuando quieras, sin permanencia",
];

export default function PlanPage() {
  return (
    <Suspense fallback={<div className="min-h-[320px]" />}>
      <PlanPageContent />
    </Suspense>
  );
}

function PlanPageContent() {
  const searchParams = useSearchParams();
  const {
    accounts,
    budgets,
    families,
    subscription,
    planState,
    aiUsageThisMonth,
    startProTrial,
    refreshAll,
  } = useFinance();

  const [busy, setBusy] = useState(false);
  const [cancelBusy, setCancelBusy] = useState(false);
  const [confirmCancel, setConfirmCancel] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(
    searchParams.get("checkout") === "return"
      ? "Volviste desde Mercado Pago. Si completaste la suscripción, en segundos se activa tu plan Pro (podés tocar Actualizar datos arriba)."
      : null
  );

  const activeAccountsCount = accounts.filter((a) => !a.is_archived).length;
  const aiPct = Math.min(
    100,
    Math.round((aiUsageThisMonth / planState.aiMonthlyLimit) * 100)
  );

  async function handleStartPro() {
    setError(null);
    setNotice(null);
    setBusy(true);
    try {
      const res = await fetch("/api/billing/checkout", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
      });
      const data = (await res.json().catch(() => ({}))) as {
        mode?: string;
        init_point?: string;
        canStartLocalTrial?: boolean;
        message?: string;
        error?: string;
      };

      if (!res.ok) {
        setError(data.error || "No pudimos iniciar el proceso de suscripción.");
        return;
      }

      if (data.mode === "mercadopago" && data.init_point) {
        window.location.href = data.init_point;
        return;
      }

      if (data.mode === "already_pro") {
        setNotice(data.message || "Tu cuenta ya tiene ControlaTuti Pro activo.");
        await refreshAll();
        return;
      }

      // Si Mercado Pago todavía no está configurado en el servidor, activamos los 7 días de prueba gratis
      if (data.mode === "mp_not_configured") {
        if (data.canStartLocalTrial) {
          await startProTrial();
          setNotice(
            `¡Listo! Activamos tus ${PRO_TRIAL_DAYS} días gratis de ControlaTuti Pro sin tarjeta.`
          );
        } else {
          setNotice(
            "El cobro automático con Mercado Pago se habilitará muy pronto. Ya usaste tu período de prueba en esta cuenta."
          );
        }
      }
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : "Ocurrió un error al activar ControlaTuti Pro."
      );
    } finally {
      setBusy(false);
    }
  }

  async function handleCancelSubscription() {
    setError(null);
    setNotice(null);
    setCancelBusy(true);
    try {
      const res = await fetch("/api/billing/cancel", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
      });
      const data = (await res.json().catch(() => ({}))) as {
        canceled?: boolean;
        message?: string;
        error?: string;
      };
      if (!res.ok) {
        setError(data.error || "No pudimos cancelar la suscripción.");
        return;
      }
      setConfirmCancel(false);
      setNotice(
        data.message || "Suscripción cancelada. No se realizarán nuevos cobros."
      );
      await refreshAll();
    } catch {
      setError("Ocurrió un error inesperado al cancelar.");
    } finally {
      setCancelBusy(false);
    }
  }

  return (
    <div className="space-y-6">
      {notice && (
        <div className="rounded-xl bg-[var(--positive-soft)] border border-[var(--positive-border)] px-4 py-3 text-xs sm:text-sm font-medium text-[var(--positive)] flex items-start gap-2.5">
          <CheckCircle2 className="w-4 h-4 shrink-0 mt-0.5" />
          <span>{notice}</span>
        </div>
      )}

      {error && (
        <div
          role="alert"
          className="rounded-xl bg-[var(--negative-soft)] border border-[var(--negative-border)] px-4 py-3 text-xs sm:text-sm font-medium text-[var(--negative)] flex items-start gap-2.5"
        >
          <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
          <span>{error}</span>
        </div>
      )}

      {/* ============================================================
          ESTADO ACTUAL + CONSUMO DEL MES
          ============================================================ */}
      <section className="ledger-panel rounded-xl overflow-hidden">
        <div className="grid grid-cols-1 lg:grid-cols-12 divide-y lg:divide-y-0 lg:divide-x divide-[var(--border-hairline)]">
          <div className="lg:col-span-5 p-6 flex flex-col justify-between gap-4">
            <div className="space-y-2">
              <p className="text-xs font-semibold uppercase tracking-[0.06em] text-[var(--ink-muted)]">
                Tu plan actual
              </p>
              <div className="flex flex-wrap items-center gap-2.5">
                <h2 className="font-editorial text-3xl font-medium tracking-[-0.02em] text-[var(--ink)]">
                  {planState.isPro ? "ControlaTuti Pro" : "Plan Gratis"}
                </h2>
                <span
                  className={`px-2 py-0.5 rounded-md text-xs font-semibold border ${
                    planState.isPro
                      ? "bg-[var(--accent-soft)] text-[var(--accent-text)] border-[var(--accent-border)]"
                      : "bg-[var(--bg-rail)] text-[var(--ink-secondary)] border-[var(--border-hairline)]"
                  }`}
                >
                  {planState.statusLabel}
                </span>
              </div>
              <p className="text-xs text-[var(--ink-secondary)] leading-relaxed">
                {planState.isLifetime
                  ? "Tenés acceso fundador sin vencimiento a todas las funciones actuales y futuras."
                  : planState.isPaidActive
                  ? `Suscripción activa por ${formatCurrency(
                      planState.monthlyPriceArs,
                      "ARS"
                    )}/mes con Mercado Pago.`
                  : planState.isTrialing
                  ? `Te quedan ${planState.trialDaysLeft} ${
                      planState.trialDaysLeft === 1 ? "día" : "días"
                    } de prueba completa sin cargo.`
                  : `Probá ControlaTuti Pro gratis por ${PRO_TRIAL_DAYS} días y después ${formatCurrency(
                      PRO_MONTHLY_PRICE_ARS,
                      "ARS"
                    )}/mes en pesos argentinos.`}
              </p>
            </div>

            {!planState.isPro && (
              <div>
                <button
                  type="button"
                  disabled={busy}
                  onClick={handleStartPro}
                  className="ledger-btn-primary inline-flex items-center gap-2 h-10 px-4 rounded-lg text-xs sm:text-sm cursor-pointer disabled:opacity-50"
                >
                  {busy ? (
                    <Loader2 className="w-4 h-4 animate-spin" />
                  ) : (
                    <Crown className="w-4 h-4" />
                  )}
                  <span>
                    {planState.hasUsedTrial
                      ? `Activar Pro (${formatCurrency(
                          PRO_MONTHLY_PRICE_ARS,
                          "ARS"
                        )}/mes)`
                      : `Probar ${PRO_TRIAL_DAYS} días gratis`}
                  </span>
                </button>
              </div>
            )}
          </div>

          <div className="lg:col-span-7 grid grid-cols-1 sm:grid-cols-3 divide-y sm:divide-y-0 sm:divide-x divide-[var(--border-hairline)] bg-[var(--bg-subtle)]">
            <div className="p-5 space-y-2">
              <div className="flex items-center justify-between text-xs">
                <span className="font-semibold text-[var(--ink)]">
                  Tickets / Chat IA
                </span>
                <span className="font-mono tabular-nums text-[var(--ink-secondary)]">
                  {aiUsageThisMonth}/{planState.aiMonthlyLimit}
                </span>
              </div>
              <div className="h-1.5 rounded-full bg-[var(--border-hairline)] overflow-hidden">
                <div
                  className="h-full rounded-full bg-[var(--accent)] transition-all"
                  style={{ width: `${Math.max(4, aiPct)}%` }}
                />
              </div>
              <p className="text-[11px] text-[var(--ink-muted)]">
                Consumo del mes actual
              </p>
            </div>

            <div className="p-5 space-y-1.5">
              <p className="text-xs font-semibold text-[var(--ink)]">
                Cuentas activas
              </p>
              <p className="font-editorial text-2xl font-medium text-[var(--ink)] tabular-nums">
                {activeAccountsCount}
                <span className="text-xs font-sans text-[var(--ink-muted)] ml-1">
                  /{" "}
                  {Number.isFinite(planState.maxAccounts)
                    ? planState.maxAccounts
                    : "∞"}
                </span>
              </p>
              <p className="text-[11px] text-[var(--ink-muted)]">
                Presupuestos: {budgets.length}
                {Number.isFinite(planState.maxBudgets)
                  ? ` / ${planState.maxBudgets}`
                  : ""}
              </p>
            </div>

            <div className="p-5 space-y-1.5">
              <p className="text-xs font-semibold text-[var(--ink)]">
                Familias / Casa
              </p>
              <p className="font-editorial text-2xl font-medium text-[var(--ink)] tabular-nums">
                {families.length}
              </p>
              <p className="text-[11px] text-[var(--ink-muted)]">
                Listas compartidas en vivo
              </p>
            </div>
          </div>
        </div>
      </section>

      {/* ============================================================
          COMPARATIVA DE PLANES: GRATIS vs PRO ($5.500/mes)
          ============================================================ */}
      <section className="grid grid-cols-1 lg:grid-cols-2 gap-6 items-stretch">
        {/* Plan Gratis */}
        <div className="ledger-panel rounded-xl p-6 flex flex-col justify-between space-y-6">
          <div className="space-y-4">
            <div className="flex items-start justify-between gap-3">
              <div>
                <p className="text-xs font-mono uppercase tracking-[0.08em] text-[var(--ink-muted)]">
                  Para empezar
                </p>
                <h3 className="font-editorial text-2xl font-medium text-[var(--ink)] mt-0.5">
                  Plan Gratis
                </h3>
              </div>
              {!planState.isPro && (
                <span className="px-2 py-0.5 rounded-md text-[11px] font-semibold bg-[var(--bg-rail)] border border-[var(--border-hairline)] text-[var(--ink-secondary)]">
                  Plan actual
                </span>
              )}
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
              {FREE_FEATURES.map((feat) => (
                <li key={feat} className="flex items-start gap-2.5">
                  <Check className="w-4 h-4 text-[var(--ink-muted)] shrink-0 mt-0.5" />
                  <span>{feat}</span>
                </li>
              ))}
            </ul>
          </div>

          <p className="text-xs text-[var(--ink-muted)] pt-4 border-t border-[var(--border-hairline)]">
            Tus datos siguen siendo tuyos siempre, incluso si decidís volver al
            plan gratis.
          </p>
        </div>

        {/* Plan Pro */}
        <div className="ledger-panel rounded-xl p-6 border-[var(--accent)] flex flex-col justify-between space-y-6">
          <div className="space-y-4">
            <div className="flex items-start justify-between gap-3">
              <div>
                <p className="text-xs font-mono uppercase tracking-[0.08em] text-[var(--accent-text)] font-semibold">
                  Plan Full · Argentina
                </p>
                <h3 className="font-editorial text-2xl font-medium text-[var(--ink)] mt-0.5">
                  ControlaTuti Pro
                </h3>
              </div>
              <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-md text-[11px] font-semibold bg-[var(--accent-soft)] text-[var(--accent-text)] border border-[var(--accent-border)]">
                <Sparkles className="w-3 h-3" />
                {PRO_TRIAL_DAYS} días gratis
              </span>
            </div>

            <div className="flex items-baseline gap-2 pb-4 border-b border-[var(--border-hairline)]">
              <span className="font-editorial text-4xl font-medium tabular-nums text-[var(--ink)]">
                {formatCurrency(PRO_MONTHLY_PRICE_ARS, "ARS")}
              </span>
              <span className="text-xs text-[var(--ink-muted)]">
                ARS / mes · vía Mercado Pago
              </span>
            </div>

            <ul className="space-y-2.5 text-sm text-[var(--ink)]">
              {PRO_FEATURES.map((feat) => (
                <li key={feat} className="flex items-start gap-2.5">
                  <Check className="w-4 h-4 text-[var(--accent)] shrink-0 mt-0.5" />
                  <span>{feat}</span>
                </li>
              ))}
            </ul>
          </div>

          <div className="space-y-3 pt-4 border-t border-[var(--border-hairline)]">
            {planState.isLifetime ? (
              <div className="rounded-lg bg-[var(--accent-soft)] border border-[var(--accent-border)] px-4 py-2.5 text-xs font-medium text-[var(--accent-text)] flex items-center gap-2">
                <Crown className="w-4 h-4 shrink-0" />
                <span>Tenés acceso Pro fundador activo sin costo.</span>
              </div>
            ) : planState.isPaidActive ? (
              <div className="flex flex-wrap items-center justify-between gap-3">
                <span className="text-xs font-medium text-[var(--positive)] inline-flex items-center gap-1.5">
                  <ShieldCheck className="w-4 h-4" />
                  Suscripción activa
                </span>
                {!confirmCancel ? (
                  <button
                    type="button"
                    onClick={() => setConfirmCancel(true)}
                    className="text-xs font-medium text-[var(--negative)] hover:underline cursor-pointer"
                  >
                    Cancelar suscripción (Botón de baja)
                  </button>
                ) : (
                  <div className="w-full rounded-lg bg-[var(--negative-soft)] border border-[var(--negative-border)] p-3 space-y-2">
                    <p className="text-xs text-[var(--negative)] font-medium">
                      ¿Confirmás cancelar la renovación automática en Mercado
                      Pago?
                    </p>
                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        disabled={cancelBusy}
                        onClick={handleCancelSubscription}
                        className="px-3 py-1.5 rounded-md bg-[var(--negative)] text-white text-xs font-semibold cursor-pointer disabled:opacity-50"
                      >
                        {cancelBusy ? "Cancelando..." : "Sí, cancelar ahora"}
                      </button>
                      <button
                        type="button"
                        onClick={() => setConfirmCancel(false)}
                        className="px-3 py-1.5 rounded-md bg-[var(--bg-surface)] border border-[var(--border-hairline)] text-xs text-[var(--ink)] cursor-pointer"
                      >
                        Mantener Pro
                      </button>
                    </div>
                  </div>
                )}
              </div>
            ) : (
              <button
                type="button"
                disabled={busy}
                onClick={handleStartPro}
                className="ledger-btn-primary w-full h-11 px-4 rounded-lg text-sm inline-flex items-center justify-center gap-2 cursor-pointer disabled:opacity-50"
              >
                {busy ? (
                  <Loader2 className="w-4 h-4 animate-spin" />
                ) : (
                  <ExternalLink className="w-4 h-4" />
                )}
                <span>
                  {planState.isTrialing
                    ? `Continuar con Pro (${formatCurrency(
                        PRO_MONTHLY_PRICE_ARS,
                        "ARS"
                      )}/mes)`
                    : planState.hasUsedTrial
                    ? `Suscribirme por ${formatCurrency(
                        PRO_MONTHLY_PRICE_ARS,
                        "ARS"
                      )}/mes`
                    : `Empezar ${PRO_TRIAL_DAYS} días gratis`}
                </span>
              </button>
            )}

            <p className="text-[11px] text-[var(--ink-muted)] flex flex-wrap items-center justify-between gap-2">
              <span>
                {subscription?.mp_preapproval_id
                  ? "Cobro administrado por Mercado Pago."
                  : "Cancelás en 1 clic desde esta misma pantalla."}
              </span>
              <span className="inline-flex items-center gap-3">
                <Link href="/terminos" className="hover:underline">
                  Términos
                </Link>
                <Link href="/privacidad" className="hover:underline">
                  Privacidad
                </Link>
              </span>
            </p>
          </div>
        </div>
      </section>
    </div>
  );
}
