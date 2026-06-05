import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import { supabaseAdmin } from "@/integrations/supabase/client.server";

const SaleItemInput = z.object({
  product_id: z.string().uuid(),
  qty: z.number().positive(),
  unit_price: z.number().nonnegative(),
  unit_cost: z.number().nonnegative().default(0),
  product_name: z.string().min(1).max(255),
});

const SaleInput = z.object({
  branch_id: z.string().uuid(),
  payment_method: z.enum(["cash", "debit"]),
  amount_received: z.number().nullable().optional(),
  customer_id: z.string().uuid().nullable().optional(),
  discount: z.number().nonnegative().default(0),
  items: z.array(SaleItemInput).min(1).max(200),
});

export const processSale = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: unknown) => SaleInput.parse(input))
  .handler(async ({ data, context }) => {
    const { userId, supabase } = context;

    // Resolve branch + company + ensure user belongs
    const { data: branch, error: bErr } = await supabase
      .from("branches")
      .select("id, company_id, source_branch_id")
      .eq("id", data.branch_id)
      .maybeSingle();
    if (bErr || !branch) throw new Error("Sucursal no encontrada o sin acceso");

    const companyId = branch.company_id;
    const sourceId = branch.source_branch_id;

    // Compute totals
    const total =
      data.items.reduce((s, i) => s + i.qty * i.unit_price, 0) - (data.discount || 0);

    // Pre-flight stock check using admin (bypass RLS) but constrained to this company.
    type Allocation = { product_id: string; from_branch: string; qty: number };
    const allocations: Allocation[] = [];
    const lowStockWarnings: { product_id: string; product_name: string; available: number; min: number }[] = [];
    const expiringSoon: { product_id: string; product_name: string; expires_at: string }[] = [];

    for (const item of data.items) {
      // Get current stock at active branch
      const { data: localRows } = await supabaseAdmin
        .from("branch_stock")
        .select("id, stock, min_stock, expires_at")
        .eq("branch_id", data.branch_id)
        .eq("product_id", item.product_id);
      const localStock = (localRows ?? []).reduce((s, r) => s + Number(r.stock), 0);
      const minStock = (localRows ?? []).reduce((m, r) => Math.max(m, Number(r.min_stock)), 0);

      // Check expiring lots
      const soon = new Date();
      soon.setDate(soon.getDate() + 30);
      for (const r of localRows ?? []) {
        if (r.expires_at && new Date(r.expires_at) <= soon) {
          expiringSoon.push({
            product_id: item.product_id,
            product_name: item.product_name,
            expires_at: r.expires_at,
          });
        }
      }

      let needed = item.qty;
      const fromLocal = Math.min(localStock, needed);
      if (fromLocal > 0) {
        allocations.push({ product_id: item.product_id, from_branch: data.branch_id, qty: fromLocal });
      }
      needed -= fromLocal;

      let sourceStock = 0;
      if (needed > 0 && sourceId) {
        const { data: srcRows } = await supabaseAdmin
          .from("branch_stock")
          .select("stock")
          .eq("branch_id", sourceId)
          .eq("product_id", item.product_id);
        sourceStock = (srcRows ?? []).reduce((s, r) => s + Number(r.stock), 0);
        const fromSource = Math.min(sourceStock, needed);
        if (fromSource > 0) {
          allocations.push({ product_id: item.product_id, from_branch: sourceId, qty: fromSource });
        }
        needed -= fromSource;
      }

      if (needed > 0) {
        throw new Error(
          `Stock insuficiente para "${item.product_name}". ` +
            (sourceId
              ? `Disponible: ${localStock + sourceStock} (góndola + depósito).`
              : `Disponible: ${localStock} en esta sucursal. Cargá stock desde Inventario → Recepción o editando el producto.`),
        );
      }

      const totalAvailable = localStock + (sourceId ? sourceStock : 0);
      if (minStock > 0 && totalAvailable - item.qty <= minStock) {
        lowStockWarnings.push({
          product_id: item.product_id,
          product_name: item.product_name,
          available: totalAvailable - item.qty,
          min: minStock,
        });
      }
    }

    // Insert sale (using authenticated client respects RLS)
    const { data: sale, error: saleErr } = await supabase
      .from("sales")
      .insert({
        company_id: companyId,
        cashier_id: userId,
        branch_id: data.branch_id,
        customer_id: data.customer_id ?? null,
        total,
        discount: data.discount || 0,
        payment_method: data.payment_method,
        amount_received: data.amount_received ?? null,
      })
      .select()
      .single();
    if (saleErr || !sale) throw new Error(saleErr?.message ?? "No se pudo crear la venta");

    // Insert sale_items
    const itemsPayload = data.items.map((i) => ({
      sale_id: sale.id,
      company_id: companyId,
      branch_id: data.branch_id,
      product_id: i.product_id,
      product_name: i.product_name,
      qty: i.qty,
      unit_cost: i.unit_cost,
      unit_price: i.unit_price,
    }));
    const { error: itErr } = await supabase.from("sale_items").insert(itemsPayload);
    if (itErr) throw new Error(itErr.message);

    // Apply allocations atomically (sequential, FIFO by oldest expires_at)
    for (const alloc of allocations) {
      let remaining = alloc.qty;
      const { data: lots } = await supabaseAdmin
        .from("branch_stock")
        .select("id, stock, expires_at")
        .eq("branch_id", alloc.from_branch)
        .eq("product_id", alloc.product_id)
        .gt("stock", 0)
        .order("expires_at", { ascending: true, nullsFirst: false });
      for (const lot of lots ?? []) {
        if (remaining <= 0) break;
        const take = Math.min(Number(lot.stock), remaining);
        await supabaseAdmin
          .from("branch_stock")
          .update({ stock: Number(lot.stock) - take })
          .eq("id", lot.id);
        await supabase.from("stock_movements").insert({
          company_id: companyId,
          branch_id: alloc.from_branch,
          product_id: alloc.product_id,
          type: "sale",
          qty: -take,
          expires_at: lot.expires_at ?? null,
          related_id: sale.id,
          related_type: "sale",
          created_by: userId,
        });
        remaining -= take;
      }
    }

    return {
      sale,
      lowStockWarnings,
      expiringSoon,
      crossStockUsed: allocations.some((a) => a.from_branch !== data.branch_id),
    };
  });