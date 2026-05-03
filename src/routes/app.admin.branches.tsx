import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { useCallback, useEffect, useRef, useState } from "react";
import { useAuth } from "@/lib/auth-context";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { GlassCard } from "@/components/GlassCard";
import { Switch } from "@/components/ui/switch";
import {
  Dialog,
  DialogContent,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { MapPin, Plus, Pencil, Loader2, Star, Trash2 } from "lucide-react";
import { toast } from "sonner";
import { formatDate } from "@/lib/format";
import type { Tables } from "@/integrations/supabase/types";

export const Route = createFileRoute("/app/admin/branches")({
  component: BranchesAdmin,
});

type BranchRow = Tables<"branches">;

function BranchesAdmin() {
  const { company, isOwner, loading } = useAuth();
  const navigate = useNavigate();
  const [rows, setRows] = useState<BranchRow[]>([]);
  const [loadingData, setLoadingData] = useState(true);
  const [createOpen, setCreateOpen] = useState(false);
  const [createForm, setCreateForm] = useState({ name: "", address: "" });
  const [creating, setCreating] = useState(false);
  const [editRow, setEditRow] = useState<BranchRow | null>(null);
  const [editForm, setEditForm] = useState({ name: "", address: "", active: true });
  const [savingEdit, setSavingEdit] = useState(false);
  const [deleteRow, setDeleteRow] = useState<BranchRow | null>(null);
  const [deleting, setDeleting] = useState(false);
  const [settingDefaultBranchId, setSettingDefaultBranchId] = useState<string | null>(null);
  const settingDefaultLockRef = useRef(false);

  useEffect(() => {
    if (!loading && !isOwner) navigate({ to: "/" });
  }, [loading, isOwner, navigate]);

  const load = useCallback(async () => {
    if (!company) return;
    setLoadingData(true);
    const { data, error } = await supabase
      .from("branches")
      .select("*")
      .eq("company_id", company.id)
      .order("is_default", { ascending: false })
      .order("name");
    if (error) toast.error(error.message);
    else setRows((data ?? []) as BranchRow[]);
    setLoadingData(false);
  }, [company]);

  useEffect(() => {
    void load();
  }, [load]);

  const openCreate = () => {
    setCreateForm({ name: "", address: "" });
    setCreateOpen(true);
  };

  const createBranch = async () => {
    if (!company || !createForm.name.trim()) return;
    setCreating(true);
    const { error } = await supabase.from("branches").insert({
      company_id: company.id,
      name: createForm.name.trim(),
      address: createForm.address.trim() || null,
      is_default: false,
      active: true,
    });
    setCreating(false);
    if (error) {
      toast.error(error.message);
      return;
    }
    toast.success("Sucursal creada");
    setCreateOpen(false);
    await load();
  };

  const openEdit = (b: BranchRow) => {
    setEditRow(b);
    setEditForm({
      name: b.name,
      address: b.address ?? "",
      active: b.active,
    });
  };

  const saveEdit = async () => {
    if (!editRow || !editForm.name.trim()) return;
    if (editRow.is_default && !editForm.active) {
      toast.error(
        "La sucursal principal debe estar activa. Marcá otra como principal antes de desactivarla.",
      );
      return;
    }
    setSavingEdit(true);
    const { error } = await supabase
      .from("branches")
      .update({
        name: editForm.name.trim(),
        address: editForm.address.trim() || null,
        active: editForm.active,
      })
      .eq("id", editRow.id);
    setSavingEdit(false);
    if (error) {
      toast.error(error.message);
      return;
    }
    toast.success("Sucursal actualizada");
    setEditRow(null);
    await load();
  };

  const setAsDefault = async (b: BranchRow) => {
    if (!company || settingDefaultLockRef.current) return;
    settingDefaultLockRef.current = true;
    setSettingDefaultBranchId(b.id);
    try {
      const { error: e1 } = await supabase
        .from("branches")
        .update({ is_default: false })
        .eq("company_id", company.id);
      if (e1) {
        toast.error(e1.message);
        return;
      }
      const { error: e2 } = await supabase
        .from("branches")
        .update({ is_default: true, active: true })
        .eq("id", b.id);
      if (e2) {
        toast.error(e2.message);
        return;
      }
      toast.success("Sucursal principal actualizada");
      await load();
    } finally {
      settingDefaultLockRef.current = false;
      setSettingDefaultBranchId(null);
    }
  };

  const confirmDelete = async () => {
    if (!deleteRow) return;
    if (deleteRow.is_default) {
      toast.error("No podés eliminar la sucursal principal. Designá otra como principal primero.");
      setDeleteRow(null);
      return;
    }
    setDeleting(true);
    const { error } = await supabase.from("branches").delete().eq("id", deleteRow.id);
    setDeleting(false);
    if (error) {
      toast.error(error.message);
      return;
    }
    toast.success("Sucursal eliminada");
    setDeleteRow(null);
    await load();
  };

  return (
    <div className="p-4 md:p-6 max-w-3xl space-y-4">
      <header className="flex flex-wrap items-start justify-between gap-3">
        <div className="flex items-center gap-3">
          <MapPin className="size-6 text-primary shrink-0" />
          <div>
            <h1 className="text-2xl font-bold">Sucursales</h1>
            <p className="text-sm text-muted-foreground">
              Puntos de venta de tu empresa. El stock por sucursal se habilitará en una siguiente
              etapa.
            </p>
          </div>
        </div>
        <Button onClick={openCreate}>
          <Plus className="size-4 mr-2" />
          Nueva sucursal
        </Button>
      </header>

      <GlassCard>
        {loadingData ? (
          <div className="py-12 flex justify-center">
            <Loader2 className="size-5 animate-spin text-muted-foreground" />
          </div>
        ) : rows.length === 0 ? (
          <p className="py-8 text-center text-sm text-muted-foreground">
            No hay sucursales cargadas.
          </p>
        ) : (
          <ul className="space-y-2">
            {rows.map((b) => (
              <li
                key={b.id}
                className="flex flex-wrap items-center gap-3 p-3 rounded-lg border border-border/60 bg-muted/10"
              >
                <div className="min-w-0 flex-1">
                  <div className="flex items-center gap-2 flex-wrap">
                    <span className="font-medium">{b.name}</span>
                    {b.is_default && (
                      <span className="text-[10px] uppercase tracking-wide font-medium px-2 py-0.5 rounded bg-primary/15 text-primary flex items-center gap-1">
                        <Star className="size-3" /> Principal
                      </span>
                    )}
                    {!b.active && (
                      <span className="text-[10px] uppercase tracking-wide text-muted-foreground">
                        Inactiva
                      </span>
                    )}
                  </div>
                  {b.address ? (
                    <p className="text-xs text-muted-foreground mt-1">{b.address}</p>
                  ) : null}
                  <p className="text-[11px] text-muted-foreground mt-1">
                    Alta: {formatDate(b.created_at)}
                  </p>
                </div>
                <div className="flex items-center gap-1 shrink-0">
                  {!b.is_default && (
                    <Button
                      variant="outline"
                      size="sm"
                      onClick={() => void setAsDefault(b)}
                      disabled={settingDefaultBranchId !== null}
                    >
                      {settingDefaultBranchId === b.id ? (
                        <>
                          <Loader2 className="size-3.5 mr-1.5 animate-spin" />
                          Actualizando…
                        </>
                      ) : (
                        "Hacer principal"
                      )}
                    </Button>
                  )}
                  <Button variant="ghost" size="icon" aria-label="Editar" onClick={() => openEdit(b)}>
                    <Pencil className="size-4" />
                  </Button>
                  {!b.is_default && (
                    <Button
                      variant="ghost"
                      size="icon"
                      aria-label="Eliminar"
                      onClick={() => setDeleteRow(b)}
                    >
                      <Trash2 className="size-4 text-destructive" />
                    </Button>
                  )}
                </div>
              </li>
            ))}
          </ul>
        )}
      </GlassCard>

      <Dialog open={createOpen} onOpenChange={setCreateOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Nueva sucursal</DialogTitle>
          </DialogHeader>
          <div className="space-y-3 py-1">
            <div>
              <Label>Nombre</Label>
              <Input
                className="mt-1"
                placeholder="Ej. Super Centro · Mayorista Norte"
                value={createForm.name}
                onChange={(e) => setCreateForm({ ...createForm, name: e.target.value })}
              />
            </div>
            <div>
              <Label>Dirección (opcional)</Label>
              <Input
                className="mt-1"
                placeholder="Calle, localidad"
                value={createForm.address}
                onChange={(e) => setCreateForm({ ...createForm, address: e.target.value })}
              />
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setCreateOpen(false)}>
              Cancelar
            </Button>
            <Button
              onClick={() => void createBranch()}
              disabled={creating || !createForm.name.trim()}
            >
              {creating ? "Guardando…" : "Crear"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <Dialog open={!!editRow} onOpenChange={(o) => !o && setEditRow(null)}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Editar sucursal</DialogTitle>
          </DialogHeader>
          <div className="space-y-3 py-1">
            <div>
              <Label>Nombre</Label>
              <Input
                className="mt-1"
                value={editForm.name}
                onChange={(e) => setEditForm({ ...editForm, name: e.target.value })}
              />
            </div>
            <div>
              <Label>Dirección</Label>
              <Input
                className="mt-1"
                value={editForm.address}
                onChange={(e) => setEditForm({ ...editForm, address: e.target.value })}
              />
            </div>
            <div className="flex items-center justify-between gap-3 rounded-md border border-border/60 px-3 py-2">
              <Label htmlFor="branch-active" className="cursor-pointer">
                Activa
              </Label>
              <Switch
                id="branch-active"
                checked={editForm.active}
                onCheckedChange={(v) => setEditForm({ ...editForm, active: v })}
              />
            </div>
            {editRow?.is_default ? (
              <p className="text-xs text-muted-foreground">
                Es la sucursal principal: no podés desactivarla hasta designar otra como principal.
              </p>
            ) : null}
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setEditRow(null)}>
              Cancelar
            </Button>
            <Button onClick={() => void saveEdit()} disabled={savingEdit || !editForm.name.trim()}>
              {savingEdit ? "Guardando…" : "Guardar"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <AlertDialog open={!!deleteRow} onOpenChange={(o) => !o && setDeleteRow(null)}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>¿Eliminar sucursal?</AlertDialogTitle>
            <AlertDialogDescription>
              Se borrará «{deleteRow?.name}». Esta acción no se puede deshacer.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel disabled={deleting}>Cancelar</AlertDialogCancel>
            <AlertDialogAction
              className="bg-destructive text-destructive-foreground hover:bg-destructive/90"
              onClick={(e) => {
                e.preventDefault();
                void confirmDelete();
              }}
              disabled={deleting}
            >
              {deleting ? "Eliminando…" : "Eliminar"}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}
