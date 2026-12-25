# ControlaTuti — Sistema de Diseño (Editorial Financiero Diurno)

## Dirección estética
**Papel & Tinta**: una interfaz diurna inspirada en libros contables, extractos editoriales y herramientas financieras de precisión. Prioriza lectura inmediata, contraste alto, jerarquía tipográfica clara y superficies sólidas sin adornos sintéticos.

## Tokens de color (6 roles + semánticos)
- **Canvas (`--bg-canvas`)**: `#F5F6F4` (papel mineral editorial claro, sobrio y sin tinte crema cliché)
- **Capa neutra secundaria (`--bg-rail`)**: `#EBEDE9` (barra lateral de navegación y encabezados de tabla)
- **Superficie activa (`--bg-surface`)**: `#FFFFFF` (paneles de datos, filas interactivas y modales)
- **Superficie hundida (`--bg-subtle`)**: `#EFF1EE` (controles segmentados y campos en reposo)
- **Bordes hairline**: `--border-hairline: #DCE0DA`, `--border-strong: #C5CBC3`
- **Tinta principal (`--ink`)**: `#16181A` (grafito profundo, nunca `#000`)
- **Tinta secundaria (`--ink-secondary`)**: `#4B5259` (contraste ≥ 7:1 sobre blanco)
- **Tinta atenuada (`--ink-muted`)**: `#636A72` (contraste ≥ 4.8:1 sobre canvas)
- **Acento único (`--accent`)**: `#16513E` (verde pino editorial), hover `#103E2F`, texto sobre acento `#FAF9F6`, tinte suave `#E6F0EC`, texto de acento sobre claro `#144937`
- **Semánticos**:
  - Positivo (`--positive`): `#166534` / fondo `#E8F4EC`
  - Negativo (`--negative`): `#B42318` / fondo `#FDECEC`
  - Alerta (`--warning`): `#9A5B06` / fondo `#FEF5E4`

## Tipografía
- **Display editorial (`--font-editorial`)**: `Newsreader` (400, 500, 600). Reservada a títulos de página (`<h1>`), marca `ControlaTuti` y monto principal del estado mensual. Tracking `-0.025em`, `text-wrap: balance`.
- **Interfaz (`--font-sans`)**: `IBM Plex Sans` (400, 500, 600, 700). Navegación, controles, tablas, formularios y cuerpo.
- **Mono (`--font-mono`)**: `IBM Plex Mono` (400, 500). Exclusivamente para códigos de moneda (`ARS`, `USD`) y cotizaciones técnicas.
- Toda cifra numérica lleva `font-variant-numeric: tabular-nums`.

## Geometría, elevación y movimiento
- **Radios**: `12px` (`rounded-xl`) para paneles y modales, `8px` (`rounded-lg`) para botones e inputs, `6px` (`rounded-md`) para chips de estado.
- **Elevación declarada una sola vez**: los paneles usan borde hairline `1px` sin sombra difusa. Solo los modales usan sombra real con desplazamiento vertical (`0 20px 44px -16px rgba(22, 24, 26, 0.18)`).
- **Transiciones**: 150-200ms `cubic-bezier(0.23, 1, 0.32, 1)` solo en estado/color/opacidad/transform. Respeta `prefers-reduced-motion`.
- **Superficies del navegador**: `::selection`, `caret-color`, `:focus-visible` (anillo 2px `#16513E` con offset 2px) y barras de desplazamiento sobrias.

## Reglas estrictas (anti-AI slop)
1. Cero `backdrop-filter: blur` decorativo ni paneles translúcidos apilados.
2. Cero tarjetas dentro de tarjetas: el contenido vive directo sobre el canvas.
3. Cero gradientes radiales ambientales, texto en gradiente ni halos de color sin desplazamiento.
4. Cero badges/eyebrows pill encima de `<h1>`.
5. Cero anillos circulares decorativos (`RingGauge`) o grillas de 3 tarjetas promocionales genéricas.
6. Cero guiones largos (`—`) en textos visibles.
7. Navegación estándar y predecible: sidebar fija en desktop (`lg+`) y barra inferior fija limpia en mobile.
