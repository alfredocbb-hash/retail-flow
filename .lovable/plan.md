
# SaaS Multi-tenant para Supermercados y Distribuidoras

Plataforma completa con aislamiento total por empresa, panel de superadmin, POS de alto rendimiento e inventario.

## 1. Base de datos (Lovable Cloud / Supabase)

**Tablas principales** (todas con `company_id` excepto `companies` y `user_roles`):
- `companies` — `id, name, logo_url, subscription_status` (enum: active/inactive/trial), `plan_type, created_at`
- `app_role` enum: `super_admin, owner, cashier`
- `user_roles` — `user_id, company_id, role` (separada del perfil para evitar privilege escalation)
- `profiles` — datos básicos del usuario
- `products` — `sku, barcode, name, cost_price, sale_price, stock, min_stock, category`
- `customers` — clientes finales del supermercado
- `sales` — `total, payment_method` (cash/debit), `cashier_id, customer_id, created_at`
- `sale_items` — `sale_id, product_id, qty, unit_cost, unit_price, profit` (calculado)

**Lógica server-side (triggers / functions):**
- `has_role(user_id, role, company_id)` — SECURITY DEFINER, base para RLS sin recursión
- `get_user_company()` — devuelve company_id del usuario actual
- Trigger en `sale_items`: calcula `profit = (unit_price - unit_cost) * qty`
- Trigger en `sales` confirmadas: descuenta `stock` en `products`
- Trigger en `auth.users`: crea `profile` automáticamente

**RLS estricta (clave del sistema):**
- Cada tabla con `company_id` filtra por `company_id = get_user_company()`
- `super_admin` puede ver/editar `companies` y `user_roles`
- Owner gestiona su empresa, Cajero solo POS + lectura de stock
- Bloqueo a nivel RLS si `subscription_status != 'active'` para operaciones de escritura

## 2. Autenticación y bootstrap

- Email + password (sin confirmación para acelerar pruebas; configurable)
- **Pantalla de bootstrap `/bootstrap`**: si no existe ningún `super_admin` en `user_roles`, permite registrarse y asigna ese rol. Después de creado, la ruta queda inaccesible.
- Login normal redirige según rol: super_admin → `/super-admin`, owner/cashier → dashboard de su empresa

## 3. Panel Super Admin (`/super-admin`)

- Lista de todas las empresas con buscador y filtros por estado/plan
- Tarjetas con logo, nombre, plan, estado y métricas básicas (usuarios, ventas mes)
- **Crear empresa manualmente**: nombre, logo, plan, asignar Owner (crea usuario + envía credenciales)
- **Switch de suscripción** (active/inactive/trial) por empresa, con confirmación
- Cambio de plan (basic/pro/enterprise — placeholder para futuro billing)
- Logs simples de cambios de estado

## 4. Middleware de suscripción

- Layout protegido `_app` verifica suscripción al cargar
- Si `inactive`: pantalla profesional **"Servicio Suspendido — Contacte al Administrador"** con logo de la empresa, email de contacto y botón cerrar sesión
- Si `trial`: banner discreto con días restantes
- Super admin nunca queda bloqueado

## 5. Dashboard del cliente (Owner)

- KPIs: Ventas del día, Ticket promedio, Productos en stock crítico, Margen del día
- Gráfico de ventas últimos 30 días (Recharts — line chart)
- Top 5 productos más vendidos (bar chart)
- Distribución por método de pago (pie chart)
- Lista de productos con stock crítico (acceso rápido a reposición)

## 6. Punto de Venta (POS) — `/pos`

Optimizado para teclado y lector de códigos de barras:
- **Input siempre enfocado** que recibe escaneos (auto-add por barcode)
- Lista de items con qty editable, atajos: `F2` cantidad, `F4` cliente, `F8` cobrar, `Esc` cancelar
- **Drawer lateral derecho** al agregar producto: imagen, stock actual, precio, controles +/-
- Total grande, IVA visible, descuento opcional
- Selector de pago (Efectivo / Débito) con cálculo de vuelto
- Ticket imprimible al confirmar (vista previa + print)
- Modo pantalla completa para cajeros

## 7. Gestión de Inventario y Productos

- Tabla de productos con búsqueda, filtros, paginación
- Crear/editar producto: SKU, código de barras (con generador), precios, stock inicial, categoría, imagen
- Indicador visual de stock crítico
- Movimientos de stock (entrada por compra, ajuste manual)
- Importación CSV de productos (carga masiva inicial)

## 8. Clientes

- ABM básico de clientes (nombre, doc, teléfono, email)
- Historial de compras por cliente

## 9. Exportación

- Botón "Exportar a Excel/CSV" en:
  - Listado de inventario
  - Reporte de ventas (con filtro de fechas)
  - Reporte de productos más vendidos
- Generado client-side con SheetJS (xlsx) — descarga inmediata

## 10. Diseño visual (Estética tecnológica & profesional)

- **Dark mode** por defecto, fondo `#0A0E1A` (azul muy oscuro)
- **Acento principal**: cyan neón `#00D9FF` con glow sutil
- **Acento secundario**: verde neón `#00FF94` para éxito/positivos
- Tipografía: **Inter** (UI) + **JetBrains Mono** (números, SKUs, totales POS)
- **Glassmorphism** en cards: `backdrop-blur`, borde sutil con gradiente, fondo semi-transparente
- Bordes suaves, sombras con tinte cyan
- Iconografía: Lucide React
- Animaciones discretas (Framer Motion) en transiciones de drawer/dialogs
- Sidebar colapsable con iconos siempre visibles
- Layout responsive (POS prioriza desktop/tablet horizontal; admin responsive)

## Estructura de rutas

```
/                          → Landing pública (login/registro)
/bootstrap                 → Crear primer super_admin (one-time)
/login, /register
/super-admin               → Panel global (solo super_admin)
/super-admin/companies/:id → Detalle empresa
/_app/dashboard            → Dashboard owner
/_app/pos                  → Punto de venta
/_app/products             → Inventario
/_app/sales                → Historial de ventas + reportes
/_app/customers            → Clientes
/_app/settings             → Empresa, usuarios, cajeros
/suspended                 → Pantalla de servicio suspendido
```

## Roadmap de implementación

1. **Fundación**: Lovable Cloud, schema completo, RLS, triggers, roles, bootstrap
2. **Auth + layouts**: login, registro, middleware de suscripción, sidebar con tema dark/glassmorphism
3. **Super Admin**: lista empresas, crear, switch de estado
4. **Dashboard Owner** con Recharts
5. **Productos + Inventario** con import CSV
6. **POS** con drawer, atajos de teclado y triggers de stock
7. **Clientes + Ventas + Exportación Excel**
8. **Pulido**: pantalla suspendido, ticket imprimible, animaciones

