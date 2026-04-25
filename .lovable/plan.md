Reorganizo la navegación de los dos roles administrativos: **Super Admin** (gestión global del SaaS) y **Owner** (administración de su empresa). Cada uno con su propio sidebar y rutas dedicadas.

## 1. Super Admin — panel global con sidebar

Hoy `/super-admin` es una sola página con todo encimado. Lo convierto en un layout con sidebar y 4 secciones:

```text
/super-admin                  → redirige a /super-admin/dashboard
/super-admin/dashboard        → Métricas globales (NUEVO)
/super-admin/companies        → Empresas (lo actual, refactorizado)
/super-admin/users            → Usuarios globales (NUEVO)
/super-admin/logs             → Historial de cambios de suscripción (NUEVO)
```

**Sidebar Super Admin** (componente nuevo `SuperAdminSidebar.tsx`):
- Dashboard · Empresas · Usuarios · Logs · Cerrar sesión
- Header con badge "Super Admin" y email

**Dashboard global** (`/super-admin/dashboard`):
- Tarjetas: Total empresas, Activas, Trial, Suspendidas
- Ventas del mes (suma de `sales.total` agrupado, todas las empresas)
- Top 5 empresas por facturación del mes
- Empresas creadas en los últimos 30 días

**Usuarios globales** (`/super-admin/users`):
- Tabla con todos los `user_roles` + perfil + email + nombre de empresa
- Filtros por rol (super_admin / owner / cashier) y búsqueda por email
- Acciones: cambiar rol, remover acceso

**Logs** (`/super-admin/logs`):
- Tabla de `subscription_logs` con empresa, quién cambió, old → new, fecha
- Filtro por empresa y rango de fechas

## 2. Owner — sidebar agrupado + sección Administración

Hoy el sidebar de `/app` es una lista plana de 6 items. Lo reorganizo en grupos colapsables y agrego una nueva sección **Administración** con lo fiscal y de equipo:

```text
OPERACIÓN
  · Punto de Venta       /app/pos
  · Ventas               /app/sales

CATÁLOGO
  · Productos            /app/products
  · Clientes             /app/customers

ANÁLISIS
  · Dashboard            /app/dashboard

ADMINISTRACIÓN  (NUEVO grupo)
  · Mi empresa           /app/admin/company        (datos fiscales: razón social, CUIT, IVA, dirección, punto de venta)
  · Equipo               /app/admin/team           (usuarios de la empresa: ver owners y cajeros, sin alta — esa la hace el Super Admin)
  · Suscripción          /app/admin/subscription   (plan actual, estado, trial_ends_at, historial de logs propios)
  · Configuración        /app/settings             (lo que ya existe)
```

**Sidebar nuevo** con:
- Grupos colapsables (usando estado local `useState` por grupo)
- El grupo del item activo arranca abierto
- El cajero solo ve OPERACIÓN (POS) y CATÁLOGO (Clientes), sin Administración ni Análisis
- Mismo header de empresa y footer con email + cerrar sesión

**Mobile nav**: agrego un botón "Más" que abre un sheet con las secciones secundarias (Productos, Ventas, Administración) para el owner. El cajero conserva el bottom-nav simple actual.

## 3. Rutas y archivos nuevos

Frontend:
- `src/routes/super-admin.tsx` → se convierte en layout (con `<Outlet/>` y `SuperAdminSidebar`)
- `src/routes/super-admin.dashboard.tsx` (nuevo)
- `src/routes/super-admin.companies.tsx` (mueve la lista actual de empresas)
- `src/routes/super-admin.users.tsx` (nuevo)
- `src/routes/super-admin.logs.tsx` (nuevo)
- `src/components/SuperAdminSidebar.tsx` (nuevo)
- `src/routes/app.admin.company.tsx` (nuevo — datos fiscales editables)
- `src/routes/app.admin.team.tsx` (nuevo — listado de usuarios de la empresa, solo lectura)
- `src/routes/app.admin.subscription.tsx` (nuevo — plan, estado, trial, logs propios)
- `src/components/AppSidebar.tsx` (refactor a grupos)
- `src/components/MobileNav.tsx` (agregar botón "Más" con sheet)

Backend (migración SQL):
- Función `get_global_metrics()` (security definer, restringida a super_admin) que devuelve totales agregados sin exponer datos sensibles
- Función `get_company_users(_company_id)` (security definer) — para el owner: lista users + emails de su propia empresa, sin necesidad de exponer `auth.users` directamente

## 4. Detalles técnicos

- Permisos en cada ruta nueva con `useEffect` + `navigate({to:"/"})` si el rol no corresponde (mismo patrón que `super-admin.tsx` actual)
- Las rutas `/app/admin/*` requieren `isOwner`; rebote del cajero
- Uso de `Collapsible` de shadcn para los grupos del sidebar
- Sin cambios al esquema de tablas; solo dos funciones SQL nuevas
- RLS existentes ya cubren los casos (subscription_logs tiene policy "owner views own logs", user_roles tiene "users view own roles" + "super_admin manages roles")

## Entregable

Dos menús completos y funcionales, con todas sus pantallas conectadas a la base. El Super Admin gana visión global del SaaS; el Owner gana un lugar claro para gestionar lo administrativo de su empresa sin mezclarlo con la operación diaria.