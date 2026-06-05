# Markup % y ganancia automática al cargar producto

## Cambios (solo UI en `src/routes/app.products.tsx`)

En el formulario de alta/edición de producto, agregar dos campos calculados junto a Costo y Precio venta:

1. **Markup %**: input editable. Al cambiar, recalcula automáticamente el `Precio venta` como `costo × (1 + markup/100)`.
2. **Ganancia**: dos cifras informativas (no editables) que se actualizan en vivo:
   - Ganancia unitaria: `precio_venta − costo`
   - Margen %: `(precio_venta − costo) / precio_venta × 100`

### Comportamiento

- Si el usuario edita **Costo** → recalcula `Precio venta` usando el markup actual.
- Si el usuario edita **Markup %** → recalcula `Precio venta`.
- Si el usuario edita **Precio venta** manualmente → recalcula el `Markup %` para que quede consistente (sin pisar el precio que escribió).
- Al abrir un producto existente, se infiere el markup desde costo y precio venta guardados.
- Si el costo es 0, el campo markup queda deshabilitado y muestra "—".

### Persistencia

- No se agrega columna nueva en la base. `markup` es un cálculo derivado de `cost_price` y `sale_price`; sólo se persisten esos dos como hoy.
- Si más adelante se quiere historizar markup por producto, se evalúa una migración aparte.

## Fuera de alcance

- No se toca la tabla de productos, el listado, ni la importación CSV.
- No se modifica el POS ni los descuentos.
