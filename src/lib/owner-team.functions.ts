import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import { supabaseAdmin } from "@/integrations/supabase/client.server";
import type { SupabaseClient } from "@supabase/supabase-js";
import type { Database } from "@/integrations/supabase/types";

type AuthedClient = SupabaseClient<Database>;

const ALLOWED_ROLES = ["admin", "supervisor", "cashier", "stocker", "driver"] as const;

async function assertManagerCompany(supabase: AuthedClient, callerId: string): Promise<string> {
  const { data: companyId, error: cErr } = await supabase.rpc("get_user_company", { _user_id: callerId });
  if (cErr || !companyId) throw new Error("No se pudo determinar tu empresa.");
  const [ownerCheck, adminCheck] = await Promise.all([
    supabase.rpc("user_has_company_role", { _user_id: callerId, _company_id: companyId, _role: "owner" }),
    supabase.rpc("user_has_company_role", { _user_id: callerId, _company_id: companyId, _role: "admin" }),
  ]);
  if (ownerCheck.error || adminCheck.error) throw new Error("No se pudo verificar tu rol.");
  if (!ownerCheck.data && !adminCheck.data) {
    throw new Error("Solo el dueño o administración puede gestionar el equipo.");
  }
  return companyId as string;
}

async function assertBranchInCompany(supabase: AuthedClient, branchId: string | null, companyId: string) {
  if (!branchId) return;
  const { data: br } = await supabase.from("branches").select("id").eq("id", branchId).eq("company_id", companyId).maybeSingle();
  if (!br) throw new Error("La sucursal seleccionada no pertenece a tu empresa.");
}

const CreateSchema = z.object({
  email: z.string().trim().toLowerCase().email().max(255),
  password: z.string().min(8).max(128),
  fullName: z.string().trim().min(1).max(120),
  role: z.enum(ALLOWED_ROLES),
  branchId: z.string().uuid().nullable().optional(),
});

export const ownerCreateTeamUser = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: unknown) => CreateSchema.parse(input))
  .handler(async ({ data, context }) => {
    const { supabase, userId: callerId } = context;
    const companyId = await assertManagerCompany(supabase, callerId);
    const branchId = data.branchId ?? null;
    await assertBranchInCompany(supabase, branchId, companyId);

    const [{ data: company, error: companyErr }, { data: count, error: countErr }] = await Promise.all([
      supabase.from("companies").select("user_limit, name").eq("id", companyId).maybeSingle(),
      supabase.rpc("company_user_count", { _company_id: companyId }),
    ]);
    if (companyErr || !company) throw new Error("No se pudo leer la empresa.");
    if (countErr) throw new Error("No se pudo contar usuarios.");
    const limit = company.user_limit ?? 3;
    const current = (count as number) ?? 0;

    let targetUserId: string | null = null;
    try {
      const { data: list } = await supabaseAdmin.auth.admin.listUsers({ page: 1, perPage: 200 });
      const found = list?.users.find((u) => (u.email ?? "").toLowerCase() === data.email);
      targetUserId = found?.id ?? null;
    } catch {
      targetUserId = null;
    }

    if (!targetUserId) {
      if (current >= limit) {
        throw new Error(`Alcanzaste el límite de ${limit} usuarios. Pedile al administrador que lo amplíe.`);
      }
      const { data: created, error: createErr } = await supabaseAdmin.auth.admin.createUser({
        email: data.email,
        password: data.password,
        email_confirm: true,
        user_metadata: { full_name: data.fullName },
      });
      if (createErr || !created.user) throw new Error(createErr?.message ?? "No se pudo crear el usuario.");
      targetUserId = created.user.id;
      await supabaseAdmin.from("profiles").upsert({ id: targetUserId, full_name: data.fullName });
    } else {
      const { data: alreadyMember } = await supabase
        .from("user_roles").select("id").eq("user_id", targetUserId).eq("company_id", companyId).limit(1);
      if (!alreadyMember || alreadyMember.length === 0) {
        if (current >= limit) {
          throw new Error(`Alcanzaste el límite de ${limit} usuarios. Pedile al administrador que lo amplíe.`);
        }
      }
      await supabaseAdmin.auth.admin.updateUserById(targetUserId, { password: data.password });
    }

    const insertRow = { user_id: targetUserId, company_id: companyId, role: data.role, branch_id: branchId };
    const { error: insErr } = await supabase
      .from("user_roles")
      .insert(insertRow as unknown as Database["public"]["Tables"]["user_roles"]["Insert"]);
    if (insErr && !/duplicate|unique/i.test(insErr.message)) {
      throw new Error(insErr.message);
    }

    return { ok: true as const, userId: targetUserId };
  });

const UpdateRoleSchema = z.object({
  roleId: z.string().uuid(),
  role: z.enum([...ALLOWED_ROLES, "owner"] as const).optional(),
  branchId: z.string().uuid().nullable().optional(),
  fullName: z.string().trim().min(1).max(120).optional(),
});

export const ownerUpdateTeamRole = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: unknown) => UpdateRoleSchema.parse(input))
  .handler(async ({ data, context }) => {
    const { supabase, userId: callerId } = context;
    const companyId = await assertManagerCompany(supabase, callerId);
    if (data.branchId !== undefined) {
      await assertBranchInCompany(supabase, data.branchId ?? null, companyId);
    }
    // Look up target user to update profile name and protect owner/super_admin
    const { data: target, error: tErr } = await supabaseAdmin
      .from("user_roles").select("user_id, role")
      .eq("id", data.roleId).eq("company_id", companyId).maybeSingle();
    if (tErr) throw new Error(tErr.message);
    if (!target) throw new Error("No se encontró el miembro.");
    if (target.role === "super_admin") {
      throw new Error("No podés modificar a un super admin.");
    }
    // Owners cannot have their role changed; only name/branch are editable.
    const patch: Record<string, unknown> = {};
    if (
      data.role !== undefined &&
      target.role !== "owner" &&
      (ALLOWED_ROLES as readonly string[]).includes(data.role)
    ) {
      patch.role = data.role;
    }
    if (data.branchId !== undefined) patch.branch_id = data.branchId ?? null;
    if (Object.keys(patch).length > 0) {
      const { error } = await supabaseAdmin
        .from("user_roles")
        .update(patch as unknown as Database["public"]["Tables"]["user_roles"]["Update"])
        .eq("id", data.roleId)
        .eq("company_id", companyId);
      if (error) throw new Error(error.message);
    }
    if (data.fullName) {
      const { error: pErr } = await supabaseAdmin
        .from("profiles")
        .update({ full_name: data.fullName })
        .eq("id", target.user_id);
      if (pErr) throw new Error(pErr.message);
    }
    return { ok: true as const };
  });

const SetPwSchema = z.object({
  targetUserId: z.string().uuid(),
  password: z.string().min(8).max(128),
});

export const ownerSetTeamPassword = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: unknown) => SetPwSchema.parse(input))
  .handler(async ({ data, context }) => {
    const { supabase, userId: callerId } = context;
    const companyId = await assertManagerCompany(supabase, callerId);
    const { data: roles, error: rErr } = await supabase
      .from("user_roles").select("role, company_id")
      .eq("user_id", data.targetUserId);
    if (rErr) throw new Error(rErr.message);
    const inCompany = (roles ?? []).some((r) => r.company_id === companyId);
    const isProtected = (roles ?? []).some((r) => r.role === "owner" || r.role === "super_admin");
    if (!inCompany) throw new Error("Ese usuario no pertenece a tu empresa.");
    if (isProtected) throw new Error("No podés modificar la clave de un dueño o super admin.");

    const { error } = await supabaseAdmin.auth.admin.updateUserById(data.targetUserId, { password: data.password });
    if (error) throw new Error(error.message);
    return { ok: true as const };
  });
