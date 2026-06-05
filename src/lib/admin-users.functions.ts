import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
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
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { supabase, userId: callerId } = context;

    // Verificar que el caller es super admin (RLS-respecting check).
    const { data: isSuper, error: roleError } = await supabase.rpc(
      "is_super_admin",
      { _user_id: callerId }
    );
    if (roleError) {
      throw new Error("No se pudo verificar el rol del usuario.");
    }
    if (!isSuper) {
      throw new Error("Solo super admins pueden aplicar claves temporales.");
    }

    // Aplicar la nueva contraseña con service role.
    const { error } = await supabaseAdmin.auth.admin.updateUserById(
      data.userId,
      { password: data.password }
    );
    if (error) {
      throw new Error(error.message);
    }

    return { ok: true as const };
  });