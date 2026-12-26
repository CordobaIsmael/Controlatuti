"use client";

import { useCallback, useEffect, useMemo, useRef, useState, ViewTransition } from "react";
import {
  AlertCircle,
  Camera,
  CheckCircle2,
  CreditCard,
  FileText,
  Fuel,
  KeyRound,
  Loader2,
  Pencil,
  RotateCcw,
  ScanLine,
  Upload,
  X,
} from "lucide-react";
import { useFinance } from "@/context/FinanceContext";
import { formatCurrency, formatDateFull } from "@/lib/format";
import { CategoryIcon } from "@/lib/icons";
import type { ReceiptExtraction } from "@/lib/receipt-schema";

interface ScanApiResponse {
  extraction: ReceiptExtraction;
  resolved: {
    category_id: string | null;
    category_name: string | null;
    account_id: string | null;
    account_name: string | null;
    date: string;
  };
}

const AUTOSAVE_STORAGE_KEY = "controlatuti_receipt_autosave";

export function ReceiptScannerModal() {
  const {
    receiptScannerOpen,
    closeReceiptScanner,
    categories,
    accounts,
    transactions,
    addTransaction,
    deleteTransaction,
    openQuickAdd,
    openEditTransaction,
  } = useFinance();

  if (!receiptScannerOpen) return null;

  return (
    <ViewTransition
      name="receipt-scanner-modal"
      enter="vt-modal"
      exit="vt-modal"
      share="vt-modal"
      update="vt-modal"
    >
      <ReceiptScannerBody
        closeReceiptScanner={closeReceiptScanner}
        categories={categories}
        accounts={accounts}
        transactions={transactions}
        addTransaction={addTransaction}
        deleteTransaction={deleteTransaction}
        openQuickAdd={openQuickAdd}
        openEditTransaction={openEditTransaction}
      />
    </ViewTransition>
  );
}

function ReceiptScannerBody({
  closeReceiptScanner,
  categories,
  accounts,
  transactions,
  addTransaction,
  deleteTransaction,
  openQuickAdd,
  openEditTransaction,
}: Pick<
  ReturnType<typeof useFinance>,
  | "closeReceiptScanner"
  | "categories"
  | "accounts"
  | "transactions"
  | "addTransaction"
  | "deleteTransaction"
  | "openQuickAdd"
  | "openEditTransaction"
>) {
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const cameraInputRef = useRef<HTMLInputElement | null>(null);

  const [autoSave, setAutoSave] = useState<boolean>(() => {
    if (typeof window === "undefined") return false;
    const saved = window.localStorage.getItem(AUTOSAVE_STORAGE_KEY);
    return saved === "true";
  });

  const [isDragging, setIsDragging] = useState(false);
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);
  const [fileName, setFileName] = useState<string | null>(null);
  const [isPdf, setIsPdf] = useState(false);

  const [scanning, setScanning] = useState(false);
  const [savingManual, setSavingManual] = useState(false);
  const [undoing, setUndoing] = useState(false);

  const [result, setResult] = useState<ScanApiResponse | null>(null);
  const [savedTxId, setSavedTxId] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [needsAiConfig, setNeedsAiConfig] = useState(false);

  useEffect(() => {
    return () => {
      if (previewUrl) URL.revokeObjectURL(previewUrl);
    };
  }, [previewUrl]);

  function toggleAutoSave(next: boolean) {
    setAutoSave(next);
    if (typeof window !== "undefined") {
      window.localStorage.setItem(AUTOSAVE_STORAGE_KEY, String(next));
    }
  }

  const resetState = useCallback(() => {
    setPreviewUrl((prev) => {
      if (prev) URL.revokeObjectURL(prev);
      return null;
    });
    setFileName(null);
    setIsPdf(false);
    setResult(null);
    setSavedTxId(null);
    setError(null);
    setNeedsAiConfig(false);
  }, []);

  const persistExtraction = useCallback(
    async (data: ScanApiResponse): Promise<string | null> => {
      const ext = data.extraction;
      const res = data.resolved;

      const fuelPayload =
        ext.fuel && ext.fuel.liters > 0
          ? {
              liters: ext.fuel.liters,
              price_per_liter:
                ext.fuel.price_per_liter > 0
                  ? ext.fuel.price_per_liter
                  : Math.round((ext.amount / ext.fuel.liters) * 100) / 100,
              odometer_km: null,
              fuel_type: ext.fuel.fuel_type,
              station: ext.fuel.station || ext.merchant_name || null,
              full_tank: true,
            }
          : null;

      return await addTransaction({
        type: ext.type,
        amount: ext.amount,
        currency: ext.currency,
        category_id: res.category_id,
        account_id: res.account_id,
        date: res.date,
        description:
          ext.description.trim() || ext.merchant_name.trim() || "Comprobante",
        notes: ext.notes || null,
        installments: ext.installments > 1 ? ext.installments : 1,
        installmentMode: "total",
        fuel: fuelPayload,
      });
    },
    [addTransaction]
  );

  const processFile = useCallback(
    async (file: File) => {
      setError(null);
      setNeedsAiConfig(false);
      setResult(null);
      setSavedTxId(null);

      setFileName(file.name || "comprobante");
      const pdf = file.type === "application/pdf";
      setIsPdf(pdf);

      setPreviewUrl((prev) => {
        if (prev) URL.revokeObjectURL(prev);
        return pdf ? null : URL.createObjectURL(file);
      });

      setScanning(true);
      try {
        const formData = new FormData();
        formData.append("file", file);

        const response = await fetch("/api/receipts/scan", {
          method: "POST",
          body: formData,
        });

        const payload = await response.json();

        if (!response.ok) {
          if (payload?.code === "AI_NOT_CONFIGURED") {
            setNeedsAiConfig(true);
          }
          setError(payload?.error || "No se pudo leer el comprobante.");
          return;
        }

        const scanData = payload as ScanApiResponse;
        setResult(scanData);

        if (
          autoSave &&
          scanData.extraction.is_valid_receipt &&
          scanData.extraction.amount > 0 &&
          scanData.extraction.amount <= 50_000_000 &&
          scanData.extraction.confidence === "high"
        ) {
          const createdId = await persistExtraction(scanData);
          setSavedTxId(createdId);
        }
      } catch (err) {
        console.error(err);
        setError("Error de conexión al analizar el comprobante.");
      } finally {
        setScanning(false);
      }
    },
    [autoSave, persistExtraction]
  );

  useEffect(() => {
    function handlePaste(e: ClipboardEvent) {
      if (scanning) return;
      const items = e.clipboardData?.items;
      if (!items) return;
      for (const item of items) {
        if (
          item.type.startsWith("image/") ||
          item.type === "application/pdf"
        ) {
          const pastedFile = item.getAsFile();
          if (pastedFile) {
            e.preventDefault();
            processFile(pastedFile);
            return;
          }
        }
      }
    }

    window.addEventListener("paste", handlePaste);
    return () => window.removeEventListener("paste", handlePaste);
  }, [scanning, processFile]);

  const matchedCategory = useMemo(() => {
    if (!result?.resolved.category_id) return null;
    return (
      categories.find((c) => c.id === result.resolved.category_id) ?? null
    );
  }, [result, categories]);

  const matchedAccount = useMemo(() => {
    if (!result?.resolved.account_id) return null;
    return accounts.find((a) => a.id === result.resolved.account_id) ?? null;
  }, [result, accounts]);

  async function handleConfirmManualSave() {
    if (!result) return;
    setSavingManual(true);
    setError(null);
    try {
      const createdId = await persistExtraction(result);
      setSavedTxId(createdId);
    } catch {
      setError("No se pudo guardar el movimiento.");
    } finally {
      setSavingManual(false);
    }
  }

  async function handleUndoAutoSave() {
    if (!savedTxId) return;
    setUndoing(true);
    try {
      const tx = transactions.find((t) => t.id === savedTxId);
      await deleteTransaction(
        savedTxId,
        Boolean(tx?.installment_group_id)
      );
      setSavedTxId(null);
    } finally {
      setUndoing(false);
    }
  }

  function handleOpenInEditor() {
    if (!result) return;

    if (savedTxId) {
      const savedTx = transactions.find((t) => t.id === savedTxId);
      if (savedTx) {
        closeReceiptScanner();
        openEditTransaction(savedTx);
        return;
      }
    }

    const ext = result.extraction;
    const res = result.resolved;
    closeReceiptScanner();
    openQuickAdd({
      type: ext.type,
      categorySlug: ext.category_slug,
      title: "Revisar comprobante escaneado",
      prefill: {
        amount: ext.amount > 0 ? ext.amount : undefined,
        currency: ext.currency,
        category_id: res.category_id,
        account_id: res.account_id,
        date: res.date,
        description: ext.description || ext.merchant_name,
        notes: ext.notes,
        installments: ext.installments,
        fuel: ext.fuel
          ? {
              liters: ext.fuel.liters,
              price_per_liter: ext.fuel.price_per_liter,
              fuel_type: ext.fuel.fuel_type,
              station: ext.fuel.station || ext.merchant_name,
              full_tank: true,
            }
          : null,
      },
    });
  }

  return (
    <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-[var(--backdrop)] p-0 sm:p-4 modal-crossfade-enter">
      <div className="ledger-modal w-full sm:max-w-xl rounded-t-xl sm:rounded-xl max-h-[92vh] flex flex-col overflow-hidden">
        {/* Cabecera */}
        <div className="flex items-center justify-between px-6 py-4 border-b border-[var(--border-hairline)]">
          <div className="flex items-center gap-3">
            <span className="w-9 h-9 rounded-lg bg-[var(--accent-soft)] text-[var(--accent)] border border-[var(--accent-border)] flex items-center justify-center shrink-0">
              <ScanLine className="w-4 h-4" />
            </span>
            <div>
              <h2 className="text-base font-semibold text-[var(--ink)] leading-tight">
                Escanear comprobante
              </h2>
              <p className="text-xs text-[var(--ink-muted)]">
                Foto, captura de pantalla o PDF para precargar datos.
              </p>
            </div>
          </div>

          <button
            type="button"
            aria-label="Cerrar"
            onClick={closeReceiptScanner}
            className="p-1.5 rounded-lg text-[var(--ink-muted)] hover:text-[var(--ink)] hover:bg-[var(--bg-hover)] transition-colors cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Cuerpo */}
        <div className="flex-1 overflow-y-auto px-6 py-5 space-y-4">
          {/* Guardado automático */}
          <div className="flex items-center justify-between gap-3 rounded-lg bg-[var(--bg-subtle)] border border-[var(--border-hairline)] px-4 py-3">
            <div className="min-w-0">
              <p className="text-xs font-semibold text-[var(--ink)]">
                Guardar automáticamente si la lectura es clara
              </p>
              <p className="text-xs text-[var(--ink-muted)] mt-0.5">
                {autoSave
                  ? "Si el comprobante tiene alta confianza se registra al instante (podés deshacerlo)."
                  : "Te mostramos los datos detectados antes de guardar."}
              </p>
            </div>

            <button
              type="button"
              role="switch"
              aria-checked={autoSave}
              aria-label="Guardar automáticamente"
              onClick={() => toggleAutoSave(!autoSave)}
              className={`relative w-11 h-6 rounded-full transition-colors shrink-0 cursor-pointer ${
                autoSave ? "bg-[var(--accent)]" : "bg-[var(--border-strong)]"
              }`}
            >
              <span
                className={`block w-5 h-5 rounded-full bg-white transition-transform ${
                  autoSave ? "translate-x-5.5" : "translate-x-0.5"
                }`}
              />
            </button>
          </div>

          {/* Inputs ocultos */}
          <input
            ref={fileInputRef}
            type="file"
            accept="image/*,application/pdf"
            className="hidden"
            onChange={(e) => {
              const f = e.target.files?.[0];
              if (f) processFile(f);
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
              if (f) processFile(f);
              e.target.value = "";
            }}
          />

          {/* Zona de carga */}
          {!scanning && !result && (
            <div
              onDragOver={(e) => {
                e.preventDefault();
                setIsDragging(true);
              }}
              onDragLeave={() => setIsDragging(false)}
              onDrop={(e) => {
                e.preventDefault();
                setIsDragging(false);
                const f = e.dataTransfer.files?.[0];
                if (f) processFile(f);
              }}
              className={`rounded-xl border border-dashed p-6 sm:p-8 text-center transition-colors ${
                isDragging
                  ? "border-[var(--accent)] bg-[var(--accent-soft)]"
                  : "border-[var(--border-strong)] bg-[var(--bg-canvas)] hover:border-[var(--accent)]"
              }`}
            >
              <div className="w-12 h-12 rounded-lg bg-[var(--bg-surface)] border border-[var(--border-hairline)] text-[var(--accent)] flex items-center justify-center mx-auto mb-3">
                <Upload className="w-5 h-5" />
              </div>
              <p className="text-sm font-semibold text-[var(--ink)]">
                Subí una foto, captura o PDF del comprobante
              </p>
              <p className="text-xs text-[var(--ink-muted)] mt-1 max-w-sm mx-auto">
                Funciona con tickets de nafta, supermercado, facturas de
                servicios y comprobantes de transferencia. También podés pegar
                con{" "}
                <kbd className="px-1.5 py-0.5 rounded bg-[var(--bg-surface)] border border-[var(--border-strong)] font-mono text-[11px] text-[var(--ink)]">
                  Ctrl+V
                </kbd>
                .
              </p>

              <div className="flex flex-wrap items-center justify-center gap-2.5 mt-5">
                <button
                  type="button"
                  onClick={() => cameraInputRef.current?.click()}
                  className="ledger-btn-primary inline-flex items-center gap-2 px-4 py-2 rounded-lg text-xs sm:text-sm cursor-pointer"
                >
                  <Camera className="w-4 h-4" />
                  Sacar foto
                </button>
                <button
                  type="button"
                  onClick={() => fileInputRef.current?.click()}
                  className="ledger-btn-secondary inline-flex items-center gap-2 px-4 py-2 rounded-lg text-xs sm:text-sm cursor-pointer"
                >
                  <FileText className="w-4 h-4 text-[var(--ink-muted)]" />
                  Elegir archivo
                </button>
              </div>
            </div>
          )}

          {/* Leyendo */}
          {scanning && (
            <div className="rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-subtle)] p-6 flex flex-col items-center text-center gap-4">
              {previewUrl ? (
                <div className="relative w-36 h-44 rounded-lg overflow-hidden border border-[var(--border-hairline)] bg-[var(--bg-surface)]">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img
                    src={previewUrl}
                    alt="Vista previa del comprobante"
                    className="w-full h-full object-cover opacity-60"
                  />
                  <div className="absolute inset-0 bg-[var(--scan-overlay)] flex items-center justify-center">
                    <Loader2 className="w-7 h-7 text-[var(--accent)] animate-spin" />
                  </div>
                </div>
              ) : (
                <div className="w-14 h-14 rounded-lg bg-[var(--accent-soft)] text-[var(--accent)] flex items-center justify-center">
                  <Loader2 className="w-7 h-7 animate-spin" />
                </div>
              )}
              <div>
                <p className="text-sm font-semibold text-[var(--ink)]">
                  Leyendo {isPdf ? "PDF" : "comprobante"}...
                </p>
                <p className="text-xs text-[var(--ink-muted)] mt-1">
                  Detectando comercio, monto, fecha y categoría
                  {fileName ? ` (${fileName})` : ""}.
                </p>
              </div>
            </div>
          )}

          {/* Error */}
          {error && !scanning && (
            <div
              role="alert"
              className={`rounded-lg border p-4 text-xs space-y-2 ${
                needsAiConfig
                  ? "bg-[var(--warning-soft)] border-[var(--warning-border)] text-[var(--warning)]"
                  : "bg-[var(--negative-soft)] border-[var(--negative-border)] text-[var(--negative)]"
              }`}
            >
              <div className="flex items-start gap-2.5 font-semibold">
                {needsAiConfig ? (
                  <KeyRound className="w-4 h-4 shrink-0 mt-0.5" />
                ) : (
                  <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
                )}
                <span>{error}</span>
              </div>
              {needsAiConfig && (
                <p className="pl-6 text-xs text-[var(--ink-secondary)]">
                  Falta configurar la clave de lectura en las variables de
                  entorno del servidor.
                </p>
              )}
            </div>
          )}

          {/* Resultado */}
          {result && !scanning && (
            <div className="space-y-4">
              {savedTxId ? (
                <div className="rounded-lg bg-[var(--positive-soft)] border border-[var(--positive-border)] p-3.5 flex items-start gap-2.5 text-[var(--positive)]">
                  <CheckCircle2 className="w-5 h-5 shrink-0 mt-0.5" />
                  <div className="text-xs">
                    <p className="font-semibold">
                      Movimiento guardado automáticamente
                    </p>
                    <p className="text-[var(--ink-secondary)] mt-0.5">
                      {result.extraction.reasoning}
                    </p>
                  </div>
                </div>
              ) : !result.extraction.is_valid_receipt ||
                result.extraction.amount <= 0 ? (
                <div className="rounded-lg bg-[var(--warning-soft)] border border-[var(--warning-border)] p-3.5 flex items-start gap-2.5 text-[var(--warning)] text-xs">
                  <AlertCircle className="w-5 h-5 shrink-0 mt-0.5" />
                  <div>
                    <p className="font-semibold">
                      No se detectó un comprobante claro
                    </p>
                    <p className="text-[var(--ink-secondary)] mt-0.5">
                      {result.extraction.reasoning}
                    </p>
                  </div>
                </div>
              ) : (
                <div className="rounded-lg bg-[var(--accent-soft)] border border-[var(--accent-border)] p-3.5 flex items-start gap-2.5 text-[var(--accent-text)] text-xs">
                  <CheckCircle2 className="w-5 h-5 shrink-0 mt-0.5" />
                  <div>
                    <p className="font-semibold">
                      Comprobante leído y listo para confirmar
                    </p>
                    <p className="text-[var(--ink-secondary)] mt-0.5">
                      {result.extraction.reasoning}
                    </p>
                  </div>
                </div>
              )}

              {/* Resumen estructurado */}
              <div className="rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-canvas)] p-4 sm:p-5 space-y-4">
                <div className="flex items-start justify-between gap-3">
                  <div className="flex items-center gap-3 min-w-0">
                    <span
                      className="w-10 h-10 rounded-lg flex items-center justify-center text-white shrink-0"
                      style={{
                        backgroundColor: matchedCategory?.color ?? "#5d646c",
                      }}
                    >
                      <CategoryIcon
                        name={matchedCategory?.icon}
                        className="w-5 h-5"
                      />
                    </span>
                    <div className="min-w-0">
                      <p className="text-sm font-semibold text-[var(--ink)] truncate">
                        {result.extraction.description ||
                          result.extraction.merchant_name}
                      </p>
                      <p className="text-xs text-[var(--ink-muted)]">
                        {matchedCategory?.name ??
                          result.resolved.category_name ??
                          "Sin categoría"}{" "}
                        · {formatDateFull(result.resolved.date)}
                      </p>
                    </div>
                  </div>

                  <div className="text-right shrink-0">
                    <p
                      className={`text-xl font-semibold tabular-nums ${
                        result.extraction.type === "income"
                          ? "text-[var(--positive)]"
                          : "text-[var(--ink)]"
                      }`}
                    >
                      {result.extraction.type === "income" ? "+" : "-"}
                      {formatCurrency(
                        result.extraction.amount,
                        result.extraction.currency
                      )}
                    </p>
                    <span
                      className={`inline-block mt-1 px-2 py-0.5 rounded-md text-[11px] font-semibold ${
                        result.extraction.confidence === "high"
                          ? "bg-[var(--positive-soft)] text-[var(--positive)]"
                          : result.extraction.confidence === "medium"
                          ? "bg-[var(--warning-soft)] text-[var(--warning)]"
                          : "bg-[var(--negative-soft)] text-[var(--negative)]"
                      }`}
                    >
                      Confianza{" "}
                      {result.extraction.confidence === "high"
                        ? "alta"
                        : result.extraction.confidence === "medium"
                        ? "media"
                        : "baja"}
                    </span>
                  </div>
                </div>

                {/* Metadatos */}
                <div className="flex flex-wrap gap-2 text-xs">
                  {matchedAccount && (
                    <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md bg-[var(--bg-surface)] border border-[var(--border-hairline)] text-[var(--ink)] font-medium">
                      <CreditCard className="w-3.5 h-3.5 text-[var(--ink-muted)]" />
                      {matchedAccount.name}
                    </span>
                  )}

                  {result.extraction.installments > 1 && (
                    <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-md bg-[var(--bg-rail)] text-[var(--ink)] font-medium tabular-nums">
                      {result.extraction.installments} cuotas de{" "}
                      {formatCurrency(
                        result.extraction.amount /
                          result.extraction.installments,
                        result.extraction.currency
                      )}
                    </span>
                  )}

                  {result.extraction.fuel && (
                    <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md bg-[var(--warning-soft)] text-[var(--warning)] border border-[var(--warning-border)] font-medium tabular-nums">
                      <Fuel className="w-3.5 h-3.5" />
                      {result.extraction.fuel.liters} L ·{" "}
                      {result.extraction.fuel.fuel_type}
                      {result.extraction.fuel.station
                        ? ` (${result.extraction.fuel.station})`
                        : ""}
                    </span>
                  )}
                </div>

                {result.extraction.notes && (
                  <p className="text-xs text-[var(--ink-secondary)] bg-[var(--bg-surface)] border border-[var(--border-hairline)] rounded-lg px-3 py-2">
                    {result.extraction.notes}
                  </p>
                )}

                {previewUrl && (
                  <div className="pt-1">
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img
                      src={previewUrl}
                      alt="Comprobante escaneado"
                      className="max-h-40 rounded-lg border border-[var(--border-hairline)] object-contain mx-auto"
                    />
                  </div>
                )}
              </div>

              {/* Botones */}
              {savedTxId ? (
                <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-[var(--border-hairline)]">
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={handleOpenInEditor}
                      className="ledger-btn-secondary px-3.5 py-2 rounded-lg text-xs font-semibold flex items-center gap-1.5 cursor-pointer"
                    >
                      <Pencil className="w-3.5 h-3.5" />
                      Editar
                    </button>
                    <button
                      type="button"
                      disabled={undoing}
                      onClick={handleUndoAutoSave}
                      className="px-3.5 py-2 rounded-lg bg-[var(--negative-soft)] hover:bg-[var(--negative-hover)] border border-[var(--negative-border)] text-[var(--negative)] text-xs font-semibold flex items-center gap-1.5 transition-colors cursor-pointer"
                    >
                      {undoing ? (
                        <Loader2 className="w-3.5 h-3.5 animate-spin" />
                      ) : (
                        <RotateCcw className="w-3.5 h-3.5" />
                      )}
                      Deshacer
                    </button>
                  </div>

                  <button
                    type="button"
                    onClick={resetState}
                    className="ledger-btn-primary px-4 py-2 rounded-lg text-xs sm:text-sm flex items-center gap-1.5 cursor-pointer ml-auto"
                  >
                    <ScanLine className="w-4 h-4" />
                    Escanear otro
                  </button>
                </div>
              ) : (
                <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-[var(--border-hairline)]">
                  <button
                    type="button"
                    onClick={resetState}
                    className="ledger-btn-ghost px-3.5 py-2 rounded-lg text-xs cursor-pointer"
                  >
                    Probar otro archivo
                  </button>

                  <div className="flex items-center gap-2 ml-auto">
                    <button
                      type="button"
                      onClick={handleOpenInEditor}
                      className="ledger-btn-secondary px-3.5 py-2 rounded-lg text-xs sm:text-sm flex items-center gap-1.5 cursor-pointer"
                    >
                      <Pencil className="w-4 h-4" />
                      Editar antes
                    </button>
                    {result.extraction.amount > 0 && (
                      <button
                        type="button"
                        disabled={savingManual}
                        onClick={handleConfirmManualSave}
                        className="ledger-btn-primary px-4 py-2 rounded-lg text-xs sm:text-sm flex items-center gap-1.5 cursor-pointer"
                      >
                        {savingManual ? (
                          <Loader2 className="w-4 h-4 animate-spin" />
                        ) : (
                          <CheckCircle2 className="w-4 h-4" />
                        )}
                        Guardar movimiento
                      </button>
                    )}
                  </div>
                </div>
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
