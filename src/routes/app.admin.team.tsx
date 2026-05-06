import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { useEffect, useState, useCallback } from "react";
import { useServerFn } from "@tanstack/react-start";
import { useAuth } from "@/lib/auth-context";
import { supabase } from "@/integrations/supabase/client";
import { GlassCard } from "@/components/GlassCard";
import { useBranch } from "@/lib/branch-context";
import { Loader2, UserCog, Plus, Trash2, KeyRound, RefreshCw, Eye, EyeOff, Copy, Pencil } from "lucide-react";
import { formatDate } from "@/lib/format";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import {
  Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription, DialogFooter,
} from "@/components/ui/dialog";
import {
  ownerCreateTeamUser, ownerSetTeamPassword, ownerUpdateTeamRole,
} from "@/server/owner-team.functions";

export const Route = createFileRoute("/app/admin/team")({
  component: TeamPage,
});

interface Member {
  roleId: string;
  userId: string;
  role: string;
  fullName: string | null;
  email: string | null;
  createdAt: string;
  branchId: string | null;
  branchName: string | null;
}

type AssignableRole = "admin" | "supervisor" | "cashier" | "stocker" | "driver";
const ROLE_LABEL: Record<string, string> = {
  super_admin: "Super Admin",
  owner: "Dueño",
  admin: "Administración",
  supervisor: "Supervisor",
  cashier: "Cajero",
  stocker: "Repositor",
  driver: "Repartidor",
  customer: "Cliente",
};
const ASSIGNABLE: { value: AssignableRole; label: string }[] = [
  { value: "admin", label: "Administración" },
  { value: "supervisor", label: "Supervisor" },
  { value: "cashier", label: "Cajero" },
  { value: "stocker", label: "Repositor" },
  { value: "driver", label: "Repartidor" },
];

function genPwd() {
  const chars = "ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnpqrstuvwxyz23456789";
  const arr = new Uint32Array(12);
  crypto.getRandomValues(arr);
  return Array.from(arr, (n) => chars[n % chars.length]).join("");
}

function TeamPage() {
  const { company, isOwner, isAdmin, loading } = useAuth();
  const canManage = isOwner || isAdmin;
  const { branches } = useBranch();
  const navigate = useNavigate();
  const [members, setMembers] = useState<Member[]>([]);
  const [loadingData, setLoadingData] = useState(true);
  const [userLimit, setUserLimit] = useState<number>(3);

  const [createOpen, setCreateOpen] = useState(false);
  const [form, setForm] = useState({ fullName: "", email: "", password: "", role: "cashier" as AssignableRole, branchId: "all" as string });
  const [showPwd, setShowPwd] = useState(false);
  const [submitting, setSubmitting] = useState(false);

  const [pwTarget, setPwTarget] = useState<Member | null>(null);
  const [pwValue, setPwValue] = useState("");
  const [pwShow, setPwShow] = useState(false);
  const [pwSubmitting, setPwSubmitting] = useState(false);

  const [editTarget, setEditTarget] = useState<Member | null>(null);
  const [editForm, setEditForm] = useState({ fullName: "", role: "cashier" as AssignableRole, branchId: "all" as string });
  const [editSubmitting, setEditSubmitting] = useState(false);

  const createFn = useServerFn(ownerCreateTeamUser);
  const setPwFn = useServerFn(ownerSetTeamPassword);
  const updateRoleFn = useServerFn(ownerUpdateTeamRole);

  useEffect(() => {
    if (!loading && !canManage) navigate({ to: "/" });
  }, [loading, canManage, navigate]);

  const load = useCallback(async () => {
    if (!company) return;
    setLoadingData(true);
    const [{ data: rows, error }, { data: comp }] = await Promise.all([
      supabase.rpc("get_company_users", { _company_id: company.id }),
      supabase.from("companies").select("user_limit").eq("id", company.id).maybeSingle(),
    ]);
    if (error) toast.error(error.message);
    else setMembers(((rows ?? []) as unknown as Array<{ role_id: string; user_id: string; role: string; full_name: string | null; email: string | null; created_at: string; branch_id: string | null; branch_name: string | null }>).map((r: { role_id: string; user_id: string; role: string; full_name: string | null; email: string | null; created_at: string; branch_id: string | null; branch_name: string | null }) => ({
      roleId: r.role_id, userId: r.user_id, role: r.role,
      fullName: r.full_name, email: r.email, createdAt: r.created_at,
      branchId: r.branch_id, branchName: r.branch_name,
    })));
    setUserLimit(comp?.user_limit ?? 3);
    setLoadingData(false);
  }, [company]);

  useEffect(() => { load(); }, [load]);

  const distinctUsers = new Set(members.map((m) => m.userId)).size;
  const atLimit = distinctUsers >= userLimit;

  const openCreate = () => {
    setForm({ fullName: "", email: "", password: genPwd(), role: "cashier", branchId: "all" });
    setShowPwd(true);
    setCreateOpen(true);
  };

  const submitCreate = async () => {
    if (!form.fullName || !form.email || form.password.length < 8) {
      toast.error("Completá nombre, email y clave (mín. 8).");
      return;
    }
    setSubmitting(true);
    try {
      await createFn({ data: { fullName: form.fullName, email: form.email, password: form.password, role: form.role, branchId: form.branchId === "all" ? null : form.branchId } });
      try {
        await navigator.clipboard.writeText(form.password);
        toast.success("Usuario creado. Clave copiada al portapapeles.");
      } catch {
        toast.success("Usuario creado. Copiá la clave manualmente.");
      }
      setCreateOpen(false);
      load();
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "No se pudo crear el usuario.");
    } finally {
      setSubmitting(false);
    }
  };

  const removeMember = async (m: Member) => {
    if (m.role === "owner" || m.role === "super_admin") return;
    if (!confirm(`¿Quitar acceso a ${m.fullName ?? m.email}?`)) return;
    const { error } = await supabase.from("user_roles").delete().eq("id", m.roleId);
    if (error) { toast.error(error.message); return; }
    toast.success("Acceso removido");
    load();
  };

  const openEdit = (m: Member) => {
    setEditForm({
      fullName: m.fullName ?? "",
      role: (ASSIGNABLE.find((r) => r.value === m.role)?.value ?? "cashier") as AssignableRole,
      branchId: m.branchId ?? "all",
    });
    setEditTarget(m);
  };

  const submitEdit = async () => {
    if (!editTarget) return;
    if (!editForm.fullName.trim()) {
      toast.error("El nombre no puede estar vacío.");
      return;
    }
    setEditSubmitting(true);
    try {
      await updateRoleFn({
        data: {
          roleId: editTarget.roleId,
          ...(editTarget.role === "owner" ? {} : { role: editForm.role }),
          branchId: editForm.branchId === "all" ? null : editForm.branchId,
          fullName: editForm.fullName.trim(),
        },
      });
      toast.success("Usuario actualizado");
      setEditTarget(null);
      load();
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "No se pudo actualizar.");
    } finally {
      setEditSubmitting(false);
    }
  };

  const submitPwReset = async () => {
    if (!pwTarget || pwValue.length < 8) {
      toast.error("La clave debe tener al menos 8 caracteres.");
      return;
    }
    setPwSubmitting(true);
    try {
      await setPwFn({ data: { targetUserId: pwTarget.userId, password: pwValue } });
      try { await navigator.clipboard.writeText(pwValue); } catch { /* ignore */ }
      toast.success("Clave aplicada y copiada.");
      setPwTarget(null);
      setPwValue("");
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "No se pudo aplicar la clave.");
    } finally {
      setPwSubmitting(false);
    }
  };

  return (
    <div className="p-4 md:p-6 max-w-3xl space-y-4">
      <header className="flex items-center justify-between gap-3 flex-wrap">
        <div className="flex items-center gap-3">
          <UserCog className="size-6 text-primary" />
          <div>
            <h1 className="text-2xl font-bold">Usuarios</h1>
            <p className="text-sm text-muted-foreground">
              {distinctUsers} / {userLimit} usuarios
            </p>
          </div>
        </div>
        <Button onClick={openCreate} disabled={atLimit} title={atLimit ? "Alcanzaste el límite" : ""}>
          <Plus className="size-4 mr-1" /> Nuevo usuario
        </Button>
      </header>

      {atLimit && (
        <p className="text-xs text-warning">
          Llegaste al límite de {userLimit} usuarios. Pedile al administrador del sistema que lo amplíe.
        </p>
      )}

      <GlassCard>
        {loadingData ? (
          <div className="py-8 flex justify-center"><Loader2 className="size-5 animate-spin text-muted-foreground" /></div>
        ) : members.length === 0 ? (
          <p className="py-8 text-center text-sm text-muted-foreground">Sin miembros</p>
        ) : (
          <div className="space-y-2">
            {members.map((m) => (
              <div key={m.roleId} className="flex items-center gap-2 p-2 rounded-md bg-muted/20">
                <div className="size-9 rounded-full bg-gradient-to-br from-primary to-accent flex items-center justify-center text-sm font-semibold text-primary-foreground">
                  {(m.fullName ?? m.email ?? "?").slice(0, 1).toUpperCase()}
                </div>
                <div className="min-w-0 flex-1">
                  <p className="text-sm font-medium truncate">{m.fullName ?? m.email ?? "Sin nombre"}</p>
                  <p className="text-xs text-muted-foreground truncate">{m.email ?? "—"} · desde {formatDate(m.createdAt)}</p>
                </div>
                <div className="hidden sm:flex flex-col items-end gap-0.5 mr-1">
                  <span className="text-xs font-mono px-2 py-0.5 rounded bg-primary/10 text-primary">
                    {ROLE_LABEL[m.role] ?? m.role}
                  </span>
                  <span className="text-[10px] text-muted-foreground">
                    {m.branchName ?? "Todas las sucursales"}
                  </span>
                </div>
                {m.role === "super_admin" ? null : (
                  <>
                    <Button size="icon" variant="ghost" onClick={() => openEdit(m)} title="Editar">
                      <Pencil className="size-4" />
                    </Button>
                    {m.role !== "owner" && (
                      <>
                        <Button size="icon" variant="ghost" onClick={() => { setPwTarget(m); setPwValue(genPwd()); setPwShow(true); }} title="Aplicar clave">
                          <KeyRound className="size-4 text-primary" />
                        </Button>
                        <Button size="icon" variant="ghost" onClick={() => removeMember(m)} title="Quitar acceso">
                          <Trash2 className="size-4 text-destructive" />
                        </Button>
                      </>
                    )}
                  </>
                )}
              </div>
            ))}
          </div>
        )}
      </GlassCard>

      <Dialog open={createOpen} onOpenChange={(v) => !submitting && setCreateOpen(v)}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Nuevo usuario</DialogTitle>
            <DialogDescription>
              Asigná un rol y entregá la clave por un canal seguro. El usuario debe cambiarla en su próximo login.
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-3">
            <div>
              <Label className="text-xs">Nombre completo *</Label>
              <Input value={form.fullName} onChange={(e) => setForm({ ...form, fullName: e.target.value })} />
            </div>
            <div>
              <Label className="text-xs">Email *</Label>
              <Input type="email" value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} />
            </div>
            <div>
              <Label className="text-xs">Rol *</Label>
              <Select value={form.role} onValueChange={(v) => setForm({ ...form, role: v as AssignableRole })}>
                <SelectTrigger><SelectValue /></SelectTrigger>
                <SelectContent>
                  {ASSIGNABLE.map((r) => (
                    <SelectItem key={r.value} value={r.value}>{r.label}</SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div>
              <Label className="text-xs">Sucursal</Label>
              <Select value={form.branchId} onValueChange={(v) => setForm({ ...form, branchId: v })}>
                <SelectTrigger><SelectValue /></SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">Todas las sucursales</SelectItem>
                  {branches.map((b) => (
                    <SelectItem key={b.id} value={b.id}>{b.name}</SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div>
              <Label className="text-xs">Clave temporal *</Label>
              <div className="flex gap-2 mt-1">
                <div className="relative flex-1">
                  <Input
                    type={showPwd ? "text" : "password"}
                    value={form.password}
                    onChange={(e) => setForm({ ...form, password: e.target.value })}
                    autoComplete="new-password"
                  />
                  <button type="button" onClick={() => setShowPwd((v) => !v)}
                    className="absolute right-2 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-foreground" tabIndex={-1}>
                    {showPwd ? <EyeOff className="size-4" /> : <Eye className="size-4" />}
                  </button>
                </div>
                <Button variant="outline" size="icon" onClick={() => setForm({ ...form, password: genPwd() })} title="Generar">
                  <RefreshCw className="size-4" />
                </Button>
                <Button variant="outline" size="icon" onClick={async () => {
                  if (!form.password) return;
                  try { await navigator.clipboard.writeText(form.password); toast.success("Copiada"); } catch { toast.error("No se pudo copiar"); }
                }} title="Copiar">
                  <Copy className="size-4" />
                </Button>
              </div>
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setCreateOpen(false)} disabled={submitting}>Cancelar</Button>
            <Button onClick={submitCreate} disabled={submitting}>
              {submitting ? <Loader2 className="size-4 animate-spin" /> : "Crear usuario"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <Dialog open={pwTarget !== null} onOpenChange={(v) => !v && !pwSubmitting && setPwTarget(null)}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Aplicar clave temporal</DialogTitle>
            <DialogDescription>{pwTarget?.fullName ?? pwTarget?.email}</DialogDescription>
          </DialogHeader>
          <div className="flex gap-2">
            <div className="relative flex-1">
              <Input type={pwShow ? "text" : "password"} value={pwValue} onChange={(e) => setPwValue(e.target.value)} />
              <button type="button" onClick={() => setPwShow((v) => !v)}
                className="absolute right-2 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-foreground" tabIndex={-1}>
                {pwShow ? <EyeOff className="size-4" /> : <Eye className="size-4" />}
              </button>
            </div>
            <Button variant="outline" size="icon" onClick={() => setPwValue(genPwd())} title="Generar">
              <RefreshCw className="size-4" />
            </Button>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setPwTarget(null)} disabled={pwSubmitting}>Cancelar</Button>
            <Button onClick={submitPwReset} disabled={pwSubmitting || pwValue.length < 8}>
              {pwSubmitting ? <Loader2 className="size-4 animate-spin" /> : "Aplicar"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <Dialog open={editTarget !== null} onOpenChange={(v) => !v && !editSubmitting && setEditTarget(null)}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Editar usuario</DialogTitle>
            <DialogDescription>{editTarget?.email}</DialogDescription>
          </DialogHeader>
          <div className="space-y-3">
            <div>
              <Label className="text-xs">Nombre completo *</Label>
              <Input value={editForm.fullName} onChange={(e) => setEditForm({ ...editForm, fullName: e.target.value })} />
            </div>
            {editTarget?.role === "owner" ? (
              <div>
                <Label className="text-xs">Rol</Label>
                <p className="text-sm mt-1">Dueño (no se puede cambiar)</p>
              </div>
            ) : (
              <div>
                <Label className="text-xs">Rol *</Label>
                <Select value={editForm.role} onValueChange={(v) => setEditForm({ ...editForm, role: v as AssignableRole })}>
                  <SelectTrigger><SelectValue /></SelectTrigger>
                  <SelectContent>
                    {ASSIGNABLE.map((r) => (
                      <SelectItem key={r.value} value={r.value}>{r.label}</SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
            )}
            <div>
              <Label className="text-xs">Sucursal</Label>
              <Select value={editForm.branchId} onValueChange={(v) => setEditForm({ ...editForm, branchId: v })}>
                <SelectTrigger><SelectValue /></SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">Todas las sucursales</SelectItem>
                  {branches.map((b) => (
                    <SelectItem key={b.id} value={b.id}>{b.name}</SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setEditTarget(null)} disabled={editSubmitting}>Cancelar</Button>
            <Button onClick={submitEdit} disabled={editSubmitting}>
              {editSubmitting ? <Loader2 className="size-4 animate-spin" /> : "Guardar"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
