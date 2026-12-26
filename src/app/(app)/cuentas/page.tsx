"use client";

import { startTransition, useMemo, useState, ViewTransition } from "react";
import { Check, DollarSign, Loader2, Plus, Tag, Trash2, X } from "lucide-react";
import { useFinance } from "@/context/FinanceContext";
import { formatCurrency, formatMonthLabel } from "@/lib/format";
import { ACCOUNT_TYPE_LABELS, CategoryIcon } from "@/lib/icons";
import type { AccountType, Currency, TransactionType } from "@/types/database";

const ACCOUNT_COLORS = [
  "#16513e",
  "#1d4ed8",
  "#7c3aed",
  "#b42318",
  "#b45309",
  "#0f766e",
  "#334155",
  "#57534e",
];

const TYPE_ICONS: Record<AccountType, string> = {
  cash: "banknote",
  debit: "landmark",
  wallet: "smartphone",
  credit_card: "credit-card",
};

export default function CuentasPage() {
  const {
    selectedMonth,
    settings,
    accounts,
    transactions,
    createAccount,
    deleteAccount,
    createCategory,
    updateSettings,
  } = useFinance();

  const [usdRateDraft, setUsdRateDraft] = useState<string | null>(null);
  const [savingRate, setSavingRate] = useState(false);
  const [rateSaved, setRateSaved] = useState(false);

  const usdRate = usdRateDraft ?? String(settings?.usd_to_ars_rate ?? 1200);

  const [showAccModal, setShowAccModal] = useState(false);
  const [accName, setAccName] = useState("");
  const [accType, setAccType] = useState<AccountType>("wallet");
  const [accCurrency, setAccCurrency] = useState<Currency>("ARS");
  const [accInitial, setAccInitial] = useState("0");
  const [accClosingDay, setAccClosingDay] = useState("");
  const [accDueDay, setAccDueDay] = useState("");
  const [accColor, setAccColor] = useState(ACCOUNT_COLORS[0]);
  const [savingAcc, setSavingAcc] = useState(false);

  const [showCatModal, setShowCatModal] = useState(false);
  const [catName, setCatName] = useState("");
  const [catType, setCatType] = useState<TransactionType>("expense");
  const [catColor, setCatColor] = useState(ACCOUNT_COLORS[0]);
  const [savingCat, setSavingCat] = useState(false);

  const accountStats = useMemo(() => {
    const balanceMap = new Map<string, number>();
    const monthSpendMap = new Map<string, number>();

    for (const acc of accounts) {
      balanceMap.set(acc.id, acc.initial_balance);
      monthSpendMap.set(acc.id, 0);
    }

    for (const tx of transactions) {
      if (!tx.account_id) continue;
      const cur = balanceMap.get(tx.account_id) ?? 0;
      const delta = tx.type === "income" ? tx.amount : -tx.amount;
      balanceMap.set(tx.account_id, cur + delta);

      if (tx.type === "expense" && tx.date.slice(0, 7) === selectedMonth) {
        monthSpendMap.set(
          tx.account_id,
          (monthSpendMap.get(tx.account_id) ?? 0) + tx.amount
        );
      }
    }

    return accounts.map((acc) => ({
      ...acc,
      currentBalance: balanceMap.get(acc.id) ?? acc.initial_balance,
      monthSpend: monthSpendMap.get(acc.id) ?? 0,
    }));
  }, [accounts, transactions, selectedMonth]);

  const installmentPlans = useMemo(() => {
    const groups = new Map<string, typeof transactions>();
    for (const tx of transactions) {
      if (!tx.installment_group_id) continue;
      const list = groups.get(tx.installment_group_id);
      if (list) list.push(tx);
      else groups.set(tx.installment_group_id, [tx]);
    }

    return Array.from(groups.entries())
      .map(([groupId, items]) => {
        const sorted = [...items].sort(
          (a, b) => (a.installment_number ?? 0) - (b.installment_number ?? 0)
        );
        const first = sorted[0];
        const last = sorted[sorted.length - 1];
        const remainingItems = sorted.filter(
          (t) => t.date.slice(0, 7) >= selectedMonth
        );
        const currentItem = sorted.find(
          (t) => t.date.slice(0, 7) === selectedMonth
        );
        return {
          groupId,
          description: first.description,
          accountName: first.account?.name ?? "Tarjeta",
          currency: first.currency,
          monthlyAmount: first.amount,
          totalInstallments: first.installment_total ?? sorted.length,
          currentNumber: currentItem?.installment_number ?? null,
          remainingCount: remainingItems.length,
          remainingAmount: remainingItems.reduce((s, t) => s + t.amount, 0),
          lastMonth: last.date.slice(0, 7),
        };
      })
      .filter((p) => p.remainingCount > 0)
      .sort((a, b) => a.lastMonth.localeCompare(b.lastMonth));
  }, [transactions, selectedMonth]);

  async function handleSaveRate(e: React.FormEvent) {
    e.preventDefault();
    const num = parseFloat(usdRate);
    if (!num || num <= 0) return;
    setSavingRate(true);
    try {
      await updateSettings({ usd_to_ars_rate: num });
      setUsdRateDraft(null);
      setRateSaved(true);
      setTimeout(() => setRateSaved(false), 2000);
    } finally {
      setSavingRate(false);
    }
  }

  async function handleCreateAccount(e: React.FormEvent) {
    e.preventDefault();
    if (!accName.trim()) return;
    setSavingAcc(true);
    try {
      await createAccount({
        name: accName.trim(),
        type: accType,
        currency: accCurrency,
        initial_balance: parseFloat(accInitial) || 0,
        credit_closing_day:
          accType === "credit_card" && accClosingDay
            ? parseInt(accClosingDay, 10)
            : null,
        credit_due_day:
          accType === "credit_card" && accDueDay
            ? parseInt(accDueDay, 10)
            : null,
        color: accColor,
        icon: TYPE_ICONS[accType],
      });
      setAccName("");
      setAccInitial("0");
      setAccClosingDay("");
      setAccDueDay("");
      setShowAccModal(false);
    } finally {
      setSavingAcc(false);
    }
  }

  async function handleCreateCategory(e: React.FormEvent) {
    e.preventDefault();
    if (!catName.trim()) return;
    setSavingCat(true);
    try {
      await createCategory({
        name: catName.trim(),
        type: catType,
        color: catColor,
        icon: "tag",
      });
      setCatName("");
      setShowCatModal(false);
    } finally {
      setSavingCat(false);
    }
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <p className="text-sm text-[var(--ink-secondary)]">
          Billeteras, bancos, tarjetas en cuotas, categorías propias y dólar de
          referencia.
        </p>

        <div className="flex flex-wrap gap-2 shrink-0">
          <button
            type="button"
            onClick={() => startTransition(() => setShowCatModal(true))}
            className="ledger-btn-secondary inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg text-xs sm:text-sm cursor-pointer"
          >
            <Tag className="w-4 h-4 text-[var(--ink-muted)]" />
            Nueva categoría
          </button>
          <button
            type="button"
            onClick={() => startTransition(() => setShowAccModal(true))}
            className="ledger-btn-primary inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg text-xs sm:text-sm cursor-pointer"
          >
            <Plus className="w-4 h-4" />
            Nueva cuenta
          </button>
        </div>
      </div>

      {/* Cotización USD -> ARS */}
      <section className="ledger-panel-tinted rounded-xl p-5">
        <form
          onSubmit={handleSaveRate}
          className="flex flex-col sm:flex-row sm:items-center justify-between gap-4"
        >
          <div className="flex items-center gap-3">
            <span className="w-10 h-10 rounded-lg bg-[var(--bg-surface)] border border-[var(--border-hairline)] text-[var(--accent)] flex items-center justify-center shrink-0">
              <DollarSign className="w-4 h-4" />
            </span>
            <div>
              <h2 className="text-sm font-semibold text-[var(--ink)]">
                Cotización USD a ARS
              </h2>
              <p className="text-xs text-[var(--ink-secondary)]">
                Se usa para consolidar los movimientos en dólares dentro del
                resumen en pesos.
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <div className="relative">
              <span className="absolute left-3 top-1/2 -translate-y-1/2 text-xs font-medium text-[var(--ink-muted)]">
                $
              </span>
              <input
                type="number"
                aria-label="Cotización dólar en pesos"
                step="0.01"
                min="1"
                value={usdRate}
                onChange={(e) => setUsdRateDraft(e.target.value)}
                className="ledger-input w-32 pl-7 pr-3 py-2 rounded-lg text-sm font-semibold tabular-nums"
              />
            </div>
            <button
              type="submit"
              disabled={savingRate}
              className="ledger-btn-primary px-4 py-2 rounded-lg text-xs sm:text-sm flex items-center gap-1.5 cursor-pointer"
            >
              {savingRate ? (
                <Loader2 className="w-4 h-4 animate-spin" />
              ) : rateSaved ? (
                <Check className="w-4 h-4" />
              ) : null}
              {rateSaved ? "Guardado" : "Actualizar"}
            </button>
          </div>
        </form>
      </section>

      {/* Cuentas y tarjetas */}
      <section className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-3 gap-4">
        {accountStats.map((acc) => {
          const isCard = acc.type === "credit_card";
          return (
            <div
              key={acc.id}
              className="ledger-panel rounded-xl p-5 flex flex-col justify-between gap-4"
            >
              <div className="flex items-start justify-between gap-3">
                <div className="flex items-center gap-3">
                  <span
                    className="w-9 h-9 rounded-lg flex items-center justify-center text-white shrink-0"
                    style={{ backgroundColor: acc.color }}
                  >
                    <CategoryIcon name={acc.icon} className="w-4 h-4" />
                  </span>
                  <div>
                    <h3 className="text-sm font-semibold text-[var(--ink)]">
                      {acc.name}
                    </h3>
                    <p className="text-xs text-[var(--ink-muted)]">
                      {ACCOUNT_TYPE_LABELS[acc.type]} ·{" "}
                      <span className="font-mono">{acc.currency}</span>
                    </p>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => deleteAccount(acc.id)}
                  title="Eliminar cuenta"
                  aria-label={`Eliminar cuenta ${acc.name}`}
                  className="p-1.5 rounded-lg text-[var(--ink-muted)] hover:text-[var(--negative)] hover:bg-[var(--negative-soft)] transition-colors cursor-pointer"
                >
                  <Trash2 className="w-4 h-4" />
                </button>
              </div>

              <div className="pt-3 border-t border-[var(--border-hairline)]">
                <p className="text-xs text-[var(--ink-muted)]">
                  {isCard
                    ? `Resumen ${formatMonthLabel(selectedMonth, true)}`
                    : "Saldo actual"}
                </p>
                <p
                  className={`font-editorial text-2xl font-medium tabular-nums mt-1 ${
                    isCard || acc.currentBalance < 0
                      ? "text-[var(--negative)]"
                      : "text-[var(--ink)]"
                  }`}
                >
                  {formatCurrency(
                    isCard ? acc.monthSpend : acc.currentBalance,
                    acc.currency
                  )}
                </p>
                {isCard && (acc.credit_closing_day || acc.credit_due_day) && (
                  <p className="text-xs text-[var(--ink-muted)] mt-1">
                    {acc.credit_closing_day
                      ? `Cierre día ${acc.credit_closing_day}`
                      : ""}
                    {acc.credit_closing_day && acc.credit_due_day ? " · " : ""}
                    {acc.credit_due_day ? `Vence día ${acc.credit_due_day}` : ""}
                  </p>
                )}
              </div>
            </div>
          );
        })}
      </section>

      {/* Compras en cuotas activas */}
      <section className="ledger-panel rounded-xl overflow-hidden">
        <div className="px-5 py-4 border-b border-[var(--border-hairline)] flex items-center justify-between">
          <div>
            <h2 className="text-[15px] font-semibold text-[var(--ink)]">
              Compras en cuotas activas
            </h2>
            <p className="text-xs text-[var(--ink-muted)]">
              Vigentes desde {formatMonthLabel(selectedMonth)} en adelante.
            </p>
          </div>
          <span className="text-xs text-[var(--ink-muted)] tabular-nums">
            {installmentPlans.length}{" "}
            {installmentPlans.length === 1 ? "plan" : "planes"}
          </span>
        </div>

        {installmentPlans.length === 0 ? (
          <div className="p-8 text-center">
            <p className="text-sm font-semibold text-[var(--ink)]">
              No tenés compras en cuotas activas
            </p>
            <p className="text-xs text-[var(--ink-muted)] mt-1">
              Al cargar un gasto con tarjeta de crédito en más de una cuota, el
              seguimiento aparecerá aquí.
            </p>
          </div>
        ) : (
          <div className="divide-y divide-[var(--border-hairline)]">
            {installmentPlans.map((plan) => (
              <div
                key={plan.groupId}
                className="px-5 py-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
              >
                <div>
                  <div className="flex items-center gap-2">
                    <span className="text-sm font-semibold text-[var(--ink)]">
                      {plan.description}
                    </span>
                    <span className="px-1.5 py-0.5 rounded-md bg-[var(--bg-rail)] text-[var(--ink-secondary)] text-[11px] font-medium tabular-nums">
                      {plan.currentNumber
                        ? `Cuota ${plan.currentNumber}/${plan.totalInstallments}`
                        : `${plan.remainingCount} cuotas pend.`}
                    </span>
                  </div>
                  <p className="text-xs text-[var(--ink-muted)] mt-0.5">
                    {plan.accountName} · Termina en{" "}
                    {formatMonthLabel(plan.lastMonth, true)}
                  </p>
                </div>

                <div className="text-right tabular-nums">
                  <p className="text-sm font-semibold text-[var(--ink)]">
                    {formatCurrency(plan.monthlyAmount, plan.currency)}/mes
                  </p>
                  <p className="text-xs text-[var(--ink-muted)]">
                    Resta {formatCurrency(plan.remainingAmount, plan.currency)}{" "}
                    ({plan.remainingCount}{" "}
                    {plan.remainingCount === 1 ? "cuota" : "cuotas"})
                  </p>
                </div>
              </div>
            ))}
          </div>
        )}
      </section>

      {/* Modal: Nueva cuenta */}
      {showAccModal && (
        <ViewTransition
          name="account-modal"
          enter="vt-modal"
          exit="vt-modal"
          share="vt-modal"
          update="vt-modal"
        >
          <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-[var(--backdrop)] p-0 sm:p-4 modal-crossfade-enter">
          <div className="ledger-modal w-full sm:max-w-md rounded-t-xl sm:rounded-xl overflow-hidden">
            <div className="px-6 py-4 border-b border-[var(--border-hairline)] flex items-center justify-between">
              <h3 className="text-base font-semibold text-[var(--ink)]">
                Nueva cuenta o tarjeta
              </h3>
              <button
                type="button"
                aria-label="Cerrar"
                onClick={() => startTransition(() => setShowAccModal(false))}
                className="p-1.5 rounded-lg text-[var(--ink-muted)] hover:text-[var(--ink)] hover:bg-[var(--bg-hover)] cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            <form onSubmit={handleCreateAccount} className="p-6 space-y-4">
              <div>
                <label className="block text-xs font-semibold text-[var(--ink-secondary)] mb-1.5">
                  Nombre
                </label>
                <input
                  type="text"
                  required
                  value={accName}
                  onChange={(e) => setAccName(e.target.value)}
                  placeholder="Ej. Visa Galicia, Ualá, Brubank"
                  className="ledger-input w-full px-3.5 py-2.5 rounded-lg text-sm"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-[var(--ink-secondary)] mb-1.5">
                    Tipo
                  </label>
                  <select
                    value={accType}
                    onChange={(e) => setAccType(e.target.value as AccountType)}
                    className="ledger-input w-full px-3.5 py-2.5 rounded-lg text-sm"
                  >
                    <option value="cash">Efectivo</option>
                    <option value="wallet">Billetera virtual</option>
                    <option value="debit">Débito / Banco</option>
                    <option value="credit_card">Tarjeta de crédito</option>
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-semibold text-[var(--ink-secondary)] mb-1.5">
                    Moneda
                  </label>
                  <select
                    value={accCurrency}
                    onChange={(e) => setAccCurrency(e.target.value as Currency)}
                    className="ledger-input w-full px-3.5 py-2.5 rounded-lg text-sm"
                  >
                    <option value="ARS">ARS ($)</option>
                    <option value="USD">USD (US$)</option>
                  </select>
                </div>
              </div>

              {accType !== "credit_card" ? (
                <div>
                  <label className="block text-xs font-semibold text-[var(--ink-secondary)] mb-1.5">
                    Saldo inicial
                  </label>
                  <input
                    type="number"
                    step="0.01"
                    value={accInitial}
                    onChange={(e) => setAccInitial(e.target.value)}
                    className="ledger-input w-full px-3.5 py-2.5 rounded-lg text-sm tabular-nums"
                  />
                </div>
              ) : (
                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="block text-xs font-semibold text-[var(--ink-secondary)] mb-1.5">
                      Día de cierre
                    </label>
                    <input
                      type="number"
                      min={1}
                      max={31}
                      value={accClosingDay}
                      onChange={(e) => setAccClosingDay(e.target.value)}
                      placeholder="Ej. 25"
                      className="ledger-input w-full px-3.5 py-2.5 rounded-lg text-sm"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-[var(--ink-secondary)] mb-1.5">
                      Día de vencimiento
                    </label>
                    <input
                      type="number"
                      min={1}
                      max={31}
                      value={accDueDay}
                      onChange={(e) => setAccDueDay(e.target.value)}
                      placeholder="Ej. 5"
                      className="ledger-input w-full px-3.5 py-2.5 rounded-lg text-sm"
                    />
                  </div>
                </div>
              )}

              <div>
                <label className="block text-xs font-semibold text-[var(--ink-secondary)] mb-1.5">
                  Color identificador
                </label>
                <div className="flex flex-wrap gap-2">
                  {ACCOUNT_COLORS.map((c) => (
                    <button
                      key={c}
                      type="button"
                      aria-label={`Color ${c}`}
                      onClick={() => setAccColor(c)}
                      className={`w-7 h-7 rounded-full transition cursor-pointer ${
                        accColor === c
                          ? "ring-2 ring-offset-2 ring-offset-[var(--bg-surface)] ring-[var(--ink)]"
                          : ""
                      }`}
                      style={{ backgroundColor: c }}
                    />
                  ))}
                </div>
              </div>

              <div className="flex justify-end gap-2 pt-2 border-t border-[var(--border-hairline)]">
                <button
                  type="button"
                  onClick={() => startTransition(() => setShowAccModal(false))}
                  className="ledger-btn-ghost px-4 py-2 rounded-lg text-xs sm:text-sm cursor-pointer"
                >
                  Cancelar
                </button>
                <button
                  type="submit"
                  disabled={savingAcc}
                  className="ledger-btn-primary px-4 py-2 rounded-lg text-xs sm:text-sm flex items-center gap-2 cursor-pointer"
                >
                  {savingAcc && <Loader2 className="w-4 h-4 animate-spin" />}
                  Crear cuenta
                </button>
              </div>
            </form>
          </div>
        </div>
        </ViewTransition>
      )}

      {/* Modal: Nueva categoría */}
      {showCatModal && (
        <ViewTransition
          name="category-modal"
          enter="vt-modal"
          exit="vt-modal"
          share="vt-modal"
          update="vt-modal"
        >
          <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-[var(--backdrop)] p-0 sm:p-4 modal-crossfade-enter">
          <div className="ledger-modal w-full sm:max-w-md rounded-t-xl sm:rounded-xl overflow-hidden">
            <div className="px-6 py-4 border-b border-[var(--border-hairline)] flex items-center justify-between">
              <h3 className="text-base font-semibold text-[var(--ink)]">
                Nueva categoría
              </h3>
              <button
                type="button"
                aria-label="Cerrar"
                onClick={() => startTransition(() => setShowCatModal(false))}
                className="p-1.5 rounded-lg text-[var(--ink-muted)] hover:text-[var(--ink)] hover:bg-[var(--bg-hover)] cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            <form onSubmit={handleCreateCategory} className="p-6 space-y-4">
              <div>
                <label className="block text-xs font-semibold text-[var(--ink-secondary)] mb-1.5">
                  Nombre de la categoría
                </label>
                <input
                  type="text"
                  required
                  value={catName}
                  onChange={(e) => setCatName(e.target.value)}
                  placeholder="Ej. Mascotas, Gimnasio, Peajes, Café"
                  className="ledger-input w-full px-3.5 py-2.5 rounded-lg text-sm"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-[var(--ink-secondary)] mb-1.5">
                  Tipo
                </label>
                <div className="grid grid-cols-2 gap-2">
                  <button
                    type="button"
                    onClick={() => setCatType("expense")}
                    className={`py-2 rounded-lg text-xs font-semibold border cursor-pointer transition-colors ${
                      catType === "expense"
                        ? "bg-[var(--accent)] text-[var(--accent-ink)] border-transparent"
                        : "bg-[var(--bg-subtle)] border-[var(--border-hairline)] text-[var(--ink-secondary)] hover:text-[var(--ink)]"
                    }`}
                  >
                    Gasto
                  </button>
                  <button
                    type="button"
                    onClick={() => setCatType("income")}
                    className={`py-2 rounded-lg text-xs font-semibold border cursor-pointer transition-colors ${
                      catType === "income"
                        ? "bg-[var(--accent)] text-[var(--accent-ink)] border-transparent"
                        : "bg-[var(--bg-subtle)] border-[var(--border-hairline)] text-[var(--ink-secondary)] hover:text-[var(--ink)]"
                    }`}
                  >
                    Ingreso
                  </button>
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-[var(--ink-secondary)] mb-1.5">
                  Color identificador
                </label>
                <div className="flex flex-wrap gap-2">
                  {ACCOUNT_COLORS.map((c) => (
                    <button
                      key={c}
                      type="button"
                      aria-label={`Color ${c}`}
                      onClick={() => setCatColor(c)}
                      className={`w-7 h-7 rounded-full transition cursor-pointer ${
                        catColor === c
                          ? "ring-2 ring-offset-2 ring-offset-[var(--bg-surface)] ring-[var(--ink)]"
                          : ""
                      }`}
                      style={{ backgroundColor: c }}
                    />
                  ))}
                </div>
              </div>

              <div className="flex justify-end gap-2 pt-2 border-t border-[var(--border-hairline)]">
                <button
                  type="button"
                  onClick={() => startTransition(() => setShowCatModal(false))}
                  className="ledger-btn-ghost px-4 py-2 rounded-lg text-xs sm:text-sm cursor-pointer"
                >
                  Cancelar
                </button>
                <button
                  type="submit"
                  disabled={savingCat}
                  className="ledger-btn-primary px-4 py-2 rounded-lg text-xs sm:text-sm flex items-center gap-2 cursor-pointer"
                >
                  {savingCat && <Loader2 className="w-4 h-4 animate-spin" />}
                  Crear categoría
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
