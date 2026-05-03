import { createServerFn } from "@tanstack/react-start";
import { createClient } from "@supabase/supabase-js";
import { z } from "zod";
import type { Database } from "@/integrations/supabase/types";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";

const InputSchema = z.object({
  userId: z.string().uuid(),
  password: z.string().min(8).max(128),
});

/**
 * Permite que un super admin asigne una clave temporal a cualquier usuario.
 * Verifica el rol del caller con la sesión autenticada y luego usa el
 * cliente admin (service role) para actualizar la contraseña.
 */
export const setUserTemporaryPassword = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: unknown) => InputSchema.parse(input))
  .handler(async ({ data, context }) => {
    const { supabase, userId: callerId } = context;

    // Verificar que el caller es super admin (RLS-respecting check).
    const { data: isSuper, error: roleError } = await supabase.rpc("is_super_admin", {
      _user_id: callerId,
    });
    if (roleError) {
      throw new Error("No se pudo verificar el rol del usuario.");
    }
    if (!isSuper) {
      throw new Error("Solo super admins pueden aplicar claves temporales.");
    }

    const adminUrl = process.env.SUPABASE_URL || process.env.VITE_SUPABASE_URL;
    const serviceRoleKey = process.env.SUPABASE_SERVICE_ROLE_KEY;
    if (!adminUrl?.trim() || !serviceRoleKey?.trim()) {
      throw new Error(
        "Para cambiar claves desde el panel hace falta la clave «service_role» de Supabase en el entorno del servidor. " +
          "Agregá en la raíz del proyecto un archivo .env (o .dev.vars si corrés con Cloudflare/Wrangler) con: SUPABASE_SERVICE_ROLE_KEY=… " +
          "y SUPABASE_URL (o repetí la misma URL que en VITE_SUPABASE_URL). " +
          "La service_role está en Supabase → Project Settings → API (no uses el prefijo VITE_). Reiniciá el servidor después de guardar.",
      );
    }

    const admin = createClient<Database>(adminUrl.trim(), serviceRoleKey.trim(), {
      auth: { persistSession: false, autoRefreshToken: false },
    });
    const { error } = await admin.auth.admin.updateUserById(data.userId, {
      password: data.password,
    });
    if (error) {
      throw new Error(error.message);
    }

    return { ok: true as const };
  });
