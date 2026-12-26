import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "Mi plan",
  description:
    "Administrá tu suscripción ControlaTuti Pro ($5.500 ARS/mes con 7 días gratis) y consultá el consumo mensual de IA.",
};

export default function PlanLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return children;
}
