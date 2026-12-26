import { createHmac, timingSafeEqual } from "crypto";
import { NextResponse } from "next/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { PRO_MONTHLY_PRICE_ARS } from "@/lib/plans";

function verifyMercadoPagoSignature(
  request: Request,
  dataId: string,
  secret: string
): boolean {
  const xSignature = request.headers.get("x-signature");
  const xRequestId = request.headers.get("x-request-id") ?? "";
  if (!xSignature || !dataId) return false;

  let ts = "";
  let v1 = "";
  for (const part of xSignature.split(",")) {
    const [rawKey, ...rest] = part.split("=");
    const key = rawKey?.trim();
    const val = rest.join("=").trim();
    if (key === "ts") ts = val;
    if (key === "v1") v1 = val;
  }

  if (!ts || !v1) return false;

  const manifest = `id:${dataId};request-id:${xRequestId};ts:${ts};`;
  const expected = createHmac("sha256", secret).update(manifest).digest("hex");

  const a = Buffer.from(expected, "hex");
  const b = Buffer.from(v1, "hex");
  if (a.length !== b.length || a.length === 0) return false;
  return timingSafeEqual(a, b);
}

interface MpPreapproval {
  id: string;
  status: string;
  external_reference?: string;
  payer_email?: string;
  next_payment_date?: string;
  date_created?: string;
  auto_recurring?: {
    transaction_amount?: number;
    free_trial?: {
      frequency?: number;
      frequency_type?: string;
    };
  };
}

export async function POST(request: Request) {
  try {
    const mpAccessToken = process.env.MP_ACCESS_TOKEN?.trim();
    const mpWebhookSecret = process.env.MP_WEBHOOK_SECRET?.trim();
    const admin = createAdminClient();

    if (!mpAccessToken || !admin) {
      return NextResponse.json(
        { error: "Webhook de facturación no configurado." },
        { status: 503 }
      );
    }

    const url = new URL(request.url);
    const body = (await request.json().catch(() => ({}))) as {
      type?: string;
      topic?: string;
      data?: { id?: string };
      id?: string;
    };

    const topic = body.type || body.topic || url.searchParams.get("type") || "";
    const dataId =
      body.data?.id ||
      url.searchParams.get("data.id") ||
      url.searchParams.get("id") ||
      "";

    if (mpWebhookSecret) {
      const valid = verifyMercadoPagoSignature(
        request,
        String(dataId),
        mpWebhookSecret
      );
      if (!valid) {
        return NextResponse.json({ error: "Firma inválida." }, { status: 401 });
      }
    }

    if (topic !== "subscription_preapproval" || !dataId) {
      return NextResponse.json({ received: true, ignored: true });
    }

    // Consultar estado real en la API oficial de Mercado Pago (fuente de verdad)
    const mpRes = await fetch(
      `https://api.mercadopago.com/preapproval/${encodeURIComponent(
        String(dataId)
      )}`,
      {
        headers: { Authorization: `Bearer ${mpAccessToken}` },
      }
    );

    if (!mpRes.ok) {
      return NextResponse.json(
        { error: "No se pudo consultar la suscripción en Mercado Pago." },
        { status: 502 }
      );
    }

    const preapproval = (await mpRes.json()) as MpPreapproval;
    const userId = preapproval.external_reference?.trim();
    if (!userId) {
      return NextResponse.json({ received: true, ignored: true });
    }

    // Nunca pisar un acceso lifetime (fundador)
    const { data: currentSub } = await admin
      .from("subscriptions")
      .select("status, trial_started_at, trial_ends_at")
      .eq("user_id", userId)
      .maybeSingle();

    if (currentSub?.status === "lifetime") {
      return NextResponse.json({ received: true, preserved_lifetime: true });
    }

    let plan: "free" | "pro" = "free";
    let status: "free" | "trialing" | "active" | "past_due" | "canceled" =
      "free";

    if (preapproval.status === "authorized") {
      plan = "pro";
      status = "active";
    } else if (preapproval.status === "paused") {
      plan = "free";
      status = "past_due";
    } else if (preapproval.status === "cancelled") {
      plan = "free";
      status = "canceled";
    } else {
      // pending u otro estado transitorio
      return NextResponse.json({ received: true, pending: true });
    }

    const nextPaymentEnd = preapproval.next_payment_date
      ? new Date(preapproval.next_payment_date).toISOString()
      : null;

    const nowIso = new Date().toISOString();
    const hadFreeTrial = Boolean(preapproval.auto_recurring?.free_trial);

    await admin.from("subscriptions").upsert(
      {
        user_id: userId,
        plan,
        status,
        mp_preapproval_id: preapproval.id,
        mp_payer_email: preapproval.payer_email ?? null,
        current_period_end: nextPaymentEnd,
        trial_started_at:
          currentSub?.trial_started_at ?? (hadFreeTrial ? nowIso : null),
        monthly_price_ars:
          Math.round(
            Number(
              preapproval.auto_recurring?.transaction_amount ??
                PRO_MONTHLY_PRICE_ARS
            )
          ) || PRO_MONTHLY_PRICE_ARS,
        updated_at: nowIso,
      },
      { onConflict: "user_id" }
    );

    return NextResponse.json({ received: true, status });
  } catch {
    return NextResponse.json(
      { error: "Error procesando el webhook de Mercado Pago." },
      { status: 500 }
    );
  }
}
