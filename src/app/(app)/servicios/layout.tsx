import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "Servicios",
  description:
    "Checklist mensual de servicios recurrentes y vencimientos con registro automático de cada pago.",
};

export default function ServiciosLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return children;
}
