import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import { supabaseAdmin } from "@/integrations/supabase/client.server";

const IdInput = z.object({ id: z.string().uuid() });

async function loadTransfer(id: string) {
  const { data: t } = await supabaseAdmin
    .from("stock_transfers")
    .select("id, company_id, from_branch_id, to_branch_id, status")
    .eq("id", id)
    .maybeSingle();
  if (!t) throw new Error("Transferencia no encontrada");
  const { data: items } = await supabaseAdmin
    .from("stock_transfer_items")
    .select("product_id, qty, expires_at")
    .eq("transfer_id", id);
  return { t, items: items ?? [] };
}

async function deductFromBranch(branchId: string, productId: string, qty: number, expires: string | null) {
  let remaining = qty;
  let q = supabaseAdmin
    .from("branch_stock")
    .select("id, stock, expires_at")
    .eq("branch_id", branchId)
    .eq("product_id", productId)
    .gt("stock", 0);
  if (expires) q = q.eq("expires_at", expires);
  const { data: lots } = await q.order("expires_at", { ascending: true, nullsFirst: false });
  const total = (lots ?? []).reduce((s, l) => s + Number(l.stock), 0);
  if (total < qty) throw new Error(`Stock insuficiente (disponible ${total}, requerido ${qty})`);
  for (const lot of lots ?? []) {
    if (remaining <= 0) break;
    const take = Math.min(Number(lot.stock), remaining);
    await supabaseAdmin.from("branch_stock").update({ stock: Number(lot.stock) - take }).eq("id", lot.id);
    remaining -= take;
  }
}

async function addToBranch(branchId: string, productId: string, qty: number, expires: string | null) {
  let q = supabaseAdmin
    .from("branch_stock")
    .select("id, stock")
    .eq("branch_id", branchId)
    .eq("product_id", productId);
  q = expires ? q.eq("expires_at", expires) : q.is("expires_at", null);
  const { data: row } = await q.maybeSingle();
  if (row) {
    await supabaseAdmin.from("branch_stock").update({ stock: Number(row.stock) + qty }).eq("id", row.id);
  } else {
    await supabaseAdmin.from("branch_stock").insert({
      branch_id: branchId, product_id: productId, stock: qty, expires_at: expires,
    });
  }
}

export const sendTransfer = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((i: unknown) => IdInput.parse(i))
  .handler(async ({ data, context }) => {
    const { userId, supabase } = context;
    const { t, items } = await loadTransfer(data.id);
    if (t.status !== "draft") throw new Error("Solo se pueden enviar transferencias en borrador");
    // Verify caller belongs to company
    const { data: branch } = await supabase.from("branches").select("id").eq("id", t.from_branch_id).maybeSingle();
    if (!branch) throw new Error("Sin acceso a la sucursal origen");

    for (const it of items) {
      await deductFromBranch(t.from_branch_id, it.product_id, Number(it.qty), it.expires_at ?? null);
      await supabase.from("stock_movements").insert({
        company_id: t.company_id,
        branch_id: t.from_branch_id,
        product_id: it.product_id,
        type: "transfer_out",
        qty: -Number(it.qty),
        expires_at: it.expires_at ?? null,
        related_id: t.id,
        related_type: "transfer",
        created_by: userId,
      });
    }
    await supabaseAdmin.from("stock_transfers")
      .update({ status: "in_transit", sent_at: new Date().toISOString(), sent_by: userId }).eq("id", t.id);
    return { ok: true };
  });

export const receiveTransfer = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((i: unknown) => IdInput.parse(i))
  .handler(async ({ data, context }) => {
    const { userId, supabase } = context;
    const { t, items } = await loadTransfer(data.id);
    if (t.status !== "in_transit") throw new Error("Solo se pueden recibir transferencias en tránsito");
    const { data: branch } = await supabase.from("branches").select("id").eq("id", t.to_branch_id).maybeSingle();
    if (!branch) throw new Error("Sin acceso a la sucursal destino");

    for (const it of items) {
      await addToBranch(t.to_branch_id, it.product_id, Number(it.qty), it.expires_at ?? null);
      await supabase.from("stock_movements").insert({
        company_id: t.company_id,
        branch_id: t.to_branch_id,
        product_id: it.product_id,
        type: "transfer_in",
        qty: Number(it.qty),
        expires_at: it.expires_at ?? null,
        related_id: t.id,
        related_type: "transfer",
        created_by: userId,
      });
    }
    await supabaseAdmin.from("stock_transfers")
      .update({ status: "received", received_at: new Date().toISOString(), received_by: userId }).eq("id", t.id);
    return { ok: true };
  });

export const cancelTransfer = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((i: unknown) => IdInput.parse(i))
  .handler(async ({ data, context }) => {
    const { userId, supabase } = context;
    const { t, items } = await loadTransfer(data.id);
    if (t.status === "received" || t.status === "cancelled") {
      throw new Error("La transferencia ya está finalizada");
    }
    // If was in_transit, revert: add back to origin
    if (t.status === "in_transit") {
      for (const it of items) {
        await addToBranch(t.from_branch_id, it.product_id, Number(it.qty), it.expires_at ?? null);
        await supabase.from("stock_movements").insert({
          company_id: t.company_id,
          branch_id: t.from_branch_id,
          product_id: it.product_id,
          type: "adjustment",
          qty: Number(it.qty),
          expires_at: it.expires_at ?? null,
          related_id: t.id,
          related_type: "transfer_cancel",
          note: "Reversa de transferencia cancelada",
          created_by: userId,
        });
      }
    }
    await supabaseAdmin.from("stock_transfers")
      .update({ status: "cancelled", cancelled_at: new Date().toISOString(), cancelled_by: userId }).eq("id", t.id);
    return { ok: true };
  });
