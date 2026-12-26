import { NextResponse } from "next/server";
import { generateText, Output, type LanguageModel, type ModelMessage } from "ai";
import { google } from "@ai-sdk/google";
import { createClient } from "@/lib/supabase/server";
import {
  chatExpenseResponseSchema,
  type ChatExpenseResponse,
} from "@/lib/chat-expense-schema";
import { getTodayISO } from "@/lib/format";

const MAX_FILE_BYTES = 10 * 1024 * 1024;
const ALLOWED_MIME_TYPES = new Set([
  "image/jpeg",
  "image/jpg",
  "image/png",
  "image/webp",
  "image/heic",
  "image/heif",
  "application/pdf",
]);

interface HistoryTurn {
  role: "user" | "assistant";
  content: string;
}

interface ModelCandidate {
  id: string;
  model: LanguageModel;
  providerOptions?: {
    google: {
      thinkingConfig:
        | { thinkingLevel: "minimal" | "low" }
        | { thinkingBudget: number };
    };
  };
}

function resolveModels(hasAttachment: boolean): ModelCandidate[] {
  // Prefer explicit user-configured Gemini API key first (avoids VERCEL_OIDC_TOKEN hijacking it)
  if (process.env.GOOGLE_GENERATIVE_AI_API_KEY) {
    const custom = process.env.GOOGLE_GEMINI_MODEL;
    const defaults: ModelCandidate[] = hasAttachment
      ? [
          {
            id: "gemini-2.5-flash",
            model: google("gemini-2.5-flash"),
            providerOptions: {
              google: { thinkingConfig: { thinkingBudget: 0 } },
            },
          },
          {
            id: "gemini-3.5-flash-lite",
            model: google("gemini-3.5-flash-lite"),
            providerOptions: {
              google: { thinkingConfig: { thinkingLevel: "minimal" } },
            },
          },
          {
            id: "gemini-3.1-flash-lite",
            model: google("gemini-3.1-flash-lite"),
          },
        ]
      : [
          {
            id: "gemini-3.5-flash-lite",
            model: google("gemini-3.5-flash-lite"),
            providerOptions: {
              google: { thinkingConfig: { thinkingLevel: "minimal" } },
            },
          },
          {
            id: "gemini-2.5-flash",
            model: google("gemini-2.5-flash"),
            providerOptions: {
              google: { thinkingConfig: { thinkingBudget: 0 } },
            },
          },
          {
            id: "gemini-3.1-flash-lite",
            model: google("gemini-3.1-flash-lite"),
          },
        ];

    if (custom) {
      return [
        { id: custom, model: google(custom) },
        ...defaults.filter((d) => d.id !== custom),
      ];
    }
    return defaults;
  }

  // Fallback to Vercel AI Gateway when configured
  if (process.env.AI_GATEWAY_API_KEY || process.env.VERCEL_OIDC_TOKEN) {
    const primary = process.env.AI_GATEWAY_MODEL;
    const ids = [
      "google/gemini-3.5-flash-lite",
      "google/gemini-2.5-flash",
      "google/gemini-3.1-flash-lite",
    ];
    const ordered = primary
      ? [primary, ...ids.filter((m) => m !== primary)]
      : ids;
    return ordered.map((id) => ({ id, model: id }));
  }

  return [];
}

function getWeekdayEs(isoDate: string): string {
  const [y, m, d] = isoDate.split("-").map(Number);
  const dt = new Date(Date.UTC(y, m - 1, d));
  const days = [
    "domingo",
    "lunes",
    "martes",
    "miércoles",
    "jueves",
    "viernes",
    "sábado",
  ];
  return days[dt.getUTCDay()] ?? "";
}

export async function POST(request: Request) {
  try {
    const supabase = await createClient();
    const {
      data: { user },
    } = await supabase.auth.getUser();

    if (!user) {
      return NextResponse.json(
        { error: "Tenés que iniciar sesión para usar el chat." },
        { status: 401 }
      );
    }

    // Monthly plan quota (Gratis: 5/mes · Pro: 150/mes)
    const monthYear = getTodayISO().slice(0, 7);
    const { data: quotaData, error: quotaError } = await supabase.rpc(
      "consume_ai_monthly_quota",
      { p_month_year: monthYear }
    );
    const quota = quotaData as {
      allowed?: boolean;
      used?: number;
      limit?: number;
      is_pro?: boolean;
    } | null;
    if (!quotaError && quota && quota.allowed === false) {
      return NextResponse.json(
        {
          code: "PLAN_LIMIT_REACHED",
          error: quota.is_pro
            ? "Alcanzaste el tope mensual de uso justo de IA. Se renueva el próximo mes."
            : `Usaste tus ${quota.limit ?? 5} consultas con IA gratis de este mes. Pasate a ControlaTuti Pro (7 días gratis) en Mi plan para continuar.`,
        },
        { status: 402 }
      );
    }

    const contentType = request.headers.get("content-type") ?? "";
    let messageText = "";
    let history: HistoryTurn[] = [];
    let presetHint: string | null = null;
    let fileBytes: Uint8Array | null = null;
    let fileMediaType: string | null = null;
    let fileName: string | null = null;

    if (contentType.includes("multipart/form-data")) {
      const formData = await request.formData();
      messageText = String(formData.get("message") ?? "").trim();
      presetHint = formData.get("preset")
        ? String(formData.get("preset"))
        : null;
      const rawHistory = formData.get("history");
      if (typeof rawHistory === "string" && rawHistory.trim()) {
        try {
          const parsed = JSON.parse(rawHistory);
          if (Array.isArray(parsed)) {
            history = parsed
              .filter(
                (t) =>
                  t &&
                  (t.role === "user" || t.role === "assistant") &&
                  typeof t.content === "string"
              )
              .slice(-10);
          }
        } catch {
          // ignore malformed history
        }
      }

      const file = formData.get("file");
      if (file instanceof File && file.size > 0) {
        if (file.size > MAX_FILE_BYTES) {
          return NextResponse.json(
            { error: "El archivo adjunto debe pesar menos de 10 MB." },
            { status: 400 }
          );
        }
        const rawMime = (file.type || "image/jpeg").toLowerCase();
        const normalized = rawMime === "image/jpg" ? "image/jpeg" : rawMime;
        if (!ALLOWED_MIME_TYPES.has(normalized)) {
          return NextResponse.json(
            {
              error:
                "Formato no soportado. Adjuntá una imagen (JPG, PNG, WEBP) o un PDF.",
            },
            { status: 400 }
          );
        }
        fileBytes = new Uint8Array(await file.arrayBuffer());
        fileMediaType = normalized;
        fileName = file.name || "comprobante";
      }
    } else {
      const body = await request.json();
      messageText = String(body?.message ?? "").trim();
      presetHint = body?.preset ? String(body.preset) : null;
      if (Array.isArray(body?.history)) {
        history = body.history
          .filter(
            (t: unknown): t is HistoryTurn =>
              Boolean(t) &&
              typeof t === "object" &&
              ((t as HistoryTurn).role === "user" ||
                (t as HistoryTurn).role === "assistant") &&
              typeof (t as HistoryTurn).content === "string"
          )
          .slice(-10);
      }
    }

    if (!messageText && !fileBytes) {
      return NextResponse.json(
        { error: "Escribí un mensaje o adjuntá un comprobante." },
        { status: 400 }
      );
    }

    const candidates = resolveModels(Boolean(fileBytes));
    if (candidates.length === 0) {
      return NextResponse.json(
        {
          code: "AI_NOT_CONFIGURED",
          error:
            "Falta configurar una clave de IA en el servidor (GOOGLE_GENERATIVE_AI_API_KEY o AI_GATEWAY_API_KEY).",
        },
        { status: 503 }
      );
    }

    // Load user's actual categories and active accounts in parallel
    const [categoriesRes, accountsRes] = await Promise.all([
      supabase
        .from("categories")
        .select("id, name, slug, type")
        .eq("user_id", user.id)
        .order("sort_order", { ascending: true }),
      supabase
        .from("accounts")
        .select("id, name, type, currency")
        .eq("user_id", user.id)
        .eq("is_archived", false)
        .order("created_at", { ascending: true }),
    ]);

    const userCategories = categoriesRes.data ?? [];
    const userAccounts = accountsRes.data ?? [];

    const categoriesList = userCategories
      .map((c) => `- slug="${c.slug}" | nombre="${c.name}" | tipo="${c.type}"`)
      .join("\n");

    const accountsList = userAccounts
      .map(
        (a) =>
          `- id="${a.id}" | nombre="${a.name}" | tipo="${a.type}" | moneda="${a.currency}"`
      )
      .join("\n");

    const today = getTodayISO();
    const weekday = getWeekdayEs(today);

    const instructions = `Sos el asistente de carga rápida por chat de ControlaTuti (app de finanzas personales en Argentina).
Tu trabajo es interpretar lo que escribe el usuario (y/o el ticket/PDF que adjunte) y devolver los movimientos estructurados listos para guardar automáticamente en su cuenta.

Fecha de hoy: ${today} (${weekday}).
${presetHint ? `Contexto inicial del modal: ${presetHint}.` : ""}

Reglas estrictas:
1. Modismos y montos argentinos:
   - "52k", "52 mil", "52 lucas" = 52000.
   - "1 palo", "1M" = 1000000; "1.5M" o "1 palo y medio" = 1500000.
   - "$ 45.250,50" = 45250.5 (punto = miles, coma = decimales).
   - Moneda por defecto: "ARS" (usar "USD" solo si dice dólares, usd, us$, u$s).
2. Fechas relativas:
   - Si no dice fecha, usar hoy (${today}).
   - Si dice "ayer", "anteayer", "el lunes pasado", "el 15", calcular exactamente en YYYY-MM-DD según hoy (${today}, ${weekday}).
3. Múltiples gastos en un solo mensaje:
   - Si el usuario menciona 2 o más gastos/ingresos (ej. "gasté 15000 en almuerzo y 4500 en café"), devolvé CADA UNO como un elemento separado en \`transactions\`.
4. Si falta el monto:
   - Si el usuario menciona un gasto SIN monto (ej. "cargué nafta en YPF") y NO adjuntó un comprobante con monto, devolvé \`transactions: []\` y en \`reply\` preguntá brevemente el monto (y litros/cuenta si aplica).
   - Si en el mensaje siguiente el usuario responde el monto (ej. "52 mil con Mercado Pago"), usá el historial de la conversación para completar todos los datos y devolver el movimiento completo en \`transactions\`.
5. Cuotas de tarjeta:
   - "6 cuotas de 25000" -> \`installments: 6\`, \`installment_mode: "per_installment"\`, \`amount: 25000\`.
   - "150000 en 6 cuotas" -> \`installments: 6\`, \`installment_mode: "total"\`, \`amount: 150000\`.
   - Si indica cuotas y no aclaró cuenta, elegí una cuenta del usuario de tipo \`credit_card\` si existe.
6. Combustible:
   - Si menciona nafta, súper, infinia, v-power, gasoil, diesel, GNC, YPF, Shell, Axion, Puma -> elegí categoría \`combustible\`.
   - Si menciona litros (o litros y precio/litro), completá \`fuel\` con \`liters\`, \`price_per_liter\` (calculando \`amount / liters\` si no lo dio, o calculando \`amount = liters * price_per_liter\` si dio litros y $/L), \`odometer_km\` (si dio km/odómetro), \`fuel_type\`, \`station\` y \`full_tank\`.
7. Categorías disponibles del usuario (usar \`slug\` exacto):
${categoriesList || '- slug="otros" | nombre="Otros gastos" | tipo="expense"'}
8. Cuentas disponibles del usuario (usar \`id\` exacto si se menciona o deduce; si no, null):
${accountsList || "(ninguna)"}
9. Tono de \`reply\`:
   - Breve (1–2 líneas), claro, en español argentino (vos), confirmando exactamente qué se cargó o pidiendo el dato faltante sin vueltas.`;

    const messages: ModelMessage[] = history.map((turn) => ({
      role: turn.role,
      content: turn.content,
    }));

    if (fileBytes && fileMediaType) {
      messages.push({
        role: "user",
        content: [
          {
            type: "text",
            text:
              messageText ||
              "Analizá este comprobante y cargá el movimiento correspondiente.",
          },
          {
            type: "file",
            mediaType: fileMediaType,
            data: fileBytes,
            filename: fileName || "comprobante",
          },
        ],
      });
    } else {
      messages.push({
        role: "user",
        content: messageText,
      });
    }

    let output: ChatExpenseResponse | null = null;
    let modelUsed = candidates[0].id;
    let lastError: unknown = null;

    for (const candidate of candidates) {
      try {
        const res = await generateText({
          model: candidate.model,
          maxRetries: 0,
          abortSignal: AbortSignal.timeout(12000),
          ...(candidate.providerOptions
            ? { providerOptions: candidate.providerOptions }
            : {}),
          instructions,
          output: Output.object({
            schema: chatExpenseResponseSchema,
          }),
          messages,
        });
        output = res.output;
        modelUsed = candidate.id;
        break;
      } catch (err) {
        lastError = err;
        console.warn(`Chat expense fallback from ${candidate.id}:`, err);
      }
    }

    if (!output) {
      throw lastError ?? new Error("No se pudo procesar con ningún modelo.");
    }

    // Resolve category_id and account_id cleanly for every extracted transaction
    const resolvedTransactions = output.transactions
      .filter((tx) => tx.amount > 0)
      .map((tx) => {
        const matchedCategory =
          (tx.fuel && tx.fuel.liters > 0
            ? userCategories.find(
                (c) => c.slug === "combustible" && c.type === "expense"
              )
            : null) ??
          userCategories.find(
            (c) => c.slug === tx.category_slug && c.type === tx.type
          ) ??
          userCategories.find((c) => c.slug === tx.category_slug) ??
          userCategories.find((c) => c.type === tx.type) ??
          null;

        const rawAccountHint = tx.account_id?.trim().toLowerCase() ?? "";
        const matchedAccount =
          (tx.account_id
            ? userAccounts.find((a) => a.id === tx.account_id)
            : null) ??
          (rawAccountHint
            ? userAccounts.find(
                (a) =>
                  a.name.toLowerCase().includes(rawAccountHint) ||
                  rawAccountHint.includes(a.name.toLowerCase())
              )
            : null) ??
          (tx.installments > 1
            ? userAccounts.find((a) => a.type === "credit_card")
            : null) ??
          userAccounts.find((a) => a.currency === tx.currency) ??
          userAccounts[0] ??
          null;

        const safeDate =
          tx.date && /^\d{4}-\d{2}-\d{2}$/.test(tx.date) ? tx.date : today;

        return {
          ...tx,
          date: safeDate,
          category_id: matchedCategory?.id ?? null,
          category_name: matchedCategory?.name ?? null,
          account_id: matchedAccount?.id ?? null,
          account_name: matchedAccount?.name ?? null,
        };
      });

    return NextResponse.json({
      model: modelUsed,
      reply: output.reply,
      transactions: resolvedTransactions,
    });
  } catch (err) {
    console.error("Chat expense error:", err);
    return NextResponse.json(
      {
        error:
          "No pude procesar tu mensaje en este momento. Probá de nuevo o cargalo en la pestaña Manual.",
      },
      { status: 500 }
    );
  }
}
