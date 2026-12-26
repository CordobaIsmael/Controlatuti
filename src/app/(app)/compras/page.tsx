"use client";

import {
  startTransition,
  useMemo,
  useRef,
  useState,
  ViewTransition,
} from "react";
import {
  AlertCircle,
  Check,
  Copy,
  Flame,
  Loader2,
  Pencil,
  Plus,
  Receipt,
  Search,
  ShoppingBag,
  ShoppingCart,
  Store,
  Trash2,
  X,
} from "lucide-react";
import { useFinance } from "@/context/FinanceContext";
import { formatCurrency } from "@/lib/format";
import type { ShoppingItem, ShoppingPriority } from "@/types/database";

interface StoreOption {
  id: string;
  label: string;
  shortLabel: string;
}

const SHOPPING_STORES: StoreOption[] = [
  { id: "chino", label: "Chino / Almacén", shortLabel: "Chino" },
  { id: "mayorista", label: "Mayorista", shortLabel: "Mayorista" },
  { id: "supermercado", label: "Supermercado", shortLabel: "Súper" },
  { id: "verduleria", label: "Verdulería", shortLabel: "Verdulería" },
  { id: "carniceria", label: "Carnicería", shortLabel: "Carnicería" },
  { id: "farmacia", label: "Farmacia / Limpieza", shortLabel: "Farmacia" },
  { id: "ferreteria", label: "Ferretería / Casa", shortLabel: "Ferretería" },
  { id: "otros", label: "Otros", shortLabel: "Otros" },
];

const QUICK_SUGGESTIONS: { name: string; store: string; quantity: string }[] = [
  { name: "Yerba", store: "chino", quantity: "1 kg" },
  { name: "Aceite girasol", store: "mayorista", quantity: "2 u." },
  { name: "Papel higiénico", store: "mayorista", quantity: "1 pack" },
  { name: "Leche", store: "chino", quantity: "2 L" },
  { name: "Detergente", store: "mayorista", quantity: "1" },
  { name: "Arroz", store: "mayorista", quantity: "2 kg" },
];

const PRIORITY_RANK: Record<ShoppingPriority, number> = {
  urgent: 0,
  normal: 1,
  low: 2,
};

function getStoreLabel(storeId: string): string {
  return (
    SHOPPING_STORES.find((s) => s.id === storeId)?.label ??
    storeId.charAt(0).toUpperCase() + storeId.slice(1)
  );
}

export default function ComprasPage() {
  const {
    shoppingItems,
    addShoppingItem,
    updateShoppingItem,
    toggleShoppingItem,
    deleteShoppingItem,
    clearCheckedShoppingItems,
    openQuickAdd,
  } = useFinance();

  const nameInputRef = useRef<HTMLInputElement>(null);

  // Formulario rápido de carga
  const [name, setName] = useState("");
  const [quantity, setQuantity] = useState("1");
  const [store, setStore] = useState("chino");
  const [estimatedPrice, setEstimatedPrice] = useState("");
  const [notes, setNotes] = useState("");
  const [priority, setPriority] = useState<ShoppingPriority>("normal");
  const [adding, setAdding] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);

  // Filtros y vista
  const [storeFilter, setStoreFilter] = useState<string>("all");
  const [search, setSearch] = useState("");
  const [groupByStore, setGroupByStore] = useState(true);
  const [copiedList, setCopiedList] = useState(false);
  const [clearingChecked, setClearingChecked] = useState(false);

  // Modal de edición
  const [editingItem, setEditingItem] = useState<ShoppingItem | null>(null);
  const [editName, setEditName] = useState("");
  const [editQuantity, setEditQuantity] = useState("1");
  const [editStore, setEditStore] = useState("chino");
  const [editPrice, setEditPrice] = useState("");
  const [editPriority, setEditPriority] = useState<ShoppingPriority>("normal");
  const [editNotes, setEditNotes] = useState("");
  const [savingEdit, setSavingEdit] = useState(false);

  const normalizedSearch = search.trim().toLowerCase();

  const filteredItems = useMemo(() => {
    return shoppingItems.filter((item) => {
      if (storeFilter !== "all" && item.store !== storeFilter) return false;
      if (normalizedSearch) {
        const hay = `${item.name} ${item.notes ?? ""} ${getStoreLabel(
          item.store
        )}`.toLowerCase();
        if (!hay.includes(normalizedSearch)) return false;
      }
      return true;
    });
  }, [shoppingItems, storeFilter, normalizedSearch]);

  const pendingItems = useMemo(() => {
    return filteredItems
      .filter((i) => !i.is_checked)
      .sort((a, b) => {
        const pDiff = PRIORITY_RANK[a.priority] - PRIORITY_RANK[b.priority];
        if (pDiff !== 0) return pDiff;
        return b.created_at.localeCompare(a.created_at);
      });
  }, [filteredItems]);

  const checkedItems = useMemo(() => {
    return filteredItems
      .filter((i) => i.is_checked)
      .sort((a, b) =>
        (b.checked_at ?? b.created_at).localeCompare(
          a.checked_at ?? a.created_at
        )
      );
  }, [filteredItems]);

  // Estadísticas globales (independientes de búsqueda para el resumen superior)
  const stats = useMemo(() => {
    let pending = 0;
    let urgent = 0;
    let checked = 0;
    let pendingEstimated = 0;
    let checkedEstimated = 0;
    let hasEstimated = false;

    for (const item of shoppingItems) {
      if (item.is_checked) {
        checked += 1;
        if (item.estimated_price != null && item.estimated_price > 0) {
          checkedEstimated += item.estimated_price;
          hasEstimated = true;
        }
      } else {
        pending += 1;
        if (item.priority === "urgent") urgent += 1;
        if (item.estimated_price != null && item.estimated_price > 0) {
          pendingEstimated += item.estimated_price;
          hasEstimated = true;
        }
      }
    }

    return {
      total: shoppingItems.length,
      pending,
      urgent,
      checked,
      pendingEstimated,
      checkedEstimated,
      hasEstimated,
    };
  }, [shoppingItems]);

  // Comercios presentes + siempre chino y mayorista como accesos principales
  const availableStoreTabs = useMemo(() => {
    const counts = new Map<string, number>();
    for (const item of shoppingItems) {
      if (!item.is_checked) {
        counts.set(item.store, (counts.get(item.store) ?? 0) + 1);
      } else if (!counts.has(item.store)) {
        counts.set(item.store, 0);
      }
    }

    return SHOPPING_STORES.filter(
      (s) =>
        s.id === "chino" ||
        s.id === "mayorista" ||
        counts.has(s.id) ||
        storeFilter === s.id
    ).map((s) => ({
      ...s,
      pendingCount: counts.get(s.id) ?? 0,
    }));
  }, [shoppingItems, storeFilter]);

  // Agrupación por comercio para la vista "Por comercio"
  const groupedPending = useMemo(() => {
    const groups = new Map<string, ShoppingItem[]>();
    for (const item of pendingItems) {
      const list = groups.get(item.store);
      if (list) list.push(item);
      else groups.set(item.store, [item]);
    }

    const storeOrder = new Map(SHOPPING_STORES.map((s, idx) => [s.id, idx]));
    return Array.from(groups.entries())
      .sort(([a], [b]) => (storeOrder.get(a) ?? 99) - (storeOrder.get(b) ?? 99))
      .map(([storeId, items]) => {
        const estimated = items.reduce(
          (sum, it) => sum + (it.estimated_price ?? 0),
          0
        );
        return {
          storeId,
          label: getStoreLabel(storeId),
          items,
          estimated,
        };
      });
  }, [pendingItems]);

  async function handleAdd(e: React.FormEvent) {
    e.preventDefault();
    setFormError(null);
    const clean = name.trim();
    if (!clean) {
      setFormError("Escribí qué hace falta comprar.");
      nameInputRef.current?.focus();
      return;
    }

    const parsedPrice = estimatedPrice.trim()
      ? Number(estimatedPrice.replace(",", "."))
      : null;

    if (
      parsedPrice !== null &&
      (!Number.isFinite(parsedPrice) || parsedPrice < 0)
    ) {
      setFormError("Ingresá un precio estimado válido.");
      return;
    }

    setAdding(true);
    try {
      await addShoppingItem({
        name: clean,
        quantity: quantity.trim() || "1",
        store,
        estimated_price: parsedPrice,
        priority,
        notes: notes.trim() || null,
      });
      setName("");
      setQuantity("1");
      setEstimatedPrice("");
      setNotes("");
      setPriority("normal");
      nameInputRef.current?.focus();
    } catch {
      setFormError("No pudimos guardar el producto. Intentá de nuevo.");
    } finally {
      setAdding(false);
    }
  }

  async function handleQuickSuggestion(suggestion: {
    name: string;
    store: string;
    quantity: string;
  }) {
    setAdding(true);
    setFormError(null);
    try {
      await addShoppingItem({
        name: suggestion.name,
        quantity: suggestion.quantity,
        store: suggestion.store,
        priority: "normal",
      });
    } finally {
      setAdding(false);
    }
  }

  function openEditModal(item: ShoppingItem) {
    setEditingItem(item);
    setEditName(item.name);
    setEditQuantity(item.quantity);
    setEditStore(item.store);
    setEditPrice(item.estimated_price != null ? String(item.estimated_price) : "");
    setEditPriority(item.priority);
    setEditNotes(item.notes ?? "");
  }

  async function handleSaveEdit(e: React.FormEvent) {
    e.preventDefault();
    if (!editingItem) return;
    if (!editName.trim()) return;

    const parsedPrice = editPrice.trim()
      ? Number(editPrice.replace(",", "."))
      : null;
    if (
      parsedPrice !== null &&
      (!Number.isFinite(parsedPrice) || parsedPrice < 0)
    ) {
      return;
    }

    setSavingEdit(true);
    try {
      await updateShoppingItem(editingItem.id, {
        name: editName.trim(),
        quantity: editQuantity.trim() || "1",
        store: editStore,
        estimated_price: parsedPrice,
        priority: editPriority,
        notes: editNotes.trim() || null,
      });
      setEditingItem(null);
    } finally {
      setSavingEdit(false);
    }
  }

  async function handleCopyWhatsApp() {
    if (pendingItems.length === 0) return;

    const byStore = new Map<string, ShoppingItem[]>();
    for (const item of pendingItems) {
      const list = byStore.get(item.store);
      if (list) list.push(item);
      else byStore.set(item.store, [item]);
    }

    const blocks: string[] = [];
    for (const [storeId, items] of byStore.entries()) {
      const header = `*${getStoreLabel(storeId)}*`;
      const lines = items.map((it) => {
        const qty = it.quantity && it.quantity !== "1" ? ` (${it.quantity})` : "";
        const urgentTag = it.priority === "urgent" ? " [Urgente]" : "";
        const noteTag = it.notes ? ` — ${it.notes}` : "";
        return `- ${it.name}${qty}${urgentTag}${noteTag}`;
      });
      blocks.push(`${header}\n${lines.join("\n")}`);
    }

    const text = `Lista de compras:\n\n${blocks.join("\n\n")}`;
    try {
      await navigator.clipboard.writeText(text);
      setCopiedList(true);
      setTimeout(() => setCopiedList(false), 2000);
    } catch {
      // Silencioso si el navegador bloquea portapapeles
    }
  }

  function handleRegisterCheckedAsExpense() {
    if (checkedItems.length === 0) return;

    const uniqueStores = Array.from(new Set(checkedItems.map((i) => i.store)));
    const storeTitle =
      uniqueStores.length === 1
        ? `Compra en ${getStoreLabel(uniqueStores[0])}`
        : "Compra para la casa";

    const totalEstimated = checkedItems.reduce(
      (sum, it) => sum + (it.estimated_price ?? 0),
      0
    );

    const summaryNotes = checkedItems
      .map((it) =>
        it.quantity && it.quantity !== "1"
          ? `${it.name} (${it.quantity})`
          : it.name
      )
      .join(", ");

    openQuickAdd({
      type: "expense",
      categorySlug: "supermercado",
      title: "Registrar compra de la lista",
      prefill: {
        amount: totalEstimated > 0 ? totalEstimated : undefined,
        currency: "ARS",
        description: `${storeTitle} (${checkedItems.length} ${
          checkedItems.length === 1 ? "producto" : "productos"
        })`,
        notes: summaryNotes.slice(0, 280),
      },
    });
  }

  async function handleClearChecked() {
    if (checkedItems.length === 0) return;
    setClearingChecked(true);
    try {
      await clearCheckedShoppingItems(storeFilter);
    } finally {
      setClearingChecked(false);
    }
  }

  function focusAddForStore(targetStore: string) {
    setStore(targetStore);
    nameInputRef.current?.focus();
    nameInputRef.current?.scrollIntoView({ behavior: "smooth", block: "center" });
  }

  function renderItemRow(item: ShoppingItem, showStoreBadge: boolean) {
    return (
      <div
        key={item.id}
        className={`px-4 sm:px-5 py-3 flex items-center justify-between gap-3 transition-colors ${
          item.is_checked
            ? "bg-[var(--bg-subtle)]/60"
            : "hover:bg-[var(--bg-subtle)]"
        }`}
      >
        <div className="flex items-start gap-3 min-w-0 flex-1">
          <button
            type="button"
            role="checkbox"
            aria-checked={item.is_checked}
            aria-label={
              item.is_checked
                ? `Desmarcar ${item.name}`
                : `Marcar ${item.name} como comprado`
            }
            onClick={() => toggleShoppingItem(item.id)}
            className={`mt-0.5 w-5 h-5 rounded-md border flex items-center justify-center shrink-0 transition-colors cursor-pointer ${
              item.is_checked
                ? "bg-[var(--accent)] border-[var(--accent)] text-[var(--accent-ink)]"
                : item.priority === "urgent"
                ? "border-[var(--warning)] bg-[var(--warning-soft)] hover:border-[var(--accent)]"
                : "border-[var(--border-strong)] bg-[var(--bg-surface)] hover:border-[var(--accent)]"
            }`}
          >
            {item.is_checked && <Check className="w-3.5 h-3.5 stroke-[2.6]" />}
          </button>

          <button
            type="button"
            onClick={() => toggleShoppingItem(item.id)}
            className="min-w-0 flex-1 text-left cursor-pointer"
          >
            <div className="flex flex-wrap items-center gap-1.5">
              <span
                className={`text-sm font-medium break-words ${
                  item.is_checked
                    ? "line-through text-[var(--ink-muted)]"
                    : "text-[var(--ink)]"
                }`}
              >
                {item.name}
              </span>

              {item.quantity && item.quantity !== "1" && (
                <span className="px-1.5 py-0.5 rounded-md bg-[var(--bg-rail)] border border-[var(--border-hairline)] text-[11px] font-mono text-[var(--ink-secondary)]">
                  {item.quantity}
                </span>
              )}

              {!item.is_checked && item.priority === "urgent" && (
                <span className="inline-flex items-center gap-0.5 px-1.5 py-0.5 rounded-md bg-[var(--warning-soft)] border border-[var(--warning-border)] text-[11px] font-semibold text-[var(--warning)]">
                  <Flame className="w-3 h-3" />
                  Urgente
                </span>
              )}

              {showStoreBadge && (
                <span className="px-1.5 py-0.5 rounded-md bg-[var(--bg-canvas)] border border-[var(--border-hairline)] text-[11px] text-[var(--ink-muted)]">
                  {getStoreLabel(item.store)}
                </span>
              )}
            </div>

            {item.notes && (
              <p className="text-xs text-[var(--ink-muted)] mt-0.5 truncate">
                {item.notes}
              </p>
            )}
          </button>
        </div>

        <div className="flex items-center gap-1.5 shrink-0">
          {item.estimated_price != null && item.estimated_price > 0 && (
            <span
              className={`text-xs font-mono tabular-nums mr-1 ${
                item.is_checked
                  ? "text-[var(--ink-muted)] line-through"
                  : "text-[var(--ink-secondary)]"
              }`}
            >
              ~{formatCurrency(item.estimated_price, "ARS")}
            </span>
          )}

          <button
            type="button"
            onClick={() => openEditModal(item)}
            title="Editar producto"
            aria-label={`Editar ${item.name}`}
            className="p-1.5 rounded-lg text-[var(--ink-muted)] hover:text-[var(--ink)] hover:bg-[var(--bg-hover)] transition-colors cursor-pointer"
          >
            <Pencil className="w-3.5 h-3.5" />
          </button>

          <button
            type="button"
            onClick={() => deleteShoppingItem(item.id)}
            title="Eliminar producto"
            aria-label={`Eliminar ${item.name}`}
            className="p-1.5 rounded-lg text-[var(--ink-muted)] hover:text-[var(--negative)] hover:bg-[var(--negative-soft)] transition-colors cursor-pointer"
          >
            <Trash2 className="w-3.5 h-3.5" />
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* ============================================================
          CONTEXTO + RESUMEN CONTABLE DE LA LISTA
          ============================================================ */}
      <section className="ledger-panel rounded-xl overflow-hidden">
        <div className="grid grid-cols-1 sm:grid-cols-3 divide-y sm:divide-y-0 sm:divide-x divide-[var(--border-hairline)]">
          <div className="p-5">
            <p className="text-xs font-semibold uppercase tracking-[0.06em] text-[var(--ink-muted)]">
              Falta comprar
            </p>
            <div className="flex items-baseline gap-2 mt-1.5">
              <p className="font-editorial text-3xl font-medium text-[var(--ink)] tabular-nums">
                {stats.pending}
              </p>
              <span className="text-xs text-[var(--ink-secondary)]">
                {stats.pending === 1 ? "producto" : "productos"}
              </span>
            </div>
            <p className="text-xs text-[var(--ink-muted)] mt-1">
              {stats.urgent > 0
                ? `${stats.urgent} ${
                    stats.urgent === 1 ? "urgente" : "urgentes"
                  } para resolver pronto.`
                : "Sin urgencias pendientes."}
            </p>
          </div>

          <div className="p-5">
            <p className="text-xs font-semibold uppercase tracking-[0.06em] text-[var(--ink-muted)]">
              En el carrito
            </p>
            <div className="flex items-baseline gap-2 mt-1.5">
              <p className="font-editorial text-3xl font-medium text-[var(--positive)] tabular-nums">
                {stats.checked}
              </p>
              <span className="text-xs text-[var(--ink-secondary)]">
                de {stats.total}
              </span>
            </div>
            <p className="text-xs text-[var(--ink-muted)] mt-1">
              {stats.checked > 0
                ? "Podés pasarlos a tus gastos en un clic."
                : "Tildá cada producto a medida que lo agarrás."}
            </p>
          </div>

          <div className="p-5">
            <p className="text-xs font-semibold uppercase tracking-[0.06em] text-[var(--ink-muted)]">
              Estimado pendiente
            </p>
            <p className="font-editorial text-3xl font-medium text-[var(--ink)] tabular-nums mt-1.5 truncate">
              {stats.pendingEstimated > 0
                ? formatCurrency(stats.pendingEstimated, "ARS")
                : "—"}
            </p>
            <p className="text-xs text-[var(--ink-muted)] mt-1">
              {stats.checkedEstimated > 0
                ? `En carrito: ${formatCurrency(stats.checkedEstimated, "ARS")}`
                : "Precio estimado opcional por producto."}
            </p>
          </div>
        </div>
      </section>

      {/* ============================================================
          AGREGADO RAPIDO (EN 2 SEGUNDOS DESDE LA COCINA)
          ============================================================ */}
      <section className="ledger-panel rounded-xl p-5 space-y-3.5">
        <div className="flex items-center justify-between gap-2">
          <div>
            <h2 className="text-[15px] font-semibold text-[var(--ink)]">
              Anotar qué falta en casa
            </h2>
            <p className="text-xs text-[var(--ink-muted)] mt-0.5">
              Elegí dónde conviene comprarlo (chino, mayorista, súper, verdulería) para tener la lista ordenada al salir.
            </p>
          </div>
        </div>

        <form onSubmit={handleAdd} className="space-y-3">
          <div className="flex flex-col sm:flex-row gap-2.5">
            <input
              ref={nameInputRef}
              type="text"
              value={name}
              onChange={(e) => {
                setName(e.target.value);
                if (formError) setFormError(null);
              }}
              maxLength={140}
              placeholder="Ej: Aceite girasol, yerba, papel higiénico..."
              className="ledger-input flex-1 h-10 px-3.5 rounded-lg text-sm"
            />

            <input
              type="text"
              value={quantity}
              onChange={(e) => setQuantity(e.target.value)}
              maxLength={40}
              aria-label="Cantidad"
              placeholder="Cant. (1)"
              className="ledger-input w-full sm:w-28 h-10 px-3 rounded-lg text-sm"
            />

            <button
              type="submit"
              disabled={adding}
              className="ledger-btn-primary inline-flex items-center justify-center gap-1.5 h-10 px-4 rounded-lg text-sm shrink-0 cursor-pointer disabled:opacity-50"
            >
              {adding ? (
                <Loader2 className="w-4 h-4 animate-spin" />
              ) : (
                <Plus className="w-4 h-4 stroke-[2.2]" />
              )}
              <span>Agregar</span>
            </button>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-12 gap-2.5 items-center">
            <div className="sm:col-span-4">
              <label htmlFor="shopping-store" className="sr-only">
                Comercio
              </label>
              <select
                id="shopping-store"
                value={store}
                onChange={(e) => setStore(e.target.value)}
                className="ledger-input w-full h-9 px-3 rounded-lg text-xs font-medium"
              >
                {SHOPPING_STORES.map((s) => (
                  <option key={s.id} value={s.id}>
                    {s.label}
                  </option>
                ))}
              </select>
            </div>

            <div className="sm:col-span-3">
              <label htmlFor="shopping-price" className="sr-only">
                Precio estimado en pesos
              </label>
              <input
                id="shopping-price"
                type="number"
                min="0"
                step="any"
                inputMode="decimal"
                value={estimatedPrice}
                onChange={(e) => setEstimatedPrice(e.target.value)}
                placeholder="$ Estimado (opcional)"
                className="ledger-input w-full h-9 px-3 rounded-lg text-xs tabular-nums"
              />
            </div>

            <div className="sm:col-span-3">
              <label htmlFor="shopping-notes" className="sr-only">
                Nota o marca
              </label>
              <input
                id="shopping-notes"
                type="text"
                maxLength={300}
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
                placeholder="Nota (ej. marca o promo)"
                className="ledger-input w-full h-9 px-3 rounded-lg text-xs"
              />
            </div>

            <div className="sm:col-span-2 flex justify-end">
              <button
                type="button"
                aria-pressed={priority === "urgent"}
                onClick={() =>
                  setPriority((p) => (p === "urgent" ? "normal" : "urgent"))
                }
                className={`w-full h-9 px-3 rounded-lg text-xs font-medium inline-flex items-center justify-center gap-1.5 border transition-colors cursor-pointer ${
                  priority === "urgent"
                    ? "bg-[var(--warning-soft)] border-[var(--warning-border)] text-[var(--warning)] font-semibold"
                    : "bg-[var(--bg-canvas)] border-[var(--border-hairline)] text-[var(--ink-secondary)] hover:text-[var(--ink)]"
                }`}
              >
                <Flame className="w-3.5 h-3.5" />
                Urgente
              </button>
            </div>
          </div>

          {formError && (
            <div
              role="alert"
              className="flex items-center gap-2 text-xs font-medium text-[var(--negative)]"
            >
              <AlertCircle className="w-3.5 h-3.5 shrink-0" />
              {formError}
            </div>
          )}
        </form>

        {/* Sugerencias rápidas solo cuando la lista está vacía */}
        {shoppingItems.length === 0 && (
          <div className="pt-3 border-t border-[var(--border-hairline)] flex flex-wrap items-center gap-2">
            <span className="text-xs text-[var(--ink-muted)] mr-1">
              Básicos para arrancar:
            </span>
            {QUICK_SUGGESTIONS.map((s) => (
              <button
                key={s.name}
                type="button"
                disabled={adding}
                onClick={() => handleQuickSuggestion(s)}
                className="ledger-btn-secondary px-2.5 py-1 rounded-md text-xs inline-flex items-center gap-1 cursor-pointer disabled:opacity-50"
              >
                <Plus className="w-3 h-3 text-[var(--accent)]" />
                {s.name}
                <span className="text-[var(--ink-muted)]">· {getStoreLabel(s.store).split(" ")[0]}</span>
              </button>
            ))}
          </div>
        )}
      </section>

      {/* ============================================================
          FILTROS POR COMERCIO + BUSQUEDA + COPIAR WHATSAPP
          ============================================================ */}
      {shoppingItems.length > 0 && (
        <section className="space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2.5">
            {/* Pestañas de comercio */}
            <div className="flex flex-wrap items-center gap-1.5">
              <button
                type="button"
                onClick={() => startTransition(() => setStoreFilter("all"))}
                className={`px-3 py-1.5 rounded-lg text-xs font-medium border transition-colors cursor-pointer ${
                  storeFilter === "all"
                    ? "bg-[var(--bg-surface)] text-[var(--ink)] border-[var(--border-strong)] font-semibold"
                    : "bg-[var(--bg-rail)] text-[var(--ink-secondary)] border-[var(--border-hairline)] hover:text-[var(--ink)]"
                }`}
              >
                Todos ({stats.pending})
              </button>

              {availableStoreTabs.map((s) => (
                <button
                  key={s.id}
                  type="button"
                  onClick={() => startTransition(() => setStoreFilter(s.id))}
                  className={`px-3 py-1.5 rounded-lg text-xs font-medium border transition-colors cursor-pointer ${
                    storeFilter === s.id
                      ? "bg-[var(--bg-surface)] text-[var(--ink)] border-[var(--border-strong)] font-semibold"
                      : "bg-[var(--bg-rail)] text-[var(--ink-secondary)] border-[var(--border-hairline)] hover:text-[var(--ink)]"
                  }`}
                >
                  {s.shortLabel}
                  {s.pendingCount > 0 ? ` (${s.pendingCount})` : ""}
                </button>
              ))}
            </div>

            {/* Vista agrupada / lista + Copiar WhatsApp */}
            <div className="flex items-center gap-2">
              {storeFilter === "all" && (
                <div className="inline-flex rounded-lg bg-[var(--bg-rail)] border border-[var(--border-hairline)] p-0.5 text-xs font-medium">
                  <button
                    type="button"
                    onClick={() => startTransition(() => setGroupByStore(true))}
                    className={`px-2.5 py-1 rounded-md transition-colors cursor-pointer ${
                      groupByStore
                        ? "bg-[var(--bg-surface)] text-[var(--ink)] font-semibold border border-[var(--border-hairline)]"
                        : "text-[var(--ink-secondary)] hover:text-[var(--ink)] border border-transparent"
                    }`}
                  >
                    Por comercio
                  </button>
                  <button
                    type="button"
                    onClick={() => startTransition(() => setGroupByStore(false))}
                    className={`px-2.5 py-1 rounded-md transition-colors cursor-pointer ${
                      !groupByStore
                        ? "bg-[var(--bg-surface)] text-[var(--ink)] font-semibold border border-[var(--border-hairline)]"
                        : "text-[var(--ink-secondary)] hover:text-[var(--ink)] border border-transparent"
                    }`}
                  >
                    Lista única
                  </button>
                </div>
              )}

              {pendingItems.length > 0 && (
                <button
                  type="button"
                  onClick={handleCopyWhatsApp}
                  className="ledger-btn-secondary inline-flex items-center gap-1.5 h-8 px-3 rounded-lg text-xs cursor-pointer"
                >
                  {copiedList ? (
                    <>
                      <Check className="w-3.5 h-3.5 text-[var(--positive)]" />
                      <span>¡Copiada!</span>
                    </>
                  ) : (
                    <>
                      <Copy className="w-3.5 h-3.5 text-[var(--ink-muted)]" />
                      <span>Copiar lista</span>
                    </>
                  )}
                </button>
              )}
            </div>
          </div>

          {/* Buscador */}
          <div className="relative">
            <Search className="w-4 h-4 text-[var(--ink-muted)] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="search"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Buscar en la lista por producto, marca o comercio..."
              className="ledger-input w-full h-9 pl-10 pr-4 rounded-lg text-sm"
            />
          </div>
        </section>
      )}

      {/* ============================================================
          PRODUCTOS PENDIENTES
          ============================================================ */}
      <ViewTransition
        key={`${storeFilter}-${groupByStore ? "grouped" : "flat"}`}
        name="shopping-list"
        enter="vt-crossfade"
        exit="vt-crossfade"
        share="vt-crossfade"
        update="vt-crossfade"
      >
        <div className="space-y-4 crossfade-enter">
          {pendingItems.length === 0 ? (
            <section className="ledger-panel rounded-xl px-6 py-12 text-center">
              <div className="w-11 h-11 rounded-xl bg-[var(--bg-rail)] border border-[var(--border-hairline)] flex items-center justify-center mx-auto mb-3 text-[var(--ink-muted)]">
                <ShoppingCart className="w-5 h-5" />
              </div>
              <p className="text-sm font-semibold text-[var(--ink)]">
                {shoppingItems.length === 0
                  ? "Tu lista de compras está vacía"
                  : storeFilter !== "all"
                  ? `No falta nada para comprar en ${getStoreLabel(storeFilter)}`
                  : search.trim()
                  ? "No encontramos productos con esa búsqueda"
                  : "¡Ya tildaste todo lo que faltaba!"}
              </p>
              <p className="text-xs text-[var(--ink-muted)] mt-1">
                {shoppingItems.length === 0
                  ? "Anotá arriba lo que se vaya terminando en casa para tenerlo a mano cuando salgas."
                  : checkedItems.length > 0
                  ? "Podés registrar la compra como gasto o limpiar los productos tildados abajo."
                  : "Sumá un producto nuevo arriba cuando necesites reponer algo."}
              </p>
            </section>
          ) : groupByStore && storeFilter === "all" ? (
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-4 items-start">
              {groupedPending.map((group) => (
                <section
                  key={group.storeId}
                  className="ledger-panel rounded-xl overflow-hidden"
                >
                  <div className="px-4 sm:px-5 py-3.5 border-b border-[var(--border-hairline)] bg-[var(--bg-subtle)] flex items-center justify-between gap-2">
                    <div className="flex items-center gap-2 min-w-0">
                      <Store className="w-4 h-4 text-[var(--accent)] shrink-0" />
                      <h3 className="text-sm font-semibold text-[var(--ink)] truncate">
                        {group.label}
                      </h3>
                      <span className="px-1.5 py-0.5 rounded-md bg-[var(--bg-surface)] border border-[var(--border-hairline)] text-[11px] font-mono tabular-nums text-[var(--ink-secondary)]">
                        {group.items.length}
                      </span>
                    </div>

                    <div className="flex items-center gap-2 shrink-0">
                      {group.estimated > 0 && (
                        <span className="text-xs font-mono tabular-nums text-[var(--ink-muted)]">
                          ~{formatCurrency(group.estimated, "ARS")}
                        </span>
                      )}
                      <button
                        type="button"
                        onClick={() => focusAddForStore(group.storeId)}
                        title={`Agregar producto para ${group.label}`}
                        className="p-1 rounded-md text-[var(--ink-muted)] hover:text-[var(--accent-text)] hover:bg-[var(--bg-hover)] transition-colors cursor-pointer"
                      >
                        <Plus className="w-4 h-4" />
                      </button>
                    </div>
                  </div>

                  <div className="divide-y divide-[var(--border-hairline)]">
                    {group.items.map((item) => renderItemRow(item, false))}
                  </div>
                </section>
              ))}
            </div>
          ) : (
            <section className="ledger-panel rounded-xl overflow-hidden">
              <div className="px-4 sm:px-5 py-3.5 border-b border-[var(--border-hairline)] bg-[var(--bg-subtle)] flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <ShoppingBag className="w-4 h-4 text-[var(--accent)]" />
                  <h3 className="text-sm font-semibold text-[var(--ink)]">
                    {storeFilter === "all"
                      ? "Todos los pendientes"
                      : getStoreLabel(storeFilter)}
                  </h3>
                </div>
                <span className="text-xs font-mono tabular-nums text-[var(--ink-muted)]">
                  {pendingItems.length}{" "}
                  {pendingItems.length === 1 ? "producto" : "productos"}
                </span>
              </div>

              <div className="divide-y divide-[var(--border-hairline)]">
                {pendingItems.map((item) =>
                  renderItemRow(item, storeFilter === "all")
                )}
              </div>
            </section>
          )}
        </div>
      </ViewTransition>

      {/* ============================================================
          EN EL CARRITO / YA COMPRADOS + PASAR AL LIBRO DE GASTOS
          ============================================================ */}
      {checkedItems.length > 0 && (
        <section className="ledger-panel rounded-xl overflow-hidden">
          <div className="px-4 sm:px-5 py-4 border-b border-[var(--border-hairline)] flex flex-wrap items-center justify-between gap-3">
            <div>
              <h2 className="text-sm font-semibold text-[var(--ink)]">
                En el carrito / Comprados ({checkedItems.length})
              </h2>
              <p className="text-xs text-[var(--ink-muted)] mt-0.5">
                Cuando pases por caja, podés registrar el gasto directo en tu libro y limpiar los tildados.
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={handleRegisterCheckedAsExpense}
                className="ledger-btn-primary inline-flex items-center gap-1.5 h-9 px-3.5 rounded-lg text-xs cursor-pointer"
              >
                <Receipt className="w-3.5 h-3.5" />
                <span>Registrar como gasto</span>
              </button>

              <button
                type="button"
                onClick={handleClearChecked}
                disabled={clearingChecked}
                className="ledger-btn-secondary inline-flex items-center gap-1.5 h-9 px-3 rounded-lg text-xs cursor-pointer disabled:opacity-50"
              >
                {clearingChecked ? (
                  <Loader2 className="w-3.5 h-3.5 animate-spin" />
                ) : (
                  <Trash2 className="w-3.5 h-3.5 text-[var(--ink-muted)]" />
                )}
                <span>Limpiar comprados</span>
              </button>
            </div>
          </div>

          <div className="divide-y divide-[var(--border-hairline)]">
            {checkedItems.map((item) => renderItemRow(item, true))}
          </div>
        </section>
      )}

      {/* ============================================================
          MODAL DE EDICION DE PRODUCTO
          ============================================================ */}
      {editingItem && (
        <ViewTransition
          name="shopping-edit-modal"
          enter="vt-modal"
          exit="vt-modal"
          share="vt-modal"
          update="vt-modal"
        >
          <div
            className="fixed inset-0 z-50 bg-[var(--backdrop)] flex items-end sm:items-center justify-center p-0 sm:p-4"
            onClick={() => setEditingItem(null)}
          >
            <div
              className="w-full sm:max-w-md bg-[var(--bg-surface)] border border-[var(--border-hairline)] rounded-t-2xl sm:rounded-xl p-6 space-y-4 crossfade-enter"
              onClick={(e) => e.stopPropagation()}
            >
              <div className="flex items-center justify-between">
                <h3 className="font-editorial text-2xl font-medium text-[var(--ink)]">
                  Editar producto
                </h3>
                <button
                  type="button"
                  onClick={() => setEditingItem(null)}
                  aria-label="Cerrar"
                  className="p-1.5 rounded-lg text-[var(--ink-muted)] hover:bg-[var(--bg-hover)] hover:text-[var(--ink)] cursor-pointer"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>

              <form onSubmit={handleSaveEdit} className="space-y-3.5">
                <div>
                  <label className="block text-xs font-medium text-[var(--ink-secondary)] mb-1">
                    Producto
                  </label>
                  <input
                    type="text"
                    required
                    maxLength={140}
                    value={editName}
                    onChange={(e) => setEditName(e.target.value)}
                    className="ledger-input w-full h-10 px-3 rounded-lg text-sm"
                  />
                </div>

                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="block text-xs font-medium text-[var(--ink-secondary)] mb-1">
                      Cantidad
                    </label>
                    <input
                      type="text"
                      maxLength={40}
                      value={editQuantity}
                      onChange={(e) => setEditQuantity(e.target.value)}
                      className="ledger-input w-full h-10 px-3 rounded-lg text-sm"
                    />
                  </div>

                  <div>
                    <label className="block text-xs font-medium text-[var(--ink-secondary)] mb-1">
                      Comercio
                    </label>
                    <select
                      value={editStore}
                      onChange={(e) => setEditStore(e.target.value)}
                      className="ledger-input w-full h-10 px-3 rounded-lg text-sm"
                    >
                      {SHOPPING_STORES.map((s) => (
                        <option key={s.id} value={s.id}>
                          {s.label}
                        </option>
                      ))}
                    </select>
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="block text-xs font-medium text-[var(--ink-secondary)] mb-1">
                      Precio estimado (ARS)
                    </label>
                    <input
                      type="number"
                      min="0"
                      step="any"
                      inputMode="decimal"
                      value={editPrice}
                      onChange={(e) => setEditPrice(e.target.value)}
                      placeholder="Opcional"
                      className="ledger-input w-full h-10 px-3 rounded-lg text-sm tabular-nums"
                    />
                  </div>

                  <div>
                    <label className="block text-xs font-medium text-[var(--ink-secondary)] mb-1">
                      Prioridad
                    </label>
                    <select
                      value={editPriority}
                      onChange={(e) =>
                        setEditPriority(e.target.value as ShoppingPriority)
                      }
                      className="ledger-input w-full h-10 px-3 rounded-lg text-sm"
                    >
                      <option value="urgent">Urgente (falta ya)</option>
                      <option value="normal">Normal</option>
                      <option value="low">Cuando haya / promo</option>
                    </select>
                  </div>
                </div>

                <div>
                  <label className="block text-xs font-medium text-[var(--ink-secondary)] mb-1">
                    Nota
                  </label>
                  <input
                    type="text"
                    maxLength={300}
                    value={editNotes}
                    onChange={(e) => setEditNotes(e.target.value)}
                    placeholder="Marca preferida, presentación o detalle"
                    className="ledger-input w-full h-10 px-3 rounded-lg text-sm"
                  />
                </div>

                <div className="pt-2 flex items-center justify-end gap-2">
                  <button
                    type="button"
                    onClick={() => setEditingItem(null)}
                    className="ledger-btn-secondary h-9 px-3.5 rounded-lg text-xs cursor-pointer"
                  >
                    Cancelar
                  </button>
                  <button
                    type="submit"
                    disabled={savingEdit}
                    className="ledger-btn-primary h-9 px-4 rounded-lg text-xs inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
                  >
                    {savingEdit && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
                    Guardar cambios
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
