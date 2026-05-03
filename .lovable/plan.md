## Edición de usuarios en Equipo y acceso para Administración

### 1. Base de datos (migration)
- Nueva policy en `user_roles`: `admin manages company team` con las mismas condiciones que la del owner pero usando `user_has_company_role(auth.uid(), company_id, 'admin')` y excluyendo roles `owner` / `super_admin`.
- Nuevas policies en `profiles` para que owner/admin de la empresa puedan ver y editar el `full_name` de sus miembros (join contra `user_roles.company_id`).
- Seed: asegurar `role_permissions` tenga `('admin', 'team', true)`.

### 2. Server functions (`src/server/owner-team.functions.ts`)
- Renombrar `assertOwnerCompany` → `assertManagerCompany`: aceptar caller con rol `owner` **o** `admin` en la empresa.
- Aplicarlo a `ownerCreateTeamUser`, `ownerUpdateTeamRole`, `ownerSetTeamPassword`.
- En `ownerUpdateTeamRole`, agregar campo opcional `fullName` (1–120 chars). Si viene, actualizar `profiles.full_name` con el cliente admin.
- Mantener protección: nadie puede tocar registros con rol `owner` ni `super_admin`.

### 3. Auth context (`src/lib/auth-context.tsx`)
- Agregar `isAdmin = roles.some(r => r.role === "admin")` y exponerlo.

### 4. UI (`src/routes/app.admin.team.tsx`)
- Cambiar guard: permitir entrar si `isOwner || isAdmin`.
- Quitar los `<Select>` inline de rol y sucursal.
- Mostrar la sucursal actual como chip de texto ("Sucursal: Centro" o "Todas").
- Agregar botón **Editar** (icono lápiz) que abre un nuevo `Dialog` con: Nombre, Rol, Sucursal. Botón Guardar llama a `ownerUpdateTeamRole` con `{ roleId, role, branchId, fullName }`.
- Mantener botones de **clave** y **quitar acceso** existentes.

### Fuera de alcance
- Auditoría de cambios.
- Invitaciones por email.
