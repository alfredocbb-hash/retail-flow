# Permisos por rol gestionados por super-admin

Hoy los permisos están **hardcodeados** en `AppSidebar` y `MobileNav` con `roles: ["owner", "cashier"]` por item. El super-admin no puede cambiarlos. Vamos a moverlos a base de datos, con una matriz por módulo editable desde el panel super-admin.

## Modelo

Definimos **módulos** (no rutas individuales) para que la UI de configuración sea simple. Cada item del sidebar pertenece a un módulo.

Módulos iniciales:

```text
pos              — Punto de venta
sales            — Historial de ventas
products         — Productos / catálogo
customers        — Clientes
inventory        — Tablero de inventario
inventory_recv   — Recepción de mercadería
inventory_trans  — Transferencias
inventory_adj    — Ajustes y mermas
inventory_count  — Conteo físico
dashboard        — Dashboard analítico
admin_company    — Mi empresa
admin_branches   — Sucursales
admin_team       — Equipo
admin_subs       — Suscripción
admin_settings   — Configuración
invoicing        — Emisión de comprobantes A/B/C
```

`super_admin` siempre puede todo (no se gestiona desde la matriz).

## Migración

Tabla **`role_permissions`** con valores por defecto:

```text
id           uuid pk
role         app_role  ('owner' | 'cashier')
module       text
enabled      boolean
updated_at   timestamptz
UNIQUE (role, module)
```

Seed inicial:
- `owner` → todos los módulos `enabled = true`.
- `cashier` → solo `pos`, `customers` `enabled = true`. Resto `false`.

RLS:
- `SELECT` para todos los `authenticated` (necesario para que el sidebar lea sus permisos).
- `ALL` solo si `is_super_admin(auth.uid())`.

Función `has_module_access(_role, _module)` que devuelve `enabled`. Default `true` si la fila no existe (fallback seguro para módulos nuevos hasta que se le configure).

## Backend

`src/server/permissions.functions.ts` con dos server functions:

- `listRolePermissions()` — devuelve la matriz completa (solo super-admin).
- `updateRolePermission({ role, module, enabled })` — upsert, registra `updated_at`. Solo super-admin.

## Frontend

### 1. Hook + contexto de permisos

`src/lib/permissions.ts`:
- Carga `role_permissions` una vez al loguearse (junto con roles).
- Expone `can(module: string): boolean` en `useAuth()`.
- `super_admin` siempre devuelve `true`.

### 2. Refactor sidebar/nav

`AppSidebar.tsx` y `MobileNav.tsx`:
- Cambiar `roles: ["owner"]` por `module: "inventory_recv"` en cada item.
- Filtrar items con `can(item.module)` en lugar de chequear roles hardcodeados.

### 3. Guards de ruta

En `src/routes/app.tsx` (layout autenticado) agregar mapping `path → module` y, si la ruta actual no está permitida, redirigir a la primera permitida o mostrar "Sin acceso".

### 4. Pantalla nueva: `/super-admin/permissions`

Tabla con filas = módulos y columnas = roles (`owner`, `cashier`):

```text
                       owner   cashier
Punto de venta           ✓        ✓
Historial de ventas      ✓        □
Productos                ✓        □
…
```

Cada celda es un `Switch` que llama `updateRolePermission` al toggle, con feedback optimista y `toast`. Botones "Marcar todo / Desmarcar todo" por columna. Botón "Restaurar valores por defecto".

Agregar item al `SuperAdminSidebar`.

## Detalles técnicos

- **Carga de permisos en sesión**: extender `loadUserData` en `auth-context.tsx` para traer también la matriz; cachearla en estado.
- **Realtime opcional**: si querés que cambios del super-admin se reflejen sin re-login, suscribirse a `role_permissions` con Supabase Realtime e invalidar.
- **Granularidad**: módulos > rutas. Un módulo puede agrupar varias rutas (ej: `inventory` cubre `/app/inventory` y `/app/inventory/reports`). Si en el futuro hace falta más fino, agregamos sub-módulos sin migrar la matriz.
- **Acciones dentro de una página** (ej: "puede eliminar productos") quedan **fuera de scope** — esto es solo navegación / acceso a módulo. Si lo querés también, lo manejamos en una segunda fase agregando una columna `actions text[]` por permiso.

## Orden de entrega

1. Migración + seed + RPC `has_module_access`.
2. `permissions.functions.ts` + extender `auth-context` con `can()`.
3. Refactor `AppSidebar` y `MobileNav` a basado en módulos.
4. Pantalla `/super-admin/permissions` con la matriz.
5. Guard en `app.tsx` para rutas accedidas por URL directa.

¿Avanzo con todo esto, o querés ajustar el alcance (por ejemplo, agregar permisos de acción además de módulo, o dejar realtime para después)?
