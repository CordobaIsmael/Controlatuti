import type { Metadata } from "next";
import Link from "next/link";

export const metadata: Metadata = {
  title: "Política de privacidad",
  description:
    "Cómo protegemos tus datos personales y financieros en ControlaTuti con aislamiento por usuario y privacidad total en listas familiares.",
  alternates: { canonical: "/privacidad" },
};

export default function PrivacidadPage() {
  return (
    <div className="min-h-screen bg-[var(--bg-canvas)] text-[var(--ink)]">
      <header className="max-w-[820px] mx-auto px-5 sm:px-8 py-6 border-b border-[var(--border-hairline)] flex items-center justify-between gap-4">
        <Link
          href="/landing"
          className="font-editorial text-2xl font-medium tracking-[-0.02em] text-[var(--ink)]"
        >
          ControlaTuti
        </Link>
        <div className="flex items-center gap-4 text-xs font-medium text-[var(--ink-secondary)]">
          <Link href="/terminos" className="hover:text-[var(--ink)]">
            Términos
          </Link>
          <Link href="/login" className="ledger-btn-secondary px-3 py-1.5 rounded-lg">
            Ingresar
          </Link>
        </div>
      </header>

      <main className="max-w-[820px] mx-auto px-5 sm:px-8 py-12 space-y-8">
        <div className="space-y-2 pb-6 border-b border-[var(--border-hairline)]">
          <p className="font-mono text-xs uppercase tracking-[0.08em] text-[var(--ink-muted)]">
            Privacidad y protección de datos
          </p>
          <h1 className="font-editorial text-3xl sm:text-4xl font-medium tracking-[-0.025em] text-[var(--ink)]">
            Política de privacidad
          </h1>
          <p className="text-xs text-[var(--ink-muted)]">
            Última actualización: diciembre de 2026
          </p>
        </div>

        <section className="space-y-3 text-sm text-[var(--ink-secondary)] leading-relaxed">
          <h2 className="text-base font-semibold text-[var(--ink)]">
            1. Qué datos guardamos
          </h2>
          <p>
            Guardamos únicamente los datos que cargás de forma voluntaria: correo
            electrónico de acceso, nombre visible, movimientos, cuentas,
            presupuestos, servicios, registros de combustible y listas de compras.
            Nunca solicitamos contraseñas de bancos ni credenciales de
            homebanking.
          </p>
        </section>

        <section className="space-y-3 text-sm text-[var(--ink-secondary)] leading-relaxed">
          <h2 className="text-base font-semibold text-[var(--ink)]">
            2. Aislamiento por usuario y privacidad en Familias
          </h2>
          <p>
            La base de datos utiliza políticas de seguridad a nivel de fila (Row
            Level Security en Supabase): solo tu sesión autenticada puede ver o
            modificar tus movimientos, saldos y cuentas. Cuando te unís a una
            Familia, <strong>únicamente se comparte la lista de compras</strong>{" "}
            de esa casa y tu nombre visible; el resto de tus finanzas permanece
            estrictamente privado.
          </p>
        </section>

        <section className="space-y-3 text-sm text-[var(--ink-secondary)] leading-relaxed">
          <h2 className="text-base font-semibold text-[var(--ink)]">
            3. Procesamiento de tickets con IA y correos
          </h2>
          <p>
            Cuando subís una foto o PDF de un comprobante para autocompletar un
            gasto, el archivo se envía temporalmente al proveedor de IA (Google
            Gemini) solo para extraer los datos del ticket y no se almacena en
            servidores públicos. Los correos transaccionales de cuenta se envían a
            través de Resend.
          </p>
        </section>

        <section className="space-y-3 text-sm text-[var(--ink-secondary)] leading-relaxed">
          <h2 className="text-base font-semibold text-[var(--ink)]">
            4. Tus derechos y eliminación de cuenta
          </h2>
          <p>
            No vendemos ni compartimos tus datos personales con terceros con fines
            publicitarios. Podés solicitar la exportación o eliminación definitiva
            de tu cuenta y todos tus registros escribiendo a{" "}
            <a
              href="mailto:controlatuti@prototypedev.tech"
              className="ledger-link font-medium"
            >
              controlatuti@prototypedev.tech
            </a>
            .
          </p>
        </section>
      </main>
    </div>
  );
}
