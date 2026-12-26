import type { Metadata } from "next";
import Link from "next/link";

export const metadata: Metadata = {
  title: "Términos y condiciones",
  description:
    "Condiciones de uso, plan Gratis, suscripción mensual ControlaTuti Pro ($5.500 ARS/mes con 7 días de prueba gratis) y botón de baja.",
  alternates: { canonical: "/terminos" },
};

export default function TerminosPage() {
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
          <Link href="/privacidad" className="hover:text-[var(--ink)]">
            Privacidad
          </Link>
          <Link href="/login" className="ledger-btn-secondary px-3 py-1.5 rounded-lg">
            Ingresar
          </Link>
        </div>
      </header>

      <main className="max-w-[820px] mx-auto px-5 sm:px-8 py-12 space-y-8">
        <div className="space-y-2 pb-6 border-b border-[var(--border-hairline)]">
          <p className="font-mono text-xs uppercase tracking-[0.08em] text-[var(--ink-muted)]">
            Documento legal · República Argentina
          </p>
          <h1 className="font-editorial text-3xl sm:text-4xl font-medium tracking-[-0.025em] text-[var(--ink)]">
            Términos y condiciones de uso
          </h1>
          <p className="text-xs text-[var(--ink-muted)]">
            Última actualización: diciembre de 2026
          </p>
        </div>

        <section className="space-y-3 text-sm text-[var(--ink-secondary)] leading-relaxed">
          <h2 className="text-base font-semibold text-[var(--ink)]">
            1. Qué es ControlaTuti
          </h2>
          <p>
            ControlaTuti es una aplicación web de organización financiera personal
            y del hogar que permite registrar ingresos, gastos en pesos argentinos
            (ARS) y dólares (USD), consumos de combustible, servicios mensuales,
            presupuestos y listas de compras compartidas en familia. ControlaTuti
            no es una entidad financiera, no brinda asesoramiento contable ni
            accede a claves bancarias.
          </p>
        </section>

        <section className="space-y-3 text-sm text-[var(--ink-secondary)] leading-relaxed">
          <h2 className="text-base font-semibold text-[var(--ink)]">
            2. Plan Gratis, prueba de 7 días y ControlaTuti Pro
          </h2>
          <p>
            Ofrecemos un <strong>Plan Gratis</strong> sin límite de tiempo y una
            suscripción mensual <strong>ControlaTuti Pro</strong> por{" "}
            <strong>$ 5.500 ARS por mes</strong> (con actualización informada
            previamente por correo en caso de cambios de tarifa). Los usuarios
            nuevos disponen de <strong>7 días de prueba gratis</strong> antes del
            primer cobro recurrente.
          </p>
          <p>
            Los pagos se procesan a través de <strong>Mercado Pago</strong>.
            ControlaTuti no almacena números completos de tarjeta de crédito ni
            códigos de seguridad.
          </p>
        </section>

        <section className="space-y-3 text-sm text-[var(--ink-secondary)] leading-relaxed">
          <h2 className="text-base font-semibold text-[var(--ink)]">
            3. Cancelación y Botón de Baja (Ley 24.240)
          </h2>
          <p>
            Podés cancelar tu suscripción en cualquier momento y en un solo paso
            desde la sección{" "}
            <Link href="/plan" className="ledger-link font-medium">
              Mi plan
            </Link>{" "}
            dentro de tu cuenta, o directamente desde tu cuenta de Mercado Pago.
            Al cancelar, no se generarán renovaciones futuras y tus datos
            permanecerán accesibles en el Plan Gratis.
          </p>
        </section>

        <section className="space-y-3 text-sm text-[var(--ink-secondary)] leading-relaxed">
          <h2 className="text-base font-semibold text-[var(--ink)]">
            4. Uso razonable de funciones con IA y listas compartidas
          </h2>
          <p>
            El escaneo de tickets y el asistente de carga por chat cuentan con
            cuotas mensuales de uso razonable según el plan contratado para
            garantizar la estabilidad del servicio. En el modo Familia, cada
            integrante es responsable de los productos que agrega o edita en la
            lista de compras compartida.
          </p>
        </section>

        <section className="space-y-3 text-sm text-[var(--ink-secondary)] leading-relaxed">
          <h2 className="text-base font-semibold text-[var(--ink)]">
            5. Contacto
          </h2>
          <p>
            Por consultas sobre tu cuenta, facturación o baja del servicio,
            escribinos a{" "}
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
