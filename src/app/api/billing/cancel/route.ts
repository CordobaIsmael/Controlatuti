import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { isSameOriginRequest } from "@/lib/security";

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

    if (!user) {
      return NextResponse.json(
        { error: "Tenés que iniciar sesión." },
        { status: 401 }
      );
    }

    const { data: sub } = await supabase
      .from("subscriptions")
      .select("*")
      .eq("user_id", user.id)
      .maybeSingle();

    if (!sub || sub.status === "lifetime") {
      return NextResponse.json(
        { error: "No hay una suscripción paga activa para cancelar." },
        { status: 400 }
      );
    }

    const mpAccessToken = process.env.MP_ACCESS_TOKEN?.trim();
    if (sub.mp_preapproval_id && mpAccessToken) {
      const mpRes = await fetch(
        `https://api.mercadopago.com/preapproval/${encodeURIComponent(
          sub.mp_preapproval_id
        )}`,
        {
          method: "PUT",
          headers: {
            Authorization: `Bearer ${mpAccessToken}`,
            "Content-Type": "application/json",
          },
          body: JSON.stringify({ status: "cancelled" }),
        }
      );

      if (!mpRes.ok) {
        return NextResponse.json(
          {
            error:
              "No pudimos cancelar en Mercado Pago en este momento. Reintentá en unos segundos.",
          },
          { status: 502 }
        );
      }
    }

    const admin = createAdminClient();
    if (admin) {
      await admin
        .from("subscriptions")
        .update({
          plan: "free",
          status: "canceled",
          updated_at: new Date().toISOString(),
        })
        .eq("user_id", user.id);
    }

    return NextResponse.json({
      canceled: true,
      message: "Tu suscripción fue cancelada. No se realizarán nuevos cobros.",
    });
  } catch {
    return NextResponse.json(
      { error: "Ocurrió un error al cancelar la suscripción." },
      { status: 500 }
    );
  }
}
