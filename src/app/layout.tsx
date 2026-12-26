import type { Metadata, Viewport } from "next";
import {
  IBM_Plex_Mono,
  IBM_Plex_Sans,
  Newsreader,
} from "next/font/google";
import { ThemeProvider } from "@/context/ThemeContext";
import "./globals.css";

const ibmPlexSans = IBM_Plex_Sans({
  variable: "--font-sans-ui",
  subsets: ["latin"],
  weight: ["400", "500", "600", "700"],
});

const newsreader = Newsreader({
  variable: "--font-editorial-serif",
  subsets: ["latin"],
  weight: ["400", "500", "600"],
});

const ibmPlexMono = IBM_Plex_Mono({
  variable: "--font-mono-data",
  subsets: ["latin"],
  weight: ["400", "500"],
});

export const metadata: Metadata = {
  metadataBase: new URL(
    process.env.NEXT_PUBLIC_SITE_URL || "https://controlatuti.vercel.app"
  ),
  applicationName: "ControlaTuti",
  title: {
    default: "ControlaTuti | Control de gastos personales en ARS y USD",
    template: "%s | ControlaTuti",
  },
  description:
    "Controlá tus gastos diarios, cargas de combustible con L/100 km, servicios mensuales, cuotas de tarjeta y presupuestos en pesos y dólares.",
  keywords: [
    "control de gastos",
    "finanzas personales",
    "gastos en pesos y dólares",
    "control de combustible",
    "presupuesto mensual",
    "servicios recurrentes",
    "ControlaTuti",
  ],
  openGraph: {
    title: "ControlaTuti | Control de gastos personales en ARS y USD",
    description:
      "Gastos diarios, combustible con rendimiento, servicios mensuales, cuotas de tarjeta y presupuestos en pesos y dólares en un solo libro.",
    url: "/",
    siteName: "ControlaTuti",
    locale: "es_AR",
    type: "website",
  },
  twitter: {
    card: "summary_large_image",
    title: "ControlaTuti | Control de gastos personales en ARS y USD",
    description:
      "Gastos diarios, combustible con rendimiento, servicios mensuales, cuotas de tarjeta y presupuestos en pesos y dólares en un solo libro.",
  },
};

export const viewport: Viewport = {
  themeColor: "#F5F6F4",
  width: "device-width",
  initialScale: 1,
};

const THEME_INIT_SCRIPT = `(function(){try{var k="controlatuti_theme";var m=localStorage.getItem(k)||"auto";var h=new Date().getHours();var r=m==="light"||m==="dark"?m:(h>=7&&h<20?"light":"dark");document.documentElement.dataset.theme=r;document.documentElement.style.colorScheme=r;}catch(e){document.documentElement.dataset.theme="light";}})();`;

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html
      lang="es"
      suppressHydrationWarning
      className={`${ibmPlexSans.variable} ${newsreader.variable} ${ibmPlexMono.variable} h-full`}
    >
      <head>
        <script dangerouslySetInnerHTML={{ __html: THEME_INIT_SCRIPT }} />
      </head>
      <body className="min-h-full antialiased">
        <ThemeProvider>{children}</ThemeProvider>
      </body>
    </html>
  );
}
