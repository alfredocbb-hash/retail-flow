## Objetivo

Permitir cargar muchos productos de una sola vez al recibir mercadería de un proveedor (con remito o factura), reemplazando el flujo actual de buscar y agregar producto por producto.

## Pantalla

Mismo `src/routes/app.inventory.receive.tsx`, sección **"Compra a proveedor"**. Se agregan tres modos de carga masiva sobre la lista de líneas existente:

### 1. Pistola / Escáner rápido (alta diaria habitual)

- Input fijo con foco automático: escaneás SKU / código de barras + Enter y la línea se agrega (o suma +1 si el producto ya está en la lista).
- Cada línea sigue siendo editable (cantidad, costo, vencimiento).
- Atajo: tipear `*5` antes del scan para cargar 5 unidades de un saque.
- Si el código no existe en `products`, se ofrece **"Crear producto rápido"** en un mini diálogo (nombre, SKU, costo, precio sugerido con markup configurable) y queda agregado a la línea.

### 2. Pegar desde Excel / planilla del proveedor

- Botón **"Pegar desde Excel"** abre un diálogo con un `<textarea>` grande.
- Acepta TSV / CSV pegado desde Excel, Google Sheets o el sistema del proveedor.
- Columnas reconocidas (en cualquier orden, detectadas por encabezado):
  `sku | código | barcode`, `nombre | descripción`, `cantidad | qty`, `costo | precio_unit`, `vence | vencimiento`.
- Vista previa con tabla de matching:
  - Verde: SKU/código encontrado en `products` → listo.
  - Amarillo: no encontrado → permite mapear a un producto existente o crear nuevo.
  - Rojo: fila inválida (sin cantidad o sin nombre/SKU).
- Botón **"Agregar N líneas"** vuelca todo al editor.

### 3. Importar remito/factura (PDF o foto) — opcional, recomendado segundo paso

- Botón **"Subir remito/factura"** acepta PDF o imagen.
- El archivo se manda a un server function que llama a **Lovable AI** (`google/gemini-2.5-flash`, multimodal) con un prompt que devuelve JSON estricto: `[{ sku, nombre, cantidad, costo_unit, vence }]`.
- Resultado pasa al mismo flujo de preview/matching del modo "Pegar desde Excel".
- Datos extra que detecte (nº de remito, proveedor, fecha) se vuelcan al campo **Nota**.

## Confirmación (única para todo el remito)

Hoy `submit()` hace un `apply()` por línea en serie. Se reemplaza por una sola llamada a un nuevo server function `applyStockMovementsBulk` que recibe todas las líneas + datos del remito y las inserta en una sola transacción:

- Crea N `stock_movements type='purchase'` y suma stock en `branch_stock` (un movimiento por línea, mismo lote/vencimiento).
- Guarda metadatos del remito (nº, proveedor, fecha factura) en `note` o en columnas nuevas si el usuario las pide más adelante.
- Si una línea falla, no se aplica ninguna (rollback completo) y se muestra el error puntual.

Beneficios: 50 productos pasan de 50 requests + 50 toasts a 1 request y 1 confirmación, y aparecen todos juntos en el historial de movimientos.

## Detalles técnicos

- Nuevo archivo: `src/lib/inventory-bulk.functions.ts` con `applyStockMovementsBulk` (createServerFn + `requireSupabaseAuth`).
- Nuevo archivo: `src/lib/parse-remito.functions.ts` con `parseRemitoDocument` (recibe base64 del PDF/imagen, llama a Lovable AI Gateway, devuelve líneas estructuradas). Solo se crea si confirmás que querés el modo OCR.
- UI nueva: `src/components/BulkLinesPasteDialog.tsx` (parser TSV/CSV + matching).
- Reuso del editor de líneas actual; no se modifica el flujo de transferencias entrantes.

## Fuera de alcance

- No se toca POS, productos, dashboard ni el flujo de transferencias internas.
- No se generan comprobantes de compra fiscales (eso sería un módulo "Compras" aparte).

## Pregunta antes de implementar

¿Implemento los tres modos juntos, o arrancamos solo con **(1) escáner rápido + (2) pegar desde Excel** y dejamos el OCR de PDF/foto para una segunda iteración? El OCR agrega dependencia de Lovable AI y un poco más de superficie de errores.
