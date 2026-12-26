import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "Presupuestos",
  description:
    "Topes mensuales por categoría con alertas tempranas y seguimiento del saldo disponible.",
};

export default function PresupuestosLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return children;
}
