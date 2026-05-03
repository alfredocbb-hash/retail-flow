# Plan: Módulo de Inventario por sucursal

Implementación incremental sobre la base ya existente (`branches` + `branch_stock`). Cada sub-fase es entregable por separado.

## Modelo

Toda alteración de `branch_stock` queda registrada en `stock_movements` (kardex). La actualización de stock + el registro del movimiento se hacen en un único server function (`apply-stock-movement`) para garantizar consistencia.

```text
branch_stock        ──┐
                      ├── escritos SOLO desde apply-stock-movement
stock_movements     ──┘   (también desde process-sale para type=sale)
```

## Sub-fase A — Movimientos y recepción de mercadería

**Tablas nuevas**
- `stock_movements` (id, company_id, branch_id, product_id, type, qty signed, unit_cost, expires_at nullable, related_id nullable, related_type nullable, note, created_by, created_at).
  - `type` enum: `initial | purchase | sale | transfer_in | transfer_out | adjustment | loss | count_adjustment`.
- RLS: visibles/editables por miembros de la `company_id` (vía join a `branches`).

**Server function** `src/server/inventory.functions.ts`
- `applyStockMovement({ branch_id, product_id, type, qty, unit_cost?, expires_at?, note? })`
  - Valida que la sucursal pertenezca a la empresa del usuario.
  - Upsert en `branch_stock` (clave `branch_id+product_id+expires_at`) sumando `qty` (puede ser negativo).
  - Inserta fila en `stock_movements`.
  - Bloquea ir a stock negativo en tipos de salida.
- Adaptar `process-sale.functions.ts` para emitir `stock_movements` tipo `sale` por cada lote tomado (con `related_id = sale.id`).

**UI** `/app/inventory/receive`
- Formulario: selector de sucursal (default activa), búsqueda/escaneo de productos, qty, costo unitario, vencimiento opcional, nota.
- Carrito de líneas y botón "Confirmar recepción" → llama `applyStockMovement` por cada línea con `type=purchase`.

## Sub-fase B — Transferencias entre sucursales

**Tablas**
- `stock_transfers` (id, company_id, from_branch_id, to_branch_id, status `draft|in_transit|received|cancelled`, created_by, sent_at, received_at, note).
- `stock_transfer_items` (id, transfer_id, product_id, qty, expires_at nullable).

**Server functions**
- `createTransfer` → guarda draft.
- `sendTransfer(id)` → valida stock en origen, descuenta `branch_stock` en origen y crea `stock_movements` tipo `transfer_out`. Estado `in_transit`.
- `receiveTransfer(id)` → suma `branch_stock` en destino y crea `transfer_in`. Estado `received`.
- `cancelTransfer(id)` → solo si `draft` o `in_transit` (en este último caso revierte el `transfer_out`).

**UI** `/app/inventory/transfers`
- Lista filtrable por estado y sucursal.
- Modal de creación: origen, destino, items.
- Acciones contextuales: Enviar, Recibir, Cancelar.

## Sub-fase C — Ajustes y mermas

**UI** `/app/inventory/adjustments`
- Form simple: producto + sucursal + lote (si tiene) + cantidad signed + motivo (rotura, vencido, robo, ajuste manual, otro).
- Llama `applyStockMovement` con `type=adjustment` o `type=loss`.

## Sub-fase D — Toma de inventario / conteo físico

**Tablas**
- `inventory_counts` (id, company_id, branch_id, status `open|closed`, note, created_by, created_at, closed_at, closed_by).
- `inventory_count_items` (id, count_id, product_id, expires_at nullable, expected_qty, counted_qty nullable, diff generated).

**Flujo**
1. Crear sesión: elegís sucursal + (opcional) categoría → genera filas con `expected_qty` snapshot del `branch_stock` actual.
2. Operario carga `counted_qty` por línea (UI optimizada para escaneo: scan → enfoca input qty).
3. Cerrar sesión: por cada línea con diferencia, generar `applyStockMovement` tipo `count_adjustment` con la diff y `related_id = count_id`. Estado `closed`.

**UI** `/app/inventory/count`
- Lista de sesiones (abiertas / cerradas).
- Detalle: tabla editable, contador "X de Y contados", resumen de diferencias y valorización antes de cerrar.

## Sub-fase E — Tablero y reportes

**UI** `/app/inventory` (tablero principal de la sucursal activa)
- Tarjetas: stock total valorizado (Σ `stock × último unit_cost`), nº SKUs activos, productos bajo mínimo, próximos a vencer (≤30 días).
- Tabla de productos con stock por sucursal, filtro por categoría/búsqueda, badges de "bajo mínimo" y "vence pronto".
- Botón "Kardex" por producto → modal/route con últimos N `stock_movements` (entrada-salida-saldo acumulado).

**Reportes** (en `/app/inventory/reports`)
- Kardex por producto/sucursal exportable a CSV.
- Valorización de inventario por sucursal.
- Mermas del período (sumatoria `loss + count_adjustment` negativos × costo).

## Navegación

- Nuevo grupo "Inventario" en `AppSidebar` con sub-items: Tablero, Recepción, Transferencias, Ajustes, Conteo, Reportes.
- Todas las pantallas usan la sucursal activa del `BranchContext` ya existente.

## Detalles técnicos

- **Migraciones**:
  1. Crear enum `stock_movement_type` y tabla `stock_movements` + RLS + índices `(branch_id, product_id, created_at desc)`.
  2. Crear `stock_transfers` + `stock_transfer_items` + RLS.
  3. Crear `inventory_counts` + `inventory_count_items` + RLS + columna generada `diff = counted_qty - expected_qty`.
  4. Backfill: por cada fila actual de `branch_stock` con stock>0, insertar un `stock_movements` tipo `initial` para tener kardex desde el día 0.

- **Server functions** todas en `src/server/inventory.functions.ts` con `requireSupabaseAuth`. Lógica compartida (resolver branch+company, validar pertenencia) en `src/server/inventory.server.ts`.

- **process-sale**: agregar inserts a `stock_movements` dentro del mismo flujo, con `related_id = sale.id` y `related_type = 'sale'`.

- **RLS**: patrón ya usado en `branch_stock` (join a `branches` con `get_user_company(auth.uid())`).

- **Tipado**: tras cada migración se regenera `src/integrations/supabase/types.ts` automáticamente.

## Orden sugerido de entrega

1. **A** (Movimientos + Recepción) → desbloquea cargar stock real y deja el kardex base.
2. **C** (Ajustes) → es chiquito y muy útil.
3. **B** (Transferencias) → para empresas con varias sucursales.
4. **D** (Conteo físico).
5. **E** (Tablero y reportes).

¿Arrancamos por la **Sub-fase A**?
