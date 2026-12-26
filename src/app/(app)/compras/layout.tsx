import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "Lista de compras",
  description:
    "Anotá lo que falta comprar para la casa organizado por comercio — chino, mayorista, supermercado o verdulería — y pasalo a tus gastos en un clic.",
};

export default function ComprasLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return children;
}
