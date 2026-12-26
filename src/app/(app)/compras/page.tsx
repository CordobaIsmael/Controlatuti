"use client";

import {
  startTransition,
  Suspense,
  useEffect,
  useMemo,
  useRef,
  useState,
  ViewTransition,
} from "react";
import { useRouter, useSearchParams } from "next/navigation";
import {
  AlertCircle,
  Check,
  Copy,
  Crown,
  Flame,
  Home,
  KeyRound,
  Loader2,
  Lock,
  LogOut,
  Pencil,
  Plus,
  Receipt,
  RefreshCw,
  Search,
  Settings2,
  Share2,
  ShoppingBag,
  ShoppingCart,
  Store,
  Trash2,
  UserMinus,
  UserPlus,
  Users,
  X,
} from "lucide-react";
import { useFinance } from "@/context/FinanceContext";
import { formatCurrency } from "@/lib/format";
import type { Family, ShoppingItem, ShoppingPriority } from "@/types/database";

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

const ACTIVE_LIST_STORAGE_KEY = "controlatuti_active_shopping_scope";

function getStoreLabel(storeId: string): string {
  return (
    SHOPPING_STORES.find((s) => s.id === storeId)?.label ??
    storeId.charAt(0).toUpperCase() + storeId.slice(1)
  );
}

export default function ComprasPage() {
  return (
    <Suspense fallback={<div className="min-h-[320px]" />}>
      <ComprasPageContent />
    </Suspense>
  );
}

function ComprasPageContent() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const {
    user,
    families,
    shoppingItems,
    addShoppingItem,
    updateShoppingItem,
    toggleShoppingItem,
    deleteShoppingItem,
    clearCheckedShoppingItems,
    createFamily,
    joinFamilyByCode,
    renameFamily,
    regenerateFamilyInviteCode,
    removeFamilyMember,
    leaveFamily,
    openQuickAdd,
  } = useFinance();

  const nameInputRef = useRef<HTMLInputElement>(null);

  // Ámbito activo: "personal" o ID de una familia
  const [activeScope, setActiveScope] = useState<string>("personal");

  // Cargar última lista seleccionada en este navegador
  useEffect(() => {
    try {
      const saved = window.localStorage.getItem(ACTIVE_LIST_STORAGE_KEY);
      if (saved && (saved === "personal" || families.some((f) => f.id === saved))) {
        setActiveScope(saved);
      }
    } catch {
      // ignore storage errors
    }
  }, [families]);

  // Si saliste o se eliminó la familia activa, volver a personal
  const activeFamily: Family | null = useMemo(() => {
    if (activeScope === "personal") return null;
    return families.find((f) => f.id === activeScope) ?? null;
  }, [activeScope, families]);

  const effectiveFamilyId: string | null = activeFamily?.id ?? null;

  function selectScope(nextScope: string) {
    startTransition(() => {
      setActiveScope(nextScope);
      setStoreFilter("all");
      setSearch("");
    });
    try {
      window.localStorage.setItem(ACTIVE_LIST_STORAGE_KEY, nextScope);
    } catch {
      // ignore
    }
  }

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

  // Modal de edición de producto
  const [editingItem, setEditingItem] = useState<ShoppingItem | null>(null);
  const [editName, setEditName] = useState("");
  const [editQuantity, setEditQuantity] = useState("1");
  const [editStore, setEditStore] = useState("chino");
  const [editPrice, setEditPrice] = useState("");
  const [editPriority, setEditPriority] = useState<ShoppingPriority>("normal");
  const [editNotes, setEditNotes] = useState("");
  const [savingEdit, setSavingEdit] = useState(false);

  // Modal de crear / unirse a una familia
  const [familyModalOpen, setFamilyModalOpen] = useState(false);
  const [familyModalTab, setFamilyModalTab] = useState<"create" | "join">(
    "create"
  );
  const [newFamilyName, setNewFamilyName] = useState("");
  const [joinCode, setJoinCode] = useState("");
  const [familyBusy, setFamilyBusy] = useState(false);
  const [familyError, setFamilyError] = useState<string | null>(null);

  // Modal de invitar / gestionar familia activa
  const [manageModalOpen, setManageModalOpen] = useState(false);
  const [manageTab, setManageTab] = useState<"invite" | "settings">("invite");
  const [renameDraft, setRenameDraft] = useState("");
  const [manageBusy, setManageBusy] = useState(false);
  const [manageError, setManageError] = useState<string | null>(null);
  const [copiedCode, setCopiedCode] = useState(false);
  const [copiedInviteMsg, setCopiedInviteMsg] = useState(false);
  const [confirmLeave, setConfirmLeave] = useState(false);

  // Si llega un link con ?codigo=XXXX-XXXX, abrir modal de unirse prellenado
  useEffect(() => {
    const codeParam = searchParams.get("codigo");
    if (codeParam && codeParam.trim().length > 0) {
      setJoinCode(codeParam.trim().toUpperCase());
      setFamilyModalTab("join");
      setFamilyError(null);
      setFamilyModalOpen(true);
    }
  }, [searchParams]);

  // Contadores pendientes por lista para el selector superior
  const pendingCountsByScope = useMemo(() => {
    const map = new Map<string, number>();
    let personalCount = 0;
    for (const item of shoppingItems) {
      if (item.is_checked) continue;
      if (item.family_id) {
        map.set(item.family_id, (map.get(item.family_id) ?? 0) + 1);
      } else {
        personalCount += 1;
      }
    }
    map.set("personal", personalCount);
    return map;
  }, [shoppingItems]);

  // Ítems pertenecientes a la lista actualmente seleccionada (personal o familia)
  const scopedItems = useMemo(() => {
    return shoppingItems.filter(
      (item) => (item.family_id ?? null) === effectiveFamilyId
    );
  }, [shoppingItems, effectiveFamilyId]);

  const normalizedSearch = search.trim().toLowerCase();

  const filteredItems = useMemo(() => {
    return scopedItems.filter((item) => {
      if (storeFilter !== "all" && item.store !== storeFilter) return false;
      if (normalizedSearch) {
        const hay = `${item.name} ${item.notes ?? ""} ${
          item.added_by_name ?? ""
        } ${getStoreLabel(item.store)}`.toLowerCase();
        if (!hay.includes(normalizedSearch)) return false;
      }
      return true;
    });
  }, [scopedItems, storeFilter, normalizedSearch]);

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

  // Estadísticas de la lista activa
  const stats = useMemo(() => {
    let pending = 0;
    let urgent = 0;
    let checked = 0;
    let pendingEstimated = 0;
    let checkedEstimated = 0;

    for (const item of scopedItems) {
      if (item.is_checked) {
        checked += 1;
        if (item.estimated_price != null && item.estimated_price > 0) {
          checkedEstimated += item.estimated_price;
        }
      } else {
        pending += 1;
        if (item.priority === "urgent") urgent += 1;
        if (item.estimated_price != null && item.estimated_price > 0) {
          pendingEstimated += item.estimated_price;
        }
      }
    }

    return {
      total: scopedItems.length,
      pending,
      urgent,
      checked,
      pendingEstimated,
      checkedEstimated,
    };
  }, [scopedItems]);

  // Comercios presentes + chino y mayorista siempre visibles
  const availableStoreTabs = useMemo(() => {
    const counts = new Map<string, number>();
    for (const item of scopedItems) {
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
  }, [scopedItems, storeFilter]);

  // Agrupación por comercio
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
        family_id: effectiveFamilyId,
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
        family_id: effectiveFamilyId,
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
    if (!editingItem || !editName.trim()) return;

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

    const title = activeFamily
      ? `Lista de compras — ${activeFamily.name}:`
      : "Lista de compras:";
    const text = `${title}\n\n${blocks.join("\n\n")}`;
    try {
      await navigator.clipboard.writeText(text);
      setCopiedList(true);
      setTimeout(() => setCopiedList(false), 2000);
    } catch {
      // ignore
    }
  }

  function handleRegisterCheckedAsExpense() {
    if (checkedItems.length === 0) return;

    const uniqueStores = Array.from(new Set(checkedItems.map((i) => i.store)));
    const storeTitle =
      uniqueStores.length === 1
        ? `Compra en ${getStoreLabel(uniqueStores[0])}`
        : activeFamily
        ? `Compra para ${activeFamily.name}`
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
      await clearCheckedShoppingItems(storeFilter, effectiveFamilyId);
    } finally {
      setClearingChecked(false);
    }
  }

  function focusAddForStore(targetStore: string) {
    setStore(targetStore);
    nameInputRef.current?.focus();
    nameInputRef.current?.scrollIntoView({ behavior: "smooth", block: "center" });
  }

  // ---- Acciones de Familia ----
  function openCreateJoinModal(tab: "create" | "join") {
    setFamilyModalTab(tab);
    setFamilyError(null);
    setFamilyModalOpen(true);
  }

  async function handleCreateFamily(e: React.FormEvent) {
    e.preventDefault();
    setFamilyError(null);
    const clean = newFamilyName.trim();
    if (!clean) {
      setFamilyError("Escribí un nombre para tu casa o familia.");
      return;
    }
    setFamilyBusy(true);
    try {
      const created = await createFamily(clean);
      setNewFamilyName("");
      setFamilyModalOpen(false);
      selectScope(created.id);
      setRenameDraft(created.name);
      setManageTab("invite");
      setManageError(null);
      setConfirmLeave(false);
      setManageModalOpen(true);
    } catch (err) {
      setFamilyError(
        err instanceof Error ? err.message : "No pudimos crear la familia."
      );
    } finally {
      setFamilyBusy(false);
    }
  }

  async function handleJoinFamily(e: React.FormEvent) {
    e.preventDefault();
    setFamilyError(null);
    const clean = joinCode.trim();
    if (!clean) {
      setFamilyError("Ingresá el código que te compartieron.");
      return;
    }
    setFamilyBusy(true);
    try {
      const joined = await joinFamilyByCode(clean);
      setJoinCode("");
      setFamilyModalOpen(false);
      selectScope(joined.id);
      if (searchParams.get("codigo")) {
        router.replace("/compras");
      }
    } catch (err) {
      setFamilyError(
        err instanceof Error
          ? err.message
          : "No pudimos unirte con ese código."
      );
    } finally {
      setFamilyBusy(false);
    }
  }

  function openManageModal(tab: "invite" | "settings") {
    if (!activeFamily) return;
    setRenameDraft(activeFamily.name);
    setManageTab(tab);
    setManageError(null);
    setConfirmLeave(false);
    setManageModalOpen(true);
  }

  async function handleCopyInviteCode() {
    if (!activeFamily) return;
    try {
      await navigator.clipboard.writeText(activeFamily.invite_code);
      setCopiedCode(true);
      setTimeout(() => setCopiedCode(false), 1800);
    } catch {
      // ignore
    }
  }

  async function handleCopyInviteWhatsApp() {
    if (!activeFamily) return;
    const origin =
      typeof window !== "undefined"
        ? window.location.origin
        : "https://controlatuti.vercel.app";
    const link = `${origin}/compras?codigo=${activeFamily.invite_code}`;
    const msg = `Sumate a la lista de compras de *${activeFamily.name}* en ControlaTuti:\n${link}\n\nCódigo de familia: *${activeFamily.invite_code}*\n(Solo compartimos la lista de compras, tus gastos y cuentas siguen siendo privados.)`;
    try {
      await navigator.clipboard.writeText(msg);
      setCopiedInviteMsg(true);
      setTimeout(() => setCopiedInviteMsg(false), 2200);
    } catch {
      // ignore
    }
  }

  async function handleRenameFamily(e: React.FormEvent) {
    e.preventDefault();
    if (!activeFamily) return;
    setManageError(null);
    if (!renameDraft.trim()) {
      setManageError("El nombre no puede quedar vacío.");
      return;
    }
    setManageBusy(true);
    try {
      await renameFamily(activeFamily.id, renameDraft.trim());
    } catch (err) {
      setManageError(
        err instanceof Error ? err.message : "No pudimos guardar el nombre."
      );
    } finally {
      setManageBusy(false);
    }
  }

  async function handleRegenerateCode() {
    if (!activeFamily) return;
    setManageError(null);
    setManageBusy(true);
    try {
      await regenerateFamilyInviteCode(activeFamily.id);
    } catch (err) {
      setManageError(
        err instanceof Error ? err.message : "No pudimos renovar el código."
      );
    } finally {
      setManageBusy(false);
    }
  }

  async function handleRemoveMember(targetUserId: string) {
    if (!activeFamily) return;
    setManageError(null);
    setManageBusy(true);
    try {
      await removeFamilyMember(activeFamily.id, targetUserId);
    } catch (err) {
      setManageError(
        err instanceof Error ? err.message : "No pudimos quitar al integrante."
      );
    } finally {
      setManageBusy(false);
    }
  }

  async function handleLeaveFamily() {
    if (!activeFamily) return;
    setManageError(null);
    setManageBusy(true);
    try {
      await leaveFamily(activeFamily.id);
      setManageModalOpen(false);
      selectScope("personal");
    } catch (err) {
      setManageError(
        err instanceof Error ? err.message : "No pudimos salir de la familia."
      );
    } finally {
      setManageBusy(false);
    }
  }

  function renderItemRow(item: ShoppingItem, showStoreBadge: boolean) {
    const attribution = activeFamily
      ? item.is_checked
        ? item.checked_by_name
          ? `Tildó ${item.checked_by_name}`
          : null
        : item.added_by_name
        ? `Agregó ${item.added_by_name}`
        : null
      : null;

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

            {(item.notes || attribution) && (
              <p className="text-xs text-[var(--ink-muted)] mt-0.5 truncate">
                {item.notes}
                {item.notes && attribution ? " · " : ""}
                {attribution}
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
          SELECTOR DE LISTA: PERSONAL vs FAMILIA / CASA
          ============================================================ */}
      <section className="flex flex-wrap items-center justify-between gap-3">
        <div
          role="tablist"
          aria-label="Listas de compras"
          className="flex flex-wrap items-center gap-2"
        >
          <button
            type="button"
            role="tab"
            aria-selected={!activeFamily}
            onClick={() => selectScope("personal")}
            className={`inline-flex items-center gap-2 h-9 px-3.5 rounded-lg text-xs sm:text-sm font-medium border transition-colors cursor-pointer ${
              !activeFamily
                ? "bg-[var(--bg-surface)] text-[var(--accent-text)] border-[var(--accent-border)] font-semibold"
                : "bg-[var(--bg-rail)] text-[var(--ink-secondary)] border-[var(--border-hairline)] hover:text-[var(--ink)]"
            }`}
          >
            <Lock className="w-3.5 h-3.5 shrink-0" />
            <span>Mi lista personal</span>
            {(pendingCountsByScope.get("personal") ?? 0) > 0 && (
              <span className="px-1.5 py-0.5 rounded-md bg-[var(--bg-canvas)] border border-[var(--border-hairline)] text-[11px] font-mono tabular-nums text-[var(--ink-secondary)]">
                {pendingCountsByScope.get("personal")}
              </span>
            )}
          </button>

          {families.map((fam) => {
            const isActive = activeFamily?.id === fam.id;
            const pendingCount = pendingCountsByScope.get(fam.id) ?? 0;
            return (
              <button
                key={fam.id}
                type="button"
                role="tab"
                aria-selected={isActive}
                onClick={() => selectScope(fam.id)}
                className={`inline-flex items-center gap-2 h-9 px-3.5 rounded-lg text-xs sm:text-sm font-medium border transition-colors cursor-pointer ${
                  isActive
                    ? "bg-[var(--bg-surface)] text-[var(--accent-text)] border-[var(--accent-border)] font-semibold"
                    : "bg-[var(--bg-rail)] text-[var(--ink-secondary)] border-[var(--border-hairline)] hover:text-[var(--ink)]"
                }`}
              >
                <Home className="w-3.5 h-3.5 shrink-0" />
                <span className="truncate max-w-[160px]">{fam.name}</span>
                <span className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded-md bg-[var(--accent-soft)] border border-[var(--accent-border)] text-[11px] font-mono tabular-nums text-[var(--accent-text)]">
                  {pendingCount}
                </span>
              </button>
            );
          })}
        </div>

        <button
          type="button"
          onClick={() => openCreateJoinModal("create")}
          className="ledger-btn-secondary inline-flex items-center gap-1.5 h-9 px-3.5 rounded-lg text-xs sm:text-sm cursor-pointer"
        >
          <Users className="w-3.5 h-3.5 text-[var(--accent)]" />
          <span>
            {families.length === 0
              ? "Crear o unirte a una familia"
              : "Nueva familia / Unirme"}
          </span>
        </button>
      </section>

      {/* ============================================================
          BANNER DE FAMILIA ACTIVA (INTEGRANTES + PRIVACIDAD + INVITAR)
          ============================================================ */}
      {activeFamily ? (
        <section className="ledger-panel rounded-xl px-5 py-4 flex flex-col lg:flex-row lg:items-center justify-between gap-4">
          <div className="space-y-2 min-w-0">
            <div className="flex flex-wrap items-center gap-2">
              <span className="inline-flex items-center gap-1.5 text-sm font-semibold text-[var(--ink)]">
                <Home className="w-4 h-4 text-[var(--accent)]" />
                {activeFamily.name}
              </span>
              <span className="px-2 py-0.5 rounded-md bg-[var(--accent-soft)] border border-[var(--accent-border)] text-[11px] font-medium text-[var(--accent-text)]">
                Lista compartida en vivo
              </span>
            </div>

            <div className="flex flex-wrap items-center gap-1.5">
              {activeFamily.members.map((m) => (
                <span
                  key={m.id}
                  className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-[var(--bg-rail)] border border-[var(--border-hairline)] text-xs text-[var(--ink-secondary)]"
                >
                  {m.role === "owner" && (
                    <Crown className="w-3 h-3 text-[var(--warning)]" />
                  )}
                  <span>{m.member_name}</span>
                  {m.user_id === user?.id && (
                    <span className="text-[11px] text-[var(--ink-muted)]">
                      (vos)
                    </span>
                  )}
                </span>
              ))}
            </div>

            <p className="text-xs text-[var(--ink-muted)] flex items-center gap-1.5">
              <Lock className="w-3.5 h-3.5 shrink-0 text-[var(--accent)]" />
              <span>
                Solo se comparte esta lista de compras. Tus gastos, cuentas y
                saldos siguen siendo 100% privados.
              </span>
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={() => openManageModal("invite")}
              className="ledger-btn-primary inline-flex items-center gap-1.5 h-9 px-3.5 rounded-lg text-xs cursor-pointer"
            >
              <UserPlus className="w-3.5 h-3.5" />
              <span>Invitar ({activeFamily.invite_code})</span>
            </button>

            <button
              type="button"
              onClick={() => openManageModal("settings")}
              className="ledger-btn-secondary inline-flex items-center gap-1.5 h-9 px-3 rounded-lg text-xs cursor-pointer"
            >
              <Settings2 className="w-3.5 h-3.5 text-[var(--ink-muted)]" />
              <span>Gestionar</span>
            </button>
          </div>
        </section>
      ) : families.length === 0 ? (
        <section className="rounded-xl border border-dashed border-[var(--border-strong)] bg-[var(--bg-rail)]/60 px-5 py-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="flex items-start sm:items-center gap-3">
            <span className="w-9 h-9 rounded-lg bg-[var(--bg-surface)] border border-[var(--border-hairline)] flex items-center justify-center shrink-0 text-[var(--accent)]">
              <Users className="w-4 h-4" />
            </span>
            <div>
              <p className="text-xs sm:text-sm font-semibold text-[var(--ink)]">
                ¿Compartís casa con alguien?
              </p>
              <p className="text-xs text-[var(--ink-muted)] mt-0.5">
                Creá una familia o unite con un código para compartir solo la
                lista de compras en tiempo real, manteniendo tus finanzas
                privadas.
              </p>
            </div>
          </div>
          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={() => openCreateJoinModal("join")}
              className="ledger-btn-secondary h-8 px-3 rounded-lg text-xs cursor-pointer"
            >
              Tengo un código
            </button>
            <button
              type="button"
              onClick={() => openCreateJoinModal("create")}
              className="ledger-btn-primary h-8 px-3 rounded-lg text-xs cursor-pointer"
            >
              Crear familia
            </button>
          </div>
        </section>
      ) : null}

      {/* ============================================================
          RESUMEN CONTABLE DE LA LISTA ACTIVA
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
                ? "Podés pasarlos a tu libro de gastos en un clic."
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
          AGREGADO RAPIDO
          ============================================================ */}
      <section className="ledger-panel rounded-xl p-5 space-y-3.5">
        <div>
          <h2 className="text-[15px] font-semibold text-[var(--ink)]">
            {activeFamily
              ? `Anotar en ${activeFamily.name}`
              : "Anotar qué falta en casa"}
          </h2>
          <p className="text-xs text-[var(--ink-muted)] mt-0.5">
            Elegí dónde conviene comprarlo (chino, mayorista, súper, verdulería)
            para tener la lista ordenada al salir.
          </p>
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

        {scopedItems.length === 0 && (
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
                <span className="text-[var(--ink-muted)]">
                  · {getStoreLabel(s.store).split(" ")[0]}
                </span>
              </button>
            ))}
          </div>
        )}
      </section>

      {/* ============================================================
          FILTROS POR COMERCIO + BUSQUEDA + COPIAR WHATSAPP
          ============================================================ */}
      {scopedItems.length > 0 && (
        <section className="space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2.5">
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
        key={`${effectiveFamilyId ?? "personal"}-${storeFilter}-${
          groupByStore ? "grouped" : "flat"
        }`}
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
                {scopedItems.length === 0
                  ? activeFamily
                    ? `La lista de ${activeFamily.name} está vacía`
                    : "Tu lista de compras está vacía"
                  : storeFilter !== "all"
                  ? `No falta nada para comprar en ${getStoreLabel(storeFilter)}`
                  : search.trim()
                  ? "No encontramos productos con esa búsqueda"
                  : "¡Ya tildaron todo lo que faltaba!"}
              </p>
              <p className="text-xs text-[var(--ink-muted)] mt-1">
                {scopedItems.length === 0
                  ? "Anotá arriba lo que se vaya terminando en casa para tenerlo a mano al salir."
                  : checkedItems.length > 0
                  ? "Podés registrar tu compra como gasto personal o limpiar los productos tildados abajo."
                  : "Sumá un producto nuevo arriba cuando necesiten reponer algo."}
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
                {activeFamily
                  ? "Al registrar como gasto, el movimiento se anota solo en tu libro personal."
                  : "Cuando pases por caja, podés registrar el gasto directo en tu libro y limpiar los tildados."}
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
          MODAL: CREAR FAMILIA / UNIRME CON CODIGO
          ============================================================ */}
      {familyModalOpen && (
        <ViewTransition
          name="family-setup-modal"
          enter="vt-modal"
          exit="vt-modal"
          share="vt-modal"
          update="vt-modal"
        >
          <div
            className="fixed inset-0 z-50 bg-[var(--backdrop)] flex items-end sm:items-center justify-center p-0 sm:p-4"
            onClick={() => setFamilyModalOpen(false)}
          >
            <div
              className="w-full sm:max-w-md bg-[var(--bg-surface)] border border-[var(--border-hairline)] rounded-t-2xl sm:rounded-xl p-6 space-y-5 crossfade-enter"
              onClick={(e) => e.stopPropagation()}
            >
              <div className="flex items-start justify-between gap-3">
                <div>
                  <h3 className="font-editorial text-2xl font-medium text-[var(--ink)]">
                    Familia / Casa
                  </h3>
                  <p className="text-xs text-[var(--ink-muted)] mt-1">
                    Compartí únicamente la lista de compras con quienes viven con
                    vos. Tus cuentas y gastos siguen privados.
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => setFamilyModalOpen(false)}
                  aria-label="Cerrar"
                  className="p-1.5 rounded-lg text-[var(--ink-muted)] hover:bg-[var(--bg-hover)] hover:text-[var(--ink)] cursor-pointer"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>

              <div className="grid grid-cols-2 p-1 rounded-lg bg-[var(--bg-rail)] border border-[var(--border-hairline)]">
                <button
                  type="button"
                  onClick={() => {
                    startTransition(() => {
                      setFamilyModalTab("create");
                      setFamilyError(null);
                    });
                  }}
                  className={`py-2 text-xs font-semibold rounded-md transition-colors cursor-pointer ${
                    familyModalTab === "create"
                      ? "bg-[var(--bg-surface)] text-[var(--ink)] border border-[var(--border-hairline)]"
                      : "text-[var(--ink-secondary)] hover:text-[var(--ink)] border border-transparent"
                  }`}
                >
                  Crear familia
                </button>
                <button
                  type="button"
                  onClick={() => {
                    startTransition(() => {
                      setFamilyModalTab("join");
                      setFamilyError(null);
                    });
                  }}
                  className={`py-2 text-xs font-semibold rounded-md transition-colors cursor-pointer ${
                    familyModalTab === "join"
                      ? "bg-[var(--bg-surface)] text-[var(--ink)] border border-[var(--border-hairline)]"
                      : "text-[var(--ink-secondary)] hover:text-[var(--ink)] border border-transparent"
                  }`}
                >
                  Unirme con código
                </button>
              </div>

              {familyError && (
                <div
                  role="alert"
                  className="flex items-start gap-2 rounded-lg bg-[var(--negative-soft)] border border-[var(--negative-border)] p-3 text-xs font-medium text-[var(--negative)]"
                >
                  <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
                  <span>{familyError}</span>
                </div>
              )}

              {familyModalTab === "create" ? (
                <form onSubmit={handleCreateFamily} className="space-y-4">
                  <div>
                    <label
                      htmlFor="new-family-name"
                      className="block text-xs font-medium text-[var(--ink-secondary)] mb-1.5"
                    >
                      Nombre de la casa o familia
                    </label>
                    <input
                      id="new-family-name"
                      type="text"
                      required
                      maxLength={80}
                      value={newFamilyName}
                      onChange={(e) => setNewFamilyName(e.target.value)}
                      placeholder="Ej: Casa Córdoba, Depto 4B, Familia Pérez..."
                      className="ledger-input w-full h-10 px-3.5 rounded-lg text-sm"
                    />
                    <p className="text-[11px] text-[var(--ink-muted)] mt-1.5">
                      Al crearla te damos un código de invitación para mandar por
                      WhatsApp al resto de la casa.
                    </p>
                  </div>

                  <div className="flex items-center justify-end gap-2">
                    <button
                      type="button"
                      onClick={() => setFamilyModalOpen(false)}
                      className="ledger-btn-secondary h-9 px-3.5 rounded-lg text-xs cursor-pointer"
                    >
                      Cancelar
                    </button>
                    <button
                      type="submit"
                      disabled={familyBusy}
                      className="ledger-btn-primary h-9 px-4 rounded-lg text-xs inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
                    >
                      {familyBusy ? (
                        <Loader2 className="w-3.5 h-3.5 animate-spin" />
                      ) : (
                        <Home className="w-3.5 h-3.5" />
                      )}
                      <span>Crear familia</span>
                    </button>
                  </div>
                </form>
              ) : (
                <form onSubmit={handleJoinFamily} className="space-y-4">
                  <div>
                    <label
                      htmlFor="join-family-code"
                      className="block text-xs font-medium text-[var(--ink-secondary)] mb-1.5"
                    >
                      Código de invitación
                    </label>
                    <input
                      id="join-family-code"
                      type="text"
                      required
                      maxLength={12}
                      value={joinCode}
                      onChange={(e) => setJoinCode(e.target.value.toUpperCase())}
                      placeholder="Ej: K7M4-P9X2"
                      className="ledger-input w-full h-10 px-3.5 rounded-lg text-sm font-mono uppercase tracking-[0.12em]"
                    />
                    <p className="text-[11px] text-[var(--ink-muted)] mt-1.5">
                      Pedile el código a quien creó la familia en su pantalla de
                      Compras.
                    </p>
                  </div>

                  <div className="flex items-center justify-end gap-2">
                    <button
                      type="button"
                      onClick={() => setFamilyModalOpen(false)}
                      className="ledger-btn-secondary h-9 px-3.5 rounded-lg text-xs cursor-pointer"
                    >
                      Cancelar
                    </button>
                    <button
                      type="submit"
                      disabled={familyBusy}
                      className="ledger-btn-primary h-9 px-4 rounded-lg text-xs inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
                    >
                      {familyBusy ? (
                        <Loader2 className="w-3.5 h-3.5 animate-spin" />
                      ) : (
                        <KeyRound className="w-3.5 h-3.5" />
                      )}
                      <span>Unirme a la familia</span>
                    </button>
                  </div>
                </form>
              )}
            </div>
          </div>
        </ViewTransition>
      )}

      {/* ============================================================
          MODAL: INVITAR Y GESTIONAR FAMILIA ACTIVA
          ============================================================ */}
      {manageModalOpen && activeFamily && (
        <ViewTransition
          name="family-manage-modal"
          enter="vt-modal"
          exit="vt-modal"
          share="vt-modal"
          update="vt-modal"
        >
          <div
            className="fixed inset-0 z-50 bg-[var(--backdrop)] flex items-end sm:items-center justify-center p-0 sm:p-4"
            onClick={() => setManageModalOpen(false)}
          >
            <div
              className="w-full sm:max-w-md bg-[var(--bg-surface)] border border-[var(--border-hairline)] rounded-t-2xl sm:rounded-xl p-6 space-y-5 max-h-[90vh] overflow-y-auto crossfade-enter"
              onClick={(e) => e.stopPropagation()}
            >
              <div className="flex items-start justify-between gap-3">
                <div>
                  <h3 className="font-editorial text-2xl font-medium text-[var(--ink)]">
                    {activeFamily.name}
                  </h3>
                  <p className="text-xs text-[var(--ink-muted)] mt-0.5">
                    {activeFamily.members.length}{" "}
                    {activeFamily.members.length === 1
                      ? "integrante"
                      : "integrantes"}{" "}
                    · Lista de compras compartida
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => setManageModalOpen(false)}
                  aria-label="Cerrar"
                  className="p-1.5 rounded-lg text-[var(--ink-muted)] hover:bg-[var(--bg-hover)] hover:text-[var(--ink)] cursor-pointer"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>

              <div className="grid grid-cols-2 p-1 rounded-lg bg-[var(--bg-rail)] border border-[var(--border-hairline)]">
                <button
                  type="button"
                  onClick={() => setManageTab("invite")}
                  className={`py-2 text-xs font-semibold rounded-md transition-colors cursor-pointer ${
                    manageTab === "invite"
                      ? "bg-[var(--bg-surface)] text-[var(--ink)] border border-[var(--border-hairline)]"
                      : "text-[var(--ink-secondary)] hover:text-[var(--ink)] border border-transparent"
                  }`}
                >
                  Invitar
                </button>
                <button
                  type="button"
                  onClick={() => setManageTab("settings")}
                  className={`py-2 text-xs font-semibold rounded-md transition-colors cursor-pointer ${
                    manageTab === "settings"
                      ? "bg-[var(--bg-surface)] text-[var(--ink)] border border-[var(--border-hairline)]"
                      : "text-[var(--ink-secondary)] hover:text-[var(--ink)] border border-transparent"
                  }`}
                >
                  Integrantes y ajustes
                </button>
              </div>

              {manageError && (
                <div
                  role="alert"
                  className="flex items-start gap-2 rounded-lg bg-[var(--negative-soft)] border border-[var(--negative-border)] p-3 text-xs font-medium text-[var(--negative)]"
                >
                  <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
                  <span>{manageError}</span>
                </div>
              )}

              {manageTab === "invite" ? (
                <div className="space-y-4">
                  <div className="rounded-xl bg-[var(--bg-rail)] border border-[var(--border-hairline)] p-4 text-center space-y-2">
                    <p className="text-[11px] font-mono uppercase tracking-[0.1em] text-[var(--ink-muted)]">
                      Código de invitación
                    </p>
                    <p className="font-mono text-2xl font-semibold tracking-[0.16em] text-[var(--ink)] select-all">
                      {activeFamily.invite_code}
                    </p>
                    <p className="text-xs text-[var(--ink-muted)]">
                      Quien se una verá y podrá editar solo esta lista de
                      compras.
                    </p>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                    <button
                      type="button"
                      onClick={handleCopyInviteCode}
                      className="ledger-btn-secondary h-10 px-3.5 rounded-lg text-xs inline-flex items-center justify-center gap-1.5 cursor-pointer"
                    >
                      {copiedCode ? (
                        <>
                          <Check className="w-3.5 h-3.5 text-[var(--positive)]" />
                          <span>¡Código copiado!</span>
                        </>
                      ) : (
                        <>
                          <Copy className="w-3.5 h-3.5 text-[var(--ink-muted)]" />
                          <span>Copiar código</span>
                        </>
                      )}
                    </button>

                    <button
                      type="button"
                      onClick={handleCopyInviteWhatsApp}
                      className="ledger-btn-primary h-10 px-3.5 rounded-lg text-xs inline-flex items-center justify-center gap-1.5 cursor-pointer"
                    >
                      {copiedInviteMsg ? (
                        <>
                          <Check className="w-3.5 h-3.5" />
                          <span>¡Invitación copiada!</span>
                        </>
                      ) : (
                        <>
                          <Share2 className="w-3.5 h-3.5" />
                          <span>Copiar para WhatsApp</span>
                        </>
                      )}
                    </button>
                  </div>

                  {activeFamily.myRole === "owner" && (
                    <div className="pt-2 border-t border-[var(--border-hairline)] flex items-center justify-between gap-2 text-xs">
                      <span className="text-[var(--ink-muted)]">
                        ¿Querés invalidar el código anterior?
                      </span>
                      <button
                        type="button"
                        disabled={manageBusy}
                        onClick={handleRegenerateCode}
                        className="inline-flex items-center gap-1 text-[var(--accent-text)] font-medium hover:underline cursor-pointer disabled:opacity-50"
                      >
                        <RefreshCw
                          className={`w-3 h-3 ${manageBusy ? "animate-spin" : ""}`}
                        />
                        Generar otro
                      </button>
                    </div>
                  )}
                </div>
              ) : (
                <div className="space-y-5">
                  {/* Lista de integrantes */}
                  <div className="space-y-2">
                    <p className="text-xs font-semibold uppercase tracking-[0.06em] text-[var(--ink-muted)]">
                      Integrantes
                    </p>
                    <div className="rounded-xl border border-[var(--border-hairline)] divide-y divide-[var(--border-hairline)] overflow-hidden">
                      {activeFamily.members.map((m) => (
                        <div
                          key={m.id}
                          className="px-3.5 py-2.5 flex items-center justify-between gap-2 bg-[var(--bg-canvas)]"
                        >
                          <div className="flex items-center gap-2 min-w-0">
                            <span className="w-7 h-7 rounded-full bg-[var(--accent-soft)] border border-[var(--accent-border)] text-[var(--accent-text)] text-xs font-semibold flex items-center justify-center uppercase shrink-0">
                              {m.member_name.slice(0, 2)}
                            </span>
                            <div className="min-w-0">
                              <p className="text-xs font-semibold text-[var(--ink)] truncate">
                                {m.member_name}
                                {m.user_id === user?.id ? " (vos)" : ""}
                              </p>
                              <p className="text-[11px] text-[var(--ink-muted)]">
                                {m.role === "owner"
                                  ? "Administrador"
                                  : "Integrante"}
                              </p>
                            </div>
                          </div>

                          {activeFamily.myRole === "owner" &&
                            m.user_id !== user?.id && (
                              <button
                                type="button"
                                disabled={manageBusy}
                                onClick={() => handleRemoveMember(m.user_id)}
                                title={`Quitar a ${m.member_name}`}
                                className="p-1.5 rounded-lg text-[var(--ink-muted)] hover:text-[var(--negative)] hover:bg-[var(--negative-soft)] transition-colors cursor-pointer disabled:opacity-50"
                              >
                                <UserMinus className="w-3.5 h-3.5" />
                              </button>
                            )}
                        </div>
                      ))}
                    </div>
                  </div>

                  {/* Renombrar familia (solo admin) */}
                  {activeFamily.myRole === "owner" && (
                    <form onSubmit={handleRenameFamily} className="space-y-2">
                      <label
                        htmlFor="rename-family"
                        className="block text-xs font-semibold uppercase tracking-[0.06em] text-[var(--ink-muted)]"
                      >
                        Nombre de la familia
                      </label>
                      <div className="flex gap-2">
                        <input
                          id="rename-family"
                          type="text"
                          maxLength={80}
                          value={renameDraft}
                          onChange={(e) => setRenameDraft(e.target.value)}
                          className="ledger-input flex-1 h-9 px-3 rounded-lg text-sm"
                        />
                        <button
                          type="submit"
                          disabled={manageBusy}
                          className="ledger-btn-secondary h-9 px-3.5 rounded-lg text-xs cursor-pointer disabled:opacity-50"
                        >
                          Guardar
                        </button>
                      </div>
                    </form>
                  )}

                  {/* Salir de la familia */}
                  <div className="pt-3 border-t border-[var(--border-hairline)]">
                    {!confirmLeave ? (
                      <button
                        type="button"
                        onClick={() => setConfirmLeave(true)}
                        className="inline-flex items-center gap-1.5 text-xs font-medium text-[var(--negative)] hover:underline cursor-pointer"
                      >
                        <LogOut className="w-3.5 h-3.5" />
                        Salir de {activeFamily.name}
                      </button>
                    ) : (
                      <div className="rounded-lg bg-[var(--negative-soft)] border border-[var(--negative-border)] p-3 space-y-2.5">
                        <p className="text-xs text-[var(--negative)] font-medium">
                          {activeFamily.members.length === 1
                            ? "Sos el único integrante: al salir se eliminará esta familia y su lista."
                            : "Vas a dejar de ver la lista compartida de esta familia."}
                        </p>
                        <div className="flex items-center gap-2">
                          <button
                            type="button"
                            disabled={manageBusy}
                            onClick={handleLeaveFamily}
                            className="px-3 py-1.5 rounded-md bg-[var(--negative)] text-white text-xs font-semibold cursor-pointer disabled:opacity-50"
                          >
                            Confirmar salida
                          </button>
                          <button
                            type="button"
                            onClick={() => setConfirmLeave(false)}
                            className="px-3 py-1.5 rounded-md bg-[var(--bg-surface)] border border-[var(--border-hairline)] text-xs text-[var(--ink)] cursor-pointer"
                          >
                            Cancelar
                          </button>
                        </div>
                      </div>
                    )}
                  </div>
                </div>
              )}
            </div>
          </div>
        </ViewTransition>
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
                    {savingEdit && (
                      <Loader2 className="w-3.5 h-3.5 animate-spin" />
                    )}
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
