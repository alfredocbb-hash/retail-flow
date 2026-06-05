import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import { supabaseAdmin } from "@/integrations/supabase/client.server";

const OpenInput = z.object({
  branch_id: z.string().uuid(),
  category: z.string().nullable().optional(),
  note: z.string().max(500).nullable().optional(),
});

export const openCount = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((i: unknown) => OpenInput.parse(i))
  .handler(async ({ data, context }) => {
    const { userId, supabase } = context;

    const { data: branch } = await supabase
      .from("branches").select("id, company_id").eq("id", data.branch_id).maybeSingle();
    if (!branch) throw new Error("Sucursal no encontrada");

    // Snapshot of current branch_stock (sum per product+expires_at)
    let q = supabaseAdmin
      .from("branch_stock")
      .select("product_id, expires_at, stock, products!inner(name, category, company_id)")
      .eq("branch_id", data.branch_id);
    if (data.category) q = q.eq("products.category", data.category);
    const { data: rows, error } = await q;
    if (error) throw new Error(error.message);

    type Row = { product_id: string; expires_at: string | null; stock: number;
                 products: { name: string; category: string | null } };
    const list = (rows ?? []) as unknown as Row[];

    const { data: count, error: cErr } = await supabase.from("inventory_counts").insert({
      company_id: branch.company_id,
      branch_id: data.branch_id,
      note: data.note ?? null,
      created_by: userId,
    }).select().single();
    if (cErr || !count) throw new Error(cErr?.message ?? "No se pudo crear");

    if (list.length > 0) {
      const items = list.map((r) => ({
        count_id: count.id,
        product_id: r.product_id,
        product_name: r.products.name,
        expires_at: r.expires_at,
        expected_qty: Number(r.stock),
      }));
      const { error: iErr } = await supabase.from("inventory_count_items").insert(items);
      if (iErr) throw new Error(iErr.message);
    }
    return { count_id: count.id, items: list.length };
  });

const CloseInput = z.object({ id: z.string().uuid() });

export const closeCount = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((i: unknown) => CloseInput.parse(i))
  .handler(async ({ data, context }) => {
    const { userId, supabase } = context;

    const { data: count } = await supabaseAdmin.from("inventory_counts")
      .select("id, company_id, branch_id, status").eq("id", data.id).maybeSingle();
    if (!count) throw new Error("Conteo no encontrado");
    if (count.status !== "open") throw new Error("El conteo ya está cerrado");
    const { data: branch } = await supabase.from("branches").select("id").eq("id", count.branch_id).maybeSingle();
    if (!branch) throw new Error("Sin acceso");

    const { data: items } = await supabaseAdmin.from("inventory_count_items")
      .select("product_id, expires_at, expected_qty, counted_qty, diff").eq("count_id", count.id);

    let adjusted = 0;
    for (const it of items ?? []) {
      if (it.counted_qty == null) continue;
      const diff = Number(it.diff);
      if (diff === 0) continue;

      // Update branch_stock lot
      let q = supabaseAdmin.from("branch_stock").select("id, stock")
        .eq("branch_id", count.branch_id).eq("product_id", it.product_id);
      q = it.expires_at ? q.eq("expires_at", it.expires_at) : q.is("expires_at", null);
      const { data: row } = await q.maybeSingle();

      if (row) {
        const newStock = Number(row.stock) + diff;
        if (newStock < 0) continue;
        await supabaseAdmin.from("branch_stock").update({ stock: newStock }).eq("id", row.id);
      } else if (diff > 0) {
        await supabaseAdmin.from("branch_stock").insert({
          branch_id: count.branch_id, product_id: it.product_id,
          stock: diff, expires_at: it.expires_at,
        });
      }

      await supabase.from("stock_movements").insert({
        company_id: count.company_id,
        branch_id: count.branch_id,
        product_id: it.product_id,
        type: "count_adjustment",
        qty: diff,
        expires_at: it.expires_at,
        related_id: count.id,
        related_type: "inventory_count",
        note: `Ajuste por conteo físico`,
        created_by: userId,
      });
      adjusted++;
    }

    await supabaseAdmin.from("inventory_counts").update({
      status: "closed", closed_at: new Date().toISOString(), closed_by: userId,
    }).eq("id", count.id);

    return { adjusted };
  });
