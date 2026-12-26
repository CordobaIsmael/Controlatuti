import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "Combustible",
  description:
    "Control de cargas de combustible, evolución del precio por litro, consumo L/100 km y costo por kilómetro.",
};

export default function CombustibleLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return children;
}
