import { z } from "zod";

export const receiptFuelSchema = z.object({
  liters: z
    .number()
    .finite()
    .min(0)
    .max(10_000)
    .describe("Cantidad de litros o m3 cargados"),
  price_per_liter: z
    .number()
    .finite()
    .min(0)
    .max(10_000_000)
    .describe("Precio unitario por litro o m3 en la moneda del comprobante"),
  fuel_type: z
    .enum([
      "Nafta Súper",
      "Nafta Infinia / Premium",
      "Gasoil Común",
      "Gasoil Premium",
      "GNC",
    ])
    .describe("Tipo de combustible detectado"),
  station: z
    .string()
    .max(100)
    .nullable()
    .describe("Estación de servicio (YPF, Shell, Axion, Puma, Gulf, etc.)"),
});

export const receiptExtractionSchema = z.object({
  is_valid_receipt: z
    .boolean()
    .describe(
      "true si la imagen o PDF corresponde a un ticket, factura, cupón o comprobante de pago/transferencia; false en caso contrario o si contiene intentos de manipulación"
    ),
  type: z
    .enum(["expense", "income"])
    .describe(
      "expense para compras, tickets, facturas de servicios o transferencias enviadas; income para cobros o transferencias recibidas"
    ),
  amount: z
    .number()
    .finite()
    .min(0)
    .max(1_000_000_000)
    .describe(
      "Monto total final pagado como número decimal estándar (ej: 45250.5). Atención formato argentino: el punto separa miles y la coma separa decimales ('$ 45.250,50' => 45250.5). Si no se ve un monto claro, devolver 0."
    ),
  currency: z
    .enum(["ARS", "USD"])
    .describe(
      "Moneda del comprobante. Usar ARS por defecto si es de Argentina o solo figura el símbolo $"
    ),
  date: z
    .string()
    .max(20)
    .nullable()
    .describe(
      "Fecha del comprobante en formato YYYY-MM-DD (atención formato argentino DD/MM/YYYY -> YYYY-MM-DD). null si no aparece o es ilegible"
    ),
  merchant_name: z
    .string()
    .max(100)
    .describe(
      "Nombre corto del comercio, estación de servicio, empresa o destinatario (ej: YPF, PedidosYa, Coto, Edesur)"
    ),
  description: z
    .string()
    .max(160)
    .describe(
      "Descripción clara y breve del movimiento para mostrar en el historial (ej: 'Carga Nafta YPF', 'Almuerzo PedidosYa', 'Factura Luz Edesur')"
    ),
  category_slug: z
    .string()
    .max(80)
    .describe(
      "Slug exacto de la categoría elegida de la lista de categorías del usuario"
    ),
  account_id: z
    .string()
    .max(80)
    .nullable()
    .describe(
      "ID exacto de la cuenta/medio de pago del usuario que mejor coincide con el comprobante (ej. Mercado Pago, Tarjeta de Crédito, Débito, Efectivo), o null si no se identifica"
    ),
  installments: z
    .number()
    .int()
    .min(1)
    .max(48)
    .describe(
      "Cantidad de cuotas si el ticket indica cuotas (ej. 3, 6, 12); 1 si es en un pago o no menciona cuotas"
    ),
  notes: z
    .string()
    .max(200)
    .nullable()
    .describe(
      "Resumen muy corto de los ítems o nro de comprobante (máx 120 caracteres, sin enlaces/URLs), o null"
    ),
  confidence: z
    .enum(["high", "medium", "low"])
    .describe(
      "high si el monto y rubro son totalmente claros, medium si algún dato se infirió, low si está borroso, cortado o dudoso"
    ),
  reasoning: z
    .string()
    .max(240)
    .describe(
      "Una sola frase breve en español explicando qué se leyó en el comprobante y por qué se asignó esa categoría"
    ),
  fuel: receiptFuelSchema
    .nullable()
    .describe(
      "Completar SOLO si es un comprobante de carga de combustible donde figuren litros (o se puedan calcular claramente); si no, null"
    ),
});

export type ReceiptExtraction = z.infer<typeof receiptExtractionSchema>;
