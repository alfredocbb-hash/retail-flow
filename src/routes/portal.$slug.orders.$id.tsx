import { createFileRoute, useParams } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { GlassCard } from "@/components/GlassCard";
import { formatDate } from "@/lib/format";

export const Route = createFileRoute("/portal/$slug/orders/$id")({ component: OrderDetail });

interface Order { id: string; status: string; total: number; subtotal: number; discount: number; delivery_method: string; delivery_address: string | null; notes: string | null; created_at: string; }
interface Item { id: string; product_name: string; qty: number; unit_price: number; subtotal: number; }
interface Event { id: string; status: string; note: string | null; created_at: string; }

function OrderDetail() {
  const { id } = useParams({ from: "/portal/$slug/orders/$id" });
  const [order, setOrder] = useState<Order | null>(null);
  const [items, setItems] = useState<Item[]>([]);
  const [events, setEvents] = useState<Event[]>([]);

  useEffect(() => {
    supabase.from("orders").select("*").eq("id", id).maybeSingle().then(({ data }) => setOrder(data as Order));
    supabase.from("order_items").select("*").eq("order_id", id).then(({ data }) => setItems((data ?? []) as Item[]));
    supabase.from("order_events").select("*").eq("order_id", id).order("created_at", { ascending: true })
      .then(({ data }) => setEvents((data ?? []) as Event[]));

    const ch = supabase.channel(`order-${id}`)
      .on("postgres_changes", { event: "*", schema: "public", table: "order_events", filter: `order_id=eq.${id}` },
        () => supabase.from("order_events").select("*").eq("order_id", id).order("created_at", { ascending: true })
          .then(({ data }) => setEvents((data ?? []) as Event[])))
      .on("postgres_changes", { event: "UPDATE", schema: "public", table: "orders", filter: `id=eq.${id}` },
        (p) => setOrder((o) => o ? { ...o, ...(p.new as Order) } : o))
      .subscribe();
    return () => { supabase.removeChannel(ch); };
  }, [id]);

  if (!order) return <p>Cargando…</p>;

  return (
    <div className="max-w-3xl space-y-4">
      <h1 className="text-2xl font-bold">Pedido #{order.id.slice(0, 8)}</h1>
      <GlassCard>
        <div className="flex items-center justify-between mb-3">
          <span className="text-xs px-2 py-0.5 rounded bg-primary/10 text-primary">{order.status}</span>
          <span className="text-xs text-muted-foreground">{formatDate(order.created_at)}</span>
        </div>
        <p className="text-sm">Entrega: <strong>{order.delivery_method === "delivery" ? "Domicilio" : "Retiro"}</strong></p>
        {order.delivery_address && <p className="text-sm text-muted-foreground">{order.delivery_address}</p>}
        {order.notes && <p className="text-sm mt-2">Notas: {order.notes}</p>}
      </GlassCard>

      <GlassCard className="p-0 overflow-hidden">
        <table className="w-full text-sm">
          <thead className="bg-muted/30 text-xs"><tr><th className="text-left px-4 py-2">Producto</th><th className="text-right px-4 py-2">Cant.</th><th className="text-right px-4 py-2">Precio</th><th className="text-right px-4 py-2">Subtotal</th></tr></thead>
          <tbody>
            {items.map((i) => (
              <tr key={i.id} className="border-t border-border">
                <td className="px-4 py-2">{i.product_name}</td>
                <td className="px-4 py-2 text-right font-mono">{i.qty}</td>
                <td className="px-4 py-2 text-right font-mono">${Number(i.unit_price).toFixed(2)}</td>
                <td className="px-4 py-2 text-right font-mono">${Number(i.subtotal).toFixed(2)}</td>
              </tr>
            ))}
          </tbody>
          <tfoot className="bg-muted/30">
            {order.discount > 0 && <tr><td colSpan={3} className="px-4 py-2 text-right">Descuento</td><td className="px-4 py-2 text-right font-mono">-${Number(order.discount).toFixed(2)}</td></tr>}
            <tr className="border-t border-border"><td colSpan={3} className="px-4 py-3 font-bold text-right">Total</td><td className="px-4 py-3 text-right font-mono font-bold">${Number(order.total).toFixed(2)}</td></tr>
          </tfoot>
        </table>
      </GlassCard>

      <GlassCard>
        <h3 className="font-semibold mb-3">Seguimiento</h3>
        <ol className="space-y-2">
          {events.map((e) => (
            <li key={e.id} className="flex gap-3 text-sm">
              <div className="size-2 rounded-full bg-primary mt-1.5" />
              <div className="flex-1">
                <p><strong>{e.status}</strong>{e.note ? ` — ${e.note}` : ""}</p>
                <p className="text-xs text-muted-foreground">{formatDate(e.created_at)}</p>
              </div>
            </li>
          ))}
          {events.length === 0 && <p className="text-sm text-muted-foreground">Sin eventos aún.</p>}
        </ol>
      </GlassCard>
    </div>
  );
}