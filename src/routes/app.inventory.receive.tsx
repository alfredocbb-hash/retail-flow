import { createFileRoute } from "@tanstack/react-router";
import { useEffect, useRef, useState } from "react";
import { useServerFn } from "@tanstack/react-start";
import { useAuth } from "@/lib/auth-context";
import { useBranch } from "@/lib/branch-context";
import { supabase } from "@/integrations/supabase/client";
import { applyStockMovementsBulk } from "@/lib/inventory-bulk.functions";
import { receiveTransfer } from "@/server/transfers.functions";
import { printTransfer } from "@/lib/print-transfer";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { GlassCard } from "@/components/GlassCard";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { toast } from "sonner";
import { BulkLinesPasteDialog, type BulkParsedLine } from "@/components/BulkLinesPasteDialog";
import { RemitoOcrDialog } from "@/components/RemitoOcrDialog";
import { Plus, Trash2, PackagePlus, PackageCheck, Printer, ArrowRightLeft, ScanLine, ClipboardPaste, FileScan } from "lucide-react";

export const Route = createFileRoute("/app/inventory/receive")({
  component: ReceivePage,
});

interface Product { id: string; name: string; sku: string | null; barcode: string | null; cost_price: number }
interface Line {
  product_id: string;
  product_name: string;
  qty: number;
  unit_cost: number;
  expires_at: string;
}
interface PendingItem { product_id: string; product_name: string; qty: number; expires_at: string | null }
interface PendingTransfer {
  id: string; from_branch_id: string; to_branch_id: string; status: string;
  created_at: string; sent_at: string | null; note: string | null;
  created_by: string | null; sent_by: string | null;
  items: PendingItem[];
}

function ReceivePage() {
  const { company } = useAuth();
  const { branches, activeBranch } = useBranch();
  const applyBulk = useServerFn(applyStockMovementsBulk);
  const receiveTransferFn = useServerFn(receiveTransfer);
  const [branchId, setBranchId] = useState<string>(activeBranch?.id ?? "");
  const [products, setProducts] = useState<Product[]>([]);
  const [search, setSearch] = useState("");
  const [lines, setLines] = useState<Line[]>([]);
  const [note, setNote] = useState("");
  const [saving, setSaving] = useState(false);
  const [pending, setPending] = useState<PendingTransfer[]>([]);
  const [drafts, setDrafts] = useState<PendingTransfer[]>([]);
  const [userNames, setUserNames] = useState<Record<string, string>>({});
  const [receivingId, setReceivingId] = useState<string | null>(null);
  const [scan, setScan] = useState("");
  const [pasteOpen, setPasteOpen] = useState(false);
  const [ocrOpen, setOcrOpen] = useState(false);
  const scanRef = useRef<HTMLInputElement>(null);

  const todayLabel = new Date().toLocaleDateString("es-AR");

  const loadPending = async () => {
    if (!company || !activeBranch) { setPending([]); setDrafts([]); return; }
    const { data: ts } = await supabase.from("stock_transfers")
      .select("*")
      .eq("company_id", company.id)
      .in("status", ["in_transit", "draft"])
      .eq("to_branch_id", activeBranch.id)
      .order("sent_at", { ascending: false });
    const list = (ts ?? []) as Omit<PendingTransfer, "items">[];
    if (list.length === 0) { setPending([]); setDrafts([]); return; }
    const { data: its } = await supabase.from("stock_transfer_items")
      .select("transfer_id, product_id, product_name, qty, expires_at")
      .in("transfer_id", list.map((t) => t.id));
    const map: Record<string, PendingItem[]> = {};
    (its ?? []).forEach((row) => {
      const tid = (row as { transfer_id: string }).transfer_id;
      (map[tid] ||= []).push(row as PendingItem);
    });
    const all = list.map((t) => ({ ...t, items: map[t.id] ?? [] }));
    setPending(all.filter((t) => t.status === "in_transit"));
    setDrafts(all.filter((t) => t.status === "draft"));
    const ids = Array.from(new Set(list.flatMap((t) => [t.created_by, t.sent_by]).filter((x): x is string => !!x)));
    if (ids.length > 0) {
      const { data: profs } = await supabase.from("profiles").select("id, full_name").in("id", ids);
      const m: Record<string, string> = {};
      (profs ?? []).forEach((p) => { m[(p as { id: string }).id] = (p as { full_name: string | null }).full_name ?? "—"; });
      setUserNames(m);
    }
  };

  useEffect(() => { loadPending(); /* eslint-disable-next-line react-hooks/exhaustive-deps */ }, [company?.id, activeBranch?.id]);

  const branchName = (id: string) => branches.find((b) => b.id === id)?.name ?? "—";
  const branchAddr = (id: string) => (branches.find((b) => b.id === id) as { address?: string | null } | undefined)?.address ?? null;

  const printPending = (t: PendingTransfer) => {
    if (!company) return;
    printTransfer({
      company: { name: company.name, cuit: (company as { cuit?: string | null }).cuit ?? null, direccion: (company as { direccion?: string | null }).direccion ?? null },
      id: t.id, createdAt: t.created_at, sentAt: t.sent_at, note: t.note,
      from: { name: branchName(t.from_branch_id), address: branchAddr(t.from_branch_id) },
      to: { name: branchName(t.to_branch_id), address: branchAddr(t.to_branch_id) },
      items: t.items,
      createdByName: t.created_by ? userNames[t.created_by] ?? "—" : "—",
      sentByName: t.sent_by ? userNames[t.sent_by] ?? "—" : "—",
      receivedByName: "—",
    });
  };

  const receivePending = async (t: PendingTransfer) => {
    setReceivingId(t.id);
    try {
      await receiveTransferFn({ data: { id: t.id } });
      toast.success(`Recepción registrada (${todayLabel})`);
      await loadPending();
    } catch (e) {
      let msg = "Error";
      if (e instanceof Response) { try { msg = (await e.text()) || `Error ${e.status}`; } catch { msg = `Error ${e.status}`; } }
      else if (e instanceof Error) msg = e.message;
      toast.error(msg);
    } finally { setReceivingId(null); }
  };

  useEffect(() => { if (activeBranch && !branchId) setBranchId(activeBranch.id); }, [activeBranch, branchId]);

  useEffect(() => {
    if (!company) return;
    supabase.from("products").select("id, name, sku, barcode, cost_price")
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

  const addOrIncrement = (p: Product, qty: number) => {
    setLines((l) => {
      const idx = l.findIndex((x) => x.product_id === p.id);
      if (idx >= 0) {
        const next = [...l];
        next[idx] = { ...next[idx], qty: Number(next[idx].qty) + qty };
        return next;
      }
      return [...l, {
        product_id: p.id, product_name: p.name, qty,
        unit_cost: Number(p.cost_price) || 0, expires_at: "",
      }];
    });
  };

  const handleScan = (e: React.FormEvent) => {
    e.preventDefault();
    const raw = scan.trim();
    if (!raw) return;
    // Atajo *N código → carga N unidades
    const mult = raw.match(/^\*(\d+(?:[.,]\d+)?)\s+(.+)$/);
    const qty = mult ? Number(mult[1].replace(",", ".")) : 1;
    const code = (mult ? mult[2] : raw).toLowerCase();
    const p = products.find(
      (x) => x.sku?.toLowerCase() === code || x.barcode?.toLowerCase() === code,
    );
    if (!p) {
      toast.error(`Código no encontrado: ${code}`);
    } else {
      addOrIncrement(p, qty);
    }
    setScan("");
    setTimeout(() => scanRef.current?.focus(), 10);
  };

  const addBulkLines = (parsed: BulkParsedLine[]) => {
    setLines((l) => {
      const next = [...l];
      for (const r of parsed) {
        const idx = next.findIndex((x) => x.product_id === r.product_id);
        if (idx >= 0) {
          next[idx] = {
            ...next[idx],
            qty: Number(next[idx].qty) + r.qty,
            unit_cost: r.unit_cost || next[idx].unit_cost,
            expires_at: r.expires_at || next[idx].expires_at,
          };
        } else {
          next.push({
            product_id: r.product_id,
            product_name: r.product_name,
            qty: r.qty,
            unit_cost: r.unit_cost,
            expires_at: r.expires_at,
          });
        }
      }
      return next;
    });
    toast.success(`${parsed.length} línea(s) agregadas`);
  };

  const update = (i: number, patch: Partial<Line>) =>
    setLines((l) => l.map((x, idx) => idx === i ? { ...x, ...patch } : x));
  const remove = (i: number) => setLines((l) => l.filter((_, idx) => idx !== i));

  const total = lines.reduce((s, l) => s + l.qty * l.unit_cost, 0);

  const submit = async () => {
    if (!branchId || lines.length === 0) return;
    setSaving(true);
    try {
      await applyBulk({ data: {
        branch_id: branchId,
        note: note || null,
        lines: lines.map((l) => ({
          product_id: l.product_id,
          qty: Number(l.qty),
          unit_cost: Number(l.unit_cost) || 0,
          expires_at: l.expires_at || null,
        })),
      }});
      toast.success(`${lines.length} producto(s) recibidos`);
      setLines([]); setNote("");
    } catch (e) {
      let msg = "Error al guardar";
      if (e instanceof Response) { try { msg = (await e.text()) || `Error ${e.status}`; } catch { msg = `Error ${e.status}`; } }
      else if (e instanceof Error) msg = e.message;
      toast.error(msg);
    } finally { setSaving(false); }
  };

  return (
    <div className="p-4 md:p-6 space-y-4 max-w-5xl">
      <div className="flex items-center gap-3">
        <PackagePlus className="size-6 text-primary" />
        <div>
          <h1 className="text-2xl font-bold">Recepción de mercadería</h1>
          <p className="text-sm text-muted-foreground">Recepcioná transferencias entrantes o cargá compras · Hoy: {todayLabel}</p>
        </div>
      </div>

      {pending.length > 0 && (
        <div className="space-y-2">
          <div className="flex items-center gap-2">
            <ArrowRightLeft className="size-5 text-primary" />
            <h2 className="text-lg font-semibold">Transferencias entrantes pendientes ({pending.length})</h2>
          </div>
          {pending.map((t) => (
            <GlassCard key={t.id} className="p-4">
              <div className="flex items-start justify-between gap-3 flex-wrap">
                <div>
                  <div className="font-semibold">
                    {branchName(t.from_branch_id)} → {branchName(t.to_branch_id)}
                  </div>
                  <p className="text-xs text-muted-foreground">
                    Enviado: {t.sent_at ? new Date(t.sent_at).toLocaleString("es-AR") : "—"}
                    {t.sent_by ? ` · por ${userNames[t.sent_by] ?? "—"}` : ""}
                  </p>
                  <p className="text-xs text-muted-foreground">
                    Se recepcionará con fecha: <span className="font-medium text-foreground">{todayLabel}</span>
                  </p>
                  {t.note && <p className="text-xs mt-1">Nota: {t.note}</p>}
                </div>
                <div className="flex gap-2">
                  <Button size="sm" variant="outline" onClick={() => printPending(t)}>
                    <Printer className="size-4 mr-1" />Remito
                  </Button>
                  <Button size="sm" disabled={receivingId === t.id} onClick={() => receivePending(t)}>
                    <PackageCheck className="size-4 mr-1" />
                    {receivingId === t.id ? "Recibiendo…" : "Recibir"}
                  </Button>
                </div>
              </div>
              <div className="mt-3 space-y-1">
                {t.items.map((it, idx) => (
                  <div key={idx} className="text-sm flex justify-between border-b last:border-0 py-1">
                    <span>{it.product_name}{it.expires_at ? ` (vence ${it.expires_at})` : ""}</span>
                    <span className="font-medium">{Number(it.qty)}</span>
                  </div>
                ))}
              </div>
            </GlassCard>
          ))}
        </div>
      )}

      {drafts.length > 0 && (
        <div className="space-y-2">
          <div className="flex items-center gap-2">
            <ArrowRightLeft className="size-5 text-amber-600" />
            <h2 className="text-lg font-semibold">
              En preparación en origen ({drafts.length})
            </h2>
          </div>
          <p className="text-xs text-muted-foreground">
            La sucursal de origen aún no envió estas transferencias. Recién podrás recibirlas cuando las marquen como enviadas.
          </p>
          {drafts.map((t) => (
            <GlassCard key={t.id} className="p-4 opacity-90">
              <div className="flex items-start justify-between gap-3 flex-wrap">
                <div>
                  <div className="font-semibold">
                    {branchName(t.from_branch_id)} → {branchName(t.to_branch_id)}
                    <span className="ml-2 text-xs text-amber-600 font-medium">⚠ Pendiente de envío</span>
                  </div>
                  <p className="text-xs text-muted-foreground">
                    Creada: {new Date(t.created_at).toLocaleString("es-AR")}
                    {t.created_by ? ` · por ${userNames[t.created_by] ?? "—"}` : ""}
                  </p>
                  {t.note && <p className="text-xs mt-1">Nota: {t.note}</p>}
                </div>
                <Button size="sm" variant="outline" onClick={() => printPending(t)}>
                  <Printer className="size-4 mr-1" />Remito
                </Button>
              </div>
              <div className="mt-3 space-y-1">
                {t.items.map((it, idx) => (
                  <div key={idx} className="text-sm flex justify-between border-b last:border-0 py-1">
                    <span>{it.product_name}{it.expires_at ? ` (vence ${it.expires_at})` : ""}</span>
                    <span className="font-medium">{Number(it.qty)}</span>
                  </div>
                ))}
              </div>
            </GlassCard>
          ))}
        </div>
      )}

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

        <div className="grid md:grid-cols-[1fr_auto] gap-2 items-end">
          <form onSubmit={handleScan}>
            <Label className="flex items-center gap-1"><ScanLine className="size-4" />Escanear / SKU</Label>
            <Input
              ref={scanRef}
              value={scan}
              onChange={(e) => setScan(e.target.value)}
              placeholder="Pistola: scan + Enter · Tip: *5 código carga 5 unidades"
              className="mt-1 h-10 font-mono"
            />
          </form>
          <div className="flex gap-2">
            <Button type="button" variant="outline" className="h-10 gap-2" onClick={() => setPasteOpen(true)}>
              <ClipboardPaste className="size-4" /> Pegar Excel
            </Button>
            <Button type="button" variant="outline" className="h-10 gap-2" onClick={() => setOcrOpen(true)}>
              <FileScan className="size-4" /> PDF / Foto
            </Button>
          </div>
        </div>
      </GlassCard>

      <BulkLinesPasteDialog
        open={pasteOpen}
        onOpenChange={setPasteOpen}
        products={products}
        onConfirm={addBulkLines}
      />

      <RemitoOcrDialog
        open={ocrOpen}
        onOpenChange={setOcrOpen}
        products={products}
        onConfirm={addBulkLines}
        onMeta={(m) => {
          const parts: string[] = [];
          if (m.provider) parts.push(m.provider);
          if (m.document_number) parts.push(`N° ${m.document_number}`);
          if (m.document_date) parts.push(m.document_date);
          if (parts.length > 0) {
            setNote((prev) => prev ? prev : parts.join(" · "));
          }
        }}
      />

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
