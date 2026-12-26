"use client";

import { startTransition, useMemo, useState, ViewTransition } from "react";
import {
  CalendarClock,
  Check,
  CheckCircle2,
  Clock,
  Loader2,
  Plus,
  RotateCcw,
  Trash2,
  X,
} from "lucide-react";
import { useFinance } from "@/context/FinanceContext";
import {
  formatCurrency,
  formatDateShort,
  formatMonthLabel,
  toDisplayAmount,
} from "@/lib/format";
import { LedgerProgressBar } from "@/components/EditorialCharts";
import type { Currency, ServicePayment } from "@/types/database";

export default function ServiciosPage() {
  const {
    todayISO,
    selectedMonth,
    currencyView,
    settings,
    accounts,
    categories,
    recurringServices,
    servicePayments,
    createRecurringService,
    deleteRecurringService,
    markServicePaid,
    unmarkServicePaid,
  } = useFinance();

  const rate = settings?.usd_to_ars_rate ?? 1200;
  const displayCurrency: Currency = currencyView === "USD" ? "USD" : "ARS";

  const [showAddModal, setShowAddModal] = useState(false);
  const [srvName, setSrvName] = useState("");
  const [srvAmount, setSrvAmount] = useState("");
  const [srvCurrency, setSrvCurrency] = useState<Currency>("ARS");
  const [srvDueDay, setSrvDueDay] = useState("10");
  const [srvAccountId, setSrvAccountId] = useState("");
  const [srvNotes, setSrvNotes] = useState("");
  const [savingSrv, setSavingSrv] = useState(false);

  const [payingItem, setPayingItem] = useState<ServicePayment | null>(null);
  const [payAmount, setPayAmount] = useState("");
  const [payCurrency, setPayCurrency] = useState<Currency>("ARS");
  const [payAccountId, setPayAccountId] = useState("");
  const [payDate, setPayDate] = useState(todayISO);
  const [submittingPay, setSubmittingPay] = useState(false);

  const activeAccounts = useMemo(
    () => accounts.filter((a) => !a.is_archived),
    [accounts]
  );

  const monthPayments = useMemo(
    () =>
      servicePayments
        .filter((p) => p.month_year === selectedMonth && p.service != null)
        .sort((a, b) => a.due_date.localeCompare(b.due_date)),
    [servicePayments, selectedMonth]
  );

  const pendingPayments = useMemo(
    () => monthPayments.filter((p) => p.status === "pending"),
    [monthPayments]
  );

  const paidPayments = useMemo(
    () => monthPayments.filter((p) => p.status === "paid"),
    [monthPayments]
  );

  const { totalPending, totalPaid } = useMemo(() => {
    let pend = 0;
    let paid = 0;
    for (const p of monthPayments) {
      const val = toDisplayAmount(p.amount, p.currency, currencyView, rate) ?? 0;
      if (p.status === "paid") paid += val;
      else pend += val;
    }
    return { totalPending: pend, totalPaid: paid };
  }, [monthPayments, currencyView, rate]);

  const completionPct =
    monthPayments.length > 0
      ? Math.round((paidPayments.length / monthPayments.length) * 100)
      : 0;

  function openPayModal(payment: ServicePayment) {
    startTransition(() => {
      setPayingItem(payment);
      setPayAmount(String(payment.amount || ""));
      setPayCurrency(payment.currency);
      setPayAccountId(
        payment.service?.account_id ?? activeAccounts[0]?.id ?? ""
      );
      setPayDate(todayISO);
    });
  }

  async function handleCreateService(e: React.FormEvent) {
    e.preventDefault();
    if (!srvName.trim()) return;
    setSavingSrv(true);
    try {
      const servicesCat = categories.find(
        (c) => c.slug === "servicios" && c.type === "expense"
      );
      await createRecurringService({
        name: srvName.trim(),
        category_id: servicesCat?.id ?? null,
        account_id: srvAccountId || activeAccounts[0]?.id || null,
        default_amount: parseFloat(srvAmount) || 0,
        currency: srvCurrency,
        due_day: Math.min(31, Math.max(1, parseInt(srvDueDay, 10) || 10)),
        notes: srvNotes.trim() || null,
      });
      setSrvName("");
      setSrvAmount("");
      setSrvDueDay("10");
      setSrvNotes("");
      setShowAddModal(false);
    } finally {
      setSavingSrv(false);
    }
  }

  async function handleConfirmPay(e: React.FormEvent) {
    e.preventDefault();
    if (!payingItem) return;
    const amt = parseFloat(payAmount);
    if (!amt || amt <= 0) return;

    setSubmittingPay(true);
    try {
      await markServicePaid({
        paymentId: payingItem.id,
        amount: amt,
        currency: payCurrency,
        account_id: payAccountId || null,
        paidDate: payDate,
      });
      setPayingItem(null);
    } finally {
      setSubmittingPay(false);
    }
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <p className="text-sm text-[var(--ink-secondary)]">
          Checklist mensual de {formatMonthLabel(selectedMonth)}. Al marcar
          pagado se registra el gasto en movimientos.
        </p>

        <button
          type="button"
          onClick={() => {
            startTransition(() => {
              setSrvAccountId(activeAccounts[0]?.id ?? "");
              setShowAddModal(true);
            });
          }}
          className="ledger-btn-primary inline-flex items-center justify-center gap-1.5 px-3.5 py-2 rounded-lg text-xs sm:text-sm cursor-pointer shrink-0"
        >
          <Plus className="w-4 h-4" />
          Nuevo servicio
        </button>
      </div>

      {/* Estado mensual unificado */}
      <section className="ledger-panel rounded-xl overflow-hidden grid grid-cols-1 lg:grid-cols-12 divide-y lg:divide-y-0 lg:divide-x divide-[var(--border-hairline)]">
        <div className="lg:col-span-6 p-6 space-y-3">
          <div className="flex items-baseline justify-between gap-2">
            <p className="text-xs font-semibold uppercase tracking-[0.06em] text-[var(--ink-muted)]">
              Pendiente en {formatMonthLabel(selectedMonth, true)}
            </p>
            <span className="text-xs font-semibold text-[var(--ink-secondary)] tabular-nums">
              {completionPct}% pagado
            </span>
          </div>
          <p className="font-editorial text-4xl font-medium tracking-[-0.025em] text-[var(--ink)] tabular-nums">
            {formatCurrency(totalPending, displayCurrency)}
          </p>
          <LedgerProgressBar
            percent={completionPct}
            tone={pendingPayments.length === 0 ? "positive" : "accent"}
          />
          <p className="text-xs text-[var(--ink-muted)] tabular-nums">
            Pagado en el mes: {formatCurrency(totalPaid, displayCurrency)}
          </p>
        </div>

        <div className="lg:col-span-6 grid grid-cols-3 divide-x divide-[var(--border-hairline)] bg-[var(--bg-subtle)]">
          <div className="p-5 flex flex-col justify-center">
            <p className="text-2xl font-semibold text-[var(--ink)] tabular-nums">
              {pendingPayments.length}
            </p>
            <p className="text-xs text-[var(--ink-muted)] mt-1">pendientes</p>
          </div>
          <div className="p-5 flex flex-col justify-center">
            <p className="text-2xl font-semibold text-[var(--positive)] tabular-nums">
              {paidPayments.length}
            </p>
            <p className="text-xs text-[var(--ink-muted)] mt-1">pagados</p>
          </div>
          <div className="p-5 flex flex-col justify-center">
            <p className="text-2xl font-semibold text-[var(--ink)] tabular-nums">
              {recurringServices.length}
            </p>
            <p className="text-xs text-[var(--ink-muted)] mt-1">recurrentes</p>
          </div>
        </div>
      </section>

      {/* Pendientes */}
      <section className="ledger-panel rounded-xl overflow-hidden">
        <div className="px-5 py-4 border-b border-[var(--border-hairline)] flex items-center justify-between">
          <h2 className="text-[15px] font-semibold text-[var(--ink)] flex items-center gap-2">
            <Clock className="w-4 h-4 text-[var(--warning)]" />
            Pendientes de pago ({pendingPayments.length})
          </h2>
        </div>

        {pendingPayments.length === 0 ? (
          <div className="p-10 text-center">
            {monthPayments.length === 0 ? (
              <>
                <p className="text-sm font-semibold text-[var(--ink)]">
                  Todavía no agregaste servicios recurrentes
                </p>
                <p className="text-xs text-[var(--ink-muted)] mt-1 max-w-md mx-auto">
                  Cargá Luz, Agua, Internet, Alquiler o suscripciones una sola
                  vez para seguir su vencimiento todos los meses.
                </p>
                <button
                  type="button"
                  onClick={() => {
                    setSrvAccountId(activeAccounts[0]?.id ?? "");
                    setShowAddModal(true);
                  }}
                  className="ledger-btn-primary mt-4 inline-flex items-center gap-1.5 px-4 py-2 rounded-lg text-xs cursor-pointer"
                >
                  <Plus className="w-4 h-4" />
                  Agregar primer servicio
                </button>
              </>
            ) : (
              <div className="flex flex-col items-center">
                <CheckCircle2 className="w-8 h-8 text-[var(--positive)] mb-2" />
                <p className="text-sm font-medium text-[var(--ink)]">
                  Todos los servicios de {formatMonthLabel(selectedMonth)} están
                  al día.
                </p>
              </div>
            )}
          </div>
        ) : (
          <div className="divide-y divide-[var(--border-hairline)]">
            {pendingPayments.map((p) => {
              const isOverdue = p.due_date < todayISO;
              return (
                <div
                  key={p.id}
                  className="px-5 py-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                >
                  <div className="flex items-center gap-3 min-w-0">
                    <span
                      className={`w-9 h-9 rounded-lg flex items-center justify-center shrink-0 border ${
                        isOverdue
                          ? "bg-[var(--negative-soft)] text-[var(--negative)] border-[var(--negative-border)]"
                          : "bg-[var(--bg-canvas)] text-[var(--ink-secondary)] border-[var(--border-hairline)]"
                      }`}
                    >
                      <CalendarClock className="w-4 h-4" />
                    </span>
                    <div className="min-w-0">
                      <div className="flex items-center gap-2">
                        <p className="text-sm font-semibold text-[var(--ink)] truncate">
                          {p.service?.name}
                        </p>
                        {isOverdue && (
                          <span className="px-1.5 py-0.5 rounded-md bg-[var(--negative-soft)] text-[var(--negative)] border border-[var(--negative-border)] text-[11px] font-semibold">
                            Vencido
                          </span>
                        )}
                      </div>
                      <p className="text-xs text-[var(--ink-muted)] mt-0.5">
                        Vence el{" "}
                        <strong className="font-semibold text-[var(--ink)]">
                          {formatDateShort(p.due_date)}
                        </strong>
                        {p.service?.notes ? ` · ${p.service.notes}` : ""}
                      </p>
                    </div>
                  </div>

                  <div className="flex items-center justify-between sm:justify-end gap-3">
                    <span className="text-sm font-semibold text-[var(--ink)] tabular-nums">
                      {p.amount > 0
                        ? formatCurrency(p.amount, p.currency)
                        : "Variable"}
                    </span>
                    <button
                      type="button"
                      onClick={() => openPayModal(p)}
                      className="ledger-btn-primary px-3.5 py-2 rounded-lg text-xs inline-flex items-center gap-1.5 cursor-pointer"
                    >
                      <Check className="w-3.5 h-3.5" />
                      Marcar pagado
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </section>

      {/* Pagados */}
      {paidPayments.length > 0 && (
        <section className="ledger-panel rounded-xl overflow-hidden">
          <div className="px-5 py-4 border-b border-[var(--border-hairline)]">
            <h2 className="text-[15px] font-semibold text-[var(--ink)] flex items-center gap-2">
              <CheckCircle2 className="w-4 h-4 text-[var(--positive)]" />
              Pagados ({paidPayments.length})
            </h2>
          </div>
          <div className="divide-y divide-[var(--border-hairline)]">
            {paidPayments.map((p) => (
              <div
                key={p.id}
                className="px-5 py-3.5 flex items-center justify-between gap-3"
              >
                <div className="flex items-center gap-3 min-w-0">
                  <span className="w-8 h-8 rounded-lg bg-[var(--positive-soft)] text-[var(--positive)] border border-[var(--positive-border)] flex items-center justify-center shrink-0">
                    <Check className="w-4 h-4" />
                  </span>
                  <div className="min-w-0">
                    <p className="text-sm font-medium text-[var(--ink-secondary)] line-through truncate">
                      {p.service?.name}
                    </p>
                    <p className="text-xs text-[var(--ink-muted)]">
                      Vto. {formatDateShort(p.due_date)} · Registrado en
                      movimientos
                    </p>
                  </div>
                </div>

                <div className="flex items-center gap-3 shrink-0">
                  <span className="text-sm font-semibold text-[var(--positive)] tabular-nums">
                    {formatCurrency(p.amount, p.currency)}
                  </span>
                  <button
                    type="button"
                    onClick={() => unmarkServicePaid(p.id)}
                    title="Desmarcar pago"
                    aria-label={`Desmarcar pago de ${p.service?.name}`}
                    className="p-2 rounded-lg text-[var(--ink-muted)] hover:text-[var(--negative)] hover:bg-[var(--negative-soft)] transition-colors cursor-pointer"
                  >
                    <RotateCcw className="w-4 h-4" />
                  </button>
                </div>
              </div>
            ))}
          </div>
        </section>
      )}

      {/* Plantillas recurrentes */}
      {recurringServices.length > 0 && (
        <section className="ledger-panel rounded-xl overflow-hidden">
          <div className="px-5 py-4 border-b border-[var(--border-hairline)]">
            <h2 className="text-sm font-semibold text-[var(--ink)]">
              Plantillas recurrentes ({recurringServices.length})
            </h2>
            <p className="text-xs text-[var(--ink-muted)]">
              Se generan automáticamente al iniciar cada mes.
            </p>
          </div>
          <div className="divide-y divide-[var(--border-hairline)]">
            {recurringServices.map((s) => (
              <div
                key={s.id}
                className="px-5 py-3 flex items-center justify-between gap-3"
              >
                <div className="min-w-0">
                  <p className="text-sm font-medium text-[var(--ink)] truncate">
                    {s.name}
                  </p>
                  <p className="text-xs text-[var(--ink-muted)] tabular-nums">
                    Vence día {s.due_day} · Estimado{" "}
                    {formatCurrency(s.default_amount, s.currency)}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => deleteRecurringService(s.id)}
                  title="Eliminar servicio recurrente"
                  aria-label={`Eliminar ${s.name}`}
                  className="p-2 rounded-lg text-[var(--ink-muted)] hover:text-[var(--negative)] hover:bg-[var(--negative-soft)] transition-colors cursor-pointer"
                >
                  <Trash2 className="w-4 h-4" />
                </button>
              </div>
            ))}
          </div>
        </section>
      )}

      {/* Modal: Nuevo servicio */}
      {showAddModal && (
        <ViewTransition
          name="service-modal"
          enter="vt-modal"
          exit="vt-modal"
          share="vt-modal"
          update="vt-modal"
        >
          <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-[var(--backdrop)] p-0 sm:p-4 modal-crossfade-enter">
          <div className="ledger-modal w-full sm:max-w-md rounded-t-xl sm:rounded-xl overflow-hidden">
            <div className="px-6 py-4 border-b border-[var(--border-hairline)] flex items-center justify-between">
              <h3 className="text-base font-semibold text-[var(--ink)]">
                Nuevo servicio mensual
              </h3>
              <button
                type="button"
                aria-label="Cerrar"
                onClick={() => startTransition(() => setShowAddModal(false))}
                className="p-1.5 rounded-lg text-[var(--ink-muted)] hover:text-[var(--ink)] hover:bg-[var(--bg-hover)] cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            <form onSubmit={handleCreateService} className="p-6 space-y-4">
              <div>
                <label className="block text-xs font-semibold text-[var(--ink-secondary)] mb-1.5">
                  Nombre del servicio
                </label>
                <input
                  type="text"
                  required
                  value={srvName}
                  onChange={(e) => setSrvName(e.target.value)}
                  placeholder="Ej. Luz (Edesur), Internet, Agua, Alquiler"
                  className="ledger-input w-full px-3.5 py-2.5 rounded-lg text-sm"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-[var(--ink-secondary)] mb-1.5">
                    Monto estimado
                  </label>
                  <input
                    type="number"
                    step="0.01"
                    min="0"
                    value={srvAmount}
                    onChange={(e) => setSrvAmount(e.target.value)}
                    placeholder="Ej. 35000"
                    className="ledger-input w-full px-3.5 py-2.5 rounded-lg text-sm tabular-nums"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-[var(--ink-secondary)] mb-1.5">
                    Moneda
                  </label>
                  <select
                    value={srvCurrency}
                    onChange={(e) => setSrvCurrency(e.target.value as Currency)}
                    className="ledger-input w-full px-3.5 py-2.5 rounded-lg text-sm"
                  >
                    <option value="ARS">ARS ($)</option>
                    <option value="USD">USD (US$)</option>
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-[var(--ink-secondary)] mb-1.5">
                    Día de vencimiento (1 a 31)
                  </label>
                  <input
                    type="number"
                    min={1}
                    max={31}
                    required
                    value={srvDueDay}
                    onChange={(e) => setSrvDueDay(e.target.value)}
                    className="ledger-input w-full px-3.5 py-2.5 rounded-lg text-sm tabular-nums"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-[var(--ink-secondary)] mb-1.5">
                    Cuenta habitual
                  </label>
                  <select
                    value={srvAccountId}
                    onChange={(e) => setSrvAccountId(e.target.value)}
                    className="ledger-input w-full px-3.5 py-2.5 rounded-lg text-sm"
                  >
                    {activeAccounts.map((a) => (
                      <option key={a.id} value={a.id}>
                        {a.name}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-[var(--ink-secondary)] mb-1.5">
                  Nota (opcional)
                </label>
                <input
                  type="text"
                  value={srvNotes}
                  onChange={(e) => setSrvNotes(e.target.value)}
                  placeholder="Ej. Débito automático, nro. cliente"
                  className="ledger-input w-full px-3.5 py-2.5 rounded-lg text-sm"
                />
              </div>

              <div className="flex justify-end gap-2 pt-2 border-t border-[var(--border-hairline)]">
                <button
                  type="button"
                  onClick={() => startTransition(() => setShowAddModal(false))}
                  className="ledger-btn-ghost px-4 py-2 rounded-lg text-xs sm:text-sm cursor-pointer"
                >
                  Cancelar
                </button>
                <button
                  type="submit"
                  disabled={savingSrv}
                  className="ledger-btn-primary px-4 py-2 rounded-lg text-xs sm:text-sm flex items-center gap-2 cursor-pointer"
                >
                  {savingSrv && <Loader2 className="w-4 h-4 animate-spin" />}
                  Guardar servicio
                </button>
              </div>
            </form>
          </div>
        </div>
        </ViewTransition>
      )}

      {/* Modal: Confirmar pago */}
      {payingItem && (
        <ViewTransition
          name="pay-modal"
          enter="vt-modal"
          exit="vt-modal"
          share="vt-modal"
          update="vt-modal"
        >
          <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-[var(--backdrop)] p-0 sm:p-4 modal-crossfade-enter">
          <div className="ledger-modal w-full sm:max-w-md rounded-t-xl sm:rounded-xl overflow-hidden">
            <div className="px-6 py-4 border-b border-[var(--border-hairline)] flex items-center justify-between">
              <h3 className="text-base font-semibold text-[var(--ink)]">
                Pagar {payingItem.service?.name}
              </h3>
              <button
                type="button"
                aria-label="Cerrar"
                onClick={() => startTransition(() => setPayingItem(null))}
                className="p-1.5 rounded-lg text-[var(--ink-muted)] hover:text-[var(--ink)] hover:bg-[var(--bg-hover)] cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            <form onSubmit={handleConfirmPay} className="p-6 space-y-4">
              <p className="text-xs text-[var(--ink-secondary)]">
                Confirmá el monto real pagado este mes. Se marcará como pagado y
                se registrará como gasto en tu libro.
              </p>

              <div className="grid grid-cols-3 gap-2.5">
                <div className="col-span-2">
                  <label className="block text-xs font-semibold text-[var(--ink-secondary)] mb-1.5">
                    Monto pagado
                  </label>
                  <input
                    type="number"
                    step="0.01"
                    min="0.01"
                    required
                    autoFocus
                    value={payAmount}
                    onChange={(e) => setPayAmount(e.target.value)}
                    className="ledger-input w-full px-3.5 py-2.5 rounded-lg text-lg font-semibold tabular-nums"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-[var(--ink-secondary)] mb-1.5">
                    Moneda
                  </label>
                  <select
                    value={payCurrency}
                    onChange={(e) => setPayCurrency(e.target.value as Currency)}
                    className="ledger-input w-full px-3 py-3 rounded-lg text-sm font-medium"
                  >
                    <option value="ARS">ARS</option>
                    <option value="USD">USD</option>
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-[var(--ink-secondary)] mb-1.5">
                    Medio de pago
                  </label>
                  <select
                    value={payAccountId}
                    onChange={(e) => setPayAccountId(e.target.value)}
                    className="ledger-input w-full px-3 py-2.5 rounded-lg text-sm"
                  >
                    {activeAccounts.map((a) => (
                      <option key={a.id} value={a.id}>
                        {a.name}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-semibold text-[var(--ink-secondary)] mb-1.5">
                    Fecha de pago
                  </label>
                  <input
                    type="date"
                    required
                    value={payDate}
                    onChange={(e) => setPayDate(e.target.value)}
                    className="ledger-input w-full px-3 py-2.5 rounded-lg text-sm"
                  />
                </div>
              </div>

              <div className="flex justify-end gap-2 pt-2 border-t border-[var(--border-hairline)]">
                <button
                  type="button"
                  onClick={() => startTransition(() => setPayingItem(null))}
                  className="ledger-btn-ghost px-4 py-2 rounded-lg text-xs sm:text-sm cursor-pointer"
                >
                  Cancelar
                </button>
                <button
                  type="submit"
                  disabled={submittingPay}
                  className="ledger-btn-primary px-4 py-2 rounded-lg text-xs sm:text-sm flex items-center gap-2 cursor-pointer"
                >
                  {submittingPay && (
                    <Loader2 className="w-4 h-4 animate-spin" />
                  )}
                  Confirmar pago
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
