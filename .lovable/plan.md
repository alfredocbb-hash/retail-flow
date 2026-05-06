# Plan: Mejorar portal del cliente y carga de productos con foto

Objetivo: que el cliente vea un catálogo más completo y atractivo en el portal, y que el equipo de la empresa (owner / admin / repositor) pueda subir fotos de los productos desde el backoffice para que se muestren automáticamente en el portal.

---

## 1. Carga de imágenes de productos (backoffice)

Hoy `products.image_url` existe en la base pero **no hay UI para cargarla**. Se agrega:

- **Storage bucket público** `product-images` con RLS:
  - Lectura pública (para mostrar en portal sin auth).
  - Escritura solo a miembros de la empresa (carpeta `{company_id}/...`).
- **Formulario de producto** (`app.products.tsx`):
  - Campo "Foto del producto" con preview, drag&drop, botón de quitar.
  - Sube al bucket, guarda la URL pública en `products.image_url`.
  - Soporta reemplazo (borra el archivo viejo).
- **Listado de productos**: thumbnail en la primera columna.
- **Permiso**: cualquier rol que ya pueda crear/editar productos (owner, admin, repositor según `role_permissions`).

## 2. Catálogo del portal mejorado

Reescribe `portal.$slug.catalog.tsx` con:

- **Filtro por categoría** (chips horizontales scrollables) leyendo categorías distintas de los productos activos.
- **Orden**: nombre A-Z, precio asc/desc, novedades.
- **Búsqueda** ya existente, mejorada con debounce.
- **Stock disponible**: muestra "En stock" / "Sin stock" / "Pocas unidades" tomando `branch_stock` de la sucursal del portal (configurable por owner, default = primera sucursal activa).
- **Precio en vivo con descuentos**: al render, aplica `customer.discount_default` y reglas de `discount_rules` que apliquen al cliente logueado, mostrando precio tachado + precio final cuando hay descuento.
- **Paginación / scroll infinito** (página de 24 productos).
- **Vista detalle de producto** en `/portal/$slug/product/$id`:
  - Imagen grande, descripción, categoría, precio, stock, selector de cantidad y "Agregar al carrito".
  - Link desde cada card del grid.

## 3. Configuración del portal por owner

En `app.admin.portal.tsx` se agrega:

- **Sucursal del portal** (`portal_branch_id` en `companies`): qué stock se muestra y desde dónde se preparan los pedidos por defecto.
- **Banner / mensaje destacado** opcional (texto enriquecido corto) ya parcialmente cubierto por `portal_welcome`.
- **Productos destacados**: marca un boolean `featured` en productos para mostrarlos primero en el catálogo (sección "Destacados" arriba del grid).

## 4. Notas técnicas

- Migraciones nuevas:
  - `companies.portal_branch_id uuid` (nullable, FK lógica a `branches`).
  - `products.featured boolean default false`.
  - `products.description text` (si no existe se agrega para la vista detalle).
  - Bucket `product-images` + policies de storage.
- Rutas nuevas: `src/routes/portal.$slug.product.$id.tsx`.
- Lógica de descuentos: reusar `computeDiscounts` ya existente, llamarlo client-side con los items visibles.
- Stock en catálogo: una sola query a `branch_stock` por la sucursal del portal, mapa product_id → qty.
- Imagen: `supabase.storage.from('product-images').upload(...)` + `getPublicUrl`.

## 5. Fuera de alcance (v1)

- Galería múltiple de imágenes por producto (solo 1 por ahora).
- Variantes (talle/color).
- Optimización/resize automático en server (se sube tal cual; recomendar <1MB en UI).
- Recomendaciones / "productos relacionados".

## 6. Fases sugeridas

1. Migraciones + bucket + columnas nuevas.
2. Carga de foto en formulario de producto + thumbnail en listado.
3. Catálogo: filtros, orden, stock, descuentos en vivo, destacados.
4. Vista detalle de producto en el portal.
5. Configuración de sucursal del portal en admin.
