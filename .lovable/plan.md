# Plan: Criterios de aceptación (multi-sucursal Super + Mayorista)

Implementación por fases. Cada fase es entregable y testeable de forma independiente. Antes de empezar conviene rotar la `service_role` key (workaround del commit `2b5d52c`).

## Modelo conceptual

- Cada **empresa** (`companies`) tiene N **sucursales** (`branches`) creadas por su admin.
- Una sucursal puede ser de **tipo** `retail` (supermercado / boca de venta) o `warehouse` (depósito mayorista).
- Cada sucursal maneja su propio stock (tabla `branch_stock` por producto+sucursal).
- Una sucursal `retail` puede opcionalmente tener una **sucursal "fuente" vinculada** (`source_branch_id`, típicamente el depósito).
  - **Si está vinculada y no hay stock en góndola → se descuenta automáticamente del depósito vinculado (stock cruzado).**
  - Si NO está vinculada → no hay descuento automático; las transferencias entre sucursales se hacen manualmente como movimiento normal.

## Fase 1 — Sucursales y stock por sucursal

**Tablas nuevas**
- `branches` (id, company_id, name, type `retail|warehouse`, source_branch_id nullable → FK a otra branch, address, active).
- `branch_stock` (id, branch_id, product_id, stock numeric, min_stock numeric, expires_at date nullable). Unique (branch_id, product_id, expires_at) para soportar lotes con vencimiento.
- Migrar `products.stock` / `min_stock` a `branch_stock` (script de backfill: stock actual queda en la primera branch creada).
- `branch_id` agregado a `sales`, `sale_items` y movimientos.

**RLS**: misma `company_id` que el usuario, vía join a `branches`.

**UI**
- Nueva ruta `/app/admin/branches` para que el admin de la empresa cree sucursales, defina tipo y opcionalmente la sucursal fuente.
- Selector de sucursal activa en el header (persistido en `localStorage` + contexto). POS, Productos, Ventas filtran por la sucursal activa.

## Fase 2 — Stock cruzado y alertas

**Lógica de venta (server function `process-sale`)**
1. Para cada item, intentar descontar de `branch_stock` de la sucursal activa.
2. Si stock insuficiente **y** la sucursal tiene `source_branch_id` definido → descontar el faltante del depósito vinculado y registrar movimiento `auto_transfer` (origen depósito → destino retail).
3. Si stock insuficiente **y** no hay `source_branch_id` → error bloqueante en POS ("Sin stock; transferí manualmente desde otra sucursal").
4. Si tampoco alcanza con depósito + góndola → error bloqueante.

**Alerta de stock**
- Al agregar al carrito y al confirmar venta, si `stock_disponible (sucursal + fuente vinculada) ≤ min_stock` → toast/alert con detalle.
- Vista "Próximos a vencer": query `branch_stock` con `expires_at <= now() + 30 días` agrupado por sucursal. Sección en dashboard y modal en POS al detectar el caso.

## Fase 3 — Venta y Facturación (Ticket / A / C)

- Ya existe `sales.tipo_comprobante`. Extender:
  - `ticket` (consumidor final, no declarado) — actual.
  - `factura_a` (requiere CUIT + condición IVA "Responsable Inscripto" del cliente).
  - `factura_c` (Monotributo / Exento — sin discriminar IVA).
- `customers` ya tiene `cuit` y `condicion_iva`.
- POS: selector de tipo de comprobante con validación según cliente.
- Server function `emit-invoice` que arma payload AFIP (WSFEv1). Mientras `companies.modo_fiscal = 'interno'` se guarda CAE simulado; la interfaz queda lista para enchufar AFIP real (homologación / producción) en una fase posterior.
- Numeración por `companies.punto_venta` + tipo (tabla `invoice_sequences`).
- Impresión: extender `print-ticket.ts` para factura A (IVA discriminado) y C.

## Fase 4 — Caja, transferencias y tesorería

**Tablas**
- `cash_registers` (id, branch_id, name) — ej. "Caja Super", "Caja Mayorista".
- `cash_movements` (id, register_id, type `income|expense|transfer_in|transfer_out|reinvestment`, amount, related_movement_id, concept, created_by, created_at).

**Transferencias entre cajas**
- UI en `/app/admin/treasury`: "Transferir de Caja A → Caja B" crea dos movimientos enlazados (`transfer_out` / `transfer_in`).
- Cuando origen y destino son cajas internas de la misma empresa → marcado como **`reinversion`** en el dashboard (no como gasto).

**Dashboard**
- Tarjetas por caja: ingresos del día, egresos, saldo.
- KPI "Reinversión" suma transferencias internas; "Gastos" las excluye.

**Módulo Tesorería** (`/app/admin/treasury`)
- **Sueldos**: `payroll` (empleado, periodo, neto, estado). Pago genera `cash_movement` tipo `expense` concepto "Sueldo".
- **Servicios**: `utility_bills` (proveedor, vencimiento, monto, estado). Pago idem.
- **Movimientos libres**: ingresos/egresos manuales.

## Fase 5 — Portal mayorista y pedidos

- Rol nuevo en `app_role`: `wholesale_customer`.
- Cliente mayorista entra en `/portal` (layout nuevo), ve catálogo del depósito asignado con precio mayorista.
- `wholesale_orders` (id, company_id, customer_id, branch_id origen, status `draft|submitted|reviewing|approved|shipped|delivered|cancelled`, total).
- `wholesale_order_items` (order_id, product_id, qty, unit_price).
- Cliente arma pedido → `submitted`.
- Personal del mayorista en `/app/wholesale/orders` ve la lista en tiempo real (Supabase Realtime sobre `wholesale_orders`) y aprueba / despacha. Al despachar se descuenta `branch_stock` del depósito y se genera factura.

## Fase 6 (Opcional) — Descuentos avanzados

- `discount_rules` (company_id, customer_id nullable, customer_segment nullable, product_id nullable, min_qty nullable, min_volume_m3 nullable, percent o amount).
- `products.volume_m3` para cálculo por metro cúbico.
- Motor de evaluación en POS y portal mayorista.

## Resumen por fase

| Fase | Tablas nuevas | Rutas nuevas | Server fn |
|---|---|---|---|
| 1 | branches, branch_stock | /app/admin/branches | — |
| 2 | stock_movements | — | process-sale |
| 3 | invoice_sequences | — | emit-invoice |
| 4 | cash_registers, cash_movements, payroll, utility_bills | /app/admin/treasury | — |
| 5 | wholesale_orders, wholesale_order_items | /portal/*, /app/wholesale/orders | — |
| 6 | discount_rules | — | — |

## Recomendaciones

- Empezar por **Fase 1 + 2**: desbloquean el resto y cubren puntos 1, 2 y parte del 4.
- Fase 3 (AFIP real) detrás del flag `modo_fiscal`, con CAE simulado mientras tanto.
- Confirmo antes de cada migración destructiva (especialmente backfill `products.stock` → `branch_stock`).

¿Arrancamos por Fase 1?
