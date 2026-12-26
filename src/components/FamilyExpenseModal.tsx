"use client";

import {
  startTransition,
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  ViewTransition,
} from "react";
import Link from "next/link";
import {
  AlertCircle,
  Camera,
  Check,
  CheckCircle2,
  ChevronDown,
  Flame,
  Home,
  ListChecks,
  Loader2,
  Lock,
  Plus,
  Receipt,
  RotateCcw,
  ShoppingCart,
  Sparkles,
  Trash2,
  Upload,
  X,
} from "lucide-react";
import { useFinance } from "@/context/FinanceContext";
import { formatCurrency } from "@/lib/format";
import type { Currency, ShoppingPriority } from "@/types/database";

const STORES = [
  { id: "chino", label: "Chino / Almacén" },
  { id: "mayorista", label: "Mayorista" },
  { id: "supermercado", label: "Supermercado" },
  { id: "verduleria", label: "Verdulería" },
  { id: "carniceria", label: "Carnicería" },
  { id: "farmacia", label: "Farmacia / Limpieza" },
  { id: "ferreteria", label: "Ferretería / Casa" },
  { id: "otros", label: "Otros" },
];

const ACTIVE_LIST_STORAGE_KEY = "controlatuti_active_shopping_scope";

interface TicketItem {
  label: string;
  quantity: string | null;
  price: number | null;
}

interface MatchedShoppingItem {
  shopping_item_id: string;
  matched_ticket_label: string;
  confidence: "high" | "medium";
}

interface GroceryScanResponse {
  extraction: {
    merchant_name: string;
    amount: number;
    currency: Currency;
    date: string;
    notes: string | null;
    confidence: "high" | "medium" | "low";
    ticket_items: TicketItem[];
    matched_shopping_items: MatchedShoppingItem[];
  };
  resolved: {
    category_id: string | null;
    category_name: string | null;
    account_id: string | null;
    account_name: string | null;
    date: string;
  };
}

function getStoreShort(storeId: string): string {
  return STORES.find((s) => s.id === storeId)?.label ?? storeId;
}

export function FamilyExpenseModal() {
  const { familyQuickOpen, familyQuickInitialTab, closeFamilyQuick } =
    useFinance();

  if (!familyQuickOpen) return null;

  return (
    <ViewTransition
      name="family-quick-modal"
      enter="vt-modal"
      exit="vt-modal"
      share="vt-modal"
      update="vt-modal"
    >
      <FamilyExpenseModalBody
        initialTab={familyQuickInitialTab}
        onClose={closeFamilyQuick}
      />
    </ViewTransition>
  );
}

function FamilyExpenseModalBody({
  initialTab,
  onClose,
}: {
  initialTab: "ticket" | "list";
  onClose: () => void;
}) {
  const {
    todayISO,
    families,
    shoppingItems,
    categories,
    accounts,
    addShoppingItem,
    toggleShoppingItem,
    deleteShoppingItem,
    removeShoppingItems,
    addTransaction,
  } = useFinance();

  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const cameraInputRef = useRef<HTMLInputElement | null>(null);
  const itemInputRef = useRef<HTMLInputElement | null>(null);

  const [tab, setTab] = useState<"list" | "ticket">(initialTab);

  // Elegir familia por defecto (última usada o la primera familia disponible; si no hay, personal)
  const [scope, setScope] = useState<string>(() => {
    if (typeof window !== "undefined") {
      try {
        const saved = window.localStorage.getItem(ACTIVE_LIST_STORAGE_KEY);
        if (
          saved &&
          (saved === "personal" || families.some((f) => f.id === saved))
        ) {
          return saved;
        }
      } catch {
        // ignore
      }
    }
    return families[0]?.id ?? "personal";
  });

  const activeFamily = useMemo(
    () => (scope === "personal" ? null : families.find((f) => f.id === scope) ?? null),
    [scope, families]
  );
  const effectiveFamilyId = activeFamily?.id ?? null;

  const pendingItems = useMemo(() => {
    return shoppingItems
      .filter(
        (i) => !i.is_checked && (i.family_id ?? null) === effectiveFamilyId
      )
      .sort((a, b) => {
        if (a.priority === "urgent" && b.priority !== "urgent") return -1;
        if (b.priority === "urgent" && a.priority !== "urgent") return 1;
        return b.created_at.localeCompare(a.created_at);
      });
  }, [shoppingItems, effectiveFamilyId]);

  const expenseCategories = useMemo(
    () => categories.filter((c) => c.type === "expense"),
    [categories]
  );
  const activeAccounts = useMemo(
    () => accounts.filter((a) => !a.is_archived),
    [accounts]
  );

  // ---- Estado Tab 1: Lista rápida (+ / -) ----
  const [newName, setNewName] = useState("");
  const [newQty, setNewQty] = useState("1");
  const [newStore, setNewStore] = useState("chino");
  const [newPriority, setNewPriority] = useState<ShoppingPriority>("normal");
  const [addingItem, setAddingItem] = useState(false);
  const [listError, setListError] = useState<string | null>(null);

  // ---- Estado Tab 2: Ticket del súper (IA -> Gasto + sacar de lista) ----
  const [dragging, setDragging] = useState(false);
  const [scanning, setScanning] = useState(false);
  const [scanError, setScanError] = useState<string | null>(null);
  const [scanResult, setScanResult] = useState<GroceryScanResponse | null>(null);
  const [showRawTicketItems, setShowRawTicketItems] = useState(false);

  // Campos editables del gasto extraído
  const [txMerchant, setTxMerchant] = useState("");
  const [txAmount, setTxAmount] = useState("");
  const [txCurrency, setTxCurrency] = useState<Currency>("ARS");
  const [txDate, setTxDate] = useState(todayISO);
  const [txCategoryId, setTxCategoryId] = useState("");
  const [txAccountId, setTxAccountId] = useState("");
  const [selectedRemoveIds, setSelectedRemoveIds] = useState<string[]>([]);
  const [savingAll, setSavingAll] = useState(false);
  const [doneSummary, setDoneSummary] = useState<{
    merchant: string;
    amount: number;
    currency: Currency;
    removedCount: number;
  } | null>(null);

  function handleScopeChange(nextScope: string) {
    setScope(nextScope);
    setScanResult(null);
    setScanError(null);
    setDoneSummary(null);
    try {
      window.localStorage.setItem(ACTIVE_LIST_STORAGE_KEY, nextScope);
    } catch {
      // ignore
    }
  }

  async function handleQuickAddItem(e: React.FormEvent) {
    e.preventDefault();
    setListError(null);
    const clean = newName.trim();
    if (!clean) {
      setListError("Escribí qué falta comprar.");
      itemInputRef.current?.focus();
      return;
    }
    setAddingItem(true);
    try {
      await addShoppingItem({
        name: clean,
        quantity: newQty.trim() || "1",
        store: newStore,
        priority: newPriority,
        family_id: effectiveFamilyId,
      });
      setNewName("");
      setNewQty("1");
      setNewPriority("normal");
      itemInputRef.current?.focus();
    } catch {
      setListError("No pudimos agregar el producto. Intentá de nuevo.");
    } finally {
      setAddingItem(false);
    }
  }

  const analyzeFile = useCallback(
    async (file: File) => {
      setScanError(null);
      setDoneSummary(null);
      setScanning(true);
      setScanResult(null);
      setShowRawTicketItems(false);

      try {
        const fd = new FormData();
        fd.append("file", file);
        if (effectiveFamilyId) {
          fd.append("family_id", effectiveFamilyId);
        }

        const res = await fetch("/api/receipts/scan-grocery", {
          method: "POST",
          body: fd,
        });
        const data = (await res.json().catch(() => ({}))) as GroceryScanResponse & {
          error?: string;
        };

        if (!res.ok) {
          setScanError(
            data.error || "No pudimos analizar el ticket. Probá con otra foto."
          );
          return;
        }

        setScanResult(data);
        setTxMerchant(data.extraction.merchant_name);
        setTxAmount(
          data.extraction.amount > 0 ? String(data.extraction.amount) : ""
        );
        setTxCurrency(data.extraction.currency);
        setTxDate(data.resolved.date || todayISO);
        setTxCategoryId(
          data.resolved.category_id ??
            expenseCategories.find((c) => c.slug === "supermercado")?.id ??
            expenseCategories[0]?.id ??
            ""
        );
        setTxAccountId(
          data.resolved.account_id ??
            activeAccounts.find((a) => a.currency === data.extraction.currency)
              ?.id ??
            activeAccounts[0]?.id ??
            ""
        );
        setSelectedRemoveIds(
          data.extraction.matched_shopping_items.map((m) => m.shopping_item_id)
        );
      } catch {
        setScanError("Error de conexión al analizar el ticket.");
      } finally {
        setScanning(false);
      }
    },
    [effectiveFamilyId, todayISO, expenseCategories, activeAccounts]
  );

  // Soporte Ctrl+V para pegar capturas o fotos del ticket cuando estás en la pestaña Ticket
  useEffect(() => {
    if (tab !== "ticket") return;
    function onPaste(e: ClipboardEvent) {
      const items = e.clipboardData?.items;
      if (!items) return;
      for (const item of items) {
        if (item.kind === "file") {
          const f = item.getAsFile();
          if (f) {
            e.preventDefault();
            analyzeFile(f);
            break;
          }
        }
      }
    }
    window.addEventListener("paste", onPaste);
    return () => window.removeEventListener("paste", onPaste);
  }, [tab, analyzeFile]);

  // Cerrar con Escape
  useEffect(() => {
    function onKeyDown(e: KeyboardEvent) {
      if (e.key === "Escape") onClose();
    }
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [onClose]);

  function toggleRemoveSelection(id: string) {
    setSelectedRemoveIds((prev) =>
      prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]
    );
  }

  async function handleConfirmExpenseAndList(e: React.FormEvent) {
    e.preventDefault();
    setScanError(null);
    const parsedAmount = Number(txAmount.replace(",", "."));
    if (!Number.isFinite(parsedAmount) || parsedAmount <= 0) {
      setScanError("Ingresá un monto total válido para registrar el gasto.");
      return;
    }

    setSavingAll(true);
    try {
      const removedNames = pendingItems
        .filter((i) => selectedRemoveIds.includes(i.id))
        .map((i) => i.name);

      const notesParts: string[] = [];
      if (removedNames.length > 0) {
        notesParts.push(`Lista comprada: ${removedNames.join(", ")}`);
      } else if (scanResult?.extraction.notes) {
        notesParts.push(scanResult.extraction.notes);
      }

      await addTransaction({
        type: "expense",
        amount: parsedAmount,
        currency: txCurrency,
        category_id: txCategoryId || null,
        account_id: txAccountId || null,
        date: txDate || todayISO,
        description: txMerchant.trim() || "Compra supermercado",
        notes: notesParts.join(" · ").slice(0, 280) || null,
      });

      if (selectedRemoveIds.length > 0) {
        await removeShoppingItems(selectedRemoveIds);
      }

      setDoneSummary({
        merchant: txMerchant.trim() || "Compra supermercado",
        amount: parsedAmount,
        currency: txCurrency,
        removedCount: selectedRemoveIds.length,
      });
      setScanResult(null);
    } catch {
      setScanError("No pudimos guardar el gasto. Intentá nuevamente.");
    } finally {
      setSavingAll(false);
    }
  }

  const matchedMap = useMemo(() => {
    const map = new Map<string, MatchedShoppingItem>();
    for (const m of scanResult?.extraction.matched_shopping_items ?? []) {
      map.set(m.shopping_item_id, m);
    }
    return map;
  }, [scanResult]);

  // Ordenar lista pendiente mostrando primero las coincidencias detectadas en el ticket
  const orderedPendingForReview = useMemo(() => {
    return [...pendingItems].sort((a, b) => {
      const aMatch = matchedMap.has(a.id) ? 0 : 1;
      const bMatch = matchedMap.has(b.id) ? 0 : 1;
      return aMatch - bMatch;
    });
  }, [pendingItems, matchedMap]);

  return (
    <div
      className="fixed inset-0 z-50 bg-[var(--backdrop)] flex items-end sm:items-center justify-center p-0 sm:p-4"
      onClick={onClose}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-label="Gasto Familiar y Lista de compras"
        className="w-full sm:max-w-xl bg-[var(--bg-surface)] border border-[var(--border-hairline)] rounded-t-2xl sm:rounded-xl max-h-[92vh] flex flex-col overflow-hidden crossfade-enter"
        style={{ boxShadow: "var(--modal-shadow)" }}
        onClick={(e) => e.stopPropagation()}
      >
        {/* Cabecera */}
        <div className="px-5 sm:px-6 pt-5 pb-4 border-b border-[var(--border-hairline)] space-y-3.5 shrink-0">
          <div className="flex items-start justify-between gap-3">
            <div>
              <h2 className="font-editorial text-2xl font-medium tracking-[-0.02em] text-[var(--ink)]">
                Gasto Familiar
              </h2>
              <p className="text-xs text-[var(--ink-muted)] mt-0.5">
                Anotá o sacá productos de la lista, o subí el ticket del súper
                para registrar el gasto y tachar lo que compraste.
              </p>
            </div>
            <button
              type="button"
              onClick={onClose}
              aria-label="Cerrar"
              className="p-1.5 rounded-lg text-[var(--ink-muted)] hover:bg-[var(--bg-hover)] hover:text-[var(--ink)] cursor-pointer shrink-0"
            >
              <X className="w-4 h-4" />
            </button>
          </div>

          {/* Selector de lista (Familia vs Personal) */}
          <div className="flex flex-wrap items-center gap-1.5">
            {families.map((fam) => {
              const active = scope === fam.id;
              return (
                <button
                  key={fam.id}
                  type="button"
                  onClick={() => handleScopeChange(fam.id)}
                  className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md text-xs font-medium border transition-colors cursor-pointer ${
                    active
                      ? "bg-[var(--accent-soft)] text-[var(--accent-text)] border-[var(--accent-border)] font-semibold"
                      : "bg-[var(--bg-rail)] text-[var(--ink-secondary)] border-[var(--border-hairline)] hover:text-[var(--ink)]"
                  }`}
                >
                  <Home className="w-3 h-3" />
                  <span className="truncate max-w-[140px]">{fam.name}</span>
                </button>
              );
            })}
            <button
              type="button"
              onClick={() => handleScopeChange("personal")}
              className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md text-xs font-medium border transition-colors cursor-pointer ${
                scope === "personal"
                  ? "bg-[var(--accent-soft)] text-[var(--accent-text)] border-[var(--accent-border)] font-semibold"
                  : "bg-[var(--bg-rail)] text-[var(--ink-secondary)] border-[var(--border-hairline)] hover:text-[var(--ink)]"
              }`}
            >
              <Lock className="w-3 h-3" />
              <span>Mi lista personal</span>
            </button>
          </div>

          {/* Tabs: Lista rápida vs Ticket del súper */}
          <div
            role="tablist"
            className="grid grid-cols-2 p-1 rounded-lg bg-[var(--bg-rail)] border border-[var(--border-hairline)]"
          >
            <button
              type="button"
              role="tab"
              aria-selected={tab === "list"}
              onClick={() => startTransition(() => setTab("list"))}
              className={`py-2 px-3 rounded-md text-xs font-semibold inline-flex items-center justify-center gap-1.5 transition-colors cursor-pointer ${
                tab === "list"
                  ? "bg-[var(--bg-surface)] text-[var(--ink)] border border-[var(--border-hairline)]"
                  : "text-[var(--ink-secondary)] hover:text-[var(--ink)] border border-transparent"
              }`}
            >
              <ListChecks className="w-3.5 h-3.5" />
              <span>Lista rápida ({pendingItems.length})</span>
            </button>

            <button
              type="button"
              role="tab"
              aria-selected={tab === "ticket"}
              onClick={() => startTransition(() => setTab("ticket"))}
              className={`py-2 px-3 rounded-md text-xs font-semibold inline-flex items-center justify-center gap-1.5 transition-colors cursor-pointer ${
                tab === "ticket"
                  ? "bg-[var(--bg-surface)] text-[var(--ink)] border border-[var(--border-hairline)]"
                  : "text-[var(--ink-secondary)] hover:text-[var(--ink)] border border-transparent"
              }`}
            >
              <Receipt className="w-3.5 h-3.5 text-[var(--accent)]" />
              <span>Subir ticket del súper</span>
            </button>
          </div>
        </div>

        {/* Cuerpo scrollable */}
        <div className="flex-1 overflow-y-auto px-5 sm:px-6 py-4">
          <ViewTransition
            key={tab}
            name="family-quick-tab"
            enter="vt-crossfade"
            exit="vt-crossfade"
            share="vt-crossfade"
            update="vt-crossfade"
          >
            <div className="crossfade-enter">
              {tab === "list" ? (
                <div className="space-y-4">
                  {/* Form rápido para agregar */}
                  <form onSubmit={handleQuickAddItem} className="space-y-2.5">
                    <div className="flex gap-2">
                      <input
                        ref={itemInputRef}
                        type="text"
                        maxLength={140}
                        value={newName}
                        onChange={(e) => {
                          setNewName(e.target.value);
                          if (listError) setListError(null);
                        }}
                        placeholder="Ej: Yerba, aceite, papel higiénico..."
                        className="ledger-input flex-1 h-10 px-3 rounded-lg text-sm"
                      />
                      <button
                        type="submit"
                        disabled={addingItem}
                        className="ledger-btn-primary h-10 px-3.5 rounded-lg text-xs inline-flex items-center gap-1 shrink-0 cursor-pointer disabled:opacity-50"
                      >
                        {addingItem ? (
                          <Loader2 className="w-3.5 h-3.5 animate-spin" />
                        ) : (
                          <Plus className="w-4 h-4" />
                        )}
                        <span>Agregar</span>
                      </button>
                    </div>

                    <div className="grid grid-cols-12 gap-2">
                      <select
                        value={newStore}
                        onChange={(e) => setNewStore(e.target.value)}
                        aria-label="Comercio"
                        className="ledger-input col-span-5 h-9 px-2.5 rounded-lg text-xs"
                      >
                        {STORES.map((s) => (
                          <option key={s.id} value={s.id}>
                            {s.label}
                          </option>
                        ))}
                      </select>

                      <input
                        type="text"
                        maxLength={40}
                        value={newQty}
                        onChange={(e) => setNewQty(e.target.value)}
                        aria-label="Cantidad"
                        placeholder="Cant. (1)"
                        className="ledger-input col-span-3 h-9 px-2.5 rounded-lg text-xs"
                      />

                      <button
                        type="button"
                        aria-pressed={newPriority === "urgent"}
                        onClick={() =>
                          setNewPriority((p) =>
                            p === "urgent" ? "normal" : "urgent"
                          )
                        }
                        className={`col-span-4 h-9 px-2.5 rounded-lg text-xs font-medium inline-flex items-center justify-center gap-1 border transition-colors cursor-pointer ${
                          newPriority === "urgent"
                            ? "bg-[var(--warning-soft)] border-[var(--warning-border)] text-[var(--warning)] font-semibold"
                            : "bg-[var(--bg-canvas)] border-[var(--border-hairline)] text-[var(--ink-secondary)] hover:text-[var(--ink)]"
                        }`}
                      >
                        <Flame className="w-3.5 h-3.5" />
                        Urgente
                      </button>
                    </div>

                    {listError && (
                      <p className="text-xs font-medium text-[var(--negative)] flex items-center gap-1.5">
                        <AlertCircle className="w-3.5 h-3.5" />
                        {listError}
                      </p>
                    )}
                  </form>

                  {/* Lista actual para tildar o sacar */}
                  <div className="rounded-xl border border-[var(--border-hairline)] overflow-hidden">
                    <div className="px-4 py-2.5 bg-[var(--bg-subtle)] border-b border-[var(--border-hairline)] flex items-center justify-between text-xs">
                      <span className="font-semibold text-[var(--ink)]">
                        Pendientes en{" "}
                        {activeFamily ? activeFamily.name : "tu lista personal"}
                      </span>
                      <span className="font-mono text-[var(--ink-muted)] tabular-nums">
                        {pendingItems.length}
                      </span>
                    </div>

                    {pendingItems.length === 0 ? (
                      <div className="px-4 py-8 text-center">
                        <ShoppingCart className="w-5 h-5 text-[var(--ink-muted)] mx-auto mb-2" />
                        <p className="text-xs font-medium text-[var(--ink)]">
                          No hay productos pendientes en esta lista.
                        </p>
                        <p className="text-[11px] text-[var(--ink-muted)] mt-0.5">
                          Anotá algo arriba o cambiá a la pestaña de ticket del
                          súper.
                        </p>
                      </div>
                    ) : (
                      <div className="divide-y divide-[var(--border-hairline)] max-h-[260px] overflow-y-auto">
                        {pendingItems.map((item) => (
                          <div
                            key={item.id}
                            className="px-4 py-2.5 flex items-center justify-between gap-2.5 hover:bg-[var(--bg-subtle)] transition-colors"
                          >
                            <button
                              type="button"
                              onClick={() => toggleShoppingItem(item.id)}
                              className="flex items-center gap-2.5 min-w-0 flex-1 text-left cursor-pointer"
                            >
                              <span
                                className={`w-4.5 h-4.5 rounded border flex items-center justify-center shrink-0 ${
                                  item.priority === "urgent"
                                    ? "border-[var(--warning)] bg-[var(--warning-soft)]"
                                    : "border-[var(--border-strong)] bg-[var(--bg-surface)]"
                                }`}
                              />
                              <div className="min-w-0">
                                <div className="flex items-center gap-1.5 flex-wrap">
                                  <span className="text-sm font-medium text-[var(--ink)] truncate">
                                    {item.name}
                                  </span>
                                  {item.quantity && item.quantity !== "1" && (
                                    <span className="px-1.5 py-0.5 rounded bg-[var(--bg-rail)] text-[11px] font-mono text-[var(--ink-secondary)]">
                                      {item.quantity}
                                    </span>
                                  )}
                                </div>
                                <p className="text-[11px] text-[var(--ink-muted)] truncate">
                                  {getStoreShort(item.store)}
                                  {activeFamily && item.added_by_name
                                    ? ` · Agregó ${item.added_by_name}`
                                    : ""}
                                </p>
                              </div>
                            </button>

                            <button
                              type="button"
                              onClick={() => deleteShoppingItem(item.id)}
                              title="Sacar de la lista"
                              aria-label={`Sacar ${item.name}`}
                              className="p-1.5 rounded-lg text-[var(--ink-muted)] hover:text-[var(--negative)] hover:bg-[var(--negative-soft)] transition-colors cursor-pointer shrink-0"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>

                  <div className="flex items-center justify-between text-xs pt-1">
                    <Link
                      href="/compras"
                      onClick={onClose}
                      className="ledger-link font-medium"
                    >
                      Abrir vista completa de Compras →
                    </Link>
                    <button
                      type="button"
                      onClick={() => startTransition(() => setTab("ticket"))}
                      className="text-[var(--accent-text)] font-medium hover:underline cursor-pointer"
                    >
                      ¿Ya volviste del súper? Subir ticket
                    </button>
                  </div>
                </div>
              ) : doneSummary ? (
                <div className="py-6 text-center space-y-4">
                  <div className="w-12 h-12 rounded-full bg-[var(--positive-soft)] border border-[var(--positive-border)] text-[var(--positive)] flex items-center justify-center mx-auto">
                    <CheckCircle2 className="w-6 h-6" />
                  </div>
                  <div className="space-y-1">
                    <h3 className="font-editorial text-2xl font-medium text-[var(--ink)]">
                      ¡Listo! Gasto y lista actualizados
                    </h3>
                    <p className="text-sm text-[var(--ink-secondary)]">
                      Se anotó{" "}
                      <strong className="text-[var(--ink)]">
                        {doneSummary.merchant}
                      </strong>{" "}
                      por{" "}
                      <strong className="text-[var(--ink)] tabular-nums">
                        {formatCurrency(
                          doneSummary.amount,
                          doneSummary.currency
                        )}
                      </strong>
                      {doneSummary.removedCount > 0
                        ? ` y se sacaron ${doneSummary.removedCount} ${
                            doneSummary.removedCount === 1
                              ? "producto"
                              : "productos"
                          } de la lista.`
                        : "."}
                    </p>
                  </div>
                  <div className="flex items-center justify-center gap-2 pt-2">
                    <button
                      type="button"
                      onClick={() => {
                        setDoneSummary(null);
                        setScanResult(null);
                      }}
                      className="ledger-btn-secondary h-9 px-3.5 rounded-lg text-xs inline-flex items-center gap-1.5 cursor-pointer"
                    >
                      <RotateCcw className="w-3.5 h-3.5" />
                      Subir otro ticket
                    </button>
                    <button
                      type="button"
                      onClick={onClose}
                      className="ledger-btn-primary h-9 px-4 rounded-lg text-xs cursor-pointer"
                    >
                      Cerrar
                    </button>
                  </div>
                </div>
              ) : !scanResult ? (
                <div className="space-y-4">
                  {scanError && (
                    <div
                      role="alert"
                      className="rounded-lg bg-[var(--negative-soft)] border border-[var(--negative-border)] p-3 text-xs font-medium text-[var(--negative)] flex items-start gap-2"
                    >
                      <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
                      <span>{scanError}</span>
                    </div>
                  )}

                  <div
                    onDragOver={(e) => {
                      e.preventDefault();
                      setDragging(true);
                    }}
                    onDragLeave={() => setDragging(false)}
                    onDrop={(e) => {
                      e.preventDefault();
                      setDragging(false);
                      const f = e.dataTransfer.files?.[0];
                      if (f) analyzeFile(f);
                    }}
                    className={`rounded-xl border-2 border-dashed p-6 sm:p-8 text-center transition-colors ${
                      dragging
                        ? "border-[var(--accent)] bg-[var(--accent-soft)]/50"
                        : "border-[var(--border-strong)] bg-[var(--bg-canvas)]"
                    }`}
                  >
                    {scanning ? (
                      <div className="py-4 space-y-3">
                        <Loader2 className="w-7 h-7 animate-spin text-[var(--accent)] mx-auto" />
                        <div>
                          <p className="text-sm font-semibold text-[var(--ink)]">
                            Leyendo ticket y cruzando con tu lista...
                          </p>
                          <p className="text-xs text-[var(--ink-muted)] mt-1">
                            Detectando comercio, total y qué productos de{" "}
                            {activeFamily ? activeFamily.name : "tu lista"} ya
                            compraste.
                          </p>
                        </div>
                      </div>
                    ) : (
                      <div className="space-y-4">
                        <div className="w-11 h-11 rounded-xl bg-[var(--accent-soft)] border border-[var(--accent-border)] text-[var(--accent)] flex items-center justify-center mx-auto">
                          <Sparkles className="w-5 h-5" />
                        </div>
                        <div className="space-y-1">
                          <p className="text-sm font-semibold text-[var(--ink)]">
                            Subí la foto o PDF del ticket del súper / chino /
                            mayorista
                          </p>
                          <p className="text-xs text-[var(--ink-muted)] max-w-sm mx-auto">
                            La IA anota el gasto y detecta automáticamente qué
                            productos de tu lista ({pendingItems.length}{" "}
                            pendientes) ya compraste para sacarlos.
                          </p>
                        </div>

                        <div className="flex flex-wrap items-center justify-center gap-2">
                          <button
                            type="button"
                            onClick={() => fileInputRef.current?.click()}
                            className="ledger-btn-primary h-9 px-4 rounded-lg text-xs inline-flex items-center gap-1.5 cursor-pointer"
                          >
                            <Upload className="w-3.5 h-3.5" />
                            <span>Elegir foto o PDF</span>
                          </button>

                          <button
                            type="button"
                            onClick={() => cameraInputRef.current?.click()}
                            className="ledger-btn-secondary h-9 px-3.5 rounded-lg text-xs inline-flex items-center gap-1.5 cursor-pointer sm:hidden"
                          >
                            <Camera className="w-3.5 h-3.5" />
                            <span>Sacar foto</span>
                          </button>
                        </div>

                        <p className="text-[11px] text-[var(--ink-muted)]">
                          También podés arrastrar el archivo acá o pegarlo con{" "}
                          <kbd className="px-1.5 py-0.5 rounded bg-[var(--bg-rail)] border border-[var(--border-hairline)] font-mono text-[10px]">
                            Ctrl+V
                          </kbd>
                        </p>
                      </div>
                    )}

                    <input
                      ref={fileInputRef}
                      type="file"
                      accept="image/*,application/pdf"
                      className="hidden"
                      onChange={(e) => {
                        const f = e.target.files?.[0];
                        if (f) analyzeFile(f);
                        e.target.value = "";
                      }}
                    />
                    <input
                      ref={cameraInputRef}
                      type="file"
                      accept="image/*"
                      capture="environment"
                      className="hidden"
                      onChange={(e) => {
                        const f = e.target.files?.[0];
                        if (f) analyzeFile(f);
                        e.target.value = "";
                      }}
                    />
                  </div>
                </div>
              ) : (
                <form
                  onSubmit={handleConfirmExpenseAndList}
                  className="space-y-4"
                >
                  {scanError && (
                    <div
                      role="alert"
                      className="rounded-lg bg-[var(--negative-soft)] border border-[var(--negative-border)] p-3 text-xs font-medium text-[var(--negative)] flex items-start gap-2"
                    >
                      <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
                      <span>{scanError}</span>
                    </div>
                  )}

                  {/* 1. Datos del gasto a registrar */}
                  <div className="rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-canvas)] p-4 space-y-3">
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-xs font-semibold uppercase tracking-[0.06em] text-[var(--ink-muted)]">
                        1. Gasto a registrar
                      </span>
                      <button
                        type="button"
                        onClick={() => setScanResult(null)}
                        className="text-xs text-[var(--ink-muted)] hover:text-[var(--ink)] inline-flex items-center gap-1 cursor-pointer"
                      >
                        <RotateCcw className="w-3 h-3" />
                        Otro ticket
                      </button>
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-12 gap-2.5">
                      <div className="sm:col-span-7">
                        <label className="block text-[11px] font-medium text-[var(--ink-secondary)] mb-1">
                          Comercio / Descripción
                        </label>
                        <input
                          type="text"
                          required
                          value={txMerchant}
                          onChange={(e) => setTxMerchant(e.target.value)}
                          className="ledger-input w-full h-9 px-3 rounded-lg text-sm"
                        />
                      </div>

                      <div className="sm:col-span-5">
                        <label className="block text-[11px] font-medium text-[var(--ink-secondary)] mb-1">
                          Total pagado ({txCurrency})
                        </label>
                        <input
                          type="number"
                          required
                          min="0.01"
                          step="any"
                          inputMode="decimal"
                          value={txAmount}
                          onChange={(e) => setTxAmount(e.target.value)}
                          className="ledger-input w-full h-9 px-3 rounded-lg text-sm font-mono tabular-nums"
                        />
                      </div>
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                      <div>
                        <label className="block text-[11px] font-medium text-[var(--ink-secondary)] mb-1">
                          Fecha
                        </label>
                        <input
                          type="date"
                          required
                          value={txDate}
                          onChange={(e) => setTxDate(e.target.value)}
                          className="ledger-input w-full h-9 px-2.5 rounded-lg text-xs"
                        />
                      </div>

                      <div>
                        <label className="block text-[11px] font-medium text-[var(--ink-secondary)] mb-1">
                          Categoría
                        </label>
                        <select
                          value={txCategoryId}
                          onChange={(e) => setTxCategoryId(e.target.value)}
                          className="ledger-input w-full h-9 px-2.5 rounded-lg text-xs"
                        >
                          {expenseCategories.map((c) => (
                            <option key={c.id} value={c.id}>
                              {c.name}
                            </option>
                          ))}
                        </select>
                      </div>

                      <div>
                        <label className="block text-[11px] font-medium text-[var(--ink-secondary)] mb-1">
                          Cuenta
                        </label>
                        <select
                          value={txAccountId}
                          onChange={(e) => setTxAccountId(e.target.value)}
                          className="ledger-input w-full h-9 px-2.5 rounded-lg text-xs"
                        >
                          {activeAccounts.map((a) => (
                            <option key={a.id} value={a.id}>
                              {a.name} ({a.currency})
                            </option>
                          ))}
                        </select>
                      </div>
                    </div>
                  </div>

                  {/* 2. Productos de tu lista detectados en el ticket */}
                  <div className="rounded-xl border border-[var(--border-hairline)] overflow-hidden">
                    <div className="px-4 py-3 bg-[var(--bg-subtle)] border-b border-[var(--border-hairline)] flex items-center justify-between gap-2">
                      <div>
                        <p className="text-xs font-semibold text-[var(--ink)]">
                          2. Sacar de{" "}
                          {activeFamily
                            ? activeFamily.name
                            : "tu lista personal"}
                        </p>
                        <p className="text-[11px] text-[var(--ink-muted)] mt-0.5">
                          {matchedMap.size > 0
                            ? `Detectamos ${matchedMap.size} ${
                                matchedMap.size === 1
                                  ? "producto coincidente"
                                  : "productos coincidentes"
                              } en el ticket. Tildá o destildá antes de guardar.`
                            : "No hubo coincidencias automáticas, pero podés tildar manualmente los que compraste."}
                        </p>
                      </div>
                      <span className="px-2 py-0.5 rounded-md bg-[var(--accent-soft)] border border-[var(--accent-border)] text-[11px] font-mono font-semibold text-[var(--accent-text)] shrink-0">
                        {selectedRemoveIds.length} a sacar
                      </span>
                    </div>

                    {orderedPendingForReview.length === 0 ? (
                      <p className="px-4 py-5 text-xs text-[var(--ink-muted)] text-center">
                        No había productos pendientes en esta lista; se va a
                        registrar solo el gasto.
                      </p>
                    ) : (
                      <div className="divide-y divide-[var(--border-hairline)] max-h-[200px] overflow-y-auto">
                        {orderedPendingForReview.map((item) => {
                          const match = matchedMap.get(item.id);
                          const selected = selectedRemoveIds.includes(item.id);
                          return (
                            <button
                              key={item.id}
                              type="button"
                              onClick={() => toggleRemoveSelection(item.id)}
                              className={`w-full px-4 py-2.5 flex items-start gap-2.5 text-left transition-colors cursor-pointer ${
                                selected
                                  ? "bg-[var(--accent-soft)]/45"
                                  : "hover:bg-[var(--bg-subtle)]"
                              }`}
                            >
                              <span
                                className={`mt-0.5 w-4.5 h-4.5 rounded border flex items-center justify-center shrink-0 transition-colors ${
                                  selected
                                    ? "bg-[var(--accent)] border-[var(--accent)] text-[var(--accent-ink)]"
                                    : "border-[var(--border-strong)] bg-[var(--bg-surface)]"
                                }`}
                              >
                                {selected && (
                                  <Check className="w-3 h-3 stroke-[2.6]" />
                                )}
                              </span>
                              <div className="min-w-0 flex-1">
                                <div className="flex items-center gap-1.5 flex-wrap">
                                  <span className="text-xs sm:text-sm font-medium text-[var(--ink)]">
                                    {item.name}
                                  </span>
                                  {match && (
                                    <span className="px-1.5 py-0.5 rounded bg-[var(--accent-soft)] border border-[var(--accent-border)] text-[10px] font-medium text-[var(--accent-text)] truncate max-w-[200px]">
                                      Ticket: {match.matched_ticket_label}
                                    </span>
                                  )}
                                </div>
                                <p className="text-[11px] text-[var(--ink-muted)]">
                                  {getStoreShort(item.store)}
                                  {item.quantity && item.quantity !== "1"
                                    ? ` · ${item.quantity}`
                                    : ""}
                                </p>
                              </div>
                            </button>
                          );
                        })}
                      </div>
                    )}
                  </div>

                  {/* Detalle colapsable de ítems leídos del ticket */}
                  {scanResult.extraction.ticket_items.length > 0 && (
                    <div className="rounded-lg border border-[var(--border-hairline)] overflow-hidden">
                      <button
                        type="button"
                        onClick={() => setShowRawTicketItems((v) => !v)}
                        className="w-full px-3.5 py-2 bg-[var(--bg-canvas)] flex items-center justify-between text-xs text-[var(--ink-secondary)] hover:text-[var(--ink)] cursor-pointer"
                      >
                        <span>
                          Ver {scanResult.extraction.ticket_items.length}{" "}
                          productos leídos del ticket
                        </span>
                        <ChevronDown
                          className={`w-3.5 h-3.5 transition-transform ${
                            showRawTicketItems ? "rotate-180" : ""
                          }`}
                        />
                      </button>
                      {showRawTicketItems && (
                        <ul className="px-3.5 py-2.5 border-t border-[var(--border-hairline)] space-y-1 max-h-[140px] overflow-y-auto text-xs">
                          {scanResult.extraction.ticket_items.map((ti, idx) => (
                            <li
                              key={`${ti.label}-${idx}`}
                              className="flex items-center justify-between gap-2 text-[var(--ink-secondary)]"
                            >
                              <span className="truncate">
                                {ti.label}
                                {ti.quantity ? ` (${ti.quantity})` : ""}
                              </span>
                              {ti.price != null && (
                                <span className="font-mono tabular-nums text-[var(--ink-muted)] shrink-0">
                                  {formatCurrency(ti.price, txCurrency)}
                                </span>
                              )}
                            </li>
                          ))}
                        </ul>
                      )}
                    </div>
                  )}

                  {/* Botón final */}
                  <div className="flex items-center justify-end gap-2 pt-1">
                    <button
                      type="button"
                      onClick={onClose}
                      className="ledger-btn-secondary h-10 px-4 rounded-lg text-xs cursor-pointer"
                    >
                      Cancelar
                    </button>
                    <button
                      type="submit"
                      disabled={savingAll}
                      className="ledger-btn-primary h-10 px-4 rounded-lg text-xs sm:text-sm inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
                    >
                      {savingAll ? (
                        <Loader2 className="w-4 h-4 animate-spin" />
                      ) : (
                        <Check className="w-4 h-4" />
                      )}
                      <span>
                        {selectedRemoveIds.length > 0
                          ? `Registrar gasto y sacar ${selectedRemoveIds.length} de la lista`
                          : "Registrar gasto"}
                      </span>
                    </button>
                  </div>
                </form>
              )}
            </div>
          </ViewTransition>
        </div>
      </div>
    </div>
  );
}
