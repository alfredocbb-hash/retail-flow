import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import { supabaseAdmin } from "@/integrations/supabase/client.server";

const ItemSchema = z.object({
  product_id: z.string().uuid(),
  product_name: z.string().min(1).max(255),
  qty: z.number().positive().max(100000),
  unit_price: z.number().nonnegative(),
});

const PlaceOrderSchema = z.object({
  company_id: z.string().uuid(),
  branch_id: z.string().uuid().nullable().optional(),
  delivery_method: z.enum(["pickup", "delivery"]),
  delivery_address: z.string().max(500).nullable().optional(),
  delivery_notes: z.string().max(1000).nullable().optional(),
  requested_date: z.string().datetime().nullable().optional(),
  notes: z.string().max(1000).nullable().optional(),
  items: z.array(ItemSchema).min(1).max(200),
});

export const placeOrder = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: unknown) => PlaceOrderSchema.parse(input))
  .handler(async ({ data, context }) => {
    const { supabase, userId } = context;

    // Validate company has portal enabled and customer is linked + enabled
    const { data: company } = await supabaseAdmin
      .from("companies")
      .select("id, module_customer_portal, subscription_status, portal_min_order")
      .eq("id", data.company_id).maybeSingle();
    if (!company || !company.module_customer_portal) throw new Error("Portal no disponible.");
    if (!["active", "trial"].includes(company.subscription_status)) throw new Error("Empresa suspendida.");

    const { data: customer } = await supabaseAdmin
      .from("customers")
      .select("id, portal_enabled, discount_default")
      .eq("company_id", data.company_id).eq("user_id", userId).maybeSingle();
    if (!customer || !customer.portal_enabled) throw new Error("No estás habilitado en este portal.");

    const subtotal = data.items.reduce((s, i) => s + i.qty * i.unit_price, 0);
    const discount = subtotal * (Number(customer.discount_default ?? 0) / 100);
    const total = subtotal - discount;
    if (Number(company.portal_min_order ?? 0) > 0 && total < Number(company.portal_min_order)) {
      throw new Error(`El pedido mínimo es $${company.portal_min_order}.`);
    }

    const { data: order, error } = await supabase
      .from("orders")
      .insert({
        company_id: data.company_id,
        customer_id: customer.id,
        branch_id: data.branch_id ?? null,
        delivery_method: data.delivery_method,
        delivery_address: data.delivery_address ?? null,
        delivery_notes: data.delivery_notes ?? null,
        requested_date: data.requested_date ?? null,
        notes: data.notes ?? null,
        subtotal, discount, total,
        status: "pending",
        created_by: userId,
      })
      .select().single();
    if (error || !order) throw new Error(error?.message ?? "No se pudo crear el pedido.");

    const itemsPayload = data.items.map((i) => ({
      order_id: order.id,
      product_id: i.product_id,
      product_name: i.product_name,
      qty: i.qty,
      unit_price: i.unit_price,
      subtotal: i.qty * i.unit_price,
    }));
    const { error: itErr } = await supabase.from("order_items").insert(itemsPayload);
    if (itErr) throw new Error(itErr.message);

    await supabase.from("order_events").insert({
      order_id: order.id, status: "pending", note: "Pedido creado por el cliente",
      created_by: userId,
    });

    return { ok: true as const, orderId: order.id };
  });

const UpdateStatusSchema = z.object({
  order_id: z.string().uuid(),
  status: z.enum(["pending", "confirmed", "preparing", "ready", "in_transit", "delivered", "cancelled"]),
  note: z.string().max(500).optional(),
});

export const updateOrderStatus = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: unknown) => UpdateStatusSchema.parse(input))
  .handler(async ({ data, context }) => {
    const { supabase, userId } = context;
    const { data: order } = await supabase.from("orders").select("id, company_id").eq("id", data.order_id).maybeSingle();
    if (!order) throw new Error("Pedido no encontrado.");
    const { error } = await supabase.from("orders").update({ status: data.status }).eq("id", data.order_id);
    if (error) throw new Error(error.message);
    await supabase.from("order_events").insert({
      order_id: data.order_id, status: data.status, note: data.note ?? null, created_by: userId,
    });
    return { ok: true as const };
  });

const AssignDriverSchema = z.object({
  order_id: z.string().uuid(),
  driver_id: z.string().uuid(),
});

export const assignDriver = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: unknown) => AssignDriverSchema.parse(input))
  .handler(async ({ data, context }) => {
    const { supabase, userId } = context;
    const { data: order } = await supabase.from("orders").select("id, company_id").eq("id", data.order_id).maybeSingle();
    if (!order) throw new Error("Pedido no encontrado.");
    // Verify driver belongs to same company
    const { data: driverRole } = await supabaseAdmin
      .from("user_roles").select("id").eq("user_id", data.driver_id)
      .eq("company_id", order.company_id).eq("role", "driver").maybeSingle();
    if (!driverRole) throw new Error("El repartidor no pertenece a tu empresa.");

    const { data: existing } = await supabase.from("deliveries").select("id").eq("order_id", data.order_id).maybeSingle();
    if (existing) {
      await supabase.from("deliveries").update({ driver_id: data.driver_id, assigned_at: new Date().toISOString() }).eq("id", existing.id);
    } else {
      await supabase.from("deliveries").insert({
        order_id: data.order_id, driver_id: data.driver_id, assigned_at: new Date().toISOString(),
      });
    }
    await supabase.from("order_events").insert({
      order_id: data.order_id, status: "ready", note: "Repartidor asignado", created_by: userId,
    });
    return { ok: true as const };
  });

const InviteCustomerSchema = z.object({
  customer_id: z.string().uuid(),
  email: z.string().email().toLowerCase(),
  password: z.string().min(8).max(128),
  full_name: z.string().min(1).max(120),
});

export const inviteCustomerToPortal = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: unknown) => InviteCustomerSchema.parse(input))
  .handler(async ({ data, context }) => {
    const { supabase, userId: callerId } = context;
    const { data: companyId } = await supabase.rpc("get_user_company", { _user_id: callerId });
    if (!companyId) throw new Error("Empresa no encontrada.");

    // Verify caller is owner or admin
    const [own, adm] = await Promise.all([
      supabase.rpc("user_has_company_role", { _user_id: callerId, _company_id: companyId, _role: "owner" }),
      supabase.rpc("user_has_company_role", { _user_id: callerId, _company_id: companyId, _role: "admin" }),
    ]);
    if (!own.data && !adm.data) throw new Error("Solo dueño o administración.");

    // Verify customer belongs to this company
    const { data: customer } = await supabaseAdmin.from("customers").select("id, company_id, user_id, email")
      .eq("id", data.customer_id).maybeSingle();
    if (!customer || customer.company_id !== companyId) throw new Error("Cliente no pertenece a tu empresa.");

    // Find or create auth user
    let targetUserId: string | null = null;
    try {
      const { data: list } = await supabaseAdmin.auth.admin.listUsers({ page: 1, perPage: 200 });
      targetUserId = list?.users.find((u) => (u.email ?? "").toLowerCase() === data.email)?.id ?? null;
    } catch { /* noop */ }

    if (!targetUserId) {
      const { data: created, error: cErr } = await supabaseAdmin.auth.admin.createUser({
        email: data.email, password: data.password, email_confirm: true,
        user_metadata: { full_name: data.full_name },
      });
      if (cErr || !created.user) throw new Error(cErr?.message ?? "No se pudo crear el usuario.");
      targetUserId = created.user.id;
      await supabaseAdmin.from("profiles").upsert({ id: targetUserId, full_name: data.full_name });
    } else {
      await supabaseAdmin.auth.admin.updateUserById(targetUserId, { password: data.password });
    }

    // Link customer + assign 'customer' role
    await supabaseAdmin.from("customers").update({
      user_id: targetUserId, portal_enabled: true,
      email: customer.email ?? data.email,
    }).eq("id", customer.id);

    const { data: existingRole } = await supabaseAdmin.from("user_roles").select("id")
      .eq("user_id", targetUserId).eq("company_id", companyId).eq("role", "customer").maybeSingle();
    if (!existingRole) {
      await supabaseAdmin.from("user_roles").insert({
        user_id: targetUserId, company_id: companyId, role: "customer",
      });
    }
    return { ok: true as const, userId: targetUserId };
  });