import { createServerFn } from "@tanstack/react-start";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";

/**
 * TEMPORAL — eliminar después de copiar la clave a .env local.
 * Devuelve SUPABASE_SERVICE_ROLE_KEY al super admin autenticado.
 */
export const revealServiceKey = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    const { supabase, userId } = context;

    const { data: isSuper, error } = await supabase.rpc("is_super_admin", {
      _user_id: userId,
    });
    if (error) throw new Error("No se pudo verificar el rol.");
    if (!isSuper) throw new Error("Solo super admin.");

    console.warn(
      `[reveal-service-key] Acceso por user=${userId} at=${new Date().toISOString()}`
    );

    const key = process.env.SUPABASE_SERVICE_ROLE_KEY;
    const url = process.env.SUPABASE_URL;
    if (!key || !url) {
      throw new Error("Secrets del servidor no disponibles en este entorno.");
    }
    return { key, url };
  });
