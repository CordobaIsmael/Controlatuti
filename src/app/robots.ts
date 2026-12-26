import type { MetadataRoute } from "next";

const SITE_URL =
  process.env.NEXT_PUBLIC_SITE_URL || "https://controlatuti.vercel.app";

export default function robots(): MetadataRoute.Robots {
  return {
    rules: [
      {
        userAgent: "*",
        allow: ["/landing", "/login", "/terminos", "/privacidad"],
        disallow: [
          "/api/",
          "/auth/",
          "/movimientos",
          "/combustible",
          "/servicios",
          "/compras",
          "/presupuestos",
          "/cuentas",
          "/plan",
        ],
      },
    ],
    sitemap: `${SITE_URL}/sitemap.xml`,
  };
}
