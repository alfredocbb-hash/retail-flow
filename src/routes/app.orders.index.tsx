import { createFileRoute, Link } from "@tanstack/react-router";
import { useEffect, useState, useCallback } from "react";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/lib/auth-context";
import { GlassCard } from "@/components/GlassCard";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { formatDate } from "@/lib/format";

export const Route = createFileRoute("/app/orders/")({ component: OrdersInbox });

const STATUSES = ["all", "pending", "confirmed", "preparing", "ready", "in_transit", "delivered", "cancelled"] as const;

interface OrderRow {
  id: string; status: string; total: number; created_at: string;
  delivery_method: string; customer_id: string;
  customer?: { name: string } | null;
}

function OrdersInbox() {
  const { company } = useAuth();
  const [items, setItems] = useState<OrderRow[]>([]);
  const [filter, setFilter] = useState<string>("all");

  const load = useCallback(async () => {
    if (!company) return;
    let q = supabase.from("orders")
      .select("id, status, total, created_at, delivery_method, customer_id, customer:customers(name)")
      .eq("company_id", company.id).order("created_at", { ascending: false });
    if (filter !== "all") q = q.eq("status", filter as never);
    const { data } = await q;
    setItems((data ?? []) as unknown as OrderRow[]);
  }, [company, filter]);

  useEffect(() => { load(); }, [load]);

  return (
    <div className="p-4 md:p-6 space-y-4">
      <header className="flex items-center justify-between flex-wrap gap-3">
        <div>
          <h1 className="text-2xl font-bold">Pedidos</h1>
          <p className="text-sm text-muted-foreground">{items.length} en lista</p>
        </div>
        <Select value={filter} onValueChange={setFilter}>
          <SelectTrigger className="w-48"><SelectValue /></SelectTrigger>
          <SelectContent>
            {STATUSES.map((s) => <SelectItem key={s} value={s}>{s}</SelectItem>)}
          </SelectContent>
        </Select>
      </header>

      <GlassCard className="p-0 overflow-hidden">
        <table className="w-full text-sm">
          <thead className="bg-muted/30 text-xs">
            <tr className="text-left">
              <th className="px-4 py-2">#</th><th className="px-4 py-2">Cliente</th>
              <th className="px-4 py-2">Entrega</th><th className="px-4 py-2">Estado</th>
              <th className="px-4 py-2 text-right">Total</th><th className="px-4 py-2">Fecha</th>
            </tr>
          </thead>
          <tbody>
            {items.map((o) => (
              <tr key={o.id} className="border-t border-border hover:bg-muted/20">
                <td className="px-4 py-2 font-mono text-xs">
                  <Link to="/app/orders/$id" params={{ id: o.id }} className="text-primary">#{o.id.slice(0, 8)}</Link>
                </td>
                <td className="px-4 py-2">{o.customer?.name ?? "—"}</td>
                <td className="px-4 py-2 text-xs">{o.delivery_method}</td>
                <td className="px-4 py-2"><span className="text-xs px-2 py-0.5 rounded bg-primary/10 text-primary">{o.status}</span></td>
                <td className="px-4 py-2 font-mono text-right">${Number(o.total).toFixed(2)}</td>
                <td className="px-4 py-2 text-xs text-muted-foreground">{formatDate(o.created_at)}</td>
              </tr>
            ))}
            {items.length === 0 && <tr><td colSpan={6} className="px-4 py-10 text-center text-muted-foreground">Sin pedidos</td></tr>}
          </tbody>
        </table>
      </GlassCard>
    </div>
  );
}