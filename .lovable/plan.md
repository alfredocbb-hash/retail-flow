## Objetivo

- Super admin define el **límite de usuarios** de cada empresa (campo libre).
- El **dueño** puede crear usuarios dentro de su empresa, asignarles rol y entregar una **clave manual**.
- Roles disponibles dentro de una empresa: `owner`, `admin`, `supervisor`, `cashier`, `stocker` (repositor).

---

## 1. Base de datos (migraciones)

**Enum `app_role`**: agregar valores `'admin'`, `'supervisor'`, `'stocker'` (mantener los actuales).

**Tabla `companies`**: agregar columna `user_limit integer NOT NULL DEFAULT 3`.

**Tabla `role_permissions`**: insertar filas por defecto para los nuevos roles (`admin` = todo habilitado salvo `admin_subs`; `supervisor` = lectura/inventario sin admin; `stocker` = solo módulos de inventario y POS deshabilitado).

**Función nueva `company_user_count(_company_id uuid)`** (SECURITY DEFINER) que devuelve el `count(distinct user_id)` de `user_roles` de esa empresa.

**Función nueva `owner_create_company_user(_email text, _password text, _full_name text, _role app_role)`** — NO, esto se hace en server function (admin API) porque crear usuario en `auth.users` requiere service role. La validación de cupo y rol va en el server function.

**RLS en `user_roles`**: agregar policy `INSERT/DELETE` para owners de su empresa, restringida a roles distintos de `super_admin` y `owner` (los owners no pueden crear otros owners ni super admins, eso queda en super admin).

```sql
CREATE POLICY "owner manages company team" ON public.user_roles
FOR ALL TO authenticated
USING (
  company_id IS NOT NULL
  AND user_has_company_role(auth.uid(), company_id, 'owner')
  AND role <> 'super_admin' AND role <> 'owner'
)
WITH CHECK (
  company_id IS NOT NULL
  AND user_has_company_role(auth.uid(), company_id, 'owner')
  AND role <> 'super_admin' AND role <> 'owner'
);
```

---

## 2. Server function: `ownerCreateCompanyUser`

Archivo nuevo `src/server/owner-create-user.functions.ts`. Protegido con `requireSupabaseAuth`. Pasos:

1. Validar input con Zod: `email`, `password (min 8)`, `fullName`, `role ∈ {admin, supervisor, cashier, stocker}`.
2. Resolver `company_id` del caller con `get_user_company`. Verificar que es `owner` de esa empresa.
3. Verificar cupo: leer `companies.user_limit` y `company_user_count(company_id)`. Si está al tope → error “Alcanzaste el límite de N usuarios. Pedile al administrador que lo amplíe”.
4. Buscar si el email ya existe (`find_user_id_by_email` ampliado o `auth.admin.listUsers`); si no, crear con `supabaseAdmin.auth.admin.createUser({ email_confirm: true, password, user_metadata: { full_name }})`.
5. Insertar fila en `user_roles` con `company_id`, `role`. Idempotente (catch de unique).
6. Devolver `{ userId, generated: false }`.

> Nota: `find_user_id_by_email` actualmente sólo deja a super_admin. Hay que crear `find_user_id_by_email_for_owner` o relajar la verificación dentro del server function (ya valida ownership).

---

## 3. UI

### Super Admin → Empresas (`super-admin.companies.tsx`)
- Agregar campo **“Límite de usuarios”** en el diálogo de crear y editar empresa.
- Mostrar en la tarjeta el contador `usuarios/limit` (consultar `get_company_users` o nueva RPC liviana).

### Dueño → Equipo (`app/admin/team`)
Reemplazar el panel actual (solo lectura) por una pantalla de gestión:

- Header con contador `X / N usuarios`.
- Botón **“Nuevo usuario”** → diálogo con: nombre, email, rol (select: Administración, Supervisor, Cajero, Repositor), clave (input + botón generar + mostrar/ocultar + copiar). Al guardar, llama a `ownerCreateCompanyUser` y muestra la clave en pantalla con aviso “Compartila por canal seguro”.
- Listado de miembros con acciones: cambiar rol (select inline limitado a los 4 roles no-owner), aplicar nueva clave (reusa el server function de set-temp-password pero con guard de owner — se necesita variante `ownerSetUserPassword` que valide que el target pertenece a su empresa y no es super_admin/owner), quitar acceso (`delete user_roles` por la nueva policy).
- Disable “Nuevo usuario” cuando se alcanzó el límite.

### Permisos (`super-admin.permissions.tsx`)
Agregar columnas para los 3 nuevos roles (`admin`, `supervisor`, `stocker`). Mantener owner/cashier.

### Sidebar / nav
`AppSidebar` ya filtra por `can(module)`. Verificar que los nuevos roles obtengan `permissions` correctos en `loadUserData` (ya lo hacen, sólo dependen de `role_permissions`).

---

## 4. Detalles técnicos extra

- Actualizar `src/lib/auth-context.tsx` `AppRole` type a `"super_admin" | "owner" | "admin" | "supervisor" | "cashier" | "stocker"`.
- Etiquetas en español centralizadas en un helper `roleLabel()`.
- `MODULES` en permissions: agregar tag por defecto para cada nuevo rol al insertar fila si no existe.
- No tocar lógica de bootstrap de super_admin.

---

## 5. Fuera de alcance

- Email de invitación / reset link (el usuario eligió clave manual).
- Auditoría de cambios de rol (puede agregarse más adelante).
