import { createFileRoute } from "@tanstack/react-router";
import { useEffect, useMemo, useState, useCallback } from "react";
import { useAuth } from "@/lib/auth-context";
import { useBranch } from "@/lib/branch-context";
import { supabase } from "@/integrations/supabase/client";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { GlassCard } from "@/components/GlassCard";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Boxes, AlertTriangle, CalendarClock, DollarSign, History, Printer } from "lucide-react";
import { formatCurrency } from "@/lib/format";

export const Route = createFileRoute("/app/inventory/")({
  component: InventoryDashboard,
});

interface StockRow {
  product_id: string; stock: number; min_stock: number; expires_at: string | null;
  products: { name: string; sku: string | null; category: string | null; cost_price: number };
}
interface Movement {
  id: string; type: string; qty: number; unit_cost: number; expires_at: string | null;
  note: string | null; created_at: string;
}

const TYPE_LABEL: Record<string, string> = {
  initial: "Inicial", purchase: "Compra", sale: "Venta",
  transfer_in: "Transf. entrada", transfer_out: "Transf. salida",
  adjustment: "Ajuste", loss: "Merma", count_adjustment: "Conteo",
};

function InventoryDashboard() {
  const { company } = useAuth();
  const { activeBranch, branches } = useBranch();
  const [rows, setRows] = useState<StockRow[]>([]);
  const [search, setSearch] = useState("");
  const [loading, setLoading] = useState(false);
  const [kardexProduct, setKardexProduct] = useState<{ id: string; name: string } | null>(null);

  const reload = useCallback(async () => {
    if (!company || !activeBranch) return;
    setLoading(true);
    const { data } = await supabase
      .from("branch_stock")
      .select("product_id, stock, min_stock, expires_at, products!inner(name, sku, category, cost_price, company_id, active)")
      .eq("branch_id", activeBranch.id)
      .eq("products.company_id", company.id)
      .eq("products.active", true);
    setRows((data ?? []) as unknown as StockRow[]);
    setLoading(false);
  }, [company, activeBranch]);

  useEffect(() => { reload(); }, [reload]);

  // Aggregate per product (sum lots)
  const products = useMemo(() => {
    const map = new Map<string, {
      product_id: string; name: string; sku: string | null; category: string | null;
      cost_price: number; stock: number; min_stock: number;
      lots: { expires_at: string | null; stock: number }[];
    }>();
    for (const r of rows) {
      const cur = map.get(r.product_id) ?? {
        product_id: r.product_id, name: r.products.name, sku: r.products.sku,
        category: r.products.category, cost_price: Number(r.products.cost_price),
        stock: 0, min_stock: 0, lots: [],
      };
      cur.stock += Number(r.stock);
      cur.min_stock = Math.max(cur.min_stock, Number(r.min_stock));
      cur.lots.push({ expires_at: r.expires_at, stock: Number(r.stock) });
      map.set(r.product_id, cur);
    }
    return Array.from(map.values()).sort((a, b) => a.name.localeCompare(b.name));
  }, [rows]);

  const filtered = search
    ? products.filter((p) =>
        p.name.toLowerCase().includes(search.toLowerCase()) ||
        (p.sku ?? "").toLowerCase().includes(search.toLowerCase()))
    : products;

  const soon = new Date(); soon.setDate(soon.getDate() + 30);
  const totalValued = products.reduce((s, p) => s + p.stock * p.cost_price, 0);
  const lowStock = products.filter((p) => p.min_stock > 0 && p.stock <= p.min_stock).length;
  const expiringCount = rows.filter((r) =>
    r.expires_at && new Date(r.expires_at) <= soon && Number(r.stock) > 0).length;

  if (!activeBranch) {
    return <div className="p-6 text-muted-foreground">Elegí una sucursal en el menú.</div>;
  }

  const printStock = () => {
    const escapeHtml = (str: string) => str.replace(/[&<>"']/g, (c) =>
      ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]!);
    const rowsHtml = filtered.map((p) => {
      const lots = p.lots
        .filter((l) => l.stock > 0)
        .map((l) => `${l.expires_at ? `vto ${l.expires_at}: ` : ""}${l.stock}`)
        .join(" / ");
      const low = p.min_stock > 0 && p.stock <= p.min_stock;
      return `<tr${low ? ' class="low"' : ""}>` +
        `<td>${escapeHtml(p.name)}</td>` +
        `<td>${escapeHtml(p.sku ?? "")}</td>` +
        `<td>${escapeHtml(p.category ?? "")}</td>` +
        `<td class="num">${p.stock}</td>` +
        `<td class="num">${p.min_stock || ""}</td>` +
        `<td class="muted">${escapeHtml(lots)}</td>` +
        `<td class="count"></td><td class="count"></td></tr>`;
    }).join("");
    const html = `<!doctype html><html><head><meta charset="utf-8"/>` +
      `<title>Control de stock — ${escapeHtml(activeBranch!.name)}</title>` +
      `<style>*{box-sizing:border-box}body{font:12px/1.4 -apple-system,Segoe UI,Roboto,sans-serif;color:#111;margin:24px}` +
      `h1{font-size:18px;margin:0 0 4px}.meta{color:#555;font-size:11px;margin-bottom:12px}` +
      `table{width:100%;border-collapse:collapse}th,td{border:1px solid #999;padding:4px 6px;text-align:left;vertical-align:top}` +
      `th{background:#eee;font-size:11px;text-transform:uppercase}td.num{text-align:right;font-variant-numeric:tabular-nums}` +
      `td.count{width:60px}td.muted{color:#666;font-size:11px}tr.low td{background:#fff4f4}` +
      `.noprint{margin:14px 0;text-align:center}@media print{.noprint{display:none}}</style></head><body>` +
      `<h1>Control de stock</h1><div class="meta">Sucursal: <strong>${escapeHtml(activeBranch!.name)}</strong> · ` +
      `${new Date().toLocaleString()} · ${filtered.length} producto(s)` +
      `${search ? ` · Filtro: "${escapeHtml(search)}"` : ""}</div>` +
      `<table><thead><tr><th>Producto</th><th>SKU</th><th>Categoría</th>` +
      `<th class="num">Sistema</th><th class="num">Mín.</th><th>Lotes / vencimientos</th>` +
      `<th>Conteo</th><th>Dif.</th></tr></thead><tbody>${rowsHtml}</tbody></table>` +
      `<div class="noprint"><button onclick="window.print()">Imprimir</button></div>` +
      `<script>window.addEventListener('load',()=>setTimeout(()=>window.print(),300));</script></body></html>`;
    const w = window.open("", "_blank", "width=900,height=900");
    if (!w) { alert("Habilitá las ventanas emergentes para imprimir"); return; }
    w.document.open(); w.document.write(html); w.document.close();
  };


  return (
    <div className="p-4 md:p-6 space-y-4">
      <div className="flex items-center gap-3">
        <Boxes className="size-6 text-primary" />
        <div className="flex-1">
          <h1 className="text-2xl font-bold">Inventario</h1>
          <p className="text-sm text-muted-foreground">Sucursal: {activeBranch.name}</p>
        </div>
        <Button variant="outline" onClick={printStock} disabled={filtered.length === 0}>
          <Printer className="size-4 mr-2" /> Imprimir stock
        </Button>
      </div>

      <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
        <Kpi icon={DollarSign} label="Stock valorizado" value={formatCurrency(totalValued)} />
        <Kpi icon={Boxes} label="SKUs con stock" value={products.filter((p) => p.stock > 0).length.toString()} />
        <Kpi icon={AlertTriangle} label="Bajo mínimo" value={lowStock.toString()} tone={lowStock > 0 ? "warn" : undefined} />
        <Kpi icon={CalendarClock} label="Vencen ≤30d" value={expiringCount.toString()} tone={expiringCount > 0 ? "warn" : undefined} />
      </div>

      <Input value={search} onChange={(e) => setSearch(e.target.value)}
        placeholder="Buscar producto o SKU…" className="max-w-md" />

      <GlassCard className="p-0 overflow-hidden">
        <div className="grid grid-cols-12 px-4 py-2 border-b text-xs uppercase text-muted-foreground">
          <div className="col-span-5">Producto</div>
          <div className="col-span-2 text-right">Stock</div>
          <div className="col-span-2 text-right">Mínimo</div>
          <div className="col-span-2 text-right">Valor</div>
          <div className="col-span-1"></div>
        </div>
        <div className="max-h-[60vh] overflow-auto">
          {loading && <p className="text-center py-6 text-sm text-muted-foreground">Cargando…</p>}
          {!loading && filtered.length === 0 && (
            <p className="text-center py-10 text-sm text-muted-foreground">Sin productos</p>
          )}
          {filtered.map((p) => {
            const low = p.min_stock > 0 && p.stock <= p.min_stock;
            const hasExpiringLot = p.lots.some((l) =>
              l.expires_at && new Date(l.expires_at) <= soon && l.stock > 0);
            return (
              <div key={p.product_id} className="grid grid-cols-12 items-center px-4 py-2 border-b last:border-0 hover:bg-accent/30">
                <div className="col-span-5">
                  <p className="text-sm font-medium">{p.name}</p>
                  <div className="flex gap-2 mt-0.5">
                    {p.sku && <span className="text-xs text-muted-foreground">{p.sku}</span>}
                    {low && <Badge variant="destructive" className="h-4 text-[10px]">Bajo mínimo</Badge>}
                    {hasExpiringLot && <Badge variant="outline" className="h-4 text-[10px]">Vence pronto</Badge>}
                  </div>
                </div>
                <div className="col-span-2 text-right tabular-nums">{p.stock}</div>
                <div className="col-span-2 text-right tabular-nums text-muted-foreground">{p.min_stock || "—"}</div>
                <div className="col-span-2 text-right tabular-nums">{formatCurrency(p.stock * p.cost_price)}</div>
                <div className="col-span-1 flex justify-end">
                  <Button size="icon" variant="ghost"
                    onClick={() => setKardexProduct({ id: p.product_id, name: p.name })}>
                    <History className="size-4" />
                  </Button>
                </div>
              </div>
            );
          })}
        </div>
      </GlassCard>

      {kardexProduct && (
        <KardexDialog
          productId={kardexProduct.id}
          productName={kardexProduct.name}
          branchId={activeBranch.id}
          branches={branches}
          onClose={() => setKardexProduct(null)}
        />
      )}
    </div>
  );
}

function Kpi({ icon: Icon, label, value, tone }: {
  icon: typeof Boxes; label: string; value: string; tone?: "warn";
}) {
  return (
    <GlassCard className="p-4">
      <div className="flex items-center gap-3">
        <div className={`size-9 rounded-lg flex items-center justify-center ${
          tone === "warn" ? "bg-destructive/10 text-destructive" : "bg-primary/10 text-primary"
        }`}>
          <Icon className="size-5" />
        </div>
        <div>
          <p className="text-xs text-muted-foreground">{label}</p>
          <p className="font-semibold">{value}</p>
        </div>
      </div>
    </GlassCard>
  );
}

function KardexDialog({ productId, productName, branchId, branches, onClose }: {
  productId: string; productName: string; branchId: string;
  branches: { id: string; name: string }[]; onClose: () => void;
}) {
  const [movements, setMovements] = useState<Movement[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    setLoading(true);
    supabase.from("stock_movements")
      .select("id, type, qty, unit_cost, expires_at, note, created_at")
      .eq("branch_id", branchId).eq("product_id", productId)
      .order("created_at", { ascending: false }).limit(100)
      .then(({ data }) => { setMovements((data ?? []) as Movement[]); setLoading(false); });
  }, [productId, branchId]);

  // Compute running balance (newest first → reverse for cumulative from oldest)
  const withBalance = useMemo(() => {
    const asc = [...movements].reverse();
    let bal = 0;
    const list = asc.map((m) => { bal += Number(m.qty); return { ...m, balance: bal }; });
    return list.reverse();
  }, [movements]);

  const branchName = branches.find((b) => b.id === branchId)?.name;

  return (
    <Dialog open onOpenChange={onClose}>
      <DialogContent className="max-w-3xl">
        <DialogHeader>
          <DialogTitle>Kardex — {productName}</DialogTitle>
          <p className="text-xs text-muted-foreground">{branchName} · últimos 100 movimientos</p>
        </DialogHeader>
        {loading ? (
          <p className="text-sm text-muted-foreground">Cargando…</p>
        ) : movements.length === 0 ? (
          <p className="text-sm text-muted-foreground py-6 text-center">Sin movimientos</p>
        ) : (
          <div className="max-h-[60vh] overflow-auto">
            <div className="grid grid-cols-12 px-2 py-2 border-b text-xs uppercase text-muted-foreground sticky top-0 bg-background">
              <div className="col-span-3">Fecha</div>
              <div className="col-span-3">Tipo</div>
              <div className="col-span-2 text-right">Cantidad</div>
              <div className="col-span-2 text-right">Saldo</div>
              <div className="col-span-2">Lote/Nota</div>
            </div>
            {withBalance.map((m) => (
              <div key={m.id} className="grid grid-cols-12 px-2 py-2 border-b text-sm last:border-0">
                <div className="col-span-3 text-xs text-muted-foreground">
                  {new Date(m.created_at).toLocaleString()}
                </div>
                <div className="col-span-3">{TYPE_LABEL[m.type] ?? m.type}</div>
                <div className={`col-span-2 text-right tabular-nums font-medium ${
                  Number(m.qty) > 0 ? "text-emerald-600" : "text-destructive"
                }`}>
                  {Number(m.qty) > 0 ? "+" : ""}{Number(m.qty)}
                </div>
                <div className="col-span-2 text-right tabular-nums">{m.balance}</div>
                <div className="col-span-2 text-xs text-muted-foreground truncate">
                  {m.expires_at ? `vence ${m.expires_at}` : ""}{m.note ? ` · ${m.note}` : ""}
                </div>
              </div>
            ))}
          </div>
        )}
      </DialogContent>
    </Dialog>
  );
}
