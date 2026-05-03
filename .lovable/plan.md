## Diagnóstico de los resúmenes

Revisé los 3 resúmenes principales:

**1. Dashboard general (`/app/dashboard`) — funciona pero con errores**
- KPIs actuales (ventas hoy, tickets, margen, IVA mes, stock crítico) leen `sales`, `sale_items` y `products` para toda la empresa. Datos OK.
- **Bug 1 — Stock crítico:** lee `products.stock` (campo global, casi nunca actualizado por las operaciones reales que mueven `branch_stock`). Hoy muestra 0 productos críticos aunque Mayorista tenga stock 0. Debe leer `branch_stock` agregado por producto.
- **Bug 2 — Métodos de pago:** mapea solo `cash`/`debit` como "Efectivo/Débito". El enum es `cash | debit` (OK), pero el label `else` siempre dice "Débito" — si mañana se agrega otro método, queda mal etiquetado. Mostrar el valor real con un mapa.
- **Bug 3 — No filtra por sucursal:** los KPIs son siempre globales. Cuando hay sucursal activa seleccionada, conviene respetarla (igual que Inventario). Filtrar `sales` y `sale_items` por `branch_id = activeBranch.id` cuando hay una activa, con un toggle "Todas las sucursales".

**2. Inventario (`/app/inventory`) — funciona correctamente**
- KPIs (Stock valorizado, SKUs con stock, Bajo mínimo, Vencen ≤30d) leen de `branch_stock` filtrado por sucursal activa. Correcto.
- Sin cambios.

**3. Dashboard super-admin (`/super-admin/dashboard`) — funciona**
- Llama `get_global_metrics()` RPC. Datos correctos. Sin cambios.

## Cambios

### `src/routes/app.dashboard.tsx`
1. Agregar `useBranch()` y filtrar `sales`/`sale_items` por `activeBranch.id` cuando exista; agregar pequeño selector "Sucursal: X · [Ver todas]".
2. Reemplazar query de stock crítico:
   - antes: `from("products").select("id,name,stock,min_stock")`
   - después: agregar `branch_stock` por `product_id` (sumando `stock` de todos los lotes), comparar contra `min_stock` por producto, y filtrar por sucursal activa si hay una.
3. Mapa de métodos de pago: `{ cash: "Efectivo", debit: "Débito" }` con fallback al valor crudo en lugar de "Débito" siempre.

### Archivos sin cambios
- `src/routes/app.inventory.index.tsx`
- `src/routes/super-admin.dashboard.tsx`
- Resúmenes laterales en `app.inventory.receive.tsx` y `app.inventory.adjustments.tsx` (totales internos del formulario, ya están bien).

## Resultado esperado
- Dashboard refleja la sucursal activa (igual que el resto de la app).
- "Stock crítico" muestra los productos que realmente están por debajo del mínimo en la sucursal (incluido Mayorista con 0).
- Etiquetas de métodos de pago correctas.