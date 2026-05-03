import { createFileRoute } from "@tanstack/react-router";
import { useState } from "react";
import { useAuth } from "@/lib/auth-context";
import { useBranch, type Branch } from "@/lib/branch-context";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { GlassCard } from "@/components/GlassCard";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from "@/components/ui/dialog";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Plus, Edit, Store, Warehouse, Link2 } from "lucide-react";
import { toast } from "sonner";

export const Route = createFileRoute("/app/admin/branches")({
  component: BranchesPage,
});

const empty = {
  id: "",
  name: "",
  type: "retail" as "retail" | "warehouse",
  source_branch_id: "",
  address: "",
};

function BranchesPage() {
  const { company } = useAuth();
  const { branches, reload } = useBranch();
  const [open, setOpen] = useState(false);
  const [form, setForm] = useState(empty);

  const openNew = () => { setForm(empty); setOpen(true); };
  const openEdit = (b: Branch) => {
    setForm({
      id: b.id,
      name: b.name,
      type: b.type,
      source_branch_id: b.source_branch_id ?? "",
      address: b.address ?? "",
    });
    setOpen(true);
  };

  const save = async () => {
    if (!company) return;
    const payload = {
      company_id: company.id,
      name: form.name,
      type: form.type,
      source_branch_id: form.source_branch_id || null,
      address: form.address || null,
    };
    const { error } = form.id
      ? await supabase.from("branches").update(payload).eq("id", form.id)
      : await supabase.from("branches").insert(payload);
    if (error) { toast.error(error.message); return; }
    toast.success("Sucursal guardada");
    setOpen(false);
    reload();
  };

  const warehouses = branches.filter((b) => b.type === "warehouse" && b.id !== form.id);

  return (
    <div className="p-4 md:p-6 space-y-4">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold">Sucursales</h1>
          <p className="text-sm text-muted-foreground">Gestioná tus puntos de venta y depósitos</p>
        </div>
        <Button onClick={openNew}><Plus className="size-4 mr-2" />Nueva sucursal</Button>
      </div>

      <div className="grid gap-3 md:grid-cols-2 lg:grid-cols-3">
        {branches.map((b) => {
          const source = branches.find((x) => x.id === b.source_branch_id);
          return (
            <GlassCard key={b.id} className="p-4">
              <div className="flex items-start justify-between">
                <div className="flex items-center gap-3">
                  <div className="size-10 rounded-lg bg-primary/10 flex items-center justify-center">
                    {b.type === "warehouse"
                      ? <Warehouse className="size-5 text-primary" />
                      : <Store className="size-5 text-primary" />}
                  </div>
                  <div>
                    <p className="font-semibold">{b.name}</p>
                    <p className="text-xs text-muted-foreground capitalize">
                      {b.type === "warehouse" ? "Depósito" : "Sucursal"}
                    </p>
                  </div>
                </div>
                <Button size="icon" variant="ghost" onClick={() => openEdit(b)}>
                  <Edit className="size-4" />
                </Button>
              </div>
              {b.address && <p className="text-xs text-muted-foreground mt-3">{b.address}</p>}
              {source && (
                <p className="text-xs mt-2 flex items-center gap-1 text-primary">
                  <Link2 className="size-3" /> Stock cruzado con {source.name}
                </p>
              )}
            </GlassCard>
          );
        })}
        {branches.length === 0 && (
          <GlassCard className="p-10 text-center text-muted-foreground col-span-full">
            No hay sucursales todavía
          </GlassCard>
        )}
      </div>

      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>{form.id ? "Editar sucursal" : "Nueva sucursal"}</DialogTitle>
          </DialogHeader>
          <div className="space-y-3">
            <div>
              <Label>Nombre *</Label>
              <Input value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} />
            </div>
            <div>
              <Label>Tipo</Label>
              <Select value={form.type} onValueChange={(v) => setForm({ ...form, type: v as "retail" | "warehouse" })}>
                <SelectTrigger className="mt-1"><SelectValue /></SelectTrigger>
                <SelectContent>
                  <SelectItem value="retail">Sucursal (boca de venta)</SelectItem>
                  <SelectItem value="warehouse">Depósito mayorista</SelectItem>
                </SelectContent>
              </Select>
            </div>
            {form.type === "retail" && warehouses.length > 0 && (
              <div>
                <Label>Depósito vinculado (stock cruzado)</Label>
                <Select
                  value={form.source_branch_id || "none"}
                  onValueChange={(v) => setForm({ ...form, source_branch_id: v === "none" ? "" : v })}
                >
                  <SelectTrigger className="mt-1"><SelectValue /></SelectTrigger>
                  <SelectContent>
                    <SelectItem value="none">Sin vincular (transferencias manuales)</SelectItem>
                    {warehouses.map((w) => (
                      <SelectItem key={w.id} value={w.id}>{w.name}</SelectItem>
                    ))}
                  </SelectContent>
                </Select>
                <p className="text-xs text-muted-foreground mt-1">
                  Si está vinculado, las ventas descuentan automáticamente del depósito cuando no hay stock en góndola.
                </p>
              </div>
            )}
            <div>
              <Label>Dirección</Label>
              <Input value={form.address} onChange={(e) => setForm({ ...form, address: e.target.value })} />
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setOpen(false)}>Cancelar</Button>
            <Button onClick={save} disabled={!form.name}>Guardar</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}