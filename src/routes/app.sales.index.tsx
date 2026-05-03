import { createFileRoute, Link } from "@tanstack/react-router";
import { useEffect, useState, useCallback, useMemo } from "react";
import { useAuth } from "@/lib/auth-context";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { GlassCard } from "@/components/GlassCard";
import { formatCurrency, formatDate } from "@/lib/format";
import { Download, FileText, Receipt as ReceiptIcon } from "lucide-react";
import * as XLSX from "xlsx";

export const Route = createFileRoute("/app/sales/")({
  component: SalesPage,
});

interface Sale {
  id: string;
  total: number;
  payment_method: string;
  created_at: string;
  cashier_id: string | null;
  tipo_comprobante: string;
  numero_comprobante: string | null;
  estado_fiscal: string;
  subtotal_neto: number;
  iva_21: number;
  iva_105: number;
  iva_27: number;
  exento: number;
}

const TIPO_LABEL: Record<string, string> = {
  ticket: "Ticket",
  factura_a: "Factura A",
  factura_b: "Factura B",
  factura_c: "Factura C",
};

function startOfMonth() {
  const d = new Date();
  return new Date(d.getFullYear(), d.getMonth(), 1).toISOString().slice(0, 10);
}
function todayISO() {
  return new Date().toISOString().slice(0, 10);
}

function SalesPage() {
  const { company } = useAuth();
  const [sales, setSales] = useState<Sale[]>([]);
  const [from, setFrom] = useState(startOfMonth());
  const [to, setTo] = useState(todayISO());
  const [tipo, setTipo] = useState<string>("all");
  const [pago, setPago] = useState<string>("all");

  const load = useCallback(async () => {
    if (!company) return;
    const fromIso = new Date(from + "T00:00:00").toISOString();
    const toIso = new Date(to + "T23:59:59").toISOString();
    let q = supabase
      .from("sales")
      .select("id,total,payment_method,created_at,cashier_id,tipo_comprobante,numero_comprobante,estado_fiscal,subtotal_neto,iva_21,iva_105,iva_27,exento")
      .eq("company_id", company.id)
      .gte("created_at", fromIso)
      .lte("created_at", toIso)
      .order("created_at", { ascending: false })
      .limit(1000);
    if (tipo !== "all") q = q.eq("tipo_comprobante", tipo);
    if (pago !== "all") q = q.eq("payment_method", pago as "cash" | "debit");
    const { data } = await q;
    setSales((data ?? []) as Sale[]);
  }, [company, from, to, tipo, pago]);

  useEffect(() => { load(); }, [load]);

  const kpis = useMemo(() => {
    let total = 0, neto = 0, iva = 0, count = sales.length;
    for (const s of sales) {
      total += Number(s.total);
      neto += Number(s.subtotal_neto);
      iva += Number(s.iva_21) + Number(s.iva_105) + Number(s.iva_27);
    }
    return { total, neto, iva, count, ticketAvg: count > 0 ? total / count : 0 };
  }, [sales]);

  const exportXlsx = () => {
    const ws = XLSX.utils.json_to_sheet(
      sales.map((s) => ({
        Fecha: formatDate(s.created_at),
        Tipo: TIPO_LABEL[s.tipo_comprobante] ?? s.tipo_comprobante,
        Numero: s.numero_comprobante ?? "",
        Pago: s.payment_method === "cash" ? "Efectivo" : "Débito",
        Neto: s.subtotal_neto,
        "IVA 21": s.iva_21,
        "IVA 10.5": s.iva_105,
        "IVA 27": s.iva_27,
        Exento: s.exento,
        Total: s.total,
        Estado: s.estado_fiscal,
      })),
    );
    const wb = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(wb, ws, "Ventas");
    XLSX.writeFile(wb, `ventas_${from}_${to}.xlsx`);
  };

  return (
    <div className="p-4 md:p-6 space-y-4">
      <div className="flex items-center justify-between flex-wrap gap-3">
        <div>
          <h1 className="text-2xl font-bold">Historial de ventas</h1>
          <p className="text-sm text-muted-foreground">{kpis.count} ventas · Total {formatCurrency(kpis.total)}</p>
        </div>
        <Button variant="outline" onClick={exportXlsx}><Download className="size-4 mr-2" />Exportar Excel</Button>
      </div>

      <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
        <GlassCard><p className="text-xs text-muted-foreground">Total bruto</p><p className="text-xl font-bold font-mono">{formatCurrency(kpis.total)}</p></GlassCard>
        <GlassCard><p className="text-xs text-muted-foreground">Neto</p><p className="text-xl font-bold font-mono">{formatCurrency(kpis.neto)}</p></GlassCard>
        <GlassCard><p className="text-xs text-muted-foreground">IVA débito</p><p className="text-xl font-bold font-mono">{formatCurrency(kpis.iva)}</p></GlassCard>
        <GlassCard><p className="text-xs text-muted-foreground">Ticket promedio</p><p className="text-xl font-bold font-mono">{formatCurrency(kpis.ticketAvg)}</p></GlassCard>
      </div>

      <GlassCard className="grid grid-cols-2 md:grid-cols-5 gap-2 items-end">
        <div><label className="text-xs text-muted-foreground">Desde</label><Input type="date" value={from} onChange={(e) => setFrom(e.target.value)} /></div>
        <div><label className="text-xs text-muted-foreground">Hasta</label><Input type="date" value={to} onChange={(e) => setTo(e.target.value)} /></div>
        <div>
          <label className="text-xs text-muted-foreground">Tipo</label>
          <Select value={tipo} onValueChange={setTipo}>
            <SelectTrigger><SelectValue /></SelectTrigger>
            <SelectContent>
              <SelectItem value="all">Todos</SelectItem>
              <SelectItem value="ticket">Ticket</SelectItem>
              <SelectItem value="factura_a">Factura A</SelectItem>
              <SelectItem value="factura_b">Factura B</SelectItem>
              <SelectItem value="factura_c">Factura C</SelectItem>
            </SelectContent>
          </Select>
        </div>
        <div>
          <label className="text-xs text-muted-foreground">Pago</label>
          <Select value={pago} onValueChange={setPago}>
            <SelectTrigger><SelectValue /></SelectTrigger>
            <SelectContent>
              <SelectItem value="all">Todos</SelectItem>
              <SelectItem value="cash">Efectivo</SelectItem>
              <SelectItem value="debit">Débito</SelectItem>
            </SelectContent>
          </Select>
        </div>
        <div className="text-xs text-muted-foreground self-end pb-2">{sales.length} resultados</div>
      </GlassCard>

      <GlassCard className="p-0 overflow-hidden">
        <div className="overflow-auto">
          <table className="w-full text-sm">
            <thead className="bg-muted/30 text-xs text-muted-foreground">
              <tr className="text-left">
                <th className="px-3 py-2">Fecha</th>
                <th className="px-3 py-2">Comprobante</th>
                <th className="px-3 py-2">Pago</th>
                <th className="px-3 py-2 text-right">Total</th>
                <th className="px-3 py-2 text-center">Estado</th>
                <th className="px-3 py-2"></th>
              </tr>
            </thead>
            <tbody>
              {sales.map((s) => (
                <tr key={s.id} className="border-t border-border hover:bg-muted/20">
                  <td className="px-3 py-2 font-mono text-xs">{formatDate(s.created_at)}</td>
                  <td className="px-3 py-2">
                    <div className="flex items-center gap-2">
                      {s.tipo_comprobante === "ticket"
                        ? <ReceiptIcon className="size-3 text-muted-foreground" />
                        : <FileText className="size-3 text-primary" />}
                      <span className="text-xs">{TIPO_LABEL[s.tipo_comprobante] ?? s.tipo_comprobante}</span>
                      {s.numero_comprobante && <span className="text-xs font-mono text-muted-foreground">{s.numero_comprobante}</span>}
                    </div>
                  </td>
                  <td className="px-3 py-2"><span className="text-xs">{s.payment_method === "cash" ? "Efectivo" : "Débito"}</span></td>
                  <td className="px-3 py-2 text-right font-mono font-semibold">{formatCurrency(s.total)}</td>
                  <td className="px-3 py-2 text-center">
                    {s.estado_fiscal === "aprobado" && <span className="text-xs px-2 py-0.5 rounded bg-success/10 text-success">Aprobado</span>}
                    {s.estado_fiscal === "pendiente" && <span className="text-xs px-2 py-0.5 rounded bg-muted text-muted-foreground">Pendiente</span>}
                    {s.estado_fiscal === "error" && <span className="text-xs px-2 py-0.5 rounded bg-destructive/10 text-destructive">Error</span>}
                  </td>
                  <td className="px-3 py-2 text-right">
                    <Button asChild size="sm" variant="ghost">
                      <Link to="/app/sales/$id" params={{ id: s.id }}>Ver</Link>
                    </Button>
                  </td>
                </tr>
              ))}
              {sales.length === 0 && (
                <tr><td colSpan={6} className="px-4 py-10 text-center text-muted-foreground">Sin ventas en el período</td></tr>
              )}
            </tbody>
          </table>
        </div>
      </GlassCard>
    </div>
  );
}
