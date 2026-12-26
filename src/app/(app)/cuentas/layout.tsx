import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "Cuentas",
  description:
    "Billeteras, bancos, tarjetas en cuotas, categorías propias y cotización del dólar de referencia.",
};

export default function CuentasLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return children;
}
