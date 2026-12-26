import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { isSameOriginRequest } from "@/lib/security";
import { PRO_MONTHLY_PRICE_ARS, PRO_TRIAL_DAYS } from "@/lib/plans";

export async function POST(request: Request) {
  try {
    if (!isSameOriginRequest(request)) {
      return NextResponse.json(
        { error: "Solicitud de origen no permitido." },
        { status: 403 }
      );
    }

    const supabase = await createClient();
    const {
      data: { user },
    } = await supabase.auth.getUser();

    if (!user || !user.email) {
      return NextResponse.json(
        { error: "Tenés que iniciar sesión para activar ControlaTuti Pro." },
        { status: 401 }
      );
    }

    const { data: existingSub } = await supabase
      .from("subscriptions")
      .select("*")
      .eq("user_id", user.id)
      .maybeSingle();

    if (
      existingSub?.plan === "pro" &&
      (existingSub.status === "lifetime" || existingSub.status === "active")
    ) {
      return NextResponse.json({
        mode: "already_pro",
        message: "Tu cuenta ya tiene ControlaTuti Pro activo.",
      });
    }

    const mpAccessToken = process.env.MP_ACCESS_TOKEN?.trim();

    // Si todavía no se configuró MP_ACCESS_TOKEN en el servidor, devolvemos fallback limpio
    if (!mpAccessToken) {
      return NextResponse.json({
        mode: "mp_not_configured",
        canStartLocalTrial: !existingSub?.trial_started_at,
        message:
          "El checkout con Mercado Pago aún no está activado en el servidor.",
      });
    }

    const siteUrl = (
      process.env.NEXT_PUBLIC_SITE_URL || new URL(request.url).origin
    ).replace(/\/$/, "");

    const hasUsedTrial = Boolean(existingSub?.trial_started_at);

    const autoRecurring: Record<string, unknown> = {
      frequency: 1,
      frequency_type: "months",
      transaction_amount: PRO_MONTHLY_PRICE_ARS,
      currency_id: "ARS",
    };

    if (!hasUsedTrial) {
      autoRecurring.free_trial = {
        frequency: PRO_TRIAL_DAYS,
        frequency_type: "days",
      };
    }

    const mpRes = await fetch("https://api.mercadopago.com/preapproval", {
      method: "POST",
      headers: {
        Authorization: `Bearer ${mpAccessToken}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        reason: hasUsedTrial
          ? "ControlaTuti Pro · Suscripción mensual"
          : `ControlaTuti Pro · ${PRO_TRIAL_DAYS} días gratis y luego $${PRO_MONTHLY_PRICE_ARS.toLocaleString(
              "es-AR"
            )}/mes`,
        external_reference: user.id,
        payer_email: user.email,
        auto_recurring: autoRecurring,
        back_url: `${siteUrl}/plan?checkout=return`,
        status: "pending",
      }),
    });

    const mpData = (await mpRes.json().catch(() => null)) as {
      id?: string;
      init_point?: string;
      message?: string;
    } | null;

    if (!mpRes.ok || !mpData?.init_point) {
      return NextResponse.json(
        {
          error:
            mpData?.message ||
            "No pudimos iniciar el checkout de Mercado Pago. Intentá nuevamente.",
        },
        { status: 502 }
      );
    }

    return NextResponse.json({
      mode: "mercadopago",
      init_point: mpData.init_point,
      preapproval_id: mpData.id,
    });
  } catch {
    return NextResponse.json(
      { error: "Ocurrió un error al iniciar la suscripción." },
      { status: 500 }
    );
  }
}
