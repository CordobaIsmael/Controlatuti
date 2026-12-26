import type { Currency } from "@/types/database";

export interface SampleTx {
  id: string;
  date: string;
  description: string;
  category: string;
  account: string;
  type: "income" | "expense";
  amount: number;
  currency: Currency;
  meta?: string;
  chapter: number; // capítulo en el que se asienta en el folio
}

export interface SampleService {
  id: string;
  name: string;
  dueLabel: string;
  amount: number;
  currency: Currency;
  paid: boolean;
}

export interface SampleReceiptSpecimen {
  id: string;
  label: string;
  lines: string[];
  extracted: {
    merchant: string;
    date: string;
    amount: string;
    category: string;
    detail: string;
  };
}

export const INITIAL_SAMPLE_RATE = 1240;

export const INITIAL_SAMPLE_TXS: SampleTx[] = [
  {
    id: "tx-sueldo",
    date: "02 oct",
    description: "Acreditación sueldo",
    category: "Ingresos",
    account: "Banco Galicia",
    type: "income",
    amount: 1450000,
    currency: "ARS",
    chapter: 0,
  },
  {
    id: "tx-alquiler",
    date: "04 oct",
    description: "Alquiler departamento",
    category: "Vivienda",
    account: "Transferencia",
    type: "expense",
    amount: 420000,
    currency: "ARS",
    chapter: 1,
  },
  {
    id: "tx-cuota",
    date: "06 oct",
    description: "Zapatillas urbanas",
    category: "Indumentaria",
    account: "Visa Crédito",
    type: "expense",
    amount: 45000,
    currency: "ARS",
    meta: "Cuota 2/3",
    chapter: 1,
  },
  {
    id: "tx-usd",
    date: "08 oct",
    description: "Almacenamiento en la nube",
    category: "Suscripciones",
    account: "Tarjeta USD",
    type: "expense",
    amount: 20,
    currency: "USD",
    meta: "USD",
    chapter: 1,
  },
  {
    id: "tx-nafta",
    date: "11 oct",
    description: "YPF Infinia",
    category: "Combustible",
    account: "Débito",
    type: "expense",
    amount: 56100,
    currency: "ARS",
    meta: "42,5 L · 8,1 L/100 km",
    chapter: 2,
  },
  {
    id: "tx-super",
    date: "14 oct",
    description: "Supermercado semanal",
    category: "Supermercado",
    account: "Mercado Pago",
    type: "expense",
    amount: 84300,
    currency: "ARS",
    chapter: 3,
  },
];

export const INITIAL_SAMPLE_SERVICES: SampleService[] = [
  {
    id: "srv-alquiler",
    name: "Expensas",
    dueLabel: "Vence día 10",
    amount: 78500,
    currency: "ARS",
    paid: true,
  },
  {
    id: "srv-luz",
    name: "Luz (Edesur)",
    dueLabel: "Vence día 15",
    amount: 41800,
    currency: "ARS",
    paid: false,
  },
  {
    id: "srv-internet",
    name: "Internet fibra",
    dueLabel: "Vence día 18",
    amount: 32500,
    currency: "ARS",
    paid: false,
  },
  {
    id: "srv-agua",
    name: "Agua (AySA)",
    dueLabel: "Vence día 22",
    amount: 19400,
    currency: "ARS",
    paid: false,
  },
];

export const FUEL_HISTORY_POINTS = [
  { label: "May", price: 1120, liters: 40.0, l100: 8.6 },
  { label: "Jun", price: 1165, liters: 41.2, l100: 8.4 },
  { label: "Jul", price: 1198, liters: 38.5, l100: 8.3 },
  { label: "Ago", price: 1245, liters: 43.0, l100: 8.2 },
  { label: "Sep", price: 1285, liters: 41.8, l100: 8.0 },
  { label: "Oct", price: 1320, liters: 42.5, l100: 8.1 },
];

export const RECEIPT_SPECIMENS: SampleReceiptSpecimen[] = [
  {
    id: "ypf",
    label: "Ticket YPF",
    lines: [
      "ESTACION DE SERVICIO YPF PALERMO",
      "FECHA: 11/10/2026  HORA: 18:42",
      "--------------------------------",
      "INFINIA NAFTA      42.50 L",
      "PRECIO UNITARIO   $ 1.320,00",
      "--------------------------------",
      "TOTAL ABONADO     $ 56.100,00",
      "PAGO: DEBITO VISA **** 4821",
    ],
    extracted: {
      merchant: "YPF Palermo",
      date: "11 de octubre",
      amount: "$ 56.100 (ARS)",
      category: "Combustible",
      detail: "42,5 L · Infinia · $ 1.320/L",
    },
  },
  {
    id: "servicio",
    label: "Factura luz",
    lines: [
      "EDESUR S.A. - FACTURA B",
      "PERIODO: 09/2026",
      "VENCIMIENTO: 15/10/2026",
      "--------------------------------",
      "CONSUMO BIMESTRAL   312 kWh",
      "CARGO FIJO + VAR.  $ 34.545,45",
      "IMPUESTOS          $  7.254,55",
      "--------------------------------",
      "TOTAL A PAGAR      $ 41.800,00",
    ],
    extracted: {
      merchant: "Edesur",
      date: "15 de octubre",
      amount: "$ 41.800 (ARS)",
      category: "Servicios",
      detail: "Vencimiento detectado · Factura PDF",
    },
  },
  {
    id: "super",
    label: "Supermercado",
    lines: [
      "COTO C.I.C.S.A. - SUC 042",
      "FECHA: 14/10/2026  19:15",
      "--------------------------------",
      "ALMACEN Y FRESCOS   14 ITEMS",
      "DESC. COMUNIDAD    -$ 6.200,00",
      "--------------------------------",
      "TOTAL              $ 84.300,00",
      "MEDIO: QR MERCADO PAGO",
    ],
    extracted: {
      merchant: "Supermercado Coto",
      date: "14 de octubre",
      amount: "$ 84.300 (ARS)",
      category: "Supermercado",
      detail: "Cuenta sugerida: Mercado Pago",
    },
  },
];

export const CHAPTERS = [
  { id: "portada", roman: "00", label: "Portada" },
  { id: "libro", roman: "I", label: "Pesos, USD y cuotas" },
  { id: "combustible", roman: "II", label: "Combustible" },
  { id: "servicios", roman: "III", label: "Servicios" },
  { id: "prueba", roman: "IV", label: "Libro interactivo" },
  { id: "comprobantes", roman: "V", label: "Comprobantes" },
  { id: "planes", roman: "VI", label: "Planes" },
] as const;
