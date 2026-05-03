# Sincronizar stock entre Productos y Sucursales

## Problema

El POS lee stock desde `branch_stock` (por sucursal), pero al crear/editar un producto el campo "Stock" sólo guarda en `products.stock` (legado). Resultado: producto recién creado aparece con 0 en POS y bloquea la venta.

## Cambios

### 1. Crear/editar producto siembra `branch_stock`
En `src/routes/app.products.tsx`, después del save:
- Si hay sucursal activa, hacer `upsert` en `branch_stock` con `{ branch_id, product_id, stock, min_stock }` (clave: `branch_id + product_id`).
- En **edición**: si cambió el stock, registrar `stock_movements` tipo `adjustment` con la diferencia (trazabilidad).
- Toast: "Stock cargado en sucursal {nombre}".

### 2. Importación CSV
Mismo upsert por cada fila con stock > 0, en la sucursal activa.

### 3. Lista de productos muestra stock real
Cambiar la consulta de la grilla: traer suma de `branch_stock` para la sucursal activa (+ fuente vinculada si existe). Mantener `min_stock` para indicador crítico.

### 4. Aclaración en el form
Texto bajo el campo Stock: *"Se cargará en la sucursal activa: **{branch.name}**. Para mover stock entre sucursales usá Inventario → Transferencias."*

### 5. Mensaje de error del POS
En `src/server/process-sale.functions.ts`, agregar al error de stock insuficiente: *"Cargá stock desde Inventario → Recepción o editando el producto."*

### 6. Migración de datos existentes (one-shot)
Para cada producto con `products.stock > 0` que no tenga fila en `branch_stock` para la sucursal principal de su empresa, crear la fila con ese stock. Se ejecuta vía SQL una sola vez.

## Detalles técnicos

- **Sin cambios de schema** — todas las tablas y columnas ya existen.
- **Restricción única necesaria**: agregar `UNIQUE (branch_id, product_id, expires_at)` en `branch_stock` si no existe, para que el `upsert` funcione (verificar primero; si conflictúa con lotes por vencimiento, usar lógica manual select+update/insert en vez de upsert).
- **Archivos a modificar**:
  - `src/routes/app.products.tsx`
  - `src/server/process-sale.functions.ts`
- **RLS**: ya permite a miembros de la empresa insertar/actualizar `branch_stock` y `stock_movements`. No hace falta tocar policies.
