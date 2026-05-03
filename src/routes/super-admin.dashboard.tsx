import { createFileRoute } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { GlassCard } from "@/components/GlassCard";
import {
  Building2,
  CheckCircle2,
  Clock,
  XCircle,
  TrendingUp,
  Receipt,
  Loader2,
} from "lucide-react";
import { formatCurrency } from "@/lib/format";

export const Route = createFileRoute("/super-admin/dashboard")({
  component: DashboardPage,
});

interface Metrics {
  companies_total: number;
  companies_active: number;
  companies_trial: number;
  companies_inactive: number;
  companies_new_30d: number;
  sales_month_total: number;
  sales_month_count: number;
  top_companies: Array<{ id: string; name: string; revenue: number; sales_count: number }>;
}

function DashboardPage() {
  const [metrics, setMetrics] = useState<Metrics | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    supabase.rpc("get_global_metrics").then(({ data, error }) => {
      if (!error && data) setMetrics(data as unknown as Metrics);
      setLoading(false);
    });
  }, []);

  if (loading) {
    return (
      <div className="p-6 flex justify-center">
        <Loader2 className="size-6 animate-spin text-primary" />
      </div>
    );
  }

  if (!metrics) return <div className="p-6 text-muted-foreground">Sin datos</div>;

  const cards = [
    {
      label: "Empresas totales",
      value: metrics.companies_total,
      icon: Building2,
      tone: "text-primary",
    },
    { label: "Activas", value: metrics.companies_active, icon: CheckCircle2, tone: "text-success" },
    { label: "Trial", value: metrics.companies_trial, icon: Clock, tone: "text-warning" },
    {
      label: "Suspendidas",
      value: metrics.companies_inactive,
      icon: XCircle,
      tone: "text-destructive",
    },
  ];

  return (
    <div className="p-4 md:p-6 space-y-6">
      <header>
        <h1 className="text-2xl font-bold">Dashboard global</h1>
        <p className="text-sm text-muted-foreground">Visión general del sistema</p>
      </header>

      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        {cards.map((c) => {
          const Icon = c.icon;
          return (
            <GlassCard key={c.label}>
              <div className="flex items-center justify-between">
                <div>
                  <p className="text-xs text-muted-foreground">{c.label}</p>
                  <p className="text-2xl font-bold mt-1">{c.value}</p>
                </div>
                <Icon className={`size-8 ${c.tone}`} />
              </div>
            </GlassCard>
          );
        })}
      </div>

      <div className="grid gap-4 lg:grid-cols-2">
        <GlassCard>
          <div className="flex items-center gap-3 mb-3">
            <Receipt className="size-5 text-accent" />
            <h2 className="font-semibold">Ventas del mes</h2>
          </div>
          <p className="text-3xl font-bold">{formatCurrency(metrics.sales_month_total)}</p>
          <p className="text-xs text-muted-foreground mt-1">
            {metrics.sales_month_count} ventas registradas
          </p>
        </GlassCard>

        <GlassCard>
          <div className="flex items-center gap-3 mb-3">
            <TrendingUp className="size-5 text-primary" />
            <h2 className="font-semibold">Crecimiento (30d)</h2>
          </div>
          <p className="text-3xl font-bold">+{metrics.companies_new_30d}</p>
          <p className="text-xs text-muted-foreground mt-1">
            empresas nuevas en los últimos 30 días
          </p>
        </GlassCard>
      </div>

      <GlassCard>
        <h2 className="font-semibold mb-3">Top 5 empresas por facturación del mes</h2>
        <div className="space-y-2">
          {metrics.top_companies.length === 0 ? (
            <p className="text-sm text-muted-foreground">Sin ventas este mes</p>
          ) : (
            metrics.top_companies.map((c, i) => (
              <div
                key={c.id}
                className="flex items-center justify-between p-2 rounded-md bg-muted/20"
              >
                <div className="flex items-center gap-3 min-w-0">
                  <span className="size-7 rounded-full bg-primary/10 text-primary flex items-center justify-center text-xs font-mono">
                    {i + 1}
                  </span>
                  <div className="min-w-0">
                    <p className="text-sm font-medium truncate">{c.name}</p>
                    <p className="text-xs text-muted-foreground">{c.sales_count} ventas</p>
                  </div>
                </div>
                <p className="font-mono text-sm">{formatCurrency(c.revenue)}</p>
              </div>
            ))
          )}
        </div>
      </GlassCard>
    </div>
  );
}
