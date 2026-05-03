import { createServerFn } from "@tanstack/react-start";
import { createClient } from "@supabase/supabase-js";
import type { Database } from "@/integrations/supabase/types";

function supabaseEnv() {
  const url = process.env.SUPABASE_URL || process.env.VITE_SUPABASE_URL;
  const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY;
  const publishable =
    process.env.SUPABASE_PUBLISHABLE_KEY || process.env.VITE_SUPABASE_PUBLISHABLE_KEY;
  return { url, serviceKey, publishable };
}

export const superAdminCreateUserFn = createServerFn({ method: "POST" })
  .inputValidator((raw: unknown) => {
    const d = raw as { accessToken?: string; email?: string; password?: string; fullName?: string };
    if (!d?.accessToken || !d?.email?.trim() || !d?.password) {
      throw new Error("Completá email, nombre y contraseña");
    }
    if (d.password.length < 8) {
      throw new Error("La contraseña debe tener al menos 8 caracteres");
    }
    return {
      accessToken: d.accessToken,
      email: d.email.trim().toLowerCase(),
      password: d.password,
      fullName: (d.fullName ?? "").trim() || null,
    };
  })
  .handler(async ({ data }) => {
    const { url, serviceKey, publishable } = supabaseEnv();
    if (!url || !publishable) {
      throw new Error("Falta configuración del servidor (SUPABASE_URL y clave publicable).");
    }
    if (!serviceKey) {
      throw new Error(
        "Falta SUPABASE_SERVICE_ROLE_KEY en el entorno del servidor (no uses prefijo VITE_). Reiniciá el dev server después de agregarla.",
      );
    }

    const userClient = createClient<Database>(url, publishable, {
      global: { headers: { Authorization: `Bearer ${data.accessToken}` } },
      auth: { persistSession: false, autoRefreshToken: false },
    });

    const { data: userData, error: userErr } = await userClient.auth.getUser();
    if (userErr || !userData.user) {
      throw new Error("Sesión inválida o expirada");
    }

    const { data: isAdmin, error: roleErr } = await userClient.rpc("is_super_admin", {
      _user_id: userData.user.id,
    });
    if (roleErr) throw new Error(roleErr.message);
    if (!isAdmin) {
      throw new Error("No autorizado");
    }

    const admin = createClient<Database>(url, serviceKey, {
      auth: { persistSession: false, autoRefreshToken: false },
    });

    const { error: createErr } = await admin.auth.admin.createUser({
      email: data.email,
      password: data.password,
      email_confirm: true,
      user_metadata: data.fullName ? { full_name: data.fullName } : undefined,
    });
    if (createErr) throw new Error(createErr.message);

    return { ok: true as const };
  });
