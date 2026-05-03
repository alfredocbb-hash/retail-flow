# Workaround: revelar SUPABASE_SERVICE_ROLE_KEY una sola vez

## Objetivo

Como el panel de Secrets de Lovable no muestra los valores de los secrets gestionados por la plataforma (`SUPABASE_*`), y no podés acceder al dashboard de Supabase, vamos a crear una **server function temporal** que:

1. Sólo se ejecuta si el caller está autenticado como **super admin**.
2. Devuelve `process.env.SUPABASE_SERVICE_ROLE_KEY` una vez para que la copies a tu `.env` local.
3. Se elimina del repo inmediatamente después de usarla.

## Riesgos (leer antes)

- La service role key bypasea RLS — quien la obtenga tiene control total del backend.
- El endpoint estará en producción mientras exista en el código → ventana de exposición.
- **Mitigaciones**: gate por `is_super_admin`, log de auditoría, y borrado en el commit siguiente.

## Plan de implementación

### 1. Nueva server function

`src/server/reveal-service-key.functions.ts`

- `createServerFn({ method: "POST" })`
- `.middleware([requireSupabaseAuth])` para tener `userId` validado.
- Verificar `is_super_admin(userId)` vía RPC (mismo patrón que `setUserTemporaryPassword`).
- Si pasa, devolver `{ key: process.env.SUPABASE_SERVICE_ROLE_KEY, url: process.env.SUPABASE_URL }`.
- `console.warn` con `userId` y timestamp para dejar rastro en logs.

### 2. Botón temporal en la UI

En `src/routes/super-admin.users.tsx` (sólo visible si `isSuperAdmin`):

- Un botón "Revelar service role (temporal)" en el header.
- Al hacer click → llama la server function → muestra el valor en un `<Dialog>` con botón **Copiar**.
- Aviso visible: "Borrá este botón después de copiar la clave".

### 3. Después de copiar (vos)

1. Pegás el valor en `.env` local:
   ```
   SUPABASE_SERVICE_ROLE_KEY=<valor>
   ```
2. Me decís "listo, borralo" → en el siguiente turno elimino:
   - `src/server/reveal-service-key.functions.ts`
   - El botón y handler en `super-admin.users.tsx`

### 4. Rotación opcional (recomendado)

Si querés cero exposición residual, después de copiar la clave podés rotarla en Supabase Dashboard cuando consigas acceso. Mientras tanto, el repo queda limpio.

## Archivos a tocar

- **Crear**: `src/server/reveal-service-key.functions.ts`
- **Editar**: `src/routes/super-admin.users.tsx` (agregar botón + dialog + handler)

## Confirmaciones que necesito antes de ejecutar

- ¿Estás logueado como super admin en el preview? (necesario para que el gate te deje pasar).
- ¿Confirmás que entendés el riesgo y te comprometés a pedir el borrado inmediato después de copiar?
