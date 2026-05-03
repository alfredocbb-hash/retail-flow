## Problemas detectados

1. **Drawer interrumpe el escaneo continuo**: Cada vez que se agrega un producto se abre el panel "Producto agregado" que obliga a presionar "Continuar". Frustrante con varios productos.
2. **Permite vender sin stock**: El POS agrega productos al carrito incluso si el stock es 0. La validación recién aparece al confirmar la venta (server), no al escanear.
3. **Stock mostrado puede no coincidir**: Hoy se muestra la suma de stock de sucursal activa + sucursal vinculada (`source_branch_id`). En la captura aparece "Stock 0" pero igual deja agregar y el subtotal suma. Hay que asegurar que el número que se ve sea exactamente lo disponible y bloquear acciones cuando es 0.

## Cambios a realizar (`src/routes/app.pos.tsx`)

### 1. Escaneo continuo sin drawer

- Eliminar el `Sheet` "Producto agregado" del flujo normal de escaneo.
- Reemplazarlo por un **toast no intrusivo** ("✓ Saphirus One Million agregado · Stock: 12") que aparece arriba a la derecha y desaparece solo en ~1.5s.
- El input de escaneo mantiene foco automáticamente (ya lo hace), así el operador puede escanear el siguiente código de inmediato.
- Mantener el panel de detalle disponible solo bajo demanda: clic en la fila del carrito abre el detalle (mismo `Sheet` reutilizado), pero no se abre solo.

### 2. Bloqueo de venta sin stock

En `lookupAndAdd`, después de calcular `totalStock`:

- Si `totalStock <= 0` → **toast.error** (`"Sin stock: <producto>. No se puede agregar."`) y **no agregar al carrito**.
- Si la cantidad acumulada en carrito superara el stock disponible al sumar 1 → toast.warning (`"Stock máximo alcanzado para <producto> (X disp.)"`) y no incrementar.

En `updateQty(+1)` y `setQty(n)`:

- Validar contra el stock disponible cacheado por línea; si excede, mostrar warning y limitar a `stock`.

Para esto, guardar `stock` ya calculado por producto dentro del `CartItem` (ya se hace) y refrescarlo al re-escanear el mismo SKU.

### 3. Coincidencia de stock mostrado

- Mostrar siempre el **stock total real** = sucursal activa + (si existe) sucursal vinculada, que es el stock que el server efectivamente usa al vender (`process-sale.functions.ts` ya hace esa misma suma).
- Agregar un badge pequeño en cada línea del carrito: `"Stock: N"` en color de advertencia si `qty == stock`, en rojo si `qty > stock` (no debería pasar tras el bloqueo).
- Si el producto está en cero, ni siquiera aparece en el carrito — el toast lo informa.

### 4. Pequeñas mejoras UX

- Sonido sutil opcional: ya existe el patrón de `toast.success`, no agregar audio (no pediste).
- El botón "Cobrar (F8)" se deshabilita si alguna línea tiene `qty > stock` (defensa adicional).
- Mantener atajos `F8` y `Esc`.

## Archivos a modificar

- `src/routes/app.pos.tsx` — único cambio. No requiere migración DB ni cambios en server (el server ya rechaza por stock insuficiente; solo mejora la UX cliente).

## Fuera de alcance

- Reservas/holds de stock (no se bloquea por concurrencia entre cajeros).
- Reabastecimiento automático.
