import { createFileRoute, useRouter, Link } from "@tanstack/react-router";
import { useEffect, useState, useCallback } from "react";
import { useAuth } from "@/lib/auth-context";
import { supabase } from "@/integrations/supabase/client";
import { useServerFn } from "@tanstack/react-start";
import { emitInvoice } from "@/server/invoicing.functions";
import { GlassCard } from "@/components/GlassCard";
import { Button } from "@/components/ui/button";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { formatCurrency, formatDate } from "@/lib/format";
import { ArrowLeft, Printer, FileCheck2 } from "lucide-react";
import { toast } from "sonner";

export const Route = createFileRoute("/app/sales/$id")({
  component: SaleDetail,
});

interface SaleRow {
  id: string;
  total: number;
  discount: number;
  payment_method: string;
  created_at: string;
  tipo_comprobante: string;
  numero_comprobante: string | null;
  cae: string | null;
  cae_vencimiento: string | null;
  qr_fiscal: string | null;
  estado_fiscal: string;
  error_fiscal: string | null;
  subtotal_neto: number;
  iva_21: number;
  iva_105: number;
  iva_27: number;
  exento: number;
  punto_venta: number | null;
  customer_id: string | null;
}

interface ItemRow {
  id: string;
  product_name: string;
  qty: number;
  unit_price: number;
}

function SaleDetail() {
  const { id } = Route.useParams();
  const { company } = useAuth();
  const router = useRouter();
  const emitInvoiceFn = useServerFn(emitInvoice);
  const [sale, setSale] = useState<SaleRow | null>(null);
  const [items, setItems] = useState<ItemRow[]>([]);
  const [customer, setCustomer] = useState<{ name: string; cuit: string | null; document: string | null } | null>(null);
  const [tipo, setTipo] = useState<"ticket" | "factura_a" | "factura_b" | "factura_c">("factura_c");
  const [emitting, setEmitting] = useState(false);

  const load = useCallback(async () => {
    if (!company) return;
    const { data: s } = await supabase
      .from("sales")
      .select("id,total,discount,payment_method,created_at,tipo_comprobante,numero_comprobante,cae,cae_vencimiento,qr_fiscal,estado_fiscal,error_fiscal,subtotal_neto,iva_21,iva_105,iva_27,exento,punto_venta,customer_id")
      .eq("id", id)
      .maybeSingle();
    if (s) setSale(s as SaleRow);
    const { data: it } = await supabase
      .from("sale_items")
      .select("id,product_name,qty,unit_price")
      .eq("sale_id", id);
    setItems((it ?? []) as ItemRow[]);
    if (s?.customer_id) {
      const { data: c } = await supabase
        .from("customers")
        .select("name, cuit, document")
        .eq("id", s.customer_id)
        .maybeSingle();
      if (c) setCustomer(c);
    }
  }, [company, id]);

  useEffect(() => { load(); }, [load]);

  const handleEmit = async () => {
    if (!sale) return;
    setEmitting(true);
    try {
      await emitInvoiceFn({ data: { sale_id: sale.id, tipo_comprobante: tipo } });
      toast.success("Comprobante emitido");
      load();
    } catch (e: unknown) {
      toast.error(e instanceof Error ? e.message : "Error al emitir");
    } finally {
      setEmitting(false);
    }
  };

  if (!sale) return <div className="p-6 text-sm text-muted-foreground">Cargando…</div>;

  const tipoLabel: Record<string, string> = {
    ticket: "Ticket no fiscal",
    factura_a: "Factura A",
    factura_b: "Factura B",
    factura_c: "Factura C",
  };

  const isInvoiced = sale.estado_fiscal === "aprobado";

  return (
    <div className="p-4 md:p-6 space-y-4 max-w-4xl mx-auto print:p-0">
      <div className="flex items-center justify-between gap-2 print:hidden">
        <Button variant="ghost" size="sm" asChild>
          <Link to="/app/sales"><ArrowLeft className="size-4 mr-2" /> Volver</Link>
        </Button>
        <div className="flex gap-2">
          <Button variant="outline" size="sm" onClick={() => window.print()}>
            <Printer className="size-4 mr-2" /> Imprimir
          </Button>
        </div>
      </div>

      <GlassCard className="space-y-3">
        <div className="flex justify-between items-start flex-wrap gap-3">
          <div>
            <p className="text-xs text-muted-foreground">{tipoLabel[sale.tipo_comprobante] ?? sale.tipo_comprobante}</p>
            <h1 className="text-2xl font-bold">{sale.numero_comprobante ?? `Venta #${sale.id.slice(0, 8)}`}</h1>
            <p className="text-xs text-muted-foreground">{formatDate(sale.created_at)}</p>
          </div>
          <div className="text-right">
            <p className="text-xs text-muted-foreground">Total</p>
            <p className="text-3xl font-mono font-bold text-gradient">{formatCurrency(sale.total)}</p>
            <p className="text-xs text-muted-foreground capitalize">Pago: {sale.payment_method === "cash" ? "Efectivo" : "Débito"}</p>
          </div>
        </div>
        {customer && (
          <div className="text-sm border-t border-border pt-2">
            <span className="text-muted-foreground">Cliente: </span>
            <span className="font-medium">{customer.name}</span>
            {customer.cuit && <span className="text-muted-foreground"> · CUIT {customer.cuit}</span>}
            {customer.document && !customer.cuit && <span className="text-muted-foreground"> · DNI {customer.document}</span>}
          </div>
        )}
      </GlassCard>

      <GlassCard>
        <h2 className="font-semibold mb-2">Detalle</h2>
        <table className="w-full text-sm">
          <thead>
            <tr className="text-left text-xs text-muted-foreground border-b border-border">
              <th className="py-2">Producto</th>
              <th className="py-2 text-center">Cant.</th>
              <th className="py-2 text-right">Precio</th>
              <th className="py-2 text-right">Subtotal</th>
            </tr>
          </thead>
          <tbody>
            {items.map((i) => (
              <tr key={i.id} className="border-b border-border">
                <td className="py-2">{i.product_name}</td>
                <td className="py-2 text-center font-mono">{i.qty}</td>
                <td className="py-2 text-right font-mono">{formatCurrency(i.unit_price)}</td>
                <td className="py-2 text-right font-mono">{formatCurrency(i.qty * i.unit_price)}</td>
              </tr>
            ))}
          </tbody>
        </table>
        {isInvoiced && (sale.iva_21 + sale.iva_105 + sale.iva_27 + sale.exento) > 0 && (
          <div className="mt-4 grid grid-cols-2 md:grid-cols-5 gap-2 text-sm">
            <div className="glass rounded p-2"><p className="text-xs text-muted-foreground">Neto</p><p className="font-mono">{formatCurrency(sale.subtotal_neto)}</p></div>
            <div className="glass rounded p-2"><p className="text-xs text-muted-foreground">IVA 21%</p><p className="font-mono">{formatCurrency(sale.iva_21)}</p></div>
            <div className="glass rounded p-2"><p className="text-xs text-muted-foreground">IVA 10,5%</p><p className="font-mono">{formatCurrency(sale.iva_105)}</p></div>
            <div className="glass rounded p-2"><p className="text-xs text-muted-foreground">IVA 27%</p><p className="font-mono">{formatCurrency(sale.iva_27)}</p></div>
            <div className="glass rounded p-2"><p className="text-xs text-muted-foreground">Exento</p><p className="font-mono">{formatCurrency(sale.exento)}</p></div>
          </div>
        )}
      </GlassCard>

      {isInvoiced ? (
        <GlassCard className="space-y-2">
          <h2 className="font-semibold flex items-center gap-2"><FileCheck2 className="size-4 text-success" /> Información fiscal</h2>
          <div className="grid grid-cols-2 md:grid-cols-4 gap-3 text-sm">
            <div><p className="text-xs text-muted-foreground">CAE</p><p className="font-mono">{sale.cae}</p></div>
            <div><p className="text-xs text-muted-foreground">Vto. CAE</p><p className="font-mono">{sale.cae_vencimiento}</p></div>
            <div><p className="text-xs text-muted-foreground">Pto. Venta</p><p className="font-mono">{sale.punto_venta}</p></div>
            <div><p className="text-xs text-muted-foreground">Estado</p><p className="font-mono uppercase text-success">{sale.estado_fiscal}</p></div>
          </div>
          {sale.qr_fiscal && (
            <div className="flex justify-center pt-2">
              <img
                alt="QR fiscal"
                src={`https://api.qrserver.com/v1/create-qr-code/?size=180x180&data=${encodeURIComponent(sale.qr_fiscal)}`}
                className="rounded bg-white p-2"
              />
            </div>
          )}
        </GlassCard>
      ) : (
        <GlassCard className="space-y-3 print:hidden">
          <h2 className="font-semibold">Emitir comprobante fiscal</h2>
          {sale.error_fiscal && <p className="text-xs text-destructive">{sale.error_fiscal}</p>}
          <div className="flex gap-2 items-end flex-wrap">
            <div className="flex-1 min-w-[200px]">
              <Select value={tipo} onValueChange={(v) => setTipo(v as typeof tipo)}>
                <SelectTrigger><SelectValue /></SelectTrigger>
                <SelectContent>
                  <SelectItem value="factura_c">Factura C</SelectItem>
                  <SelectItem value="factura_b">Factura B</SelectItem>
                  <SelectItem value="factura_a">Factura A</SelectItem>
                </SelectContent>
              </Select>
            </div>
            <Button onClick={handleEmit} disabled={emitting}>
              {emitting ? "Emitiendo…" : "Emitir comprobante"}
            </Button>
          </div>
        </GlassCard>
      )}
    </div>
  );
}
