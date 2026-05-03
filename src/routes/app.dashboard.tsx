import { createFileRoute } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { useAuth } from "@/lib/auth-context";
import { useBranch } from "@/lib/branch-context";
import { supabase } from "@/integrations/supabase/client";
import { GlassCard } from "@/components/GlassCard";
import { formatCurrency, formatNumber } from "@/lib/format";
import {
  LineChart,
  Line,
  BarChart,
  Bar,
  PieChart,
  Pie,
  Cell,
  ResponsiveContainer,
  XAxis,
  YAxis,
  Tooltip,
  CartesianGrid,
} from "recharts";
import { TrendingUp, ShoppingBag, AlertTriangle, DollarSign, FileText } from "lucide-react";
import { Button } from "@/components/ui/button";

export const Route = createFileRoute("/app/dashboard")({
  component: Dashboard,
});

interface DashRow {
  total: string | number;
  created_at: string;
  payment_method: string;
  iva_21?: string | number;
  iva_105?: string | number;
  iva_27?: string | number;
}
interface ItemRow {
  product_name: string;
  qty: string | number;
  profit: string | number;
}

function Dashboard() {
  const { company } = useAuth();
  const { activeBranch, branches } = useBranch();
  const [allBranches, setAllBranches] = useState(false);
  const branchFilter = !allBranches && activeBranch ? activeBranch.id : null;
  const [todaySales, setTodaySales] = useState(0);
  const [todayCount, setTodayCount] = useState(0);
  const [todayMargin, setTodayMargin] = useState(0);
  const [monthIva, setMonthIva] = useState(0);
  const [criticalStock, setCriticalStock] = useState<{ id: string; name: string; stock: number; min_stock: number }[]>([]);
  const [series, setSeries] = useState<{ date: string; total: number }[]>([]);
  const [topProducts, setTopProducts] = useState<{ name: string; qty: number }[]>([]);
  const [paymentDist, setPaymentDist] = useState<{ name: string; value: number }[]>([]);

  useEffect(() => {
    if (!company) return;
    const today = new Date();
    today.setHours(0, 0, 0, 0);
    const since = new Date();
    since.setDate(since.getDate() - 30);
    since.setHours(0, 0, 0, 0);

    (async () => {
      let salesQ = supabase
        .from("sales")
        .select("total, created_at, payment_method, iva_21, iva_105, iva_27")
        .eq("company_id", company.id)
        .gte("created_at", since.toISOString());
      if (branchFilter) salesQ = salesQ.eq("branch_id", branchFilter);
      const { data: salesData } = await salesQ;

      const sales = (salesData ?? []) as DashRow[];
      const todayList = sales.filter((s) => new Date(s.created_at) >= today);
      const sumToday = todayList.reduce((a, s) => a + Number(s.total), 0);
      setTodaySales(sumToday);
      setTodayCount(todayList.length);

      // IVA débito del mes corriente
      const monthStart = new Date();
      monthStart.setDate(1);
      monthStart.setHours(0, 0, 0, 0);
      const monthList = sales.filter((s) => new Date(s.created_at) >= monthStart);
      const ivaSum = monthList.reduce(
        (a, s) => a + Number(s.iva_21 ?? 0) + Number(s.iva_105 ?? 0) + Number(s.iva_27 ?? 0),
        0,
      );
      setMonthIva(ivaSum);

      // build series last 30 days
      const map = new Map<string, number>();
      for (let i = 0; i < 30; i++) {
        const d = new Date();
        d.setDate(d.getDate() - (29 - i));
        const key = d.toISOString().slice(0, 10);
        map.set(key, 0);
      }
      sales.forEach((s) => {
        const key = new Date(s.created_at).toISOString().slice(0, 10);
        if (map.has(key)) map.set(key, (map.get(key) ?? 0) + Number(s.total));
      });
      setSeries(Array.from(map, ([date, total]) => ({ date: date.slice(5), total })));

      // payment distribution
      const pay = new Map<string, number>();
      todayList.forEach((s) => pay.set(s.payment_method, (pay.get(s.payment_method) ?? 0) + Number(s.total)));
      const payLabels: Record<string, string> = { cash: "Efectivo", debit: "Débito" };
      setPaymentDist(Array.from(pay, ([name, value]) => ({ name: payLabels[name] ?? name, value })));

      // today margin + top products via sale_items
      let itemsQ = supabase
        .from("sale_items")
        .select("product_name, qty, profit, created_at")
        .eq("company_id", company.id)
        .gte("created_at", since.toISOString());
      if (branchFilter) itemsQ = itemsQ.eq("branch_id", branchFilter);
      const { data: itemsData } = await itemsQ;
      const items = (itemsData ?? []) as (ItemRow & { created_at: string })[];
      const margin = items
        .filter((i) => new Date(i.created_at) >= today)
        .reduce((a, i) => a + Number(i.profit), 0);
      setTodayMargin(margin);

      const topMap = new Map<string, number>();
      items.forEach((i) => topMap.set(i.product_name, (topMap.get(i.product_name) ?? 0) + Number(i.qty)));
      const top = Array.from(topMap, ([name, qty]) => ({ name, qty }))
        .sort((a, b) => b.qty - a.qty)
        .slice(0, 5);
      setTopProducts(top);

      // critical stock — agregado desde branch_stock (filtrado por sucursal si corresponde)
      let stockQ = supabase
        .from("branch_stock")
        .select("product_id, stock, min_stock, products!inner(id, name, company_id, active)")
        .eq("products.company_id", company.id)
        .eq("products.active", true);
      if (branchFilter) stockQ = stockQ.eq("branch_id", branchFilter);
      const { data: stockData } = await stockQ;
      type SR = { product_id: string; stock: number; min_stock: number; products: { id: string; name: string } };
      const stockRows = (stockData ?? []) as unknown as SR[];
      const agg = new Map<string, { id: string; name: string; stock: number; min_stock: number }>();
      for (const r of stockRows) {
        const cur = agg.get(r.product_id) ?? { id: r.products.id, name: r.products.name, stock: 0, min_stock: 0 };
        cur.stock += Number(r.stock);
        cur.min_stock = Math.max(cur.min_stock, Number(r.min_stock));
        agg.set(r.product_id, cur);
      }
      const crit = Array.from(agg.values())
        .filter((p) => p.min_stock > 0 && p.stock <= p.min_stock)
        .sort((a, b) => a.stock - b.stock)
        .slice(0, 10);
      setCriticalStock(crit);
    })();
  }, [company, branchFilter]);

  const COLORS = ["oklch(0.82 0.15 210)", "oklch(0.78 0.2 155)", "oklch(0.75 0.18 80)"];
  const ticket = todayCount > 0 ? todaySales / todayCount : 0;

  return (
    <div className="p-4 md:p-6 space-y-6">
      <div>
        <h1 className="text-2xl font-bold">Dashboard</h1>
        <p className="text-sm text-muted-foreground">
          Resumen de tu operación · {branchFilter ? `Sucursal: ${activeBranch?.name}` : "Todas las sucursales"}
          {branches.length > 1 && (
            <Button variant="link" size="sm" className="h-auto p-0 ml-2 text-xs"
              onClick={() => setAllBranches((v) => !v)}>
              {allBranches ? "Filtrar por sucursal activa" : "Ver todas las sucursales"}
            </Button>
          )}
        </p>
      </div>

      <div className="grid gap-4 grid-cols-2 lg:grid-cols-5">
        <KPI icon={DollarSign} label="Ventas hoy" value={formatCurrency(todaySales)} color="text-primary" />
        <KPI icon={ShoppingBag} label="Tickets hoy" value={formatNumber(todayCount)} color="text-accent" />
        <KPI icon={TrendingUp} label="Margen hoy" value={formatCurrency(todayMargin)} color="text-success" />
        <KPI icon={FileText} label="IVA débito mes" value={formatCurrency(monthIva)} color="text-primary" />
        <KPI icon={AlertTriangle} label="Stock crítico" value={formatNumber(criticalStock.length)} color="text-warning" />
      </div>

      <div className="grid gap-4 lg:grid-cols-3">
        <GlassCard className="lg:col-span-2 h-80">
          <h3 className="font-semibold mb-3">Ventas últimos 30 días</h3>
          <ResponsiveContainer width="100%" height="90%">
            <LineChart data={series}>
              <CartesianGrid strokeDasharray="3 3" stroke="oklch(1 0 0 / 8%)" />
              <XAxis dataKey="date" stroke="oklch(0.68 0.02 250)" fontSize={11} />
              <YAxis stroke="oklch(0.68 0.02 250)" fontSize={11} />
              <Tooltip
                contentStyle={{ background: "oklch(0.18 0.03 260)", border: "1px solid oklch(1 0 0 / 10%)", borderRadius: 8 }}
                formatter={(v: number) => formatCurrency(v)}
              />
              <Line type="monotone" dataKey="total" stroke="oklch(0.82 0.15 210)" strokeWidth={2} dot={false} />
            </LineChart>
          </ResponsiveContainer>
        </GlassCard>

        <GlassCard className="h-80">
          <h3 className="font-semibold mb-3">Métodos de pago (hoy)</h3>
          <ResponsiveContainer width="100%" height="90%">
            <PieChart>
              <Pie data={paymentDist} dataKey="value" nameKey="name" innerRadius={50} outerRadius={80}>
                {paymentDist.map((_, i) => <Cell key={i} fill={COLORS[i % COLORS.length]} />)}
              </Pie>
              <Tooltip formatter={(v: number) => formatCurrency(v)} contentStyle={{ background: "oklch(0.18 0.03 260)", border: "1px solid oklch(1 0 0 / 10%)", borderRadius: 8 }} />
            </PieChart>
          </ResponsiveContainer>
          <p className="text-center text-sm text-muted-foreground">Ticket promedio: <span className="text-foreground font-mono">{formatCurrency(ticket)}</span></p>
        </GlassCard>
      </div>

      <div className="grid gap-4 lg:grid-cols-2">
        <GlassCard className="h-80">
          <h3 className="font-semibold mb-3">Top 5 productos (30 días)</h3>
          <ResponsiveContainer width="100%" height="90%">
            <BarChart data={topProducts} layout="vertical">
              <CartesianGrid strokeDasharray="3 3" stroke="oklch(1 0 0 / 8%)" />
              <XAxis type="number" stroke="oklch(0.68 0.02 250)" fontSize={11} />
              <YAxis type="category" dataKey="name" stroke="oklch(0.68 0.02 250)" fontSize={11} width={120} />
              <Tooltip contentStyle={{ background: "oklch(0.18 0.03 260)", border: "1px solid oklch(1 0 0 / 10%)", borderRadius: 8 }} />
              <Bar dataKey="qty" fill="oklch(0.78 0.2 155)" radius={[0, 6, 6, 0]} />
            </BarChart>
          </ResponsiveContainer>
        </GlassCard>

        <GlassCard>
          <h3 className="font-semibold mb-3 flex items-center gap-2">
            <AlertTriangle className="size-4 text-warning" /> Stock crítico
          </h3>
          {criticalStock.length === 0 ? (
            <p className="text-sm text-muted-foreground">Sin productos en stock crítico ✓</p>
          ) : (
            <ul className="space-y-2 max-h-64 overflow-auto">
              {criticalStock.map((p) => (
                <li key={p.id} className="flex justify-between items-center text-sm border-b border-border pb-2">
                  <span>{p.name}</span>
                  <span className="font-mono text-warning">{formatNumber(p.stock, 2)} / min {formatNumber(p.min_stock, 0)}</span>
                </li>
              ))}
            </ul>
          )}
        </GlassCard>
      </div>
    </div>
  );
}

function KPI({ icon: Icon, label, value, color }: { icon: React.ElementType; label: string; value: string; color: string }) {
  return (
    <GlassCard>
      <div className="flex items-center justify-between">
        <span className="text-xs text-muted-foreground uppercase tracking-wide">{label}</span>
        <Icon className={`size-4 ${color}`} />
      </div>
      <p className="mt-2 text-2xl font-bold font-mono">{value}</p>
    </GlassCard>
  );
}
