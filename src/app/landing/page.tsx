import type { Metadata } from "next";
import { LandingExperience } from "@/components/landing/LandingExperience";

export const metadata: Metadata = {
  title: {
    absolute: "ControlaTuti | Finanzas personales en pesos y dólares",
  },
  description:
    "Un solo libro para tus gastos diarios, combustible con rendimiento, servicios recurrentes, tarjetas en cuotas y escáner de comprobantes.",
  alternates: {
    canonical: "/landing",
  },
  openGraph: {
    title: "ControlaTuti | Finanzas personales en pesos y dólares",
    description:
      "Un solo libro para tus gastos diarios, combustible con rendimiento, servicios recurrentes, tarjetas en cuotas y escáner de comprobantes.",
    url: "/landing",
    siteName: "ControlaTuti",
    locale: "es_AR",
    type: "website",
  },
  twitter: {
    card: "summary_large_image",
    title: "ControlaTuti | Finanzas personales en pesos y dólares",
    description:
      "Un solo libro para tus gastos diarios, combustible con rendimiento, servicios recurrentes, tarjetas en cuotas y escáner de comprobantes.",
  },
};

export default function LandingPage() {
  return <LandingExperience />;
}
