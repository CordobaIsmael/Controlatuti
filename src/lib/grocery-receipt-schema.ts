import { z } from "zod";

export const groceryReceiptExtractionSchema = z.object({
  is_valid_receipt: z
    .boolean()
    .describe(
      "True si la imagen o PDF es un ticket/factura de compra (supermercado, chino, mayorista, almacén, verdulería, farmacia, etc.). False si no es un comprobante."
    ),
  confidence: z.enum(["high", "medium", "low"]),
  merchant_name: z
    .string()
    .describe(
      "Nombre limpio del comercio (ej. 'Supermercado Coto', 'Mayorista Makro', 'Autoservicio Chino', 'Carrefour')."
    ),
  amount: z
    .number()
    .describe("Total final pagado en el ticket (número positivo, 0 si no se lee)."),
  currency: z.enum(["ARS", "USD"]).describe("Moneda del ticket."),
  date: z
    .string()
    .nullable()
    .describe("Fecha del ticket en formato YYYY-MM-DD, o null si no se ve."),
  category_slug: z
    .string()
    .describe(
      "Slug de categoría del usuario que mejor aplica (priorizar 'supermercado' o 'hogar' para compras de casa)."
    ),
  account_id: z
    .string()
    .nullable()
    .describe("ID exacto de la cuenta del usuario si se identifica el medio de pago, o null."),
  notes: z
    .string()
    .nullable()
    .describe("Resumen breve opcional de la compra (sin URLs)."),
  ticket_items: z
    .array(
      z.object({
        label: z
          .string()
          .describe("Nombre legible del producto impreso en el ticket."),
        quantity: z
          .string()
          .nullable()
          .describe("Cantidad o peso si aparece en el ticket (ej. '2 u.', '1 kg'), o null."),
        price: z
          .number()
          .nullable()
          .describe("Precio del ítem si aparece legible, o null."),
      })
    )
    .describe("Listado de productos detectados en el ticket."),
  matched_shopping_items: z
    .array(
      z.object({
        shopping_item_id: z
          .string()
          .describe(
            "ID exacto de un producto de <pending_shopping_list> que fue comprado en este ticket."
          ),
        matched_ticket_label: z
          .string()
          .describe(
            "Texto corto del producto en el ticket que coincide con ese ítem de la lista."
          ),
        confidence: z.enum(["high", "medium"]),
      })
    )
    .describe(
      "Coincidencias exactas entre los productos del ticket y <pending_shopping_list>. Devolvé SOLO IDs presentes en <pending_shopping_list>."
    ),
});

export type GroceryReceiptExtraction = z.infer<
  typeof groceryReceiptExtractionSchema
>;
