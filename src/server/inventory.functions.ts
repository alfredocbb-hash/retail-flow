import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import { supabaseAdmin } from "@/integrations/supabase/client.server";

const MovementInput = z.object({
  branch_id: z.string().uuid(),
  product_id: z.string().uuid(),
  type: z.enum(["initial", "purchase", "adjustment", "loss", "count_adjustment"]),
  qty: z.number().refine((n) => n !== 0, "qty no puede ser 0"),
  unit_cost: z.number().nonnegative().default(0),
  expires_at: z.string().nullable().optional(),
  note: z.string().max(500).nullable().optional(),
});

export const applyStockMovement = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: unknown) => MovementInput.parse(input))
  .handler(async ({ data, context }) => {
    const { userId, supabase } = context;

    const { data: branch, error: bErr } = await supabase
      .from("branches")
      .select("id, company_id")
      .eq("id", data.branch_id)
      .maybeSingle();
    if (bErr || !branch) throw new Error("Sucursal no encontrada o sin acceso");

    const expires = data.expires_at || null;

    // Find existing lot row (branch + product + expires_at)
    let lotQuery = supabaseAdmin
      .from("branch_stock")
      .select("id, stock")
      .eq("branch_id", data.branch_id)
      .eq("product_id", data.product_id);
    lotQuery = expires ? lotQuery.eq("expires_at", expires) : lotQuery.is("expires_at", null);
    const { data: existing } = await lotQuery.maybeSingle();

    const currentStock = existing ? Number(existing.stock) : 0;
    const newStock = currentStock + data.qty;
    if (newStock < 0) {
      throw new Error(`Stock insuficiente. Actual: ${currentStock}, intentás restar ${-data.qty}`);
    }

    if (existing) {
      const { error } = await supabaseAdmin
        .from("branch_stock")
        .update({ stock: newStock })
        .eq("id", existing.id);
      if (error) throw new Error(error.message);
    } else {
      const { error } = await supabaseAdmin.from("branch_stock").insert({
        branch_id: data.branch_id,
        product_id: data.product_id,
        stock: newStock,
        expires_at: expires,
      });
      if (error) throw new Error(error.message);
    }

    const { error: mErr } = await supabase.from("stock_movements").insert({
      company_id: branch.company_id,
      branch_id: data.branch_id,
      product_id: data.product_id,
      type: data.type,
      qty: data.qty,
      unit_cost: data.unit_cost,
      expires_at: expires,
      note: data.note ?? null,
      created_by: userId,
    });
    if (mErr) throw new Error(mErr.message);

    return { ok: true, newStock };
  });
