import { z } from "zod";

export const chatFuelSchema = z.object({
  liters: z
    .number()
    .describe("Cantidad de litros o m3 cargados (> 0)"),
  price_per_liter: z
    .number()
    .describe("Precio por litro o m3 (> 0). Si el usuario dio total y litros, calcular total / litros."),
  odometer_km: z
    .number()
    .nullable()
    .describe("Kilometraje del odómetro si el usuario lo mencionó, o null"),
  fuel_type: z
    .enum([
      "Nafta Súper",
      "Nafta Infinia / Premium",
      "Gasoil Común",
      "Gasoil Premium",
      "GNC",
    ])
    .describe("Tipo de combustible"),
  station: z
    .string()
    .nullable()
    .describe("Estación de servicio (YPF, Shell, Axion, Puma, etc.) o null"),
  full_tank: z
    .boolean()
    .describe("true si fue tanque lleno o no especifica parcial; false si dice parcial/medio tanque"),
});

export const chatTransactionItemSchema = z.object({
  type: z
    .enum(["expense", "income"])
    .describe("expense para gastos/compras/pagos; income para sueldos/cobros/ingresos"),
  amount: z
    .number()
    .describe(
      "Monto numérico positivo. Si installment_mode es 'per_installment', es el valor de cada cuota; si es 'total', es el monto total."
    ),
  currency: z
    .enum(["ARS", "USD"])
    .describe("Moneda del movimiento (ARS por defecto en Argentina)"),
  date: z
    .string()
    .describe("Fecha en formato YYYY-MM-DD (usar hoy si no indica otra)"),
  description: z
    .string()
    .describe("Descripción breve y clara del movimiento (ej. 'Carga Nafta YPF', 'Almuerzo', 'Zapatillas')"),
  category_slug: z
    .string()
    .describe("Slug exacto de la categoría elegida de la lista del usuario"),
  account_id: z
    .string()
    .nullable()
    .describe("ID exacto de la cuenta del usuario mencionada o inferida, o null"),
  installments: z
    .number()
    .int()
    .min(1)
    .max(48)
    .describe("Cantidad de cuotas (1 si es un solo pago)"),
  installment_mode: z
    .enum(["total", "per_installment"])
    .describe(
      "'per_installment' si el usuario dijo '6 cuotas de 25000'; 'total' si dijo '150000 en 6 cuotas' o 1 pago"
    ),
  notes: z
    .string()
    .nullable()
    .describe("Detalle adicional breve si aporta valor, o null"),
  fuel: chatFuelSchema
    .nullable()
    .describe("Completar SOLO si es carga de combustible y se conocen o pueden calcular los litros; si no, null"),
});

export const chatExpenseResponseSchema = z.object({
  reply: z
    .string()
    .describe(
      "Respuesta breve, clara y natural en español rioplatense. Si cargaste movimientos, confirmá qué cargaste; si falta el monto o algún dato esencial, preguntá brevemente."
    ),
  transactions: z
    .array(chatTransactionItemSchema)
    .describe(
      "Lista de movimientos listos para guardar en la base de datos (solo incluir movimientos con monto > 0). Devolver [] si falta el monto o el usuario solo está preguntando/saludando."
    ),
});

export type ChatTransactionItem = z.infer<typeof chatTransactionItemSchema>;
export type ChatExpenseResponse = z.infer<typeof chatExpenseResponseSchema>;
