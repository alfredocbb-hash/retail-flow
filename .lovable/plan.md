
# Módulo: Portal de Clientes (Pedidos B2B + Entregas)

Módulo independiente y opcional. Cada empresa lo habilita desde su suscripción/plan. Sus clientes (los del comercio) acceden con su propio login a un portal donde ven el catálogo, arman un pedido como carrito, lo envían, y siguen el estado de la entrega.

## 1. Habilitación por empresa (feature flag)

- Nueva columna `companies.module_customer_portal` (boolean, default false).
- Nueva columna `companies.customer_portal_slug` (text, único): URL pública `/{slug}` para que el cliente final entre.
- El **super_admin** activa/desactiva el módulo desde *Empresas*. El **owner** ve el estado en *Suscripción* y, si está activo, configura el slug, logo, mensaje de bienvenida y pedido mínimo.

## 2. Identidad del cliente final

Reutilizamos `customers` (ya existe) y le agregamos credenciales:

- `customers.user_id` (uuid, nullable) → vincula a `auth.users` cuando se registra.
- `customers.portal_enabled` (boolean) → el comercio decide a qué clientes habilita.
- `customers.price_list_id` (nullable) → para futuras listas de precios; en v1 usa `discount_default` y reglas existentes de `discount_rules`.

Flujo de alta:
- El owner/admin invita al cliente desde *Clientes → Habilitar portal* (genera link de invitación con email).
- El cliente se registra en `/{slug}/login`, queda enlazado por `user_id`.
- Nuevo rol `customer` (app_role) con acceso solo a sus pedidos/perfil.

## 3. Modelo de pedidos (separado de `sales`)

Los pedidos NO son ventas: las ventas se generan recién cuando el comercio los confirma/entrega. Tablas nuevas:

**`orders`** — cabecera del pedido
- `company_id`, `customer_id`, `branch_id` (sucursal que prepara), `delivery_branch_id` (opcional)
- `status`: `pending | confirmed | preparing | ready | in_transit | delivered | cancelled`
- `payment_status`: `unpaid | paid | partial`
- `delivery_method`: `pickup | delivery`
- `delivery_address`, `delivery_notes`, `requested_date`
- `subtotal`, `discount`, `total`, `notes`
- `sale_id` (nullable) → enlazado cuando se factura

**`order_items`**
- `order_id`, `product_id`, `product_name`, `qty`, `unit_price`, `discount`, `subtotal`

**`order_events`** — bitácora de seguimiento
- `order_id`, `status`, `note`, `created_by`, `created_at`, `location` (opcional)

**`deliveries`** — opcional para asignar repartidor
- `order_id`, `driver_id` (user_role 'driver'), `assigned_at`, `picked_up_at`, `delivered_at`, `signature_url`, `proof_photo_url`

Nuevo rol `driver` para repartidores del comercio.

## 4. RLS

- `orders` / `order_items` / `order_events`:
  - **Cliente**: solo donde `customer_id` coincide con su `customers.user_id = auth.uid()`.
  - **Miembros de la empresa** (`get_user_company`): ven y gestionan los de su company.
  - **Driver**: solo los pedidos donde tiene asignación en `deliveries`.
- Insert de pedidos por el cliente: validar `portal_enabled = true` y `module_customer_portal = true` en company.
- Función `customer_owns_order(_order_id)` SECURITY DEFINER para evitar recursión.

## 5. Rutas y UI

### Portal del cliente (público, sin sidebar admin)
```
/portal/$slug                 → landing (login/registro)
/portal/$slug/login
/portal/$slug/register
/portal/$slug/catalog         → grilla de productos con búsqueda/categoría
/portal/$slug/cart            → carrito + descuentos aplicados (usa `computeDiscounts`)
/portal/$slug/checkout        → método entrega, dirección, confirmar
/portal/$slug/orders          → lista de mis pedidos
/portal/$slug/orders/$id      → detalle + timeline de seguimiento
/portal/$slug/profile
```
Layout propio con branding de la empresa (logo, color primario opcional).

### Backoffice (dentro de `/app`)
```
/app/orders                   → bandeja de pedidos (filtros por estado/sucursal)
/app/orders/$id               → detalle: cambiar estado, asignar repartidor, imprimir remito, convertir a venta
/app/deliveries               → tablero de entregas del día
/app/customers (existente)    → agregar acción "Habilitar portal" + invitación
/app/admin/portal             → settings del portal (slug, logo, pedido mínimo, métodos de entrega)
```

### App del repartidor (mobile-friendly)
```
/driver                       → mis entregas asignadas
/driver/$id                   → marcar recogido, en camino, entregado (firma/foto)
```

## 6. Flujo completo

```text
Cliente:                Comercio:                       Repartidor:
catálogo → carrito  →   pedido pending
checkout            →   confirmar (preparing)
                        listo (ready)
                        asignar → in_transit       →   recoger → en camino
                                                       → entregar (foto/firma)
ve estado en vivo   ←   delivered                  ←   confirma entrega
                        convertir a venta (genera sale + descuenta stock)
```

Conversión a venta: reusar `processSale` (server function existente) para validar stock y descontar lotes; el pedido queda con `sale_id`.

## 7. Notificaciones (v1 mínima)

- Email al cliente en cada cambio de estado (usa Lovable AI o template simple).
- Toast/refresh realtime con Supabase Realtime en `orders` y `order_events` para backoffice y cliente.

## 8. Integración con stock y descuentos

- En el carrito muestra stock disponible por sucursal de despacho.
- Aplica `discount_rules` y `customer.discount_default` con `computeDiscounts` ya existente.
- Reserva opcional de stock al confirmar (configurable; v1: NO reserva, valida recién al convertir a venta).

## 9. Plan de entrega (fases)

1. **Fase 1 — Datos + flag**: migración (tablas, columnas, rol, RLS), toggle por super_admin, slug por empresa.
2. **Fase 2 — Portal cliente**: registro/login, catálogo, carrito, checkout, mis pedidos.
3. **Fase 3 — Backoffice**: bandeja, detalle, cambios de estado, conversión a venta.
4. **Fase 4 — Entregas**: rol driver, asignación, app mobile del repartidor, prueba de entrega.
5. **Fase 5 — Notificaciones + Realtime**.

## Detalles técnicos

- Server functions: `placeOrder`, `updateOrderStatus`, `assignDriver`, `convertOrderToSale`, `inviteCustomer` en `src/server/orders.functions.ts` y `src/server/portal.functions.ts`.
- Validación con Zod, middleware `requireSupabaseAuth`.
- Rutas portal sin layout `/app`: nuevo `src/routes/portal.$slug.tsx` con `<Outlet />` y carga de empresa por slug en loader.
- Sidebar `/app` muestra "Pedidos" y "Entregas" solo si `company.module_customer_portal = true`.
- Permisos por módulo: agregar entradas en `role_permissions` para `orders`, `deliveries`, `portal_admin`.

## Fuera de alcance v1

- Pagos online (se puede sumar Stripe/Mercado Pago en una fase posterior).
- Listas de precios por cliente (queda el hook `price_list_id` para más adelante).
- Tracking GPS en vivo (sólo timeline de estados).
