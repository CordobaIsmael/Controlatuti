import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "Ingresar",
  description:
    "Iniciá sesión o creá tu cuenta en ControlaTuti para registrar gastos, servicios, combustible y presupuestos en pesos y dólares.",
  alternates: {
    canonical: "/login",
  },
  openGraph: {
    title: "Ingresar | ControlaTuti",
    description:
      "Iniciá sesión o creá tu cuenta en ControlaTuti para ordenar tus finanzas personales en pesos y dólares.",
    url: "/login",
  },
};

export default function LoginLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return children;
}
