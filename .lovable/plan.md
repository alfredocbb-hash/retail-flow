# Descuentos avanzados por cliente, cantidad y m³

Hoy el POS guarda `discount: 0` fijo y la tabla `customers` no tiene reglas de descuento. Esta propuesta agrega un motor de reglas configurable que se aplica automáticamente al armar el carrito.

## 1. Cambios de base de datos

**Productos** (`products`): nuevas columnas opcionales
- `unit` text default `'unidad'` (`unidad` | `m3` | `kg` | `m2`)
- `volume_m3` numeric — m³ por unidad (para calcular volumen total cuando se vende por unidad)

**Clientes** (`customers`): nueva columna
- `discount_default` numeric default 0 — % de descuento general del cliente

**Nueva tabla** `discount_rules` (por empresa):
- `id`, `company_id`, `name`, `active` bool, `priority` int
- `scope`: `customer` | `product` | `category` | `global`
- `customer_id` nullable, `product_id` nullable, `category` nullable
- `metric`: `qty` | `volume_m3` | `amount` (umbral en cantidad, m³ o $)
- `min_value` numeric (ej: a partir de 10 unidades / 5 m³ / $50.000)
- `discount_type`: `percent` | `fixed`
- `discount_value` numeric
- RLS: gestionada por owner, lectura por miembros de la empresa

## 2. Motor de descuentos (cliente)

Helper `computeDiscounts(cart, customer, rules)` que aplica, en orden de prioridad:
1. Reglas por **producto/categoría** según cantidad o m³ acumulado de ese ítem
2. Reglas por **cliente** (umbral por monto, qty o m³ total del ticket)
3. **Descuento general** del cliente (`discount_default`)
4. Reglas **globales** activas

Devuelve descuento por línea + descuento total y un detalle ("3 reglas aplicadas") visible en el ticket.

## 3. UI

**`/app/customers`** (edición de cliente)
- Campo "Descuento general (%)"
- Sección "Reglas específicas de este cliente" (lista + alta rápida)

**Nueva ruta `/app/discounts`** (solo owner)
- ABM completo de reglas: filtros por scope, switch activo/inactivo, prioridad
- Vista previa: simulador "si vendo X unidades / Y m³ a cliente Z, descuento = …"

**`/app/pos`**
- Al elegir cliente y al modificar cantidades, recalcular descuentos automáticamente
- Mostrar en el carrito: precio original tachado, descuento aplicado, regla activada
- El campo `discount` total de la venta se persiste (ya existe en `sales`)

**Productos** (`/app/products`)
- Selector de unidad y campo `volume_m3` cuando aplica

## 4. Integración fiscal

El descuento por línea se aplica **antes** del cálculo de IVA en `invoicing.functions.ts`, para que `subtotal_neto`, `iva_21/105/27` y `total` reflejen el neto con descuento (cumple normativa ARCA).

## 5. Permisos

Nuevo módulo `discounts` en `role_permissions` (default: owner y admin). Cajero ve los descuentos aplicados pero no edita reglas.

## Detalles técnicos

- Migración SQL crea columnas + tabla + índices (`company_id`, `customer_id`, `active`).
- `src/lib/discounts.ts` con tipos y `computeDiscounts` puro (testeable).
- Server function `getActiveRules(companyId)` cacheada en el cliente vía TanStack Query.
- POS recalcula en `useMemo` sobre `[cart, customer, rules]`.

## Fuera de alcance (sugerido para después)

- Cupones con código manual
- Descuentos por horario / happy hour
- Descuentos combinables vs. excluyentes con lógica de "mejor precio"
