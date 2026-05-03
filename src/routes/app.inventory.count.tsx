import { createFileRoute } from "@tanstack/react-router";
import { useEffect, useState, useCallback } from "react";
import { useServerFn } from "@tanstack/react-start";
import { useAuth } from "@/lib/auth-context";
import { useBranch } from "@/lib/branch-context";
import { supabase } from "@/integrations/supabase/client";
import { openCount, closeCount } from "@/server/inventory-count.functions";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import { GlassCard } from "@/components/GlassCard";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from "@/components/ui/dialog";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { ClipboardList, Plus, ChevronLeft, Check } from "lucide-react";
import { toast } from "sonner";

export const Route = createFileRoute("/app/inventory/count")({
  component: CountPage,
});

interface CountRow {
  id: string; branch_id: string; status: string;
  created_at: string; closed_at: string | null; note: string | null;
}
interface ItemRow {
  id: string; product_id: string; product_name: string;
  expires_at: string | null; expected_qty: number; counted_qty: number | null;
}

function CountPage() {
  const { company } = useAuth();
  const { branches, activeBranch } = useBranch();
  const openFn = useServerFn(openCount);
  const [counts, setCounts] = useState<CountRow[]>([]);
  const [selected, setSelected] = useState<string | null>(null);
  const [openDlg, setOpenDlg] = useState(false);
  const [branchId, setBranchId] = useState(activeBranch?.id ?? "");
  const [note, setNote] = useState("");
  const [creating, setCreating] = useState(false);

  const reload = useCallback(async () => {
    if (!company) return;
    const { data } = await supabase.from("inventory_counts").select("*")
      .eq("company_id", company.id).order("created_at", { ascending: false }).limit(50);
    setCounts((data ?? []) as CountRow[]);
  }, [company]);

  useEffect(() => { reload(); }, [reload]);
  useEffect(() => { if (activeBranch && !branchId) setBranchId(activeBranch.id); }, [activeBranch, branchId]);

  const create = async () => {
    if (!branchId) return;
    setCreating(true);
    try {
      const r = await openFn({ data: { branch_id: branchId, note: note || null } });
      toast.success(`Conteo creado con ${r.items} producto(s)`);
      setOpenDlg(false); setNote("");
      await reload();
      setSelected(r.count_id);
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Error");
    } finally { setCreating(false); }
  };

  if (selected) {
    return <CountDetail id={selected} onBack={() => { setSelected(null); reload(); }} branches={branches} />;
  }

  return (
    <div className="p-4 md:p-6 space-y-4">
      <div className="flex items-center justify-between flex-wrap gap-3">
        <div className="flex items-center gap-3">
          <ClipboardList className="size-6 text-primary" />
          <div>
            <h1 className="text-2xl font-bold">Conteo físico</h1>
            <p className="text-sm text-muted-foreground">Reconciliá stock teórico vs. real</p>
          </div>
        </div>
        <Button onClick={() => setOpenDlg(true)}><Plus className="size-4 mr-2" />Nuevo conteo</Button>
      </div>

      <div className="grid gap-3">
        {counts.length === 0 && (
          <GlassCard className="p-10 text-center text-muted-foreground">Sin conteos todavía</GlassCard>
        )}
        {counts.map((c) => {
          const branch = branches.find((b) => b.id === c.branch_id);
          return (
            <button key={c.id} onClick={() => setSelected(c.id)} className="text-left">
              <GlassCard className="p-4 hover:border-primary/40 transition-colors">
                <div className="flex items-center justify-between gap-3">
                  <div>
                    <p className="font-semibold">{branch?.name ?? "—"}</p>
                    <p className="text-xs text-muted-foreground">
                      {new Date(c.created_at).toLocaleString()}
                      {c.note ? ` · ${c.note}` : ""}
                    </p>
                  </div>
                  <Badge variant={c.status === "open" ? "default" : "secondary"}>
                    {c.status === "open" ? "Abierto" : "Cerrado"}
                  </Badge>
                </div>
              </GlassCard>
            </button>
          );
        })}
      </div>

      <Dialog open={openDlg} onOpenChange={setOpenDlg}>
        <DialogContent>
          <DialogHeader><DialogTitle>Nuevo conteo</DialogTitle></DialogHeader>
          <div className="space-y-3">
            <div>
              <Label>Sucursal</Label>
              <Select value={branchId} onValueChange={setBranchId}>
                <SelectTrigger className="mt-1"><SelectValue /></SelectTrigger>
                <SelectContent>
                  {branches.map((b) => <SelectItem key={b.id} value={b.id}>{b.name}</SelectItem>)}
                </SelectContent>
              </Select>
            </div>
            <div>
              <Label>Nota (opcional)</Label>
              <Input value={note} maxLength={500} onChange={(e) => setNote(e.target.value)} className="mt-1" />
            </div>
            <p className="text-xs text-muted-foreground">
              Se generará una sesión con todos los productos con stock actual de la sucursal.
            </p>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setOpenDlg(false)}>Cancelar</Button>
            <Button onClick={create} disabled={creating || !branchId}>
              {creating ? "Creando…" : "Crear"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}

function CountDetail({ id, onBack, branches }: {
  id: string; onBack: () => void; branches: { id: string; name: string }[];
}) {
  const closeFn = useServerFn(closeCount);
  const [count, setCount] = useState<CountRow | null>(null);
  const [items, setItems] = useState<ItemRow[]>([]);
  const [search, setSearch] = useState("");
  const [closing, setClosing] = useState(false);

  const load = useCallback(async () => {
    const { data: c } = await supabase.from("inventory_counts").select("*").eq("id", id).maybeSingle();
    setCount(c as CountRow);
    const { data: it } = await supabase.from("inventory_count_items")
      .select("id, product_id, product_name, expires_at, expected_qty, counted_qty")
      .eq("count_id", id).order("product_name");
    setItems((it ?? []) as ItemRow[]);
  }, [id]);

  useEffect(() => { load(); }, [load]);

  const updateCount = async (itemId: string, value: string) => {
    const v = value === "" ? null : Number(value);
    setItems((s) => s.map((x) => x.id === itemId ? { ...x, counted_qty: v } : x));
    await supabase.from("inventory_count_items").update({ counted_qty: v }).eq("id", itemId);
  };

  const close = async () => {
    setClosing(true);
    try {
      const r = await closeFn({ data: { id } });
      toast.success(`Conteo cerrado · ${r.adjusted} ajustes aplicados`);
      onBack();
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Error");
    } finally { setClosing(false); }
  };

  const filtered = search
    ? items.filter((i) => i.product_name.toLowerCase().includes(search.toLowerCase()))
    : items;
  const counted = items.filter((i) => i.counted_qty != null).length;
  const diffs = items.filter((i) => i.counted_qty != null && Number(i.counted_qty) !== Number(i.expected_qty));
  const branchName = count ? branches.find((b) => b.id === count.branch_id)?.name : "";

  return (
    <div className="p-4 md:p-6 space-y-4">
      <div className="flex items-center gap-3">
        <Button variant="ghost" size="icon" onClick={onBack}><ChevronLeft className="size-5" /></Button>
        <div className="flex-1">
          <h1 className="text-xl font-bold">Conteo · {branchName}</h1>
          <p className="text-xs text-muted-foreground">
            {counted} de {items.length} contados · {diffs.length} con diferencia
          </p>
        </div>
        {count?.status === "open" && (
          <Button onClick={close} disabled={closing || counted === 0}>
            <Check className="size-4 mr-2" />{closing ? "Cerrando…" : "Cerrar y aplicar"}
          </Button>
        )}
      </div>

      <Input value={search} onChange={(e) => setSearch(e.target.value)}
        placeholder="Buscar producto…" />

      <GlassCard className="p-0 overflow-hidden">
        <div className="grid grid-cols-12 px-4 py-2 border-b text-xs uppercase text-muted-foreground">
          <div className="col-span-6">Producto</div>
          <div className="col-span-2 text-right">Esperado</div>
          <div className="col-span-2 text-right">Contado</div>
          <div className="col-span-2 text-right">Diferencia</div>
        </div>
        <div className="max-h-[60vh] overflow-auto">
          {filtered.map((it) => {
            const diff = it.counted_qty == null ? null : Number(it.counted_qty) - Number(it.expected_qty);
            return (
              <div key={it.id} className="grid grid-cols-12 items-center px-4 py-2 border-b last:border-0">
                <div className="col-span-6 text-sm">
                  {it.product_name}
                  {it.expires_at && <span className="text-xs text-muted-foreground ml-2">vence {it.expires_at}</span>}
                </div>
                <div className="col-span-2 text-right tabular-nums">{Number(it.expected_qty)}</div>
                <div className="col-span-2">
                  <Input type="number" min={0} step="0.01"
                    value={it.counted_qty ?? ""}
                    disabled={count?.status !== "open"}
                    onChange={(e) => updateCount(it.id, e.target.value)}
                    className="h-8 text-right" />
                </div>
                <div className={`col-span-2 text-right tabular-nums font-medium ${
                  diff === null ? "text-muted-foreground" :
                  diff === 0 ? "text-emerald-600" :
                  diff > 0 ? "text-blue-600" : "text-destructive"
                }`}>
                  {diff === null ? "—" : diff > 0 ? `+${diff}` : diff}
                </div>
              </div>
            );
          })}
          {filtered.length === 0 && (
            <p className="text-center py-10 text-muted-foreground text-sm">Sin resultados</p>
          )}
        </div>
      </GlassCard>
    </div>
  );
}
