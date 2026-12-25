# ControlaTuti — Contexto de Producto

## Qué es y para quién
ControlaTuti es una aplicación web de finanzas personales pensada para uso diario en Argentina (manejo nativo de pesos argentinos `ARS` y dólares `USD` con cotización de referencia editable). Permite llevar un control real y rápido de gastos diarios, ingresos, cargas de combustible con odómetro y rendimiento (`L/100 km`, `$/km`), checklist mensual de servicios recurrentes, presupuestos por rubro, tarjetas de crédito en cuotas y carga asistida de tickets por foto o PDF.

## Modos de superficie
- **Acceso (`/login`)**: superficie de entrada sobria y honesta. Presenta el producto con claridad en tres segundos y ofrece acceso directo por correo y contraseña (inicio de sesión y registro) sin relleno promocional.
- **Aplicación (`/` y subvistas)**: superficie en modo **Operate**. El usuario entra a completar tareas concretas (revisar cuánto queda del mes, cargar un gasto en 10 segundos, marcar un servicio pagado, consultar un presupuesto o revisar cuotas). La herramienta desaparece detrás de los datos.

## Secciones principales
1. **Resumen (`/`)**: estado de cuenta mensual (balance neto, ingresos, gastos, tasa de ahorro), evolución de 6 meses, pulso de servicios y topes activos, movimientos recientes y distribución por rubro.
2. **Movimientos (`/movimientos`)**: libro diario filtrable por mes o historial completo, tipo, categoría, cuenta y búsqueda libre, agrupado cronológicamente por día.
3. **Combustible (`/combustible`)**: resumen mensual del vehículo, consumo promedio (`L/100 km`, `km/L`, `costo/km`), evolución del precio por litro e historial completo de cargas.
4. **Servicios (`/servicios`)**: checklist mensual de vencimientos recurrentes con estado pendiente/vencido/pagado, confirmación del monto real al pagar y administración de plantillas.
5. **Presupuestos (`/presupuestos`)**: topes mensuales por categoría (fijos o específicos de un mes) con alertas de umbral configurables y saldo disponible.
6. **Cuentas (`/cuentas`)**: cotización `USD -> ARS`, listado de cuentas, billeteras y tarjetas con cierre/vencimiento, categorías personalizadas y seguimiento de planes en cuotas activas.

## Reglas de lenguaje y copia
- Español rioplatense natural, claro y directo (`Cargá`, `Tocá`, `Registrá`, `Revisá`).
- Etiquetas de botones en 2 a 3 palabras que nombran acción y objeto (`Nuevo gasto`, `Escanear ticket`, `Marcar pagado`, `Guardar cambios`).
- Cero frases vacías de marketing ("sin fricción", "potenciado por IA", "llevá tus finanzas al siguiente nivel").
- Sin guiones largos (`—`) en textos visibles; usar punto, coma, dos puntos o paréntesis.
- Cifras siempre reales del usuario, sin números inventados ni decorativos.
