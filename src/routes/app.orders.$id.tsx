import { createFileRoute, useParams } from "@tanstack/react-router";
import { useEffect, useState, useCallback } from "react";
import { supabase } from "@/integrations/supabase/client";
import { GlassCard } from "@/components/GlassCard";
import { Button } from "@/components/ui/button";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { toast } from "sonner";
import { updateOrderStatus, assignDriver } from "@/server/orders.functions";
import { formatDate } from "@/lib/format";

export const Route = createFileRoute("/app/orders/$id")({ component: OrderManage });

const NEXT: Record<string, string[]> = {
  pending: ["confirmed", "cancelled"],
  confirmed: ["preparing", "cancelled"],
  preparing: ["ready", "cancelled"],
  ready: ["in_transit", "delivered"],
  in_transit: ["delivered"],
  delivered: [], cancelled: [],
};

function OrderManage() {
  const { id } = useParams({ from: "/app/orders/$id" });
  const [order, setOrder] = useState<Record<string, unknown> | null>(null);
  const [items, setItems] = useState<Array<Record<string, unknown>>>([]);
  const [events, setEvents] = useState<Array<Record<string, unknown>>>([]);
  const [drivers, setDrivers] = useState<Array<{ user_id: string; full_name: string | null }>>([]);
  const [driverId, setDriverId] = useState("");

  const load = useCallback(async () => {
    const { data: o } = await supabase.from("orders").select("*, customer:customers(name, phone, email)").eq("id", id).maybeSingle();
    setOrder(o as Record<string, unknown>);
    const { data: it } = await supabase.from("order_items").select("*").eq("order_id", id);
    setItems(it ?? []);
    const { data: ev } = await supabase.from("order_events").select("*").eq("order_id", id).order("created_at");
    setEvents(ev ?? []);
    if (o) {
      const { data: dr } = await supabase.rpc("get_company_users", { _company_id: (o as { company_id: string }).company_id });
      setDrivers((dr ?? []).filter((u: { role: string }) => u.role === "driver").map((u: { user_id: string; full_name: string | null }) => ({ user_id: u.user_id, full_name: u.full_name })));
    }
  }, [id]);

  useEffect(() => { load(); }, [load]);

  const advance = async (status: string) => {
    try { await updateOrderStatus({ data: { order_id: id, status: status as never } }); toast.success("Estado actualizado"); load(); }
    catch (e) { toast.error(e instanceof Error ? e.message : "Error"); }
  };
  const assign = async () => {
    if (!driverId) return;
    try { await assignDriver({ data: { order_id: id, driver_id: driverId } }); toast.success("Repartidor asignado"); load(); }
    catch (e) { toast.error(e instanceof Error ? e.message : "Error"); }
  };

  if (!order) return <div className="p-6">Cargando…</div>;
  const status = order.status as string;
  const customer = order.customer as { name?: string; phone?: string; email?: string } | null;

  return (
    <div className="p-4 md:p-6 max-w-4xl space-y-4">
      <header className="flex items-center justify-between flex-wrap gap-3">
        <div>
          <h1 className="text-2xl font-bold">Pedido #{(order.id as string).slice(0, 8)}</h1>
          <p className="text-sm text-muted-foreground">{formatDate(order.created_at as string)}</p>
        </div>
        <span className="text-sm px-3 py-1 rounded bg-primary/10 text-primary">{status}</span>
      </header>

      <div className="grid md:grid-cols-2 gap-4">
        <GlassCard>
          <h3 className="font-semibold mb-2">Cliente</h3>
          <p className="text-sm">{customer?.name}</p>
          {customer?.phone && <p className="text-xs text-muted-foreground">{customer.phone}</p>}
          {customer?.email && <p className="text-xs text-muted-foreground">{customer.email}</p>}
        </GlassCard>
        <GlassCard>
          <h3 className="font-semibold mb-2">Entrega</h3>
          <p className="text-sm">{order.delivery_method as string}</p>
          {(order.delivery_address as string | null) && <p className="text-xs text-muted-foreground">{order.delivery_address as string}</p>}
          {(order.notes as string | null) && <p className="text-xs mt-2">Notas: {order.notes as string}</p>}
        </GlassCard>
      </div>

      <GlassCard className="p-0 overflow-hidden">
        <table className="w-full text-sm">
          <thead className="bg-muted/30 text-xs"><tr className="text-left"><th className="px-4 py-2">Producto</th><th className="px-4 py-2 text-right">Cant.</th><th className="px-4 py-2 text-right">Precio</th><th className="px-4 py-2 text-right">Subtotal</th></tr></thead>
          <tbody>
            {items.map((i) => (
              <tr key={i.id as string} className="border-t border-border">
                <td className="px-4 py-2">{i.product_name as string}</td>
                <td className="px-4 py-2 text-right font-mono">{Number(i.qty)}</td>
                <td className="px-4 py-2 text-right font-mono">${Number(i.unit_price).toFixed(2)}</td>
                <td className="px-4 py-2 text-right font-mono">${Number(i.subtotal).toFixed(2)}</td>
              </tr>
            ))}
          </tbody>
          <tfoot className="bg-muted/30">
            <tr className="border-t border-border"><td colSpan={3} className="px-4 py-3 font-bold text-right">Total</td><td className="px-4 py-3 text-right font-mono font-bold">${Number(order.total).toFixed(2)}</td></tr>
          </tfoot>
        </table>
      </GlassCard>

      <GlassCard>
        <h3 className="font-semibold mb-3">Acciones</h3>
        <div className="flex flex-wrap gap-2">
          {(NEXT[status] ?? []).map((s) => (
            <Button key={s} onClick={() => advance(s)} variant={s === "cancelled" ? "destructive" : "default"}>{s}</Button>
          ))}
        </div>
        {(status === "ready" || status === "in_transit") && (order.delivery_method as string) === "delivery" && (
          <div className="mt-4 flex items-center gap-2">
            <Select value={driverId} onValueChange={setDriverId}>
              <SelectTrigger className="max-w-xs"><SelectValue placeholder="Asignar repartidor" /></SelectTrigger>
              <SelectContent>
                {drivers.map((d) => <SelectItem key={d.user_id} value={d.user_id}>{d.full_name ?? d.user_id.slice(0, 8)}</SelectItem>)}
                {drivers.length === 0 && <div className="p-2 text-xs text-muted-foreground">Sin repartidores. Asigná el rol "driver" desde Usuarios.</div>}
              </SelectContent>
            </Select>
            <Button onClick={assign} disabled={!driverId}>Asignar</Button>
          </div>
        )}
      </GlassCard>

      <GlassCard>
        <h3 className="font-semibold mb-3">Seguimiento</h3>
        <ol className="space-y-2">
          {events.map((e) => (
            <li key={e.id as string} className="flex gap-3 text-sm">
              <div className="size-2 rounded-full bg-primary mt-1.5" />
              <div className="flex-1">
                <p><strong>{e.status as string}</strong>{(e.note as string | null) ? ` — ${e.note as string}` : ""}</p>
                <p className="text-xs text-muted-foreground">{formatDate(e.created_at as string)}</p>
              </div>
            </li>
          ))}
        </ol>
      </GlassCard>
    </div>
  );
}