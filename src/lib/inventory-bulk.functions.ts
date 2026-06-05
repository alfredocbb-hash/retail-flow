import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";

const LineInput = z.object({
  product_id: z.string().uuid(),
  qty: z.number().positive(),
  unit_cost: z.number().nonnegative().default(0),
  expires_at: z.string().nullable().optional(),
});

const BulkInput = z.object({
  branch_id: z.string().uuid(),
  note: z.string().max(500).nullable().optional(),
  lines: z.array(LineInput).min(1).max(500),
});

export const applyStockMovementsBulk = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: unknown) => BulkInput.parse(input))
  .handler(async ({ data, context }) => {
    const { userId, supabase } = context;
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");

    const { data: branch, error: bErr } = await supabase
      .from("branches")
      .select("id, company_id")
      .eq("id", data.branch_id)
      .maybeSingle();
    if (bErr || !branch) throw new Error("Sucursal no encontrada o sin acceso");

    const applied: { product_id: string; newStock: number }[] = [];

    for (const l of data.lines) {
      const expires = l.expires_at || null;

      let lotQuery = supabaseAdmin
        .from("branch_stock")
        .select("id, stock")
        .eq("branch_id", data.branch_id)
        .eq("product_id", l.product_id);
      lotQuery = expires
        ? lotQuery.eq("expires_at", expires)
        : lotQuery.is("expires_at", null);
      const { data: existing } = await lotQuery.maybeSingle();

      const currentStock = existing ? Number(existing.stock) : 0;
      const newStock = currentStock + l.qty;

      if (existing) {
        const { error } = await supabaseAdmin
          .from("branch_stock")
          .update({ stock: newStock })
          .eq("id", existing.id);
        if (error) throw new Error(error.message);
      } else {
        const { error } = await supabaseAdmin.from("branch_stock").insert({
          branch_id: data.branch_id,
          product_id: l.product_id,
          stock: newStock,
          expires_at: expires,
        });
        if (error) throw new Error(error.message);
      }

      const { error: mErr } = await supabase.from("stock_movements").insert({
        company_id: branch.company_id,
        branch_id: data.branch_id,
        product_id: l.product_id,
        type: "purchase",
        qty: l.qty,
        unit_cost: l.unit_cost,
        expires_at: expires,
        note: data.note ?? null,
        created_by: userId,
      });
      if (mErr) throw new Error(mErr.message);

      applied.push({ product_id: l.product_id, newStock });
    }

    return { ok: true, applied };
  });