"use client";

import { startTransition, Suspense, useState, ViewTransition } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { createClient } from "@/lib/supabase/client";
import { getSafeRedirectPath } from "@/lib/security";
import { ThemeToggle } from "@/components/ThemeToggle";
import {
  AlertCircle,
  CheckCircle2,
  Loader2,
  Lock,
  Mail,
  User,
} from "lucide-react";

const PRODUCT_NOTES = [
  {
    title: "Combustible y rendimiento",
    detail: "Registrá litros, precio por litro y odómetro para calcular L/100 km y costo por kilómetro.",
  },
  {
    title: "Servicios del mes",
    detail: "Checklist recurrente con vencimientos. Al marcar pago se anota el gasto en tu libro.",
  },
  {
    title: "Lectura de comprobantes",
    detail: "Subí una foto o PDF del ticket para completar comercio, monto, fecha y categoría.",
  },
];

export default function LoginPage() {
  return (
    <Suspense fallback={<div className="min-h-screen bg-[var(--bg-canvas)]" />}>
      <LoginPageContent />
    </Suspense>
  );
}

function LoginPageContent() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const [mode, setMode] = useState<"login" | "signup">(() =>
    searchParams.get("mode") === "signup" ? "signup" : "login"
  );
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [displayName, setDisplayName] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setSuccessMsg(null);
    setLoading(true);

    try {
      const supabase = createClient();
      const nextTarget = getSafeRedirectPath(
        searchParams.get("next"),
        window.location.origin
      );

      if (mode === "login") {
        const { error: signInError } = await supabase.auth.signInWithPassword({
          email: email.trim(),
          password,
        });
        if (signInError) {
          setError(
            signInError.message === "Invalid login credentials"
              ? "Email o contraseña incorrectos."
              : signInError.message
          );
          return;
        }
        router.push(nextTarget);
        router.refresh();
      } else {
        if (password.length < 6) {
          setError("La contraseña debe tener al menos 6 caracteres.");
          return;
        }
        const callbackUrl = new URL("/auth/callback", window.location.origin);
        if (nextTarget !== "/") {
          callbackUrl.searchParams.set("next", nextTarget);
        }
        const { data, error: signUpError } = await supabase.auth.signUp({
          email: email.trim(),
          password,
          options: {
            data: { display_name: displayName.trim() || null },
            emailRedirectTo: callbackUrl.toString(),
          },
        });

        if (signUpError) {
          setError(signUpError.message);
          return;
        }

        if (data.session) {
          if (displayName.trim() && data.user) {
            await supabase
              .from("user_settings")
              .update({ display_name: displayName.trim() })
              .eq("user_id", data.user.id);
          }
          router.push(nextTarget);
          router.refresh();
        } else {
          setSuccessMsg(
            "Cuenta creada. Revisá tu correo para confirmarla y luego iniciá sesión."
          );
          setMode("login");
        }
      }
    } catch {
      setError("Ocurrió un error inesperado. Intentá nuevamente.");
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="min-h-screen bg-[var(--bg-canvas)] text-[var(--ink)] flex flex-col">
      {/* Cabecera simple directa sobre papel */}
      <header className="w-full max-w-[1080px] mx-auto px-5 sm:px-8 pt-6 pb-4 flex items-center justify-between border-b border-[var(--border-hairline)]">
        <Link
          href="/landing"
          className="font-editorial text-2xl font-medium tracking-[-0.02em] text-[var(--ink)]"
        >
          ControlaTuti
        </Link>
        <div className="flex items-center gap-3">
          <Link
            href="/landing"
            className="text-xs font-medium text-[var(--ink-secondary)] hover:text-[var(--ink)]"
          >
            Ver presentación
          </Link>
          <span className="hidden sm:inline font-mono text-xs text-[var(--ink-muted)]">
            ARS · USD
          </span>
          <ThemeToggle />
        </div>
      </header>

      {/* Cuerpo asimétrico de dos columnas sin tarjetas anidadas */}
      <main className="flex-1 w-full max-w-[1080px] mx-auto px-5 sm:px-8 py-8 sm:py-16 grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-14 items-start">
        {/* Columna izquierda: presentación editorial directa */}
        <section className="lg:col-span-6 space-y-6 lg:space-y-8 lg:pt-4">
          <div className="space-y-3 sm:space-y-4">
            <h1 className="font-editorial text-3xl sm:text-[46px] font-medium leading-[1.08] tracking-[-0.028em] text-[var(--ink)]">
              Tus gastos, servicios y combustible en un solo libro.
            </h1>
            <p className="text-[15px] sm:text-base text-[var(--ink-secondary)] leading-relaxed max-w-[52ch]">
              Registrá movimientos en pesos o dólares, controlá cuotas de
              tarjeta y fijá topes por rubro desde una cuenta personal pensada
              para usar todos los días.
            </p>
          </div>

          {/* Lista editorial separada por hairlines (en desktop acompaña al titular; en mobile va debajo del formulario) */}
          <dl className="hidden lg:block divide-y divide-[var(--border-hairline)] border-t border-b border-[var(--border-hairline)]">
            {PRODUCT_NOTES.map((item) => (
              <div
                key={item.title}
                className="py-4 grid grid-cols-1 sm:grid-cols-12 gap-1.5 sm:gap-4"
              >
                <dt className="sm:col-span-4 text-sm font-semibold text-[var(--ink)]">
                  {item.title}
                </dt>
                <dd className="sm:col-span-8 text-sm text-[var(--ink-secondary)] leading-relaxed">
                  {item.detail}
                </dd>
              </div>
            ))}
          </dl>
        </section>

        {/* Columna derecha: hoja de acceso única */}
        <section
          aria-label="Acceso a la cuenta"
          className="lg:col-span-5 lg:col-start-8 ledger-panel rounded-xl p-6 sm:p-8"
        >
          {/* Selector de modo */}
          <div
            role="tablist"
            aria-label="Tipo de acceso"
            className="grid grid-cols-2 p-1 rounded-lg bg-[var(--bg-rail)] border border-[var(--border-hairline)] mb-6"
          >
            <button
              type="button"
              role="tab"
              aria-selected={mode === "login"}
              onClick={() => {
                startTransition(() => {
                  setMode("login");
                  setError(null);
                });
              }}
              className={`py-2 text-xs sm:text-sm font-semibold rounded-md transition-colors cursor-pointer ${
                mode === "login"
                  ? "bg-[var(--bg-surface)] text-[var(--ink)] border border-[var(--border-hairline)]"
                  : "text-[var(--ink-secondary)] hover:text-[var(--ink)] border border-transparent"
              }`}
            >
              Iniciar sesión
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={mode === "signup"}
              onClick={() => {
                startTransition(() => {
                  setMode("signup");
                  setError(null);
                  setSuccessMsg(null);
                });
              }}
              className={`py-2 text-xs sm:text-sm font-semibold rounded-md transition-colors cursor-pointer ${
                mode === "signup"
                  ? "bg-[var(--bg-surface)] text-[var(--ink)] border border-[var(--border-hairline)]"
                  : "text-[var(--ink-secondary)] hover:text-[var(--ink)] border border-transparent"
              }`}
            >
              Crear cuenta
            </button>
          </div>

          <ViewTransition
            key={mode}
            name="auth-form"
            enter="vt-crossfade"
            exit="vt-crossfade"
            share="vt-crossfade"
            update="vt-crossfade"
          >
            <div className="crossfade-enter">
              <div className="mb-6">
                <h2 className="font-editorial text-2xl font-medium tracking-[-0.02em] text-[var(--ink)]">
                  {mode === "login" ? "Ingresá a tu cuenta" : "Abrí tu cuenta"}
                </h2>
                <p className="text-sm text-[var(--ink-muted)] mt-1">
                  {mode === "login"
                    ? "Usá tu correo y contraseña para ver tu mes."
                    : "Tus categorías y cuentas iniciales se crean al confirmar."}
                </p>
              </div>

              {error && (
                <div
                  role="alert"
                  className="mb-4 flex items-start gap-2.5 rounded-lg bg-[var(--negative-soft)] border border-[var(--negative-border)] p-3 text-xs font-medium text-[var(--negative)]"
                >
                  <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
                  <span>{error}</span>
                </div>
              )}

              {successMsg && (
                <div
                  role="status"
                  className="mb-4 flex items-start gap-2.5 rounded-lg bg-[var(--positive-soft)] border border-[var(--positive-border)] p-3 text-xs font-medium text-[var(--positive)]"
                >
                  <CheckCircle2 className="w-4 h-4 shrink-0 mt-0.5" />
                  <span>{successMsg}</span>
                </div>
              )}

              <form onSubmit={handleSubmit} className="space-y-4">
                {mode === "signup" && (
                  <div>
                    <label
                      htmlFor="login-name"
                      className="block text-xs font-semibold text-[var(--ink-secondary)] mb-1.5"
                    >
                      Nombre
                    </label>
                    <div className="relative">
                      <User className="w-4 h-4 text-[var(--ink-muted)] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                      <input
                        id="login-name"
                        type="text"
                        value={displayName}
                        onChange={(e) => setDisplayName(e.target.value)}
                        placeholder="Ej. Ismael"
                        className="ledger-input w-full pl-9 pr-3.5 py-2.5 rounded-lg text-sm"
                      />
                    </div>
                  </div>
                )}

                <div>
                  <label
                    htmlFor="login-email"
                    className="block text-xs font-semibold text-[var(--ink-secondary)] mb-1.5"
                  >
                    Correo electrónico
                  </label>
                  <div className="relative">
                    <Mail className="w-4 h-4 text-[var(--ink-muted)] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                    <input
                      id="login-email"
                      type="email"
                      required
                      autoComplete="email"
                      value={email}
                      onChange={(e) => setEmail(e.target.value)}
                      placeholder="tu@email.com"
                      className="ledger-input w-full pl-9 pr-3.5 py-2.5 rounded-lg text-sm"
                    />
                  </div>
                </div>

                <div>
                  <label
                    htmlFor="login-password"
                    className="block text-xs font-semibold text-[var(--ink-secondary)] mb-1.5"
                  >
                    Contraseña
                  </label>
                  <div className="relative">
                    <Lock className="w-4 h-4 text-[var(--ink-muted)] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                    <input
                      id="login-password"
                      type="password"
                      required
                      minLength={6}
                      autoComplete={
                        mode === "login" ? "current-password" : "new-password"
                      }
                      value={password}
                      onChange={(e) => setPassword(e.target.value)}
                      placeholder="Mínimo 6 caracteres"
                      className="ledger-input w-full pl-9 pr-3.5 py-2.5 rounded-lg text-sm"
                    />
                  </div>
                </div>

                <button
                  type="submit"
                  disabled={loading}
                  className="ledger-btn-primary w-full mt-2 py-2.5 px-4 rounded-lg text-sm flex items-center justify-center gap-2 disabled:opacity-60 cursor-pointer"
                >
                  {loading ? (
                    <>
                      <Loader2 className="w-4 h-4 animate-spin" />
                      {mode === "login" ? "Ingresando..." : "Creando cuenta..."}
                    </>
                  ) : (
                    <span>
                      {mode === "login" ? "Ingresar" : "Crear cuenta"}
                    </span>
                  )}
                </button>
              </form>
            </div>
          </ViewTransition>
        </section>

        {/* Lista editorial debajo del formulario en pantallas móviles */}
        <section className="lg:hidden">
          <dl className="divide-y divide-[var(--border-hairline)] border-t border-b border-[var(--border-hairline)]">
            {PRODUCT_NOTES.map((item) => (
              <div key={item.title} className="py-4 space-y-1">
                <dt className="text-sm font-semibold text-[var(--ink)]">
                  {item.title}
                </dt>
                <dd className="text-sm text-[var(--ink-secondary)] leading-relaxed">
                  {item.detail}
                </dd>
              </div>
            ))}
          </dl>
        </section>
      </main>
    </div>
  );
}
