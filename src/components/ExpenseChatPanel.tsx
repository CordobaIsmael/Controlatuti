"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  AlertCircle,
  ArrowUp,
  CheckCircle2,
  CreditCard,
  FileText,
  Fuel,
  Loader2,
  Mic,
  MicOff,
  Paperclip,
  Pencil,
  RotateCcw,
  Sparkles,
  X,
} from "lucide-react";
import { useFinance } from "@/context/FinanceContext";
import { formatCurrency, formatDateShort } from "@/lib/format";
import { CategoryIcon } from "@/lib/icons";
import type { QuickAddPreset } from "@/types/database";
import type { ChatTransactionItem } from "@/lib/chat-expense-schema";

interface ResolvedChatTx extends ChatTransactionItem {
  category_id: string | null;
  category_name: string | null;
  account_id: string | null;
  account_name: string | null;
}

interface SavedCardItem {
  txId: string | null;
  data: ResolvedChatTx;
  undone: boolean;
}

interface ChatMessage {
  id: string;
  role: "user" | "assistant";
  content: string;
  attachmentName?: string | null;
  attachmentPreview?: string | null;
  savedItems?: SavedCardItem[];
  isError?: boolean;
}

interface SpeechRecognitionLike {
  lang: string;
  interimResults: boolean;
  maxAlternatives: number;
  start: () => void;
  stop: () => void;
  onresult: ((event: { results: ArrayLike<ArrayLike<{ transcript: string }>> }) => void) | null;
  onerror: (() => void) | null;
  onend: (() => void) | null;
}

function getPromptSuggestions(preset: QuickAddPreset | null): string[] {
  if (preset?.categorySlug === "combustible") {
    return [
      "Cargué 40L de súper en YPF por 52000 con Mercado Pago",
      "35 mil de gasoil en Shell con débito, odómetro 85400",
    ];
  }
  if (preset?.categorySlug === "comidas") {
    return [
      "Gasté 18500 en almuerzo y 4500 en café en efectivo",
      "PedidosYa 22000 con Mercado Pago",
    ];
  }
  if (preset?.type === "income") {
    return [
      "Cobré 1.500.000 de sueldo en Débito Banco",
      "Me transfirieron 120000 de un freelance a Mercado Pago",
    ];
  }
  return [
    "Cargué 40L de súper en YPF por 52000 con Mercado Pago",
    "Gasté 15000 en almuerzo efectivo y 6500 en café débito",
    "Compré zapatillas en 6 cuotas de 25000 con tarjeta de crédito",
    "Cobré 1.450.000 de sueldo en Débito Banco",
  ];
}

export function ExpenseChatPanel({
  quickAddPreset,
}: {
  quickAddPreset: QuickAddPreset | null;
}) {
  const {
    categories,
    transactions,
    addTransaction,
    deleteTransaction,
    openEditTransaction,
  } = useFinance();

  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [input, setInput] = useState("");
  const [sending, setSending] = useState(false);
  const [undoingId, setUndoingId] = useState<string | null>(null);

  const [attachedFile, setAttachedFile] = useState<File | null>(null);
  const [attachedPreview, setAttachedPreview] = useState<string | null>(null);
  const [listening, setListening] = useState(false);

  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const textareaRef = useRef<HTMLTextAreaElement | null>(null);
  const bottomRef = useRef<HTMLDivElement | null>(null);
  const recognitionRef = useRef<SpeechRecognitionLike | null>(null);

  const suggestions = useMemo(
    () => getPromptSuggestions(quickAddPreset),
    [quickAddPreset]
  );

  const categoryById = useMemo(
    () => new Map(categories.map((c) => [c.id, c])),
    [categories]
  );

  const presetLabel = useMemo(() => {
    if (!quickAddPreset) return null;
    if (quickAddPreset.title) return quickAddPreset.title;
    if (quickAddPreset.categorySlug) return quickAddPreset.categorySlug;
    return quickAddPreset.type === "income" ? "Ingreso" : "Gasto";
  }, [quickAddPreset]);

  // Auto-scroll to latest message
  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages, sending]);

  // Cleanup preview object URL
  useEffect(() => {
    return () => {
      if (attachedPreview) URL.revokeObjectURL(attachedPreview);
      recognitionRef.current?.stop();
    };
  }, [attachedPreview]);

  const attachFile = useCallback((file: File) => {
    setAttachedFile(file);
    setAttachedPreview((prev) => {
      if (prev) URL.revokeObjectURL(prev);
      return file.type.startsWith("image/") ? URL.createObjectURL(file) : null;
    });
  }, []);

  const clearAttachment = useCallback(() => {
    setAttachedFile(null);
    setAttachedPreview((prev) => {
      if (prev) URL.revokeObjectURL(prev);
      return null;
    });
  }, []);

  // Support Ctrl+V pasting screenshots directly into chat
  useEffect(() => {
    function handlePaste(e: ClipboardEvent) {
      if (sending) return;
      const items = e.clipboardData?.items;
      if (!items) return;
      for (const item of items) {
        if (
          item.type.startsWith("image/") ||
          item.type === "application/pdf"
        ) {
          const file = item.getAsFile();
          if (file) {
            e.preventDefault();
            attachFile(file);
            return;
          }
        }
      }
    }
    window.addEventListener("paste", handlePaste);
    return () => window.removeEventListener("paste", handlePaste);
  }, [sending, attachFile]);

  function toggleVoiceDictation() {
    if (listening) {
      recognitionRef.current?.stop();
      setListening(false);
      return;
    }

    const win = window as unknown as {
      SpeechRecognition?: new () => SpeechRecognitionLike;
      webkitSpeechRecognition?: new () => SpeechRecognitionLike;
    };
    const SpeechRec = win.SpeechRecognition || win.webkitSpeechRecognition;
    if (!SpeechRec) return;

    const rec = new SpeechRec();
    rec.lang = "es-AR";
    rec.interimResults = false;
    rec.maxAlternatives = 1;
    rec.onresult = (event) => {
      const transcript = event.results?.[0]?.[0]?.transcript ?? "";
      if (transcript) {
        setInput((prev) => (prev ? `${prev} ${transcript}` : transcript));
        textareaRef.current?.focus();
      }
    };
    rec.onerror = () => setListening(false);
    rec.onend = () => setListening(false);

    recognitionRef.current = rec;
    setListening(true);
    rec.start();
  }

  async function handleSend(overrideText?: string) {
    const text = (overrideText ?? input).trim();
    const fileToSend = overrideText ? null : attachedFile;
    if ((!text && !fileToSend) || sending) return;

    const userMsgId = crypto.randomUUID();
    const msgPreview =
      fileToSend && fileToSend.type.startsWith("image/")
        ? URL.createObjectURL(fileToSend)
        : null;

    const userMsg: ChatMessage = {
      id: userMsgId,
      role: "user",
      content: text || `Adjunté: ${fileToSend?.name ?? "comprobante"}`,
      attachmentName: fileToSend?.name ?? null,
      attachmentPreview: msgPreview,
    };

    const historyForApi = messages
      .filter((m) => !m.isError)
      .slice(-8)
      .map((m) => ({ role: m.role, content: m.content }));

    setMessages((prev) => [...prev, userMsg]);
    if (!overrideText) setInput("");
    if (fileToSend) clearAttachment();
    setSending(true);

    try {
      let response: Response;
      if (fileToSend) {
        const fd = new FormData();
        fd.append("message", text);
        fd.append("history", JSON.stringify(historyForApi));
        if (presetLabel) fd.append("preset", presetLabel);
        fd.append("file", fileToSend);
        response = await fetch("/api/transactions/chat", {
          method: "POST",
          body: fd,
        });
      } else {
        response = await fetch("/api/transactions/chat", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            message: text,
            history: historyForApi,
            preset: presetLabel,
          }),
        });
      }

      const payload = await response.json();

      if (!response.ok) {
        setMessages((prev) => [
          ...prev,
          {
            id: crypto.randomUUID(),
            role: "assistant",
            content:
              payload?.error ||
              "No pude procesar tu mensaje. Probá de nuevo o usá la pestaña Manual.",
            isError: true,
          },
        ]);
        return;
      }

      const parsedList = (payload.transactions ?? []) as ResolvedChatTx[];
      const savedItems: SavedCardItem[] = [];

      // Persist every detected transaction immediately
      for (const item of parsedList) {
        const fuelPayload =
          item.fuel && item.fuel.liters > 0
            ? {
                liters: item.fuel.liters,
                price_per_liter:
                  item.fuel.price_per_liter > 0
                    ? item.fuel.price_per_liter
                    : Math.round((item.amount / item.fuel.liters) * 100) / 100,
                odometer_km: item.fuel.odometer_km,
                fuel_type: item.fuel.fuel_type,
                station: item.fuel.station,
                full_tank: item.fuel.full_tank,
              }
            : null;

        const createdId = await addTransaction({
          type: item.type,
          amount: item.amount,
          currency: item.currency,
          category_id: item.category_id,
          account_id: item.account_id,
          date: item.date,
          description: item.description,
          notes: item.notes,
          installments: item.installments > 1 ? item.installments : 1,
          installmentMode: item.installment_mode,
          fuel: fuelPayload,
        });

        savedItems.push({
          txId: createdId,
          data: item,
          undone: false,
        });
      }

      setMessages((prev) => [
        ...prev,
        {
          id: crypto.randomUUID(),
          role: "assistant",
          content:
            payload.reply ||
            (savedItems.length > 0
              ? "¡Listo! Ya lo dejé cargado."
              : "Decime el monto para poder registrarlo."),
          savedItems: savedItems.length > 0 ? savedItems : undefined,
        },
      ]);
    } catch {
      setMessages((prev) => [
        ...prev,
        {
          id: crypto.randomUUID(),
          role: "assistant",
          content: "Error de conexión al analizar tu mensaje. Intentá de nuevo.",
          isError: true,
        },
      ]);
    } finally {
      setSending(false);
    }
  }

  async function handleUndoItem(messageId: string, txId: string) {
    setUndoingId(txId);
    try {
      const target = transactions.find((t) => t.id === txId);
      await deleteTransaction(txId, Boolean(target?.installment_group_id));
      setMessages((prev) =>
        prev.map((m) =>
          m.id === messageId && m.savedItems
            ? {
                ...m,
                savedItems: m.savedItems.map((si) =>
                  si.txId === txId ? { ...si, undone: true } : si
                ),
              }
            : m
        )
      );
    } finally {
      setUndoingId(null);
    }
  }

  function handleEditItem(txId: string) {
    const found = transactions.find((t) => t.id === txId);
    if (found) {
      openEditTransaction(found);
    }
  }

  return (
    <div className="flex-1 flex flex-col min-h-[440px] max-h-[76vh]">
      {/* Scrollable Chat Messages */}
      <div className="flex-1 overflow-y-auto px-5 py-4 space-y-4">
        {/* Initial Welcome & Examples */}
        {messages.length === 0 && (
          <div className="space-y-4 py-2">
            <div className="flex items-start gap-3">
              <span className="w-8 h-8 rounded-lg bg-[var(--accent-soft)] border border-[var(--accent-border)] text-[var(--accent-text)] flex items-center justify-center shrink-0 mt-0.5">
                <Sparkles className="w-4 h-4" />
              </span>
              <div className="rounded-xl rounded-tl-sm bg-[var(--bg-subtle)] border border-[var(--border-hairline)] px-4 py-3 text-sm text-[var(--ink)] space-y-1.5">
                <p className="font-semibold">
                  Contame qué gastaste o cobraste y lo cargo solo.
                </p>
                <p className="text-xs text-[var(--ink-secondary)] leading-relaxed">
                  Podés escribir varios gastos en un mismo mensaje, indicar
                  cuotas, litros de nafta, fecha (*&quot;ayer&quot;*) o adjuntar/pegar
                  una foto o PDF de un ticket.
                </p>
              </div>
            </div>

            <div className="pl-11 space-y-1.5">
              <p className="text-[11px] font-medium uppercase tracking-wider text-[var(--ink-muted)]">
                Ejemplos rápidos (tocá para probar)
              </p>
              <div className="flex flex-wrap gap-1.5">
                {suggestions.map((s) => (
                  <button
                    key={s}
                    type="button"
                    onClick={() => handleSend(s)}
                    className="text-left px-3 py-1.5 rounded-lg bg-[var(--bg-surface)] hover:bg-[var(--accent-soft)] border border-[var(--border-hairline)] hover:border-[var(--accent-border)] text-xs text-[var(--ink-secondary)] hover:text-[var(--accent-text)] transition-colors cursor-pointer"
                  >
                    &ldquo;{s}&rdquo;
                  </button>
                ))}
              </div>
            </div>
          </div>
        )}

        {/* Message Stream */}
        {messages.map((msg) => (
          <div
            key={msg.id}
            className={`flex flex-col ${
              msg.role === "user" ? "items-end" : "items-start"
            }`}
          >
            {msg.role === "user" ? (
              <div className="max-w-[85%] rounded-xl rounded-tr-sm bg-[var(--accent)] text-[var(--accent-ink)] px-3.5 py-2.5 text-sm space-y-2">
                {msg.attachmentPreview && (
                  /* eslint-disable-next-line @next/next/no-img-element */
                  <img
                    src={msg.attachmentPreview}
                    alt="Comprobante adjunto"
                    className="max-h-36 rounded-md object-contain bg-black/10"
                  />
                )}
                {!msg.attachmentPreview && msg.attachmentName && (
                  <div className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md bg-white/15 text-xs">
                    <FileText className="w-3.5 h-3.5" />
                    <span className="truncate max-w-[200px]">
                      {msg.attachmentName}
                    </span>
                  </div>
                )}
                <p className="whitespace-pre-wrap leading-relaxed">
                  {msg.content}
                </p>
              </div>
            ) : (
              <div className="w-full max-w-[94%] flex items-start gap-2.5">
                <span
                  className={`w-7 h-7 rounded-lg flex items-center justify-center shrink-0 mt-0.5 ${
                    msg.isError
                      ? "bg-[var(--negative-soft)] text-[var(--negative)] border border-[var(--negative-border)]"
                      : "bg-[var(--accent-soft)] text-[var(--accent-text)] border border-[var(--accent-border)]"
                  }`}
                >
                  {msg.isError ? (
                    <AlertCircle className="w-3.5 h-3.5" />
                  ) : (
                    <Sparkles className="w-3.5 h-3.5" />
                  )}
                </span>

                <div className="flex-1 space-y-2 min-w-0">
                  <div
                    className={`rounded-xl rounded-tl-sm px-3.5 py-2.5 text-sm leading-relaxed border ${
                      msg.isError
                        ? "bg-[var(--negative-soft)] border-[var(--negative-border)] text-[var(--negative)]"
                        : "bg-[var(--bg-subtle)] border-[var(--border-hairline)] text-[var(--ink)]"
                    }`}
                  >
                    {msg.content}
                  </div>

                  {/* Auto-saved transaction confirmation cards */}
                  {msg.savedItems && msg.savedItems.length > 0 && (
                    <div className="space-y-2">
                      {msg.savedItems.map((si, idx) => {
                        const cat = si.data.category_id
                          ? categoryById.get(si.data.category_id)
                          : null;
                        const totalAmount =
                          si.data.installments > 1 &&
                          si.data.installment_mode === "per_installment"
                            ? si.data.amount * si.data.installments
                            : si.data.amount;

                        return (
                          <div
                            key={si.txId ?? `${msg.id}-${idx}`}
                            className={`rounded-lg border p-3 transition-opacity ${
                              si.undone
                                ? "bg-[var(--bg-subtle)] border-[var(--border-hairline)] opacity-60"
                                : "bg-[var(--bg-surface)] border-[var(--accent-border)]"
                            }`}
                          >
                            <div className="flex items-start justify-between gap-2">
                              <div className="flex items-center gap-2.5 min-w-0">
                                <span
                                  className="w-8 h-8 rounded-lg flex items-center justify-center text-white shrink-0"
                                  style={{
                                    backgroundColor: cat?.color ?? "#5d646c",
                                  }}
                                >
                                  <CategoryIcon
                                    name={cat?.icon}
                                    className="w-4 h-4"
                                  />
                                </span>
                                <div className="min-w-0">
                                  <p
                                    className={`text-xs font-semibold truncate ${
                                      si.undone
                                        ? "line-through text-[var(--ink-muted)]"
                                        : "text-[var(--ink)]"
                                    }`}
                                  >
                                    {si.data.description}
                                  </p>
                                  <p className="text-[11px] text-[var(--ink-muted)] truncate">
                                    {cat?.name ??
                                      si.data.category_name ??
                                      "Categoría"}{" "}
                                    · {formatDateShort(si.data.date)} ·{" "}
                                    {si.data.account_name ?? "Cuenta"}
                                  </p>
                                </div>
                              </div>

                              <div className="text-right shrink-0">
                                <p
                                  className={`text-sm font-semibold tabular-nums ${
                                    si.undone
                                      ? "line-through text-[var(--ink-muted)]"
                                      : si.data.type === "income"
                                      ? "text-[var(--positive)]"
                                      : "text-[var(--ink)]"
                                  }`}
                                >
                                  {si.data.type === "income" ? "+" : "-"}
                                  {formatCurrency(
                                    totalAmount,
                                    si.data.currency
                                  )}
                                </p>
                                {si.undone ? (
                                  <span className="text-[10px] font-medium text-[var(--negative)]">
                                    Anulado
                                  </span>
                                ) : (
                                  <span className="inline-flex items-center gap-0.5 text-[10px] font-medium text-[var(--positive)]">
                                    <CheckCircle2 className="w-3 h-3" />
                                    Cargado
                                  </span>
                                )}
                              </div>
                            </div>

                            {/* Extra badges (fuel / installments) */}
                            {(si.data.installments > 1 || si.data.fuel) && (
                              <div className="flex flex-wrap gap-1.5 mt-2">
                                {si.data.installments > 1 && (
                                  <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-[var(--bg-subtle)] border border-[var(--border-hairline)] text-[10px] font-medium text-[var(--ink-secondary)]">
                                    <CreditCard className="w-3 h-3" />
                                    {si.data.installments} cuotas de{" "}
                                    {formatCurrency(
                                      si.data.installment_mode ===
                                        "per_installment"
                                        ? si.data.amount
                                        : si.data.amount / si.data.installments,
                                      si.data.currency
                                    )}
                                  </span>
                                )}
                                {si.data.fuel && (
                                  <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-[var(--warning-soft)] border border-[var(--warning-border)] text-[10px] font-medium text-[var(--warning)]">
                                    <Fuel className="w-3 h-3" />
                                    {si.data.fuel.liters} L ·{" "}
                                    {si.data.fuel.fuel_type}
                                    {si.data.fuel.station
                                      ? ` (${si.data.fuel.station})`
                                      : ""}
                                    {si.data.fuel.odometer_km
                                      ? ` · ${si.data.fuel.odometer_km.toLocaleString("es-AR")} km`
                                      : ""}
                                  </span>
                                )}
                              </div>
                            )}

                            {/* Quick Edit / Undo actions */}
                            {!si.undone && si.txId && (
                              <div className="flex items-center justify-end gap-2 mt-2.5 pt-2 border-t border-[var(--border-hairline)]">
                                <button
                                  type="button"
                                  onClick={() => handleEditItem(si.txId!)}
                                  className="inline-flex items-center gap-1 px-2.5 py-1 rounded-md text-[11px] font-medium text-[var(--ink-secondary)] hover:text-[var(--ink)] hover:bg-[var(--bg-hover)] transition-colors cursor-pointer"
                                >
                                  <Pencil className="w-3 h-3" />
                                  Editar
                                </button>
                                <button
                                  type="button"
                                  disabled={undoingId === si.txId}
                                  onClick={() =>
                                    handleUndoItem(msg.id, si.txId!)
                                  }
                                  className="inline-flex items-center gap-1 px-2.5 py-1 rounded-md text-[11px] font-medium text-[var(--negative)] hover:bg-[var(--negative-soft)] transition-colors cursor-pointer disabled:opacity-50"
                                >
                                  {undoingId === si.txId ? (
                                    <Loader2 className="w-3 h-3 animate-spin" />
                                  ) : (
                                    <RotateCcw className="w-3 h-3" />
                                  )}
                                  Deshacer
                                </button>
                              </div>
                            )}
                          </div>
                        );
                      })}
                    </div>
                  )}
                </div>
              </div>
            )}
          </div>
        ))}

        {/* Typing / Saving indicator */}
        {sending && (
          <div className="flex items-center gap-2.5">
            <span className="w-7 h-7 rounded-lg bg-[var(--accent-soft)] border border-[var(--accent-border)] text-[var(--accent-text)] flex items-center justify-center shrink-0">
              <Loader2 className="w-3.5 h-3.5 animate-spin" />
            </span>
            <div className="rounded-xl rounded-tl-sm bg-[var(--bg-subtle)] border border-[var(--border-hairline)] px-3.5 py-2 text-xs text-[var(--ink-secondary)]">
              Interpretando y cargando el movimiento...
            </div>
          </div>
        )}

        <div ref={bottomRef} />
      </div>

      {/* Input Dock */}
      <div className="border-t border-[var(--border-hairline)] bg-[var(--bg-rail)]/60 px-4 py-3 space-y-2">
        {/* Pending attachment chip */}
        {attachedFile && (
          <div className="flex items-center justify-between gap-2 px-3 py-1.5 rounded-lg bg-[var(--bg-surface)] border border-[var(--border-hairline)] text-xs">
            <div className="flex items-center gap-2 min-w-0">
              {attachedPreview ? (
                /* eslint-disable-next-line @next/next/no-img-element */
                <img
                  src={attachedPreview}
                  alt="Adjunto"
                  className="w-7 h-7 rounded object-cover shrink-0"
                />
              ) : (
                <FileText className="w-4 h-4 text-[var(--accent)] shrink-0" />
              )}
              <span className="truncate font-medium text-[var(--ink)]">
                {attachedFile.name}
              </span>
            </div>
            <button
              type="button"
              onClick={clearAttachment}
              aria-label="Quitar adjunto"
              className="p-1 rounded hover:bg-[var(--bg-hover)] text-[var(--ink-muted)] cursor-pointer"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          </div>
        )}

        <input
          ref={fileInputRef}
          type="file"
          accept="image/*,application/pdf"
          className="hidden"
          onChange={(e) => {
            const f = e.target.files?.[0];
            if (f) attachFile(f);
            e.target.value = "";
          }}
        />

        <form
          onSubmit={(e) => {
            e.preventDefault();
            handleSend();
          }}
          className="flex items-end gap-2"
        >
          <button
            type="button"
            onClick={() => fileInputRef.current?.click()}
            title="Adjuntar foto o PDF de comprobante (o pegar con Ctrl+V)"
            className="ledger-btn-secondary w-10 h-10 rounded-lg flex items-center justify-center shrink-0 cursor-pointer"
          >
            <Paperclip className="w-4 h-4 text-[var(--ink-secondary)]" />
          </button>

          <textarea
            ref={textareaRef}
            rows={1}
            autoFocus
            value={input}
            onChange={(e) => setInput(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === "Enter" && !e.shiftKey) {
                e.preventDefault();
                handleSend();
              }
            }}
            placeholder="Ej: Cargué 40L súper en YPF 52000 con Mercado Pago..."
            className="ledger-input flex-1 resize-none rounded-lg px-3.5 py-2.5 text-sm leading-snug max-h-28"
          />

          <button
            type="button"
            onClick={toggleVoiceDictation}
            title={listening ? "Detener dictado" : "Dictar por voz"}
            className={`w-10 h-10 rounded-lg border flex items-center justify-center shrink-0 transition-colors cursor-pointer ${
              listening
                ? "bg-[var(--negative-soft)] border-[var(--negative-border)] text-[var(--negative)]"
                : "ledger-btn-secondary text-[var(--ink-secondary)]"
            }`}
          >
            {listening ? (
              <MicOff className="w-4 h-4" />
            ) : (
              <Mic className="w-4 h-4" />
            )}
          </button>

          <button
            type="submit"
            disabled={sending || (!input.trim() && !attachedFile)}
            aria-label="Enviar mensaje"
            className="ledger-btn-primary w-10 h-10 rounded-lg flex items-center justify-center shrink-0 disabled:opacity-45 cursor-pointer"
          >
            {sending ? (
              <Loader2 className="w-4 h-4 animate-spin" />
            ) : (
              <ArrowUp className="w-4 h-4" />
            )}
          </button>
        </form>
      </div>
    </div>
  );
}
