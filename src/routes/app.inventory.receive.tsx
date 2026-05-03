import { createFileRoute } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { useServerFn } from "@tanstack/react-start";
import { useAuth } from "@/lib/auth-context";
import { useBranch } from "@/lib/branch-context";
import { supabase } from "@/integrations/supabase/client";
import { applyStockMovement } from "@/server/inventory.functions";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { GlassCard } from "@/components/GlassCard";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Plus, Trash2, PackagePlus } from "lucide-react";
import { toast } from "sonner";

export const Route = createFileRoute("/app/inventory/receive")({
  component: ReceivePage,
});

interface Product { id: string; name: string; sku: string | null; cost_price: number }
interface Line {
  product_id: string;
  product_name: string;
  qty: number;
  unit_cost: number;
  expires_at: string;
}

function ReceivePage() {
  const { company } = useAuth();
  const { branches, activeBranch } = useBranch();
  const apply = useServerFn(applyStockMovement);
  const [branchId, setBranchId] = useState<string>(activeBranch?.id ?? "");
  const [products, setProducts] = useState<Product[]>([]);
  const [search, setSearch] = useState("");
  const [lines, setLines] = useState<Line[]>([]);
  const [note, setNote] = useState("");
  const [saving, setSaving] = useState(false);

  useEffect(() => { if (activeBranch && !branchId) setBranchId(activeBranch.id); }, [activeBranch, branchId]);

  useEffect(() => {
    if (!company) return;
    supabase.from("products").select("id, name, sku, cost_price")
      .eq("company_id", company.id).eq("active", true).order("name")
      .then(({ data }) => setProducts((data ?? []) as Product[]));
  }, [company]);

  const filtered = search
    ? products.filter((p) =>
        p.name.toLowerCase().includes(search.toLowerCase()) ||
        (p.sku ?? "").toLowerCase().includes(search.toLowerCase()),
      ).slice(0, 8)
    : [];

  const addProduct = (p: Product) => {
    setLines((l) => [...l, {
      product_id: p.id, product_name: p.name, qty: 1,
      unit_cost: Number(p.cost_price) || 0, expires_at: "",
    }]);
    setSearch("");
  };

  const update = (i: number, patch: Partial<Line>) =>
    setLines((l) => l.map((x, idx) => idx === i ? { ...x, ...patch } : x));
  const remove = (i: number) => setLines((l) => l.filter((_, idx) => idx !== i));

  const total = lines.reduce((s, l) => s + l.qty * l.unit_cost, 0);

  const submit = async () => {
    if (!branchId || lines.length === 0) return;
    setSaving(true);
    try {
      for (const l of lines) {
        await apply({ data: {
          branch_id: branchId,
          product_id: l.product_id,
          type: "purchase",
          qty: l.qty,
          unit_cost: l.unit_cost,
          expires_at: l.expires_at || null,
          note: note || null,
        }});
      }
      toast.success(`${lines.length} producto(s) recibidos`);
      setLines([]); setNote("");
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Error al guardar");
    } finally { setSaving(false); }
  };

  return (
    <div className="p-4 md:p-6 space-y-4 max-w-5xl">
      <div className="flex items-center gap-3">
        <PackagePlus className="size-6 text-primary" />
        <div>
          <h1 className="text-2xl font-bold">Recepción de mercadería</h1>
          <p className="text-sm text-muted-foreground">Cargá entradas de stock por sucursal</p>
        </div>
      </div>

      <GlassCard className="p-4 space-y-4">
        <div className="grid md:grid-cols-2 gap-3">
          <div>
            <Label>Sucursal destino</Label>
            <Select value={branchId} onValueChange={setBranchId}>
              <SelectTrigger className="mt-1"><SelectValue placeholder="Elegí sucursal" /></SelectTrigger>
              <SelectContent>
                {branches.map((b) => (
                  <SelectItem key={b.id} value={b.id}>
                    {b.type === "warehouse" ? "🏭 " : "🏪 "}{b.name}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
          <div>
            <Label>Nota (opcional)</Label>
            <Input value={note} onChange={(e) => setNote(e.target.value)}
              placeholder="Remito, proveedor, etc." className="mt-1" />
          </div>
        </div>

        <div className="relative">
          <Label>Buscar producto</Label>
          <Input value={search} onChange={(e) => setSearch(e.target.value)}
            placeholder="Nombre o SKU…" className="mt-1" />
          {filtered.length > 0 && (
            <div className="absolute z-10 left-0 right-0 mt-1 rounded-lg border bg-popover shadow-lg max-h-64 overflow-auto">
              {filtered.map((p) => (
                <button key={p.id} onClick={() => addProduct(p)}
                  className="w-full text-left px-3 py-2 hover:bg-accent text-sm flex justify-between">
                  <span>{p.name}</span>
                  <span className="text-muted-foreground">{p.sku}</span>
                </button>
              ))}
            </div>
          )}
        </div>
      </GlassCard>

      {lines.length > 0 && (
        <GlassCard className="p-4">
          <div className="space-y-2">
            {lines.map((l, i) => (
              <div key={i} className="grid grid-cols-12 gap-2 items-end pb-2 border-b last:border-0">
                <div className="col-span-12 md:col-span-4">
                  <p className="text-sm font-medium truncate">{l.product_name}</p>
                </div>
                <div className="col-span-3 md:col-span-2">
                  <Label className="text-xs">Cantidad</Label>
                  <Input type="number" min={0} step="0.01" value={l.qty}
                    onChange={(e) => update(i, { qty: Number(e.target.value) })} className="h-9" />
                </div>
                <div className="col-span-4 md:col-span-2">
                  <Label className="text-xs">Costo unit.</Label>
                  <Input type="number" min={0} step="0.01" value={l.unit_cost}
                    onChange={(e) => update(i, { unit_cost: Number(e.target.value) })} className="h-9" />
                </div>
                <div className="col-span-4 md:col-span-3">
                  <Label className="text-xs">Vence (opcional)</Label>
                  <Input type="date" value={l.expires_at}
                    onChange={(e) => update(i, { expires_at: e.target.value })} className="h-9" />
                </div>
                <div className="col-span-1 flex justify-end">
                  <Button size="icon" variant="ghost" onClick={() => remove(i)}>
                    <Trash2 className="size-4 text-destructive" />
                  </Button>
                </div>
              </div>
            ))}
          </div>
          <div className="flex items-center justify-between mt-4 pt-3 border-t">
            <p className="text-sm text-muted-foreground">
              {lines.length} ítem(s) · Total: <span className="font-semibold text-foreground">${total.toFixed(2)}</span>
            </p>
            <Button onClick={submit} disabled={saving || !branchId}>
              <Plus className="size-4 mr-2" />
              {saving ? "Guardando…" : "Confirmar recepción"}
            </Button>
          </div>
        </GlassCard>
      )}
    </div>
  );
}
