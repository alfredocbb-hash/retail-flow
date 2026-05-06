import { createFileRoute, Link, useParams } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/lib/auth-context";
import { GlassCard } from "@/components/GlassCard";
import { formatDate } from "@/lib/format";

export const Route = createFileRoute("/portal/$slug/orders")({ component: MyOrders });

interface OrderRow { id: string; status: string; total: number; created_at: string; }

function MyOrders() {
  const { slug } = useParams({ from: "/portal/$slug/orders" });
  const { user } = useAuth();
  const [items, setItems] = useState<OrderRow[]>([]);

  useEffect(() => {
    if (!user) return;
    supabase.from("orders").select("id, status, total, created_at").order("created_at", { ascending: false })
      .then(({ data }) => setItems((data ?? []) as OrderRow[]));
  }, [user]);

  if (!user) return <p>Iniciá sesión.</p>;

  return (
    <div className="space-y-4 max-w-3xl">
      <h1 className="text-2xl font-bold">Mis pedidos</h1>
      {items.length === 0 ? <p className="text-muted-foreground">Aún no hiciste pedidos.</p> : (
        <div className="space-y-2">
          {items.map((o) => (
            <Link key={o.id} to="/portal/$slug/orders/$id" params={{ slug, id: o.id }}>
              <GlassCard className="flex items-center justify-between hover:border-primary transition">
                <div>
                  <p className="font-medium">#{o.id.slice(0, 8)}</p>
                  <p className="text-xs text-muted-foreground">{formatDate(o.created_at)}</p>
                </div>
                <div className="text-right">
                  <p className="font-mono font-semibold">${Number(o.total).toFixed(2)}</p>
                  <span className="text-xs px-2 py-0.5 rounded bg-primary/10 text-primary">{o.status}</span>
                </div>
              </GlassCard>
            </Link>
          ))}
        </div>
      )}
    </div>
  );
}