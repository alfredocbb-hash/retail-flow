import { createFileRoute } from "@tanstack/react-router";
import { useEffect, useState, useCallback } from "react";
import { useServerFn } from "@tanstack/react-start";
import { useAuth } from "@/lib/auth-context";
import { supabase } from "@/integrations/supabase/client";
import { setUserTemporaryPassword } from "@/server/admin-users.functions";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  Loader2,
  Trash2,
  Search,
  KeyRound,
  Copy,
  Eye,
  EyeOff,
  RefreshCw,
  Pencil,
  UserX,
  Mail,
} from "lucide-react";
import { toast } from "sonner";
import { formatDate } from "@/lib/format";

export const Route = createFileRoute("/super-admin/users")({
  component: UsersPage,
});

interface Row {
  roleId: string;
  userId: string;
  role: "super_admin" | "owner" | "cashier";
  companyId: string | null;
  companyName: string | null;
  email: string | null;
  fullName: string | null;
  createdAt: string;
}

interface CompanyOpt {
  id: string;
  name: string;
}

function UsersPage() {
  const { isSuperAdmin, session } = useAuth();
  const [rows, setRows] = useState<Row[]>([]);
  const [companies, setCompanies] = useState<CompanyOpt[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState("");
  const [roleFilter, setRoleFilter] = useState<string>("all");
  const [editing, setEditing] = useState<Row | null>(null);
  const [editRole, setEditRole] = useState<Row["role"]>("cashier");
  const [editCompanyId, setEditCompanyId] = useState<string>("none");
  const [savingEdit, setSavingEdit] = useState(false);
  const [pwTarget, setPwTarget] = useState<Row | null>(null);
  const [pwValue, setPwValue] = useState("");
  const [pwShow, setPwShow] = useState(false);
  const [pwSubmitting, setPwSubmitting] = useState(false);
  const setTempPwFn = useServerFn(setUserTemporaryPassword);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const { data: roles, error } = await supabase
        .from("user_roles")
        .select("id, user_id, role, company_id, created_at")
        .order("created_at", { ascending: false });
      if (error) throw error;

      const userIds = Array.from(new Set((roles ?? []).map((r) => r.user_id)));
      const companyIds = Array.from(
        new Set((roles ?? []).map((r) => r.company_id).filter(Boolean) as string[]),
      );

      const profilesMap = new Map<string, string | null>();
      const emailsMap = new Map<string, string | null>();
      const companiesMap = new Map<string, string>();

      if (userIds.length) {
        const { data: profs } = await supabase
          .from("profiles")
          .select("id, full_name")
          .in("id", userIds);
        (profs ?? []).forEach((p) => profilesMap.set(p.id, p.full_name));
        const { data: emails } = await supabase.rpc("get_user_emails", { _user_ids: userIds });
        (emails ?? []).forEach((e: { id: string; email: string | null }) =>
          emailsMap.set(e.id, e.email),
        );
      }
      if (companyIds.length) {
        const { data: comps } = await supabase
          .from("companies")
          .select("id, name")
          .in("id", companyIds);
        (comps ?? []).forEach((c) => companiesMap.set(c.id, c.name));
      }
      const { data: allCompanies } = await supabase
        .from("companies")
        .select("id, name")
        .order("name");
      setCompanies((allCompanies ?? []) as CompanyOpt[]);

      setRows(
        (roles ?? []).map((r) => ({
          roleId: r.id,
          userId: r.user_id,
          role: r.role as Row["role"],
          companyId: r.company_id,
          companyName: r.company_id ? (companiesMap.get(r.company_id) ?? null) : null,
          email: emailsMap.get(r.user_id) ?? null,
          fullName: profilesMap.get(r.user_id) ?? null,
          createdAt: r.created_at,
        })),
      );
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Error");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  const remove = async (roleId: string) => {
    const { error } = await supabase.from("user_roles").delete().eq("id", roleId);
    if (error) {
      toast.error(error.message);
      return;
    }
    toast.success("Acceso removido");
    load();
  };

  const removeAllAccess = async (userId: string) => {
    const { error } = await supabase.from("user_roles").delete().eq("user_id", userId);
    if (error) {
      toast.error(error.message);
      return;
    }
    toast.success("Todos los accesos del usuario fueron removidos");
    load();
  };

  const openEdit = (row: Row) => {
    setEditing(row);
    setEditRole(row.role);
    setEditCompanyId(row.companyId ?? "none");
  };

  const saveEdit = async () => {
    if (!editing) return;
    setSavingEdit(true);
    try {
      const nextCompanyId =
        editRole === "super_admin" ? null : editCompanyId === "none" ? null : editCompanyId;
      const { error } = await supabase
        .from("user_roles")
        .update({ role: editRole, company_id: nextCompanyId })
        .eq("id", editing.roleId);
      if (error) throw error;
      toast.success("Acceso actualizado");
      setEditing(null);
      load();
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "No se pudo actualizar");
    } finally {
      setSavingEdit(false);
    }
  };

  const sendPasswordReset = async (email: string | null) => {
    if (!isSuperAdmin) {
      toast.error("Solo super admin puede generar/restablecer claves");
      return;
    }
    if (!email) {
      toast.error("Este usuario no tiene email disponible");
      return;
    }
    const { error } = await supabase.auth.resetPasswordForEmail(email, {
      redirectTo: `${window.location.origin}/login`,
    });
    if (error) {
      toast.error(error.message);
      return;
    }
    toast.success("Correo de restablecimiento enviado");
  };

  const generatePassword = () => {
    const chars = "ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnpqrstuvwxyz23456789";
    const arr = new Uint32Array(12);
    crypto.getRandomValues(arr);
    setPwValue(Array.from(arr, (n) => chars[n % chars.length]).join(""));
    setPwShow(true);
  };

  const openPwDialog = (row: Row) => {
    setPwTarget(row);
    setPwValue("");
    setPwShow(false);
  };

  const closePwDialog = () => {
    if (pwSubmitting) return;
    setPwTarget(null);
    setPwValue("");
    setPwShow(false);
  };

  const applyTempPassword = async () => {
    if (!pwTarget) return;
    if (pwValue.length < 8) {
      toast.error("La clave debe tener al menos 8 caracteres.");
      return;
    }
    const token = session?.access_token;
    if (!token) {
      toast.error("Sesión expirada. Volvé a iniciar sesión.");
      return;
    }
    setPwSubmitting(true);
    try {
      await setTempPwFn({
        data: { userId: pwTarget.userId, password: pwValue },
        headers: { Authorization: `Bearer ${token}` },
      });
      try {
        await navigator.clipboard.writeText(pwValue);
        toast.success("Clave aplicada y copiada al portapapeles.");
      } catch {
        toast.success("Clave aplicada. Copiala manualmente del diálogo.");
      }
      setPwTarget(null);
      setPwValue("");
      setPwShow(false);
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "No se pudo aplicar la clave.");
    } finally {
      setPwSubmitting(false);
    }
  };

  const filtered = rows.filter((r) => {
    if (roleFilter !== "all" && r.role !== roleFilter) return false;
    if (search) {
      const s = search.toLowerCase();
      return (
        r.email?.toLowerCase().includes(s) ||
        r.fullName?.toLowerCase().includes(s) ||
        r.companyName?.toLowerCase().includes(s)
      );
    }
    return true;
  });

  if (!isSuperAdmin) return null;

  return (
    <div className="p-4 md:p-6 space-y-6">
      <header>
        <h1 className="text-2xl font-bold">Usuarios globales</h1>
        <p className="text-sm text-muted-foreground">Todos los accesos del sistema</p>
      </header>

      <div className="flex gap-3 flex-wrap items-end">
        <div className="flex-1 min-w-[200px]">
          <Label className="text-xs">Buscar</Label>
          <div className="relative">
            <Search className="size-4 absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground" />
            <Input
              className="pl-9"
              placeholder="Email, nombre o empresa…"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
            />
          </div>
        </div>
        <div>
          <Label className="text-xs">Rol</Label>
          <Select value={roleFilter} onValueChange={setRoleFilter}>
            <SelectTrigger className="w-40">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all">Todos</SelectItem>
              <SelectItem value="super_admin">Super Admin</SelectItem>
              <SelectItem value="owner">Owner</SelectItem>
              <SelectItem value="cashier">Cajero</SelectItem>
            </SelectContent>
          </Select>
        </div>
      </div>

      <div className="rounded-xl border border-border/50 overflow-hidden">
        {loading ? (
          <div className="py-12 flex justify-center">
            <Loader2 className="size-6 animate-spin text-primary" />
          </div>
        ) : filtered.length === 0 ? (
          <p className="py-12 text-center text-muted-foreground">Sin resultados</p>
        ) : (
          <table className="w-full text-sm">
            <thead className="bg-muted/30 text-xs uppercase text-muted-foreground">
              <tr>
                <th className="text-left p-3">Usuario</th>
                <th className="text-left p-3">Empresa</th>
                <th className="text-left p-3">Rol</th>
                <th className="text-left p-3 hidden md:table-cell">Asignado</th>
                <th className="p-3"></th>
              </tr>
            </thead>
            <tbody>
              {filtered.map((r) => (
                <tr key={r.roleId} className="border-t border-border/30 hover:bg-muted/20">
                  <td className="p-3">
                    <p className="font-medium">{r.fullName ?? "—"}</p>
                    <p className="text-xs text-muted-foreground">
                      {r.email ?? r.userId.slice(0, 8)}
                    </p>
                  </td>
                  <td className="p-3 text-muted-foreground">{r.companyName ?? "—"}</td>
                  <td className="p-3">
                    <span
                      className={`text-xs font-mono px-2 py-0.5 rounded ${
                        r.role === "super_admin"
                          ? "bg-destructive/10 text-destructive"
                          : r.role === "owner"
                            ? "bg-primary/10 text-primary"
                            : "bg-accent/10 text-accent"
                      }`}
                    >
                      {r.role}
                    </span>
                  </td>
                  <td className="p-3 text-xs text-muted-foreground hidden md:table-cell">
                    {formatDate(r.createdAt)}
                  </td>
                  <td className="p-3">
                    <div className="flex justify-end gap-1">
                      <Button
                        size="icon"
                        variant="ghost"
                        onClick={() => openEdit(r)}
                        aria-label="Editar acceso"
                        title="Editar acceso"
                      >
                        <Pencil className="size-4" />
                      </Button>
                      <Button
                        size="icon"
                        variant="ghost"
                        onClick={() => openPwDialog(r)}
                        aria-label="Aplicar clave temporal"
                        title="Aplicar clave temporal"
                      >
                        <KeyRound className="size-4 text-primary" />
                      </Button>
                      <Button
                        size="icon"
                        variant="ghost"
                        onClick={() => sendPasswordReset(r.email)}
                        aria-label="Restablecer por email"
                        title="Email restablecimiento"
                      >
                        <Mail className="size-4" />
                      </Button>
                      <Button
                        size="icon"
                        variant="ghost"
                        onClick={() => removeAllAccess(r.userId)}
                        aria-label="Remover todo acceso"
                        title="Quitar todos los roles"
                      >
                        <UserX className="size-4 text-destructive" />
                      </Button>
                      <Button
                        size="icon"
                        variant="ghost"
                        onClick={() => remove(r.roleId)}
                        aria-label="Quitar acceso"
                        title="Quitar este rol"
                      >
                        <Trash2 className="size-4 text-destructive" />
                      </Button>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>

      <Dialog open={!!editing} onOpenChange={(v) => !v && setEditing(null)}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Editar acceso</DialogTitle>
          </DialogHeader>
          <div className="space-y-3">
            <div>
              <Label className="text-xs">Rol</Label>
              <Select value={editRole} onValueChange={(v) => setEditRole(v as Row["role"])}>
                <SelectTrigger>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="super_admin">Super Admin</SelectItem>
                  <SelectItem value="owner">Owner</SelectItem>
                  <SelectItem value="cashier">Cajero</SelectItem>
                </SelectContent>
              </Select>
            </div>
            <div>
              <Label className="text-xs">Empresa</Label>
              <Select
                value={editRole === "super_admin" ? "none" : editCompanyId}
                onValueChange={setEditCompanyId}
                disabled={editRole === "super_admin"}
              >
                <SelectTrigger>
                  <SelectValue placeholder="Seleccionar empresa" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="none">Sin empresa</SelectItem>
                  {companies.map((c) => (
                    <SelectItem key={c.id} value={c.id}>
                      {c.name}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setEditing(null)}>
              Cancelar
            </Button>
            <Button onClick={saveEdit} disabled={savingEdit}>
              {savingEdit ? <Loader2 className="size-4 animate-spin" /> : "Guardar"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <Dialog
        open={pwTarget !== null}
        onOpenChange={(open) => {
          if (!open) closePwDialog();
        }}
      >
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Aplicar clave temporal</DialogTitle>
            <DialogDescription>
              Asigná una contraseña nueva al usuario. Compartila por un canal seguro y pedile que la
              cambie en su próximo login.
            </DialogDescription>
          </DialogHeader>

          <div className="space-y-3">
            <div>
              <Label className="text-xs">Usuario</Label>
              <p className="text-sm">{pwTarget?.fullName ?? "—"}</p>
              <p className="text-xs text-muted-foreground">{pwTarget?.email ?? pwTarget?.userId}</p>
            </div>

            <div>
              <Label htmlFor="temp-pw" className="text-xs">
                Nueva clave (mín. 8 caracteres)
              </Label>
              <div className="flex gap-2 mt-1">
                <div className="relative flex-1">
                  <Input
                    id="temp-pw"
                    type={pwShow ? "text" : "password"}
                    value={pwValue}
                    onChange={(e) => setPwValue(e.target.value)}
                    placeholder="••••••••"
                    autoComplete="new-password"
                    disabled={pwSubmitting}
                  />
                  <button
                    type="button"
                    onClick={() => setPwShow((v) => !v)}
                    className="absolute right-2 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-foreground"
                    aria-label={pwShow ? "Ocultar" : "Mostrar"}
                    tabIndex={-1}
                  >
                    {pwShow ? <EyeOff className="size-4" /> : <Eye className="size-4" />}
                  </button>
                </div>
                <Button
                  type="button"
                  variant="outline"
                  size="icon"
                  onClick={generatePassword}
                  disabled={pwSubmitting}
                  aria-label="Generar clave"
                  title="Generar clave aleatoria"
                >
                  <RefreshCw className="size-4" />
                </Button>
                <Button
                  type="button"
                  variant="outline"
                  size="icon"
                  onClick={async () => {
                    if (!pwValue) return;
                    try {
                      await navigator.clipboard.writeText(pwValue);
                      toast.success("Copiada al portapapeles");
                    } catch {
                      toast.error("No se pudo copiar");
                    }
                  }}
                  disabled={!pwValue || pwSubmitting}
                  aria-label="Copiar"
                  title="Copiar"
                >
                  <Copy className="size-4" />
                </Button>
              </div>
            </div>
          </div>

          <DialogFooter>
            <Button variant="outline" onClick={closePwDialog} disabled={pwSubmitting}>
              Cancelar
            </Button>
            <Button onClick={applyTempPassword} disabled={pwSubmitting || pwValue.length < 8}>
              {pwSubmitting ? <Loader2 className="size-4 animate-spin" /> : "Aplicar clave"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
