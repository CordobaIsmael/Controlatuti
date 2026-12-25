import type { Metadata } from "next";
import { LandingExperience } from "@/components/landing/LandingExperience";

export const metadata: Metadata = {
  title: "ControlaTuti | Finanzas personales en pesos y dólares",
  description:
    "Un solo libro para tus gastos diarios, combustible con rendimiento, servicios recurrentes, tarjetas en cuotas y escáner de comprobantes.",
};

export default function LandingPage() {
  return <LandingExperience />;
}
