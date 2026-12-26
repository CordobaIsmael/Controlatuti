"use client";

import { startTransition, useMemo, useState, ViewTransition } from "react";
import {
  AlertCircle,
  Calendar,
  CreditCard,
  Fuel,
  Loader2,
  MessageSquare,
  ScanLine,
  SlidersHorizontal,
  Trash2,
  X,
} from "lucide-react";
import { useFinance } from "@/context/FinanceContext";
import { FUEL_TYPES, getCategoryIcon } from "@/lib/icons";
import { formatCurrency } from "@/lib/format";
import { ExpenseChatPanel } from "@/components/ExpenseChatPanel";
import type {
  Currency,
  QuickAddPreset,
  Transaction,
  TransactionType,
} from "@/types/database";

export function QuickAddModal() {
  const { quickAddOpen, quickAddPreset, editingTransaction } = useFinance();

  if (!quickAddOpen) return null;

  const formKey = editingTransaction
    ? `edit-${editingTransaction.id}`
    : `new-${quickAddPreset?.type ?? "expense"}-${quickAddPreset?.categorySlug ?? "any"}`;

  return (
    <ViewTransition
      name="quick-add-modal"
      enter="vt-modal"
      exit="vt-modal"
      share="vt-modal"
      update="vt-modal"
    >
      <QuickAddModalForm
        key={formKey}
        quickAddPreset={quickAddPreset}
        editingTransaction={editingTransaction}
      />
    </ViewTransition>
  );
}

function QuickAddModalForm({
  quickAddPreset,
  editingTransaction,
}: {
  quickAddPreset: QuickAddPreset | null;
  editingTransaction: Transaction | null;
}) {
  const {
    todayISO,
    closeQuickAdd,
    openReceiptScanner,
    categories,
    accounts,
    fuelLogs,
    addTransaction,
    updateTransaction,
    deleteTransaction,
  } = useFinance();

  const activeAccounts = useMemo(
    () => accounts.filter((a) => !a.is_archived),
    [accounts]
  );

  const initialType: TransactionType =
    editingTransaction?.type ?? quickAddPreset?.type ?? "expense";

  const prefill = !editingTransaction ? quickAddPreset?.prefill : undefined;

  const initialCategoryId = (() => {
    if (editingTransaction) return editingTransaction.category_id ?? "";
    if (prefill?.category_id) return prefill.category_id;
    const matchingCats = categories.filter((c) => c.type === initialType);
    const presetCat = quickAddPreset?.categorySlug
      ? matchingCats.find((c) => c.slug === quickAddPreset.categorySlug)
      : matchingCats[0];
    return presetCat?.id ?? matchingCats[0]?.id ?? "";
  })();

  const defaultAcc =
    activeAccounts.find((a) => a.currency === "ARS") ?? activeAccounts[0];

  const [type, setType] = useState<TransactionType>(initialType);
  const [amount, setAmount] = useState(
    editingTransaction
      ? String(editingTransaction.amount)
      : prefill?.amount != null
      ? String(prefill.amount)
      : ""
  );
  const [currency, setCurrency] = useState<Currency>(
    editingTransaction?.currency ??
      prefill?.currency ??
      defaultAcc?.currency ??
      "ARS"
  );
  const [categoryId, setCategoryId] = useState<string>(initialCategoryId);
  const [accountId, setAccountId] = useState<string>(
    editingTransaction
      ? editingTransaction.account_id ?? ""
      : prefill?.account_id ?? defaultAcc?.id ?? ""
  );
  const [date, setDate] = useState(
    editingTransaction?.date ?? prefill?.date ?? todayISO
  );
  const [description, setDescription] = useState(
    editingTransaction?.description ?? prefill?.description ?? ""
  );
  const [notes, setNotes] = useState(
    editingTransaction?.notes ?? prefill?.notes ?? ""
  );

  // Cuotas
  const [installments, setInstallments] = useState<number>(
    prefill?.installments ?? 1
  );
  const [installmentMode, setInstallmentMode] = useState<
    "total" | "per_installment"
  >("total");

  // Combustible
  const [liters, setLiters] = useState(
    editingTransaction?.fuel_log
      ? String(editingTransaction.fuel_log.liters)
      : prefill?.fuel?.liters != null
      ? String(prefill.fuel.liters)
      : ""
  );
  const [pricePerLiter, setPricePerLiter] = useState(
    editingTransaction?.fuel_log
      ? String(editingTransaction.fuel_log.price_per_liter)
      : prefill?.fuel?.price_per_liter != null
      ? String(prefill.fuel.price_per_liter)
      : ""
  );
  const [odometerKm, setOdometerKm] = useState(
    editingTransaction?.fuel_log?.odometer_km != null
      ? String(editingTransaction.fuel_log.odometer_km)
      : prefill?.fuel?.odometer_km != null
      ? String(prefill.fuel.odometer_km)
      : ""
  );
  const [fuelType, setFuelType] = useState<string>(
    editingTransaction?.fuel_log?.fuel_type ??
      prefill?.fuel?.fuel_type ??
      FUEL_TYPES[0]
  );
  const [station, setStation] = useState(
    editingTransaction?.fuel_log?.station ?? prefill?.fuel?.station ?? ""
  );
  const [fullTank, setFullTank] = useState(
    editingTransaction?.fuel_log?.full_tank ?? prefill?.fuel?.full_tank ?? true
  );

  const [saving, setSaving] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [entryMode, setEntryMode] = useState<"chat" | "manual">(() =>
    editingTransaction || prefill ? "manual" : "chat"
  );

  const filteredCategories = useMemo(
    () => categories.filter((c) => c.type === type),
    [categories, type]
  );

  const selectedCategory = useMemo(
    () => categories.find((c) => c.id === categoryId) ?? null,
    [categories, categoryId]
  );

  const selectedAccount = useMemo(
    () => accounts.find((a) => a.id === accountId) ?? null,
    [accounts, accountId]
  );

  const isFuelCategory =
    type === "expense" && selectedCategory?.slug === "combustible";
  const isCreditCard =
    !editingTransaction &&
    type === "expense" &&
    selectedAccount?.type === "credit_card";

  const lastOdometer = useMemo(() => {
    const withKm = fuelLogs
      .map((f) => f.odometer_km)
      .filter((k): k is number => k != null && k > 0);
    return withKm.length > 0 ? Math.max(...withKm) : null;
  }, [fuelLogs]);

  function handleTypeSwitch(nextType: TransactionType) {
    setType(nextType);
    const matching = categories.filter((c) => c.type === nextType);
    if (!matching.some((c) => c.id === categoryId)) {
      setCategoryId(matching[0]?.id ?? "");
    }
    if (nextType === "income") {
      setInstallments(1);
    }
  }

  function handleAccountChange(nextAccId: string) {
    setAccountId(nextAccId);
    const acc = accounts.find((a) => a.id === nextAccId);
    if (acc) {
      setCurrency(acc.currency);
      if (acc.type !== "credit_card") {
        setInstallments(1);
      }
    }
  }

  function handleLitersChange(val: string) {
    setLiters(val);
    const l = parseFloat(val);
    const a = parseFloat(amount);
    const p = parseFloat(pricePerLiter);
    if (l > 0 && a > 0) {
      setPricePerLiter((a / l).toFixed(2));
    } else if (l > 0 && p > 0) {
      setAmount((l * p).toFixed(2));
    }
  }

  function handlePricePerLiterChange(val: string) {
    setPricePerLiter(val);
    const p = parseFloat(val);
    const l = parseFloat(liters);
    if (l > 0 && p > 0) {
      setAmount((l * p).toFixed(2));
    }
  }

  function handleAmountChange(val: string) {
    setAmount(val);
    if (isFuelCategory) {
      const a = parseFloat(val);
      const l = parseFloat(liters);
      if (a > 0 && l > 0) {
        setPricePerLiter((a / l).toFixed(2));
      }
    }
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);

    const parsedAmount = parseFloat(amount);
    if (!parsedAmount || parsedAmount <= 0) {
      setError("Ingresá un monto válido mayor a 0.");
      return;
    }

    let fuelPayload: {
      liters: number;
      price_per_liter: number;
      odometer_km: number | null;
      fuel_type: string;
      station: string | null;
      full_tank: boolean;
    } | null = null;

    if (
      isFuelCategory &&
      (liters.trim() !== "" || pricePerLiter.trim() !== "")
    ) {
      const parsedLiters = parseFloat(liters);
      const parsedPrice =
        parseFloat(pricePerLiter) ||
        (parsedLiters > 0 ? parsedAmount / parsedLiters : 0);
      if (!parsedLiters || parsedLiters <= 0) {
        setError("Si cargás detalle de combustible, indicá los litros cargados.");
        return;
      }
      fuelPayload = {
        liters: parsedLiters,
        price_per_liter: Math.round(parsedPrice * 100) / 100,
        odometer_km: odometerKm.trim() ? parseFloat(odometerKm) : null,
        fuel_type: fuelType,
        station: station.trim() || null,
        full_tank: fullTank,
      };
    }

    const finalDescription =
      description.trim() ||
      (isFuelCategory && station.trim()
        ? `Carga ${station.trim()}`
        : selectedCategory?.name ?? (type === "income" ? "Ingreso" : "Gasto"));

    setSaving(true);
    try {
      if (editingTransaction) {
        await updateTransaction({
          id: editingTransaction.id,
          type,
          amount: parsedAmount,
          currency,
          category_id: categoryId || null,
          account_id: accountId || null,
          date,
          description: finalDescription,
          notes: notes.trim() || null,
          fuel: fuelPayload,
        });
      } else {
        await addTransaction({
          type,
          amount: parsedAmount,
          currency,
          category_id: categoryId || null,
          account_id: accountId || null,
          date,
          description: finalDescription,
          notes: notes.trim() || null,
          installments: isCreditCard ? installments : 1,
          installmentMode,
          fuel: fuelPayload,
        });
      }
      closeQuickAdd();
    } catch (err) {
      console.error(err);
      setError("No se pudo guardar el movimiento. Revisá los datos.");
    } finally {
      setSaving(false);
    }
  }

  async function handleDelete(deleteAllInstallments = false) {
    if (!editingTransaction) return;
    setDeleting(true);
    try {
      await deleteTransaction(editingTransaction.id, deleteAllInstallments);
      closeQuickAdd();
    } catch {
      setError("No se pudo eliminar el movimiento.");
    } finally {
      setDeleting(false);
    }
  }

  const parsedNum = parseFloat(amount) || 0;
  const perQuotaPreview =
    installments > 1
      ? installmentMode === "total"
        ? parsedNum / installments
        : parsedNum
      : 0;
  const totalQuotaPreview =
    installments > 1
      ? installmentMode === "total"
        ? parsedNum
        : parsedNum * installments
      : 0;

  return (
    <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-[var(--backdrop)] p-0 sm:p-4 modal-crossfade-enter">
      <div className="ledger-modal w-full sm:max-w-xl rounded-t-xl sm:rounded-xl max-h-[92vh] flex flex-col overflow-hidden">
        {/* Cabecera */}
        <div className="flex items-center justify-between gap-3 px-6 py-3.5 border-b border-[var(--border-hairline)]">
          <div className="flex items-center gap-3 min-w-0">
            <h2 className="text-base font-semibold text-[var(--ink)] truncate">
              {editingTransaction
                ? "Editar movimiento"
                : quickAddPreset?.title || "Nuevo movimiento"}
            </h2>

            {!editingTransaction && (
              <div className="inline-flex p-0.5 bg-[var(--bg-rail)] border border-[var(--border-hairline)] rounded-lg shrink-0">
                <button
                  type="button"
                  onClick={() => startTransition(() => setEntryMode("chat"))}
                  className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-md text-xs font-medium transition-colors cursor-pointer ${
                    entryMode === "chat"
                      ? "bg-[var(--bg-surface)] text-[var(--accent-text)] border border-[var(--border-hairline)]"
                      : "text-[var(--ink-secondary)] hover:text-[var(--ink)] border border-transparent"
                  }`}
                >
                  <MessageSquare className="w-3.5 h-3.5" />
                  Chat IA
                </button>
                <button
                  type="button"
                  onClick={() => startTransition(() => setEntryMode("manual"))}
                  className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-md text-xs font-medium transition-colors cursor-pointer ${
                    entryMode === "manual"
                      ? "bg-[var(--bg-surface)] text-[var(--ink)] border border-[var(--border-hairline)]"
                      : "text-[var(--ink-secondary)] hover:text-[var(--ink)] border border-transparent"
                  }`}
                >
                  <SlidersHorizontal className="w-3.5 h-3.5" />
                  Manual
                </button>
              </div>
            )}
          </div>

          <button
            type="button"
            aria-label="Cerrar"
            onClick={closeQuickAdd}
            className="p-1.5 rounded-lg text-[var(--ink-muted)] hover:text-[var(--ink)] hover:bg-[var(--bg-hover)] transition-colors cursor-pointer shrink-0"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Cuerpo: Chat IA o Formulario Manual con crossfade */}
        <ViewTransition
          key={editingTransaction ? "edit" : entryMode}
          name="quick-add-body"
          enter="vt-crossfade"
          exit="vt-crossfade"
          share="vt-crossfade"
          update="vt-crossfade"
        >
          {entryMode === "chat" && !editingTransaction ? (
            <div className="flex-1 flex flex-col min-h-0 crossfade-enter">
              <ExpenseChatPanel quickAddPreset={quickAddPreset} />
            </div>
          ) : (
            <form
              onSubmit={handleSubmit}
              className="flex-1 overflow-y-auto px-6 py-5 space-y-5 crossfade-enter"
            >
          {!editingTransaction && !prefill && (
            <button
              type="button"
              onClick={openReceiptScanner}
              className="ledger-btn-secondary w-full py-2.5 px-4 rounded-lg text-xs sm:text-sm flex items-center justify-center gap-2 cursor-pointer"
            >
              <ScanLine className="w-4 h-4 text-[var(--accent)]" />
              Escanear ticket o comprobante
            </button>
          )}

          {error && (
            <div
              role="alert"
              className="flex items-start gap-2 rounded-lg bg-[var(--negative-soft)] border border-[var(--negative-border)] p-3 text-xs font-medium text-[var(--negative)]"
            >
              <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
              <span>{error}</span>
            </div>
          )}

          {/* Tipo */}
          <div className="grid grid-cols-2 p-1 bg-[var(--bg-rail)] border border-[var(--border-hairline)] rounded-lg">
            <button
              type="button"
              onClick={() => handleTypeSwitch("expense")}
              className={`py-2 text-sm font-semibold rounded-md transition-colors cursor-pointer ${
                type === "expense"
                  ? "bg-[var(--bg-surface)] text-[var(--negative)] border border-[var(--border-hairline)]"
                  : "text-[var(--ink-secondary)] hover:text-[var(--ink)] border border-transparent"
              }`}
            >
              Gasto
            </button>
            <button
              type="button"
              onClick={() => handleTypeSwitch("income")}
              className={`py-2 text-sm font-semibold rounded-md transition-colors cursor-pointer ${
                type === "income"
                  ? "bg-[var(--bg-surface)] text-[var(--positive)] border border-[var(--border-hairline)]"
                  : "text-[var(--ink-secondary)] hover:text-[var(--ink)] border border-transparent"
              }`}
            >
              Ingreso
            </button>
          </div>

          {/* Campo de monto principal */}
          <div className="rounded-lg bg-[var(--bg-subtle)] border border-[var(--border-strong)] p-4">
            <label className="block text-xs font-semibold text-[var(--ink-secondary)] mb-1.5">
              {isCreditCard && installments > 1
                ? installmentMode === "total"
                  ? "Monto total de la compra"
                  : "Monto de cada cuota"
                : "Monto"}
            </label>
            <div className="flex items-center gap-3">
              <div className="flex rounded-lg bg-[var(--bg-rail)] border border-[var(--border-hairline)] p-0.5 shrink-0">
                {(["ARS", "USD"] as Currency[]).map((cur) => (
                  <button
                    key={cur}
                    type="button"
                    onClick={() => setCurrency(cur)}
                    className={`px-2.5 py-1.5 rounded-md font-mono text-xs font-medium transition-colors cursor-pointer ${
                      currency === cur
                        ? "bg-[var(--accent)] text-[var(--accent-ink)]"
                        : "text-[var(--ink-secondary)] hover:text-[var(--ink)]"
                    }`}
                  >
                    {cur}
                  </button>
                ))}
              </div>
              <input
                type="number"
                step="0.01"
                min="0"
                required
                autoFocus
                value={amount}
                onChange={(e) => handleAmountChange(e.target.value)}
                placeholder="0,00"
                className={`w-full bg-transparent text-3xl font-semibold tabular-nums focus:outline-none placeholder:text-[var(--ink-muted)]/45 ${
                  type === "expense"
                    ? "text-[var(--ink)]"
                    : "text-[var(--positive)]"
                }`}
              />
            </div>
          </div>

          {/* Categorías */}
          <div>
            <label className="block text-xs font-semibold text-[var(--ink-secondary)] mb-2">
              Categoría
            </label>
            <div className="grid grid-cols-3 sm:grid-cols-4 gap-2">
              {filteredCategories.map((cat) => {
                const Icon = getCategoryIcon(cat.icon);
                const selected = cat.id === categoryId;
                return (
                  <button
                    key={cat.id}
                    type="button"
                    onClick={() => setCategoryId(cat.id)}
                    className={`flex flex-col items-center gap-1.5 p-2.5 rounded-lg border text-center transition-colors cursor-pointer ${
                      selected
                        ? "border-[var(--accent)] bg-[var(--accent-soft)] text-[var(--accent-text)]"
                        : "border-[var(--border-hairline)] bg-[var(--bg-surface)] hover:bg-[var(--bg-subtle)]"
                    }`}
                  >
                    <span
                      className="w-7 h-7 rounded-md flex items-center justify-center text-white"
                      style={{ backgroundColor: cat.color }}
                    >
                      <Icon className="w-3.5 h-3.5" />
                    </span>
                    <span className="text-[11px] font-medium text-[var(--ink)] leading-tight line-clamp-1">
                      {cat.name}
                    </span>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Cuenta y Fecha */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-semibold text-[var(--ink-secondary)] mb-1.5">
                Medio de pago o cuenta
              </label>
              <select
                value={accountId}
                onChange={(e) => handleAccountChange(e.target.value)}
                className="ledger-input w-full px-3.5 py-2.5 rounded-lg text-sm font-medium"
              >
                {activeAccounts.map((acc) => (
                  <option key={acc.id} value={acc.id}>
                    {acc.name} ({acc.currency})
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-xs font-semibold text-[var(--ink-secondary)] mb-1.5">
                Fecha
              </label>
              <div className="relative">
                <Calendar className="w-4 h-4 text-[var(--ink-muted)] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                <input
                  type="date"
                  required
                  value={date}
                  onChange={(e) => setDate(e.target.value)}
                  className="ledger-input w-full pl-9 pr-3 py-2.5 rounded-lg text-sm font-medium"
                />
              </div>
            </div>
          </div>

          {/* Cuotas de tarjeta */}
          {isCreditCard && (
            <div className="rounded-lg bg-[var(--bg-subtle)] border border-[var(--border-hairline)] p-4 space-y-3">
              <div className="flex items-center justify-between gap-2">
                <span className="flex items-center gap-2 text-xs font-semibold text-[var(--ink)]">
                  <CreditCard className="w-4 h-4 text-[var(--accent)]" />
                  Pago en cuotas (tarjeta de crédito)
                </span>
                {installments > 1 && (
                  <div className="flex rounded-md bg-[var(--bg-rail)] border border-[var(--border-hairline)] p-0.5 text-[11px] font-medium">
                    <button
                      type="button"
                      onClick={() => setInstallmentMode("total")}
                      className={`px-2 py-0.5 rounded cursor-pointer ${
                        installmentMode === "total"
                          ? "bg-[var(--bg-surface)] text-[var(--ink)] font-semibold"
                          : "text-[var(--ink-secondary)]"
                      }`}
                    >
                      Total
                    </button>
                    <button
                      type="button"
                      onClick={() => setInstallmentMode("per_installment")}
                      className={`px-2 py-0.5 rounded cursor-pointer ${
                        installmentMode === "per_installment"
                          ? "bg-[var(--bg-surface)] text-[var(--ink)] font-semibold"
                          : "text-[var(--ink-secondary)]"
                      }`}
                    >
                      Por cuota
                    </button>
                  </div>
                )}
              </div>

              <div className="flex flex-wrap gap-1.5">
                {[1, 3, 6, 9, 12, 18].map((n) => (
                  <button
                    key={n}
                    type="button"
                    onClick={() => setInstallments(n)}
                    className={`px-3 py-1.5 rounded-lg text-xs font-semibold border transition-colors cursor-pointer ${
                      installments === n
                        ? "bg-[var(--accent)] text-[var(--accent-ink)] border-transparent"
                        : "bg-[var(--bg-surface)] text-[var(--ink)] border-[var(--border-strong)] hover:bg-[var(--bg-hover)]"
                    }`}
                  >
                    {n === 1 ? "1 pago" : `${n} cuotas`}
                  </button>
                ))}
                <input
                  type="number"
                  min={1}
                  max={48}
                  value={installments}
                  onChange={(e) =>
                    setInstallments(
                      Math.max(1, Math.min(48, Number(e.target.value) || 1))
                    )
                  }
                  aria-label="Cantidad de cuotas personalizada"
                  className="ledger-input w-16 px-2 py-1.5 rounded-lg text-xs font-semibold text-center tabular-nums"
                />
              </div>

              {installments > 1 && parsedNum > 0 && (
                <p className="text-xs text-[var(--ink-secondary)] tabular-nums">
                  Se generarán{" "}
                  <strong className="text-[var(--ink)]">
                    {installments} cuotas de{" "}
                    {formatCurrency(perQuotaPreview, currency)}/mes
                  </strong>{" "}
                  (total {formatCurrency(totalQuotaPreview, currency)}).
                </p>
              )}
            </div>
          )}

          {/* Detalle de combustible */}
          {isFuelCategory && (
            <div className="rounded-lg bg-[var(--warning-soft)] border border-[var(--warning-border)] p-4 space-y-3">
              <div className="flex items-center justify-between">
                <span className="flex items-center gap-2 text-xs font-semibold text-[var(--warning)]">
                  <Fuel className="w-4 h-4" />
                  Detalle de combustible
                </span>
                <label className="flex items-center gap-1.5 text-xs font-medium text-[var(--ink)] cursor-pointer">
                  <input
                    type="checkbox"
                    checked={fullTank}
                    onChange={(e) => setFullTank(e.target.checked)}
                    className="rounded accent-[var(--accent)]"
                  />
                  Tanque lleno
                </label>
              </div>

              <div className="grid grid-cols-3 gap-2.5">
                <div>
                  <label className="block text-[11px] font-semibold text-[var(--ink-secondary)] mb-1">
                    Litros
                  </label>
                  <input
                    type="number"
                    step="0.01"
                    min="0"
                    value={liters}
                    onChange={(e) => handleLitersChange(e.target.value)}
                    placeholder="Ej. 40"
                    className="ledger-input w-full px-3 py-2 rounded-lg text-sm font-semibold tabular-nums"
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-semibold text-[var(--ink-secondary)] mb-1">
                    Precio / litro
                  </label>
                  <input
                    type="number"
                    step="0.01"
                    min="0"
                    value={pricePerLiter}
                    onChange={(e) => handlePricePerLiterChange(e.target.value)}
                    placeholder="Auto"
                    className="ledger-input w-full px-3 py-2 rounded-lg text-sm font-semibold tabular-nums"
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-semibold text-[var(--ink-secondary)] mb-1">
                    Odómetro (km)
                  </label>
                  <input
                    type="number"
                    step="1"
                    min="0"
                    value={odometerKm}
                    onChange={(e) => setOdometerKm(e.target.value)}
                    placeholder={
                      lastOdometer ? `Últ: ${lastOdometer}` : "Ej. 85400"
                    }
                    className="ledger-input w-full px-3 py-2 rounded-lg text-sm font-semibold tabular-nums"
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-2.5">
                <div>
                  <label className="block text-[11px] font-semibold text-[var(--ink-secondary)] mb-1">
                    Tipo
                  </label>
                  <select
                    value={fuelType}
                    onChange={(e) => setFuelType(e.target.value)}
                    className="ledger-input w-full px-3 py-2 rounded-lg text-xs font-medium"
                  >
                    {FUEL_TYPES.map((ft) => (
                      <option key={ft} value={ft}>
                        {ft}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-[11px] font-semibold text-[var(--ink-secondary)] mb-1">
                    Estación (opcional)
                  </label>
                  <input
                    type="text"
                    value={station}
                    onChange={(e) => setStation(e.target.value)}
                    placeholder="YPF, Shell, Axion"
                    className="ledger-input w-full px-3 py-2 rounded-lg text-xs font-medium"
                  />
                </div>
              </div>
            </div>
          )}

          {/* Descripción y notas */}
          <div className="grid grid-cols-1 gap-3">
            <div>
              <label className="block text-xs font-semibold text-[var(--ink-secondary)] mb-1.5">
                Descripción
              </label>
              <input
                type="text"
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                placeholder={
                  isFuelCategory
                    ? "Ej. Carga tanque lleno YPF"
                    : type === "income"
                    ? "Ej. Sueldo mensual"
                    : "Ej. Almuerzo, PedidosYa, Coto"
                }
                className="ledger-input w-full px-3.5 py-2.5 rounded-lg text-sm"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-[var(--ink-secondary)] mb-1.5">
                Nota (opcional)
              </label>
              <input
                type="text"
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
                placeholder="Detalle adicional"
                className="ledger-input w-full px-3.5 py-2.5 rounded-lg text-sm"
              />
            </div>
          </div>

          {/* Acciones */}
          <div className="pt-4 flex flex-wrap items-center justify-between gap-2 border-t border-[var(--border-hairline)]">
            {editingTransaction ? (
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  disabled={deleting}
                  onClick={() => handleDelete(false)}
                  className="px-3.5 py-2 rounded-lg bg-[var(--negative-soft)] hover:bg-[var(--negative-hover)] border border-[var(--negative-border)] text-[var(--negative)] text-xs font-semibold flex items-center gap-1.5 transition-colors cursor-pointer"
                >
                  <Trash2 className="w-4 h-4" />
                  Eliminar
                </button>
                {editingTransaction.installment_group_id && (
                  <button
                    type="button"
                    disabled={deleting}
                    onClick={() => handleDelete(true)}
                    className="px-3 py-2 rounded-lg border border-[var(--negative-border)] hover:bg-[var(--negative-soft)] text-[var(--negative)] text-xs font-medium transition-colors cursor-pointer"
                  >
                    Eliminar todas las cuotas
                  </button>
                )}
              </div>
            ) : (
              <button
                type="button"
                onClick={closeQuickAdd}
                className="ledger-btn-ghost px-4 py-2 rounded-lg text-sm cursor-pointer"
              >
                Cancelar
              </button>
            )}

            <button
              type="submit"
              disabled={saving}
              className="ledger-btn-primary px-5 py-2.5 rounded-lg text-xs sm:text-sm flex items-center gap-2 disabled:opacity-60 cursor-pointer ml-auto"
            >
              {saving && <Loader2 className="w-4 h-4 animate-spin" />}
              {editingTransaction ? "Guardar cambios" : "Guardar movimiento"}
            </button>
          </div>
            </form>
          )}
        </ViewTransition>
      </div>
    </div>
  );
}
