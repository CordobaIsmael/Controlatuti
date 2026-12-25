import type { Currency, CurrencyView } from "@/types/database";

const MONTHS_ES = [
  "Enero",
  "Febrero",
  "Marzo",
  "Abril",
  "Mayo",
  "Junio",
  "Julio",
  "Agosto",
  "Septiembre",
  "Octubre",
  "Noviembre",
  "Diciembre",
];

const MONTHS_SHORT_ES = [
  "Ene",
  "Feb",
  "Mar",
  "Abr",
  "May",
  "Jun",
  "Jul",
  "Ago",
  "Sep",
  "Oct",
  "Nov",
  "Dic",
];

export function getCurrentMonthYear(): string {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, "0");
  return `${y}-${m}`;
}

export function getTodayISO(): string {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, "0");
  const d = String(now.getDate()).padStart(2, "0");
  return `${y}-${m}-${d}`;
}

export function shiftMonthYear(monthYear: string, delta: number): string {
  const [y, m] = monthYear.split("-").map(Number);
  const d = new Date(y, m - 1 + delta, 1);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}`;
}

export function formatMonthLabel(monthYear: string, short = false): string {
  const [y, m] = monthYear.split("-").map(Number);
  const name = short ? MONTHS_SHORT_ES[m - 1] : MONTHS_ES[m - 1];
  return `${name} ${y}`;
}

export function getMonthDateRange(monthYear: string): { start: string; end: string } {
  const [y, m] = monthYear.split("-").map(Number);
  const lastDay = new Date(y, m, 0).getDate();
  return {
    start: `${monthYear}-01`,
    end: `${monthYear}-${String(lastDay).padStart(2, "0")}`,
  };
}

export function buildDueDate(monthYear: string, dueDay: number): string {
  const [y, m] = monthYear.split("-").map(Number);
  const lastDay = new Date(y, m, 0).getDate();
  const clamped = Math.min(Math.max(1, dueDay), lastDay);
  return `${monthYear}-${String(clamped).padStart(2, "0")}`;
}

export function addMonthsToDate(isoDate: string, monthsToAdd: number): string {
  const [y, m, d] = isoDate.split("-").map(Number);
  const targetMonthIndex = m - 1 + monthsToAdd;
  const targetYear = y + Math.floor(targetMonthIndex / 12);
  const normalizedMonth = ((targetMonthIndex % 12) + 12) % 12;
  const lastDay = new Date(targetYear, normalizedMonth + 1, 0).getDate();
  const clampedDay = Math.min(d, lastDay);
  return `${targetYear}-${String(normalizedMonth + 1).padStart(2, "0")}-${String(clampedDay).padStart(2, "0")}`;
}

export function formatDateShort(isoDate: string): string {
  const [, m, d] = isoDate.split("-").map(Number);
  return `${d} ${MONTHS_SHORT_ES[m - 1]}`;
}

export function formatDateFull(isoDate: string): string {
  const [y, m, d] = isoDate.split("-").map(Number);
  return `${d} ${MONTHS_SHORT_ES[m - 1]} ${y}`;
}

export function formatCurrency(
  amount: number,
  currency: Currency = "ARS",
  compact = false
): string {
  const sign = amount < 0 ? "-" : "";
  const abs = Math.abs(amount);

  if (compact && abs >= 1_000_000) {
    const val = (abs / 1_000_000).toLocaleString("es-AR", {
      maximumFractionDigits: 1,
    });
    return currency === "USD" ? `${sign}US$ ${val}M` : `${sign}$ ${val}M`;
  }
  if (compact && abs >= 10_000) {
    const val = (abs / 1_000).toLocaleString("es-AR", {
      maximumFractionDigits: 1,
    });
    return currency === "USD" ? `${sign}US$ ${val}k` : `${sign}$ ${val}k`;
  }

  const formatted = abs.toLocaleString("es-AR", {
    minimumFractionDigits: currency === "USD" ? 2 : 0,
    maximumFractionDigits: 2,
  });

  return currency === "USD" ? `${sign}US$ ${formatted}` : `${sign}$ ${formatted}`;
}

export function toDisplayAmount(
  amount: number,
  currency: Currency,
  view: CurrencyView,
  usdToArsRate: number
): number | null {
  if (view === "CONSOLIDATED_ARS") {
    return currency === "USD" ? amount * usdToArsRate : amount;
  }
  if (view === currency) {
    return amount;
  }
  return null;
}

export function getLastNMonths(monthYear: string, count: number): string[] {
  const list: string[] = [];
  for (let i = count - 1; i >= 0; i--) {
    list.push(shiftMonthYear(monthYear, -i));
  }
  return list;
}
