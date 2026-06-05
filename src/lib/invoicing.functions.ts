import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import { supabaseAdmin } from "@/integrations/supabase/client.server";
import type { Json } from "@/integrations/supabase/types";
import {
  getAfipProvider,
  computeIvaBreakdown,
  docTypeFor,
  type TipoComprobante,
} from "./afip.server";

const TIPOS = ["ticket", "factura_a", "factura_b", "factura_c"] as const;

const Input = z.object({
  sale_id: z.string().uuid(),
  tipo_comprobante: z.enum(TIPOS),
});

export const emitInvoice = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: unknown) => Input.parse(d))
  .handler(async ({ data, context }) => {
    const { supabase } = context;

    const { data: sale, error: sErr } = await supabase
      .from("sales")
      .select("id, company_id, branch_id, customer_id, total, discount, estado_fiscal, tipo_comprobante, numero_comprobante")
      .eq("id", data.sale_id)
      .maybeSingle();
    if (sErr || !sale) throw new Error("Venta no encontrada");
    if (sale.estado_fiscal === "aprobado") throw new Error("Esta venta ya está facturada");
    if (!sale.branch_id) throw new Error("La venta no tiene sucursal asignada");

    const tipo = data.tipo_comprobante as TipoComprobante;

    const { data: company } = await supabaseAdmin
      .from("companies")
      .select("id, cuit, razon_social, condicion_iva, punto_venta")
      .eq("id", sale.company_id)
      .single();
    if (!company) throw new Error("Empresa no encontrada");

    if (tipo !== "ticket" && !company.cuit) {
      throw new Error("Configurá el CUIT de la empresa antes de facturar");
    }

    const { data: items } = await supabase
      .from("sale_items")
      .select("id, qty, unit_price, product_id")
      .eq("sale_id", sale.id);
    if (!items || items.length === 0) throw new Error("La venta no tiene items");

    // IVA rates por producto
    const productIds = Array.from(new Set(items.map((i) => i.product_id).filter(Boolean))) as string[];
    const { data: prods } = await supabaseAdmin
      .from("products")
      .select("id, iva_rate")
      .in("id", productIds);
    const rateMap = new Map<string, number>((prods ?? []).map((p) => [p.id, Number(p.iva_rate) || 21]));
    // Distribuir descuento total proporcionalmente sobre cada línea (afecta neto + IVA).
    const grossLines = items.map((i) => ({
      gross: Number(i.qty) * Number(i.unit_price),
      qty: Number(i.qty),
      unit_price: Number(i.unit_price),
      iva_rate: i.product_id ? rateMap.get(i.product_id) ?? 21 : 21,
    }));
    const grossTotal = grossLines.reduce((s, l) => s + l.gross, 0);
    const discount = Math.max(0, grossTotal - Number(sale.total));
    const factor = grossTotal > 0 ? (grossTotal - discount) / grossTotal : 1;
    const lines = grossLines.map((l) => ({
      qty: l.qty,
      unit_price: l.unit_price * factor,
      iva_rate: l.iva_rate,
    }));
    const breakdown = computeIvaBreakdown(lines);

    // Receptor
    let docTipo = 99;
    let docNro = "0";
    if (sale.customer_id) {
      const { data: cust } = await supabaseAdmin
        .from("customers")
        .select("document, cuit, condicion_iva")
        .eq("id", sale.customer_id)
        .maybeSingle();
      if (cust) {
        const dt = docTypeFor(cust.condicion_iva, cust.cuit ?? cust.document);
        docTipo = dt.tipo;
        docNro = dt.nro;
      }
    }
    if (tipo === "factura_a" && docTipo !== 80) {
      throw new Error("Factura A requiere CUIT del cliente (Responsable Inscripto)");
    }

    const punto_venta = company.punto_venta ?? 1;

    // Reservar próximo número atómicamente
    const { data: nextNumRow, error: nErr } = await supabaseAdmin.rpc("next_invoice_number", {
      _company_id: sale.company_id,
      _branch_id: sale.branch_id as string,
      _punto_venta: punto_venta,
      _tipo: tipo,
    });
    if (nErr || !nextNumRow) throw new Error(`No se pudo reservar número: ${nErr?.message ?? "desconocido"}`);
    const numero = Number(nextNumRow);

    const fecha = new Date().toISOString().slice(0, 10);

    // Llamada AFIP (simulada)
    const provider = getAfipProvider();
    const emitInput = {
      cuit_emisor: company.cuit,
      punto_venta,
      tipo,
      numero,
      fecha,
      doc_tipo: docTipo,
      doc_nro: docNro,
      importe_total: Number(sale.total),
      importe_neto: breakdown.neto,
      importe_iva: breakdown.iva_total,
      importe_exento: breakdown.exento,
      iva_breakdown: breakdown.breakdown.map((b) => ({
        id: b.rate === 21 ? 5 : b.rate === 10.5 ? 4 : b.rate === 27 ? 6 : 3,
        base: b.base,
        importe: b.iva,
      })),
    };

    let result;
    try {
      result = await provider.emit(emitInput);
    } catch (e) {
      const msg = e instanceof Error ? e.message : "Error desconocido AFIP";
      await supabaseAdmin.from("fiscal_logs").insert({
        company_id: sale.company_id,
        sale_id: sale.id,
        provider: "simulator",
        status: "error",
        request: emitInput as unknown as Json,
        error: msg,
      } as never);
      await supabase
        .from("sales")
        .update({ estado_fiscal: "error", error_fiscal: msg })
        .eq("id", sale.id);
      throw new Error(msg);
    }

    const numeroStr = `${String(punto_venta).padStart(5, "0")}-${String(numero).padStart(8, "0")}`;

    await supabaseAdmin.from("fiscal_logs").insert({
      company_id: sale.company_id,
      sale_id: sale.id,
      provider: "simulator",
      status: result.status,
      cae: result.cae,
      cae_vencimiento: result.cae_vencimiento,
      numero_comprobante: numeroStr,
      request: emitInput as unknown as Json,
      response: result.raw as unknown as Json,
    } as never);

    const { data: updated, error: uErr } = await supabase
      .from("sales")
      .update({
        tipo_comprobante: tipo,
        numero_comprobante: numeroStr,
        cae: result.cae,
        cae_vencimiento: result.cae_vencimiento,
        qr_fiscal: result.qr_url,
        estado_fiscal: result.status === "approved" ? "aprobado" : "error",
        error_fiscal: null,
        subtotal_neto: breakdown.neto,
        iva_21: breakdown.iva_21,
        iva_105: breakdown.iva_105,
        iva_27: breakdown.iva_27,
        exento: breakdown.exento,
        punto_venta,
      })
      .eq("id", sale.id)
      .select()
      .single();
    if (uErr) throw new Error(uErr.message);

    return { sale: updated, breakdown };
  });
