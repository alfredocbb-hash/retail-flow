import { createFileRoute } from "@tanstack/react-router";
import { useEffect, useState, useCallback } from "react";
import { useServerFn } from "@tanstack/react-start";
import { useAuth } from "@/lib/auth-context";
import { useBranch } from "@/lib/branch-context";
import { supabase } from "@/integrations/supabase/client";
import { sendTransfer, receiveTransfer, cancelTransfer } from "@/server/transfers.functions";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import { GlassCard } from "@/components/GlassCard";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from "@/components/ui/dialog";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { ArrowRightLeft, Plus, Trash2, Send, PackageCheck, X, Printer } from "lucide-react";
import { toast } from "sonner";
import { printTransfer } from "@/lib/print-transfer";

export const Route = createFileRoute("/app/inventory/transfers")({
  component: TransfersPage,
});

interface Product { id: string; name: string; sku: string | null }
interface BranchLite { id: string; name: string; type: string }
interface TransferItem { product_id: string; product_name: string; qty: number; expires_at: string | null }
interface Transfer {
  id: string; from_branch_id: string; to_branch_id: string; status: string;
  created_at: string; sent_at: string | null; received_at: string | null; note: string | null;
  created_by: string | null; sent_by: string | null; received_by: string | null;
  cancelled_by: string | null; cancelled_at: string | null;
}

const STATUS_LABEL: Record<string, { label: string; variant: "default" | "secondary" | "outline" | "destructive" }> = {
  draft: { label: "Borrador", variant: "outline" },
  in_transit: { label: "En tránsito", variant: "default" },
  received: { label: "Recibida", variant: "secondary" },
  cancelled: { label: "Cancelada", variant: "destructive" },
};

function TransfersPage() {
  const { company, user } = useAuth();
  const { branches } = useBranch();
  const sendFn = useServerFn(sendTransfer);
  const receiveFn = useServerFn(receiveTransfer);
  const cancelFn = useServerFn(cancelTransfer);

  const [transfers, setTransfers] = useState<Transfer[]>([]);
  const [items, setItems] = useState<Record<string, TransferItem[]>>({});
  const [userNames, setUserNames] = useState<Record<string, string>>({});
  const [loading, setLoading] = useState(false);
  const [open, setOpen] = useState(false);

  const reload = useCallback(async () => {
    if (!company) return;
    setLoading(true);
    const { data } = await supabase.from("stock_transfers")
      .select("*").eq("company_id", company.id).order("created_at", { ascending: false }).limit(100);
    const list = (data ?? []) as Transfer[];
    setTransfers(list);
    if (list.length > 0) {
      const { data: it } = await supabase.from("stock_transfer_items")
        .select("transfer_id, product_id, product_name, qty, expires_at")
        .in("transfer_id", list.map((t) => t.id));
      const map: Record<string, TransferItem[]> = {};
      (it ?? []).forEach((row) => {
        const tid = (row as { transfer_id: string }).transfer_id;
        (map[tid] ||= []).push(row as TransferItem);
      });
      setItems(map);
      const ids = Array.from(new Set(
        list.flatMap((t) => [t.created_by, t.sent_by, t.received_by, t.cancelled_by])
          .filter((x): x is string => !!x),
      ));
      if (ids.length > 0) {
        const { data: profs } = await supabase.from("profiles")
          .select("id, full_name").in("id", ids);
        const m: Record<string, string> = {};
        (profs ?? []).forEach((p) => { m[(p as { id: string }).id] = (p as { full_name: string | null }).full_name ?? "—"; });
        setUserNames(m);
      }
    }
    setLoading(false);
  }, [company]);

  useEffect(() => { reload(); }, [reload]);

  const branchName = (id: string) => branches.find((b) => b.id === id)?.name ?? "—";
  const branchAddr = (id: string) => (branches.find((b) => b.id === id) as { address?: string | null } | undefined)?.address ?? null;
  const userName = (id: string | null) => (id ? userNames[id] ?? "—" : "—");

  const doPrint = (t: Transfer) => {
    if (!company) return;
    printTransfer({
      company: { name: company.name, cuit: (company as { cuit?: string | null }).cuit ?? null, direccion: (company as { direccion?: string | null }).direccion ?? null },
      id: t.id,
      createdAt: t.created_at,
      sentAt: t.sent_at,
      note: t.note,
      from: { name: branchName(t.from_branch_id), address: branchAddr(t.from_branch_id) },
      to: { name: branchName(t.to_branch_id), address: branchAddr(t.to_branch_id) },
      items: items[t.id] ?? [],
      createdByName: userName(t.created_by),
      sentByName: userName(t.sent_by),
      receivedByName: userName(t.received_by),
    });
  };

  const act = async (fn: typeof sendFn, id: string, label: string) => {
    try {
      await fn({ data: { id } });
      toast.success(label);
      await reload();
      if (fn === sendFn) {
        const { data: fresh } = await supabase.from("stock_transfers").select("*").eq("id", id).maybeSingle();
        if (fresh) {
          // ensure latest items + names loaded
          doPrint(fresh as Transfer);
        }
      }
    } catch (e) {
      let msg = "Error";
      if (e instanceof Response) {
        try { msg = (await e.text()) || `Error ${e.status}`; }
        catch { msg = `Error ${e.status}: sesión expirada o sin permisos`; }
      } else if (e instanceof Error) {
        msg = e.message;
      } else if (typeof e === "string") {
        msg = e;
      }
      toast.error(msg);
    }
  };

  return (
    <div className="p-4 md:p-6 space-y-4">
      <div className="flex items-center justify-between flex-wrap gap-3">
        <div className="flex items-center gap-3">
          <ArrowRightLeft className="size-6 text-primary" />
          <div>
            <h1 className="text-2xl font-bold">Transferencias</h1>
            <p className="text-sm text-muted-foreground">Mové stock entre tus sucursales</p>
          </div>
        </div>
        <Button onClick={() => setOpen(true)}><Plus className="size-4 mr-2" />Nueva transferencia</Button>
      </div>

      <div className="grid gap-3">
        {loading && <p className="text-sm text-muted-foreground">Cargando…</p>}
        {!loading && transfers.length === 0 && (
          <GlassCard className="p-10 text-center text-muted-foreground">Sin transferencias todavía</GlassCard>
        )}
        {transfers.map((t) => {
          const st = STATUS_LABEL[t.status];
          const ti = items[t.id] ?? [];
          return (
            <GlassCard key={t.id} className="p-4">
              <div className="flex items-start justify-between gap-3 flex-wrap">
                <div>
                  <div className="flex items-center gap-2 mb-1">
                    <span className="font-semibold">{branchName(t.from_branch_id)}</span>
                    <ArrowRightLeft className="size-4 text-muted-foreground" />
                    <span className="font-semibold">{branchName(t.to_branch_id)}</span>
                    <Badge variant={st.variant}>{st.label}</Badge>
                    {t.status === "draft" && (
                      <span className="text-xs text-amber-600 font-medium">⚠ Pendiente de envío</span>
                    )}
                  </div>
                  <p className="text-xs text-muted-foreground">
                    {new Date(t.created_at).toLocaleString()}
                    {t.note ? ` · ${t.note}` : ""}
                  </p>
                </div>
                <div className="flex gap-2">
                  {t.status === "draft" && (
                    <Button size="sm" onClick={() => act(sendFn, t.id, "Transferencia enviada")}>
                      <Send className="size-4 mr-1" />Enviar
                    </Button>
                  )}
                  {t.status === "in_transit" && (
                    <Button size="sm" onClick={() => act(receiveFn, t.id, "Transferencia recibida")}>
                      <PackageCheck className="size-4 mr-1" />Recibir
                    </Button>
                  )}
                  {(t.status === "draft" || t.status === "in_transit") && (
                    <Button size="sm" variant="ghost"
                      onClick={() => act(cancelFn, t.id, "Transferencia cancelada")}>
                      <X className="size-4 mr-1" />Cancelar
                    </Button>
                  )}
                  {(t.status === "in_transit" || t.status === "received") && (
                    <Button size="sm" variant="outline" onClick={() => doPrint(t)}>
                      <Printer className="size-4 mr-1" />Remito
                    </Button>
                  )}
                </div>
              </div>
              <p className="text-xs text-muted-foreground mt-1">
                Creó: {userName(t.created_by)}
                {t.sent_by ? ` · Envió: ${userName(t.sent_by)}` : ""}
                {t.received_by ? ` · Recibió: ${userName(t.received_by)}` : ""}
                {t.cancelled_by ? ` · Canceló: ${userName(t.cancelled_by)}` : ""}
              </p>
              <div className="mt-3 space-y-1">
                {ti.map((it, idx) => (
                  <div key={idx} className="text-sm flex justify-between border-b last:border-0 py-1">
                    <span>{it.product_name}{it.expires_at ? ` (vence ${it.expires_at})` : ""}</span>
                    <span className="font-medium">{Number(it.qty)}</span>
                  </div>
                ))}
              </div>
            </GlassCard>
          );
        })}
      </div>

      {open && (
        <NewTransferDialog
          branches={branches}
          companyId={company!.id}
          userId={user!.id}
          onClose={(saved) => { setOpen(false); if (saved) reload(); }}
        />
      )}
    </div>
  );
}

function NewTransferDialog({ branches, companyId, userId, onClose }: {
  branches: BranchLite[]; companyId: string; userId: string; onClose: (saved: boolean) => void;
}) {
  const [from, setFrom] = useState("");
  const [to, setTo] = useState("");
  const [note, setNote] = useState("");
  const [products, setProducts] = useState<Product[]>([]);
  const [search, setSearch] = useState("");
  const [lines, setLines] = useState<TransferItem[]>([]);
  const [saving, setSaving] = useState(false);
  const sendFn = useServerFn(sendTransfer);

  useEffect(() => {
    supabase.from("products").select("id, name, sku")
      .eq("company_id", companyId).eq("active", true).order("name")
      .then(({ data }) => setProducts((data ?? []) as Product[]));
  }, [companyId]);

  const filtered = search
    ? products.filter((p) =>
        p.name.toLowerCase().includes(search.toLowerCase()) ||
        (p.sku ?? "").toLowerCase().includes(search.toLowerCase())).slice(0, 6)
    : [];

  const add = (p: Product) => {
    setLines((l) => [...l, { product_id: p.id, product_name: p.name, qty: 1, expires_at: null }]);
    setSearch("");
  };

  const persist = async (): Promise<string | null> => {
    const { data: t, error } = await supabase.from("stock_transfers").insert({
      company_id: companyId, from_branch_id: from, to_branch_id: to,
      note: note || null, status: "draft", created_by: userId,
    }).select().single();
    if (error || !t) { toast.error(error?.message ?? "Error"); return null; }
    const { error: iErr } = await supabase.from("stock_transfer_items").insert(
      lines.map((l) => ({
        transfer_id: t.id, product_id: l.product_id, product_name: l.product_name,
        qty: l.qty, expires_at: l.expires_at,
      })),
    );
    if (iErr) { toast.error(iErr.message); return null; }
    return t.id as string;
  };

  const saveDraft = async () => {
    if (!from || !to || from === to || lines.length === 0) return;
    setSaving(true);
    const id = await persist();
    setSaving(false);
    if (!id) return;
    toast.success("Transferencia guardada como borrador");
    onClose(true);
  };

  const saveAndSend = async () => {
    if (!from || !to || from === to || lines.length === 0) return;
    setSaving(true);
    const id = await persist();
    if (!id) { setSaving(false); return; }
    try {
      await sendFn({ data: { id } });
      toast.success("Transferencia enviada a la sucursal destino");
      onClose(true);
    } catch (e) {
      let msg = "Error al enviar";
      if (e instanceof Response) { try { msg = (await e.text()) || `Error ${e.status}`; } catch { msg = `Error ${e.status}`; } }
      else if (e instanceof Error) msg = e.message;
      toast.error(`Quedó como borrador: ${msg}`);
      onClose(true);
    } finally { setSaving(false); }
  };

  return (
    <Dialog open onOpenChange={() => onClose(false)}>
      <DialogContent className="max-w-2xl">
        <DialogHeader><DialogTitle>Nueva transferencia</DialogTitle></DialogHeader>
        <div className="space-y-3">
          <p className="text-xs text-muted-foreground">
            Fecha de emisión: <span className="font-medium text-foreground">{new Date().toLocaleDateString("es-AR")}</span>
          </p>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <Label>Origen</Label>
              <Select value={from} onValueChange={setFrom}>
                <SelectTrigger className="mt-1"><SelectValue placeholder="Sucursal origen" /></SelectTrigger>
                <SelectContent>
                  {branches.map((b) => <SelectItem key={b.id} value={b.id}>{b.name}</SelectItem>)}
                </SelectContent>
              </Select>
            </div>
            <div>
              <Label>Destino</Label>
              <Select value={to} onValueChange={setTo}>
                <SelectTrigger className="mt-1"><SelectValue placeholder="Sucursal destino" /></SelectTrigger>
                <SelectContent>
                  {branches.filter((b) => b.id !== from).map((b) =>
                    <SelectItem key={b.id} value={b.id}>{b.name}</SelectItem>)}
                </SelectContent>
              </Select>
            </div>
          </div>
          <div>
            <Label>Nota</Label>
            <Input value={note} onChange={(e) => setNote(e.target.value)} className="mt-1" />
          </div>
          <div className="relative">
            <Label>Agregar productos</Label>
            <Input value={search} onChange={(e) => setSearch(e.target.value)}
              placeholder="Buscar…" className="mt-1" />
            {filtered.length > 0 && (
              <div className="absolute z-10 left-0 right-0 mt-1 rounded-lg border bg-popover shadow-lg max-h-48 overflow-auto">
                {filtered.map((p) => (
                  <button key={p.id} onClick={() => add(p)}
                    className="w-full text-left px-3 py-2 hover:bg-accent text-sm">{p.name}</button>
                ))}
              </div>
            )}
          </div>
          {lines.length > 0 && (
            <div className="space-y-1 max-h-60 overflow-auto">
              {lines.map((l, i) => (
                <div key={i} className="grid grid-cols-12 gap-2 items-center border-b py-1">
                  <span className="col-span-6 text-sm truncate">{l.product_name}</span>
                  <Input className="col-span-3 h-8" type="number" min={0.01} step="0.01" value={l.qty}
                    onChange={(e) => setLines((s) => s.map((x, idx) =>
                      idx === i ? { ...x, qty: Number(e.target.value) } : x))} />
                  <Input className="col-span-2 h-8" type="date" value={l.expires_at ?? ""}
                    onChange={(e) => setLines((s) => s.map((x, idx) =>
                      idx === i ? { ...x, expires_at: e.target.value || null } : x))} />
                  <Button size="icon" variant="ghost" className="col-span-1"
                    onClick={() => setLines((s) => s.filter((_, idx) => idx !== i))}>
                    <Trash2 className="size-4 text-destructive" />
                  </Button>
                </div>
              ))}
            </div>
          )}
        </div>
        <DialogFooter>
          <Button variant="outline" onClick={() => onClose(false)}>Cancelar</Button>
          <Button variant="secondary" onClick={saveDraft}
            disabled={saving || !from || !to || from === to || lines.length === 0}>
            Guardar borrador
          </Button>
          <Button onClick={saveAndSend}
            disabled={saving || !from || !to || from === to || lines.length === 0}>
            <Send className="size-4 mr-1" />Crear y enviar
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
