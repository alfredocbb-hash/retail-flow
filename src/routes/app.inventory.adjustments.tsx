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
import { Textarea } from "@/components/ui/textarea";
import { GlassCard } from "@/components/GlassCard";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { ClipboardEdit } from "lucide-react";
import { toast } from "sonner";

export const Route = createFileRoute("/app/inventory/adjustments")({
  component: AdjustmentsPage,
});

interface Product { id: string; name: string; sku: string | null }
interface Lot { id: string; stock: number; expires_at: string | null }

const REASONS = [
  { v: "rotura", label: "Rotura", type: "loss" as const },
  { v: "vencido", label: "Vencido", type: "loss" as const },
  { v: "robo", label: "Faltante / robo", type: "loss" as const },
  { v: "ajuste_positivo", label: "Ajuste positivo (encontrado)", type: "adjustment" as const },
  { v: "ajuste_manual", label: "Ajuste manual", type: "adjustment" as const },
  { v: "otro", label: "Otro", type: "adjustment" as const },
];

function AdjustmentsPage() {
  const { company } = useAuth();
  const { branches, activeBranch } = useBranch();
  const apply = useServerFn(applyStockMovement);

  const [branchId, setBranchId] = useState<string>(activeBranch?.id ?? "");
  const [products, setProducts] = useState<Product[]>([]);
  const [search, setSearch] = useState("");
  const [productId, setProductId] = useState("");
  const [productName, setProductName] = useState("");
  const [lots, setLots] = useState<Lot[]>([]);
  const [lotId, setLotId] = useState<string>("none");
  const [reason, setReason] = useState("rotura");
  const [qty, setQty] = useState<number>(1);
  const [note, setNote] = useState("");
  const [saving, setSaving] = useState(false);

  useEffect(() => { if (activeBranch && !branchId) setBranchId(activeBranch.id); }, [activeBranch, branchId]);

  useEffect(() => {
    if (!company) return;
    supabase.from("products").select("id, name, sku")
      .eq("company_id", company.id).eq("active", true).order("name")
      .then(({ data }) => setProducts((data ?? []) as Product[]));
  }, [company]);

  useEffect(() => {
    if (!productId || !branchId) { setLots([]); return; }
    supabase.from("branch_stock")
      .select("id, stock, expires_at")
      .eq("branch_id", branchId).eq("product_id", productId)
      .then(({ data }) => {
        setLots((data ?? []) as Lot[]);
        setLotId("none");
      });
  }, [productId, branchId]);

  const filtered = search
    ? products.filter((p) =>
        p.name.toLowerCase().includes(search.toLowerCase()) ||
        (p.sku ?? "").toLowerCase().includes(search.toLowerCase()),
      ).slice(0, 8)
    : [];

  const selectProduct = (p: Product) => {
    setProductId(p.id); setProductName(p.name); setSearch("");
  };

  const reasonObj = REASONS.find((r) => r.v === reason)!;
  const isNegative = reasonObj.type === "loss" || reason === "ajuste_manual";
  const totalAvailable = lots.reduce((s, l) => s + Number(l.stock), 0);

  const submit = async () => {
    if (!branchId || !productId || qty <= 0) return;
    const selectedLot = lotId !== "none" ? lots.find((l) => l.id === lotId) : null;
    const signedQty = isNegative ? -qty : qty;
    setSaving(true);
    try {
      await apply({ data: {
        branch_id: branchId,
        product_id: productId,
        type: reasonObj.type,
        qty: signedQty,
        unit_cost: 0,
        expires_at: selectedLot?.expires_at ?? null,
        note: `${reasonObj.label}${note ? ` — ${note}` : ""}`,
      }});
      toast.success("Ajuste registrado");
      setProductId(""); setProductName(""); setQty(1); setNote(""); setLots([]);
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Error");
    } finally { setSaving(false); }
  };

  return (
    <div className="p-4 md:p-6 space-y-4 max-w-2xl">
      <div className="flex items-center gap-3">
        <ClipboardEdit className="size-6 text-primary" />
        <div>
          <h1 className="text-2xl font-bold">Ajustes y mermas</h1>
          <p className="text-sm text-muted-foreground">Registrá roturas, vencidos, faltantes o correcciones</p>
        </div>
      </div>

      <GlassCard className="p-4 space-y-4">
        <div>
          <Label>Sucursal</Label>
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

        <div className="relative">
          <Label>Producto</Label>
          {productId ? (
            <div className="mt-1 flex items-center justify-between rounded-md border px-3 py-2">
              <span className="text-sm font-medium">{productName}</span>
              <Button size="sm" variant="ghost" onClick={() => { setProductId(""); setProductName(""); }}>
                Cambiar
              </Button>
            </div>
          ) : (
            <>
              <Input value={search} onChange={(e) => setSearch(e.target.value)}
                placeholder="Buscar por nombre o SKU…" className="mt-1" />
              {filtered.length > 0 && (
                <div className="absolute z-10 left-0 right-0 mt-1 rounded-lg border bg-popover shadow-lg max-h-64 overflow-auto">
                  {filtered.map((p) => (
                    <button key={p.id} onClick={() => selectProduct(p)}
                      className="w-full text-left px-3 py-2 hover:bg-accent text-sm">
                      {p.name} <span className="text-muted-foreground">{p.sku}</span>
                    </button>
                  ))}
                </div>
              )}
            </>
          )}
        </div>

        {productId && lots.length > 0 && (
          <div>
            <Label>Lote (opcional)</Label>
            <Select value={lotId} onValueChange={setLotId}>
              <SelectTrigger className="mt-1"><SelectValue /></SelectTrigger>
              <SelectContent>
                <SelectItem value="none">Sin especificar lote</SelectItem>
                {lots.map((l) => (
                  <SelectItem key={l.id} value={l.id}>
                    {l.expires_at ? `Vence ${l.expires_at}` : "Sin vencimiento"} · stock {Number(l.stock)}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
            <p className="text-xs text-muted-foreground mt-1">Stock total: {totalAvailable}</p>
          </div>
        )}

        <div className="grid grid-cols-2 gap-3">
          <div>
            <Label>Motivo</Label>
            <Select value={reason} onValueChange={setReason}>
              <SelectTrigger className="mt-1"><SelectValue /></SelectTrigger>
              <SelectContent>
                {REASONS.map((r) => (
                  <SelectItem key={r.v} value={r.v}>{r.label}</SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
          <div>
            <Label>Cantidad {isNegative ? "(a descontar)" : "(a sumar)"}</Label>
            <Input type="number" min={0} step="0.01" value={qty}
              onChange={(e) => setQty(Number(e.target.value))} className="mt-1" />
          </div>
        </div>

        <div>
          <Label>Nota (opcional)</Label>
          <Textarea value={note} maxLength={500} onChange={(e) => setNote(e.target.value)}
            placeholder="Detalles del ajuste…" className="mt-1" />
        </div>

        <Button onClick={submit} disabled={saving || !branchId || !productId || qty <= 0}
          className="w-full">
          {saving ? "Guardando…" : "Registrar ajuste"}
        </Button>
      </GlassCard>
    </div>
  );
}
