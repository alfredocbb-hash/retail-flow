## Contexto y diagnóstico

Audité el repo y los logs. Conclusiones:

**1. Sobre los secretos (importante)**

- En este proyecto Lovable Cloud ya gestiona `SUPABASE_URL`, `SUPABASE_PUBLISHABLE_KEY`, `SUPABASE_SERVICE_ROLE_KEY`, `SUPABASE_DB_URL` y `LOVABLE_API_KEY` automáticamente (confirmado en la lista de secrets del proyecto).
- El `.env` del repo es **autogenerado** por la integración (la cabecera dice "Do not edit it directly"). No se versiona ni se edita a mano.
- En runtime, el server lee `process.env.SUPABASE_SERVICE_ROLE_KEY` correctamente vía `src/integrations/supabase/client.server.ts`.
- Conclusión: **no hay que copiar manualmente la service_role desde el dashboard de Supabase** para que ande Lovable. El paso "copiar service_role" solo aplicaría si alguien clona el repo y lo corre fuera de Lovable.

**2. Sobre /register**

- Funciona contra `supabase.auth.signUp` desde el cliente (publishable key). Los logs de auth muestran logins/recovery exitosos hoy mismo. **No requiere service_role**.
- Si está fallando, el síntoma típico es "Email link is invalid or has expired" (que aparece en los logs por un click viejo, ya resuelto después con un login OK). Si sigue fallando, hace falta el toast/error exacto.

**3. Sobre "Aplicar clave temporal"**

- **Esta funcionalidad no existe todavía** en el código. La página `/super-admin/users` (`src/routes/super-admin.users.tsx`) solo tiene buscar, filtrar y "quitar acceso" (trash icon). No hay botón ni server function para resetear contraseñas.
- Por eso "fallaba": no estaba implementada.

## Qué voy a hacer

### A) Documentación de entorno (cosmético, para clones externos)

1. **Crear `.env.example`** en la raíz con todas las variables (cliente + servidor) y comentarios claros:
   - `VITE_SUPABASE_URL`, `VITE_SUPABASE_PUBLISHABLE_KEY`, `VITE_SUPABASE_PROJECT_ID` (cliente)
   - `SUPABASE_URL`, `SUPABASE_PUBLISHABLE_KEY`, `SUPABASE_SERVICE_ROLE_KEY` (servidor)
   - Nota explícita: "En proyectos Lovable Cloud estos valores se inyectan automáticamente; este archivo es referencia para clones fuera de Lovable."

2. **Actualizar `.gitignore`**: agregar `.env`, `.env.*` y `!.env.example` (manteniendo el resto del archivo actual intacto).

### B) Implementar "Aplicar clave temporal" (la funcionalidad real)

Flujo: el super admin elige un usuario, escribe (o autogenera) una clave temporal, y se la aplica vía service role. El usuario afectado puede entrar con esa clave y cambiarla después.

1. **Server function** en `src/server/admin-users.functions.ts`:
   - `setUserTemporaryPassword({ userId, password })`
   - Valida con Zod (`userId` UUID, `password` mín. 8 chars)
   - Verifica que el caller sea super admin: usa `requireSupabaseAuth` y luego chequea `is_super_admin(userId)` con el cliente del usuario
   - Una vez verificado, usa `supabaseAdmin.auth.admin.updateUserById(userId, { password })` para aplicar la clave
   - Devuelve `{ ok: true }` o error claro

2. **UI en `/super-admin/users`** (`src/routes/super-admin.users.tsx`):
   - Agregar botón "Clave temporal" (icono `KeyRound`) en cada fila, al lado del trash
   - Abre un `Dialog` con: email del usuario (read-only), input de nueva clave, botón "Generar" (genera 12 chars random), checkbox "Mostrar"
   - Al confirmar llama la server function vía `useServerFn`
   - Toast con la clave aplicada y opción "Copiar al portapapeles"
   - Aviso: "Compartila por canal seguro. El usuario debería cambiarla en su próximo login."

3. **Hardening**:
   - El endpoint nunca acepta el `userId` del caller para auto-elevar (chequea super admin primero)
   - No loguea la contraseña
   - Rate limit implícito por la verificación de rol en cada call

## Archivos afectados

- `.env.example` (nuevo)
- `.gitignore` (editado: agregar entradas)
- `src/server/admin-users.functions.ts` (nuevo)
- `src/routes/super-admin.users.tsx` (editado: dialog + botón)

## Lo que NO voy a hacer (y por qué)

- **No toco** `.env` ni pido que copies la service_role desde Supabase: ya está como secreto runtime en Lovable Cloud.
- **No creo** edge functions: en TanStack Start usamos `createServerFn` (es el patrón correcto para este stack).
- **No modifico** `src/integrations/supabase/client.server.ts` ni `client.ts`: son autogenerados.

## Cómo lo probás cuando termine

1. Entrá como super admin a `/super-admin/users`
2. Click en el ícono de llave en cualquier fila → se abre el diálogo
3. Generá o escribí una clave → "Aplicar"
4. Copiá la clave, pasásela al usuario, y que entre con ella en `/login`
5. Para `/register`: probá crear una cuenta nueva; si falla, mandame el toast exacto.
