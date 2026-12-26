import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "Movimientos",
  description:
    "Libro diario de ingresos y gastos con filtros por mes, categoría, cuenta y moneda.",
};

export default function MovimientosLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return children;
}
