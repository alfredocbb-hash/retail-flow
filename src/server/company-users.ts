import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import { supabaseAdmin } from "@/integrations/supabase/client.server";

const AssignSchema = z.object({
  email: z.string().email().max(255),
  companyId: z.string().uuid(),
  role: z.enum(["owner", "cashier"]),
});

const ListSchema = z.object({
  companyId: z.string().uuid(),
});

const RemoveSchema = z.object({
  roleId: z.string().uuid(),
});

async function assertSuperAdmin(userId: string) {
  const { data, error } = await supabaseAdmin.rpc("is_super_admin", { _user_id: userId });
  if (error) throw new Error(error.message);
  if (!data) throw new Error("Solo super admin");
}

export const assignUserToCompany = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: unknown) => AssignSchema.parse(input))
  .handler(async ({ data, context }) => {
    await assertSuperAdmin(context.userId);

    // Find user by email via admin API. Paginate to handle larger directories.
    const target = data.email.toLowerCase();
    let foundId: string | null = null;
    let page = 1;
    const perPage = 200;
    for (;;) {
      const { data: list, error } = await supabaseAdmin.auth.admin.listUsers({ page, perPage });
      if (error) throw new Error(error.message);
      const match = list.users.find((u) => (u.email ?? "").toLowerCase() === target);
      if (match) { foundId = match.id; break; }
      if (list.users.length < perPage) break;
      page += 1;
      if (page > 25) break; // safety
    }
    if (!foundId) {
      return { ok: false as const, message: "El usuario no está registrado. Pedile que cree su cuenta primero." };
    }

    // Avoid duplicate (user_id, company_id, role)
    const { data: existing } = await supabaseAdmin
      .from("user_roles")
      .select("id")
      .eq("user_id", foundId)
      .eq("company_id", data.companyId)
      .eq("role", data.role)
      .maybeSingle();
    if (existing) {
      return { ok: false as const, message: "El usuario ya tiene ese rol en esta empresa." };
    }

    const { error: insErr } = await supabaseAdmin
      .from("user_roles")
      .insert({ user_id: foundId, company_id: data.companyId, role: data.role });
    if (insErr) throw new Error(insErr.message);

    return { ok: true as const, userId: foundId };
  });

export const listCompanyUsers = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: unknown) => ListSchema.parse(input))
  .handler(async ({ data, context }) => {
    await assertSuperAdmin(context.userId);

    const { data: roles, error } = await supabaseAdmin
      .from("user_roles")
      .select("id, user_id, role, created_at")
      .eq("company_id", data.companyId)
      .order("created_at", { ascending: true });
    if (error) throw new Error(error.message);

    const userIds = Array.from(new Set((roles ?? []).map((r) => r.user_id)));
    const profilesById = new Map<string, { full_name: string | null }>();
    if (userIds.length) {
      const { data: profs } = await supabaseAdmin
        .from("profiles")
        .select("id, full_name")
        .in("id", userIds);
      (profs ?? []).forEach((p) => profilesById.set(p.id, { full_name: p.full_name }));
    }

    // Email lookup via auth admin (single page is usually enough; same safety as above)
    const emailById = new Map<string, string>();
    let page = 1;
    const perPage = 200;
    const remaining = new Set(userIds);
    while (remaining.size > 0) {
      const { data: list, error: lerr } = await supabaseAdmin.auth.admin.listUsers({ page, perPage });
      if (lerr) break;
      list.users.forEach((u) => {
        if (remaining.has(u.id) && u.email) {
          emailById.set(u.id, u.email);
          remaining.delete(u.id);
        }
      });
      if (list.users.length < perPage) break;
      page += 1;
      if (page > 25) break;
    }

    return {
      users: (roles ?? []).map((r) => ({
        roleId: r.id,
        userId: r.user_id,
        role: r.role,
        fullName: profilesById.get(r.user_id)?.full_name ?? null,
        email: emailById.get(r.user_id) ?? null,
      })),
    };
  });

export const removeCompanyUser = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: unknown) => RemoveSchema.parse(input))
  .handler(async ({ data, context }) => {
    await assertSuperAdmin(context.userId);
    const { error } = await supabaseAdmin.from("user_roles").delete().eq("id", data.roleId);
    if (error) throw new Error(error.message);
    return { ok: true as const };
  });
