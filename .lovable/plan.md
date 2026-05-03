# Eliminar workaround temporal `revealServiceKey`

Ya copiaste la `SUPABASE_SERVICE_ROLE_KEY` a tu `.env` local, así que cierro la ventana de exposición eliminando el endpoint y el botón.

## Cambios

1. **Borrar** `src/server/reveal-service-key.functions.ts` (server function que devolvía el secret).
2. **Editar** `src/routes/super-admin.users.tsx`:
   - Quitar import de `revealServiceKey` y de `useServerFn`/`Dialog`/`ShieldAlert` si quedan sin uso tras la limpieza.
   - Quitar el botón "Revelar service role (temporal)" del header.
   - Quitar el `<Dialog>` que mostraba la URL/key y los handlers + estado asociados (`open`, `loading`, `revealed`, `onReveal`, copy-to-clipboard de la service key).
   - Conservar intacto el resto de la pantalla (listado de usuarios, modal de "Aplicar clave temporal", etc.).

## Verificación post-cambio

- Confirmar con `rg` que no quedan referencias a `revealServiceKey` ni a `reveal-service-key` en el repo.
- La ruta `/super-admin/users` sigue compilando y mostrando la tabla de usuarios.

## Recomendación adicional

Cuando consigas acceso al dashboard de Supabase, **rotá la service role key** (Settings → API → Reset service_role). Lovable Cloud va a reinyectar la nueva automáticamente en el server runtime; vos tenés que actualizarla en tu `.env` local. Esto elimina cualquier riesgo residual del commit `2b5d52c` que contiene el código del revelado en el historial git.
