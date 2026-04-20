import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { useEffect, useState, useCallback } from "react";
import { useAuth } from "@/lib/auth-context";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { GlassCard } from "@/components/GlassCard";
import { Switch } from "@/components/ui/switch";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from "@/components/ui/dialog";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Plus, Shield, LogOut, Loader2, Pencil, Users, Trash2 } from "lucide-react";
import { toast } from "sonner";
import { formatDate } from "@/lib/format";
import { assignUserToCompany, listCompanyUsers, removeCompanyUser } from "@/server/company-users";
import { authHeaders } from "@/lib/auth-headers";

export const Route = createFileRoute("/super-admin")({
  component: SuperAdminPage,
});

interface Company {
  id: string;
  name: string;
  logo_url: string | null;
  contact_email: string | null;
  subscription_status: "active" | "inactive" | "trial";
  plan_type: "basic" | "pro" | "enterprise";
  created_at: string;
}

function SuperAdminPage() {
  const navigate = useNavigate();
  const { user, isSuperAdmin, loading, signOut } = useAuth();
  const [companies, setCompanies] = useState<Company[]>([]);
  const [search, setSearch] = useState("");
  const [open, setOpen] = useState(false);
  const [form, setForm] = useState({ name: "", contact_email: "", plan_type: "basic" as "basic" | "pro" | "enterprise" });
  const [editing, setEditing] = useState<Company | null>(null);
  const [editForm, setEditForm] = useState({
    name: "",
    contact_email: "",
    logo_url: "",
    plan_type: "basic" as Company["plan_type"],
    subscription_status: "trial" as Company["subscription_status"],
  });
  const [usersFor, setUsersFor] = useState<Company | null>(null);
  const [companyUsers, setCompanyUsers] = useState<Array<{ roleId: string; userId: string; role: string; fullName: string | null; email: string | null }>>([]);
  const [loadingUsers, setLoadingUsers] = useState(false);
  const [assignEmail, setAssignEmail] = useState("");
  const [assignRole, setAssignRole] = useState<"owner" | "cashier">("owner");
  const [assigning, setAssigning] = useState(false);

  const loadCompanyUsers = useCallback(async (companyId: string) => {
    setLoadingUsers(true);
    try {
      const headers = await authHeaders();
      const res = await listCompanyUsers({ data: { companyId }, headers });
      setCompanyUsers(res.users);
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Error cargando usuarios");
    } finally {
      setLoadingUsers(false);
    }
  }, []);

  const openUsers = (c: Company) => {
    setUsersFor(c);
    setCompanyUsers([]);
    setAssignEmail("");
    setAssignRole("owner");
    loadCompanyUsers(c.id);
  };

  const handleAssign = async () => {
    if (!usersFor || !assignEmail) return;
    setAssigning(true);
    try {
      const headers = await authHeaders();
      const res = await assignUserToCompany({
        data: { email: assignEmail.trim(), companyId: usersFor.id, role: assignRole },
        headers,
      });
      if (!res.ok) { toast.error(res.message); return; }
      toast.success("Usuario asignado");
      setAssignEmail("");
      loadCompanyUsers(usersFor.id);
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Error al asignar");
    } finally {
      setAssigning(false);
    }
  };

  const handleRemove = async (roleId: string) => {
    if (!usersFor) return;
    try {
      const headers = await authHeaders();
      await removeCompanyUser({ data: { roleId }, headers });
      toast.success("Acceso removido");
      loadCompanyUsers(usersFor.id);
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Error al remover");
    }
  };

  const openEdit = (c: Company) => {
    setEditing(c);
    setEditForm({
      name: c.name,
      contact_email: c.contact_email ?? "",
      logo_url: c.logo_url ?? "",
      plan_type: c.plan_type,
      subscription_status: c.subscription_status,
    });
  };

  const saveEdit = async () => {
    if (!editing || !editForm.name) return;
    const statusChanged = editForm.subscription_status !== editing.subscription_status;
    const { error } = await supabase
      .from("companies")
      .update({
        name: editForm.name,
        contact_email: editForm.contact_email || null,
        logo_url: editForm.logo_url || null,
        plan_type: editForm.plan_type,
        subscription_status: editForm.subscription_status,
      })
      .eq("id", editing.id);
    if (error) { toast.error(error.message); return; }
    if (statusChanged) {
      await supabase.from("subscription_logs").insert({
        company_id: editing.id,
        changed_by: user!.id,
        old_status: editing.subscription_status,
        new_status: editForm.subscription_status,
      });
    }
    toast.success("Empresa actualizada");
    setEditing(null);
    load();
  };

  useEffect(() => {
    if (loading) return;
    if (!user) navigate({ to: "/login" });
    else if (!isSuperAdmin) navigate({ to: "/" });
  }, [user, isSuperAdmin, loading, navigate]);

  const load = useCallback(async () => {
    const { data } = await supabase.from("companies").select("*").order("created_at", { ascending: false });
    setCompanies((data ?? []) as Company[]);
  }, []);

  useEffect(() => { if (isSuperAdmin) load(); }, [isSuperAdmin, load]);

  const toggleStatus = async (c: Company, active: boolean) => {
    const newStatus = active ? "active" : "inactive";
    const { error } = await supabase
      .from("companies").update({ subscription_status: newStatus }).eq("id", c.id);
    if (error) { toast.error(error.message); return; }
    await supabase.from("subscription_logs").insert({
      company_id: c.id,
      changed_by: user!.id,
      old_status: c.subscription_status,
      new_status: newStatus,
    });
    toast.success(`Empresa ${active ? "activada" : "suspendida"}`);
    load();
  };

  const changePlan = async (c: Company, plan: string) => {
    const { error } = await supabase
      .from("companies").update({ plan_type: plan as Company["plan_type"] }).eq("id", c.id);
    if (error) { toast.error(error.message); return; }
    toast.success("Plan actualizado");
    load();
  };

  const create = async () => {
    if (!form.name) return;
    const { data: comp, error } = await supabase
      .from("companies")
      .insert({
        name: form.name,
        contact_email: form.contact_email || null,
        plan_type: form.plan_type,
        subscription_status: "trial",
      })
      .select().single();
    if (error || !comp) { toast.error(error?.message ?? "Error"); return; }

    if (ownerEmail) {
      const { data: profileData } = await supabase
        .from("profiles").select("id").eq("id", user!.id).maybeSingle();
      void profileData;
      // Look up user by email via profiles is not possible directly; we just notify.
      // Owner assignment requires the user to be already registered. We try a best-effort:
      const { data: matching } = await supabase
        .from("profiles").select("id, full_name").ilike("full_name", `%${ownerEmail}%`).limit(1);
      const ownerId = matching?.[0]?.id;
      if (ownerId) {
        await supabase.from("user_roles").insert({ user_id: ownerId, company_id: comp.id, role: "owner" });
        toast.success(`Empresa creada y owner asignado`);
      } else {
        toast.success(`Empresa creada. Asigná el owner manualmente cuando se registre.`);
      }
    } else {
      toast.success("Empresa creada");
    }
    setOpen(false);
    setForm({ name: "", contact_email: "", plan_type: "basic" });
    setOwnerEmail("");
    load();
  };

  const filtered = companies.filter((c) => c.name.toLowerCase().includes(search.toLowerCase()));

  if (loading || !isSuperAdmin) {
    return <div className="min-h-screen flex items-center justify-center"><Loader2 className="size-8 animate-spin text-primary" /></div>;
  }

  return (
    <div className="min-h-screen p-4 md:p-6 space-y-6">
      <header className="flex items-center justify-between flex-wrap gap-3">
        <div className="flex items-center gap-3">
          <div className="size-10 rounded-xl bg-gradient-to-br from-primary to-accent glow-primary flex items-center justify-center">
            <Shield className="size-5 text-primary-foreground" />
          </div>
          <div>
            <h1 className="text-2xl font-bold">Super Admin</h1>
            <p className="text-xs text-muted-foreground">Gestión global de empresas</p>
          </div>
        </div>
        <Button variant="outline" onClick={async () => { await signOut(); navigate({ to: "/login" }); }}>
          <LogOut className="size-4 mr-2" />Cerrar sesión
        </Button>
      </header>

      <div className="flex gap-3 flex-wrap items-center">
        <Input placeholder="Buscar empresa…" value={search} onChange={(e) => setSearch(e.target.value)} className="max-w-sm" />
        <Button onClick={() => setOpen(true)}><Plus className="size-4 mr-2" />Nueva empresa</Button>
      </div>

      <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
        {filtered.map((c) => (
          <GlassCard key={c.id}>
            <div className="flex items-start gap-3">
              {c.logo_url ? (
                <img src={c.logo_url} alt={c.name} className="size-12 rounded-lg object-cover" />
              ) : (
                <div className="size-12 rounded-lg bg-gradient-to-br from-primary to-accent" />
              )}
              <div className="min-w-0 flex-1">
                <h3 className="font-semibold truncate">{c.name}</h3>
                <p className="text-xs text-muted-foreground truncate">{c.contact_email ?? "Sin contacto"}</p>
                <p className="text-xs text-muted-foreground mt-0.5">Creada: {formatDate(c.created_at)}</p>
              </div>
              <Button size="icon" variant="ghost" onClick={() => openEdit(c)} aria-label="Editar empresa">
                <Pencil className="size-4" />
              </Button>
            </div>
            <div className="mt-4 grid grid-cols-2 gap-2 items-center text-sm">
              <Label className="text-xs">Plan</Label>
              <Select value={c.plan_type} onValueChange={(v) => changePlan(c, v)}>
                <SelectTrigger className="h-8"><SelectValue /></SelectTrigger>
                <SelectContent>
                  <SelectItem value="basic">Basic</SelectItem>
                  <SelectItem value="pro">Pro</SelectItem>
                  <SelectItem value="enterprise">Enterprise</SelectItem>
                </SelectContent>
              </Select>
              <Label className="text-xs">Activa</Label>
              <div className="flex items-center gap-2">
                <Switch
                  checked={c.subscription_status !== "inactive"}
                  onCheckedChange={(v) => toggleStatus(c, v)}
                />
                <span className={`text-xs font-mono ${
                  c.subscription_status === "active" ? "text-success" :
                  c.subscription_status === "trial" ? "text-warning" : "text-destructive"
                }`}>{c.subscription_status}</span>
              </div>
            </div>
          </GlassCard>
        ))}
        {filtered.length === 0 && (
          <p className="col-span-full text-center text-muted-foreground py-10">Sin empresas registradas</p>
        )}
      </div>

      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent>
          <DialogHeader><DialogTitle>Nueva empresa</DialogTitle></DialogHeader>
          <div className="space-y-3">
            <div><Label>Nombre *</Label><Input value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} /></div>
            <div><Label>Email de contacto</Label><Input type="email" value={form.contact_email} onChange={(e) => setForm({ ...form, contact_email: e.target.value })} /></div>
            <div>
              <Label>Plan</Label>
              <Select value={form.plan_type} onValueChange={(v) => setForm({ ...form, plan_type: v as typeof form.plan_type })}>
                <SelectTrigger><SelectValue /></SelectTrigger>
                <SelectContent>
                  <SelectItem value="basic">Basic</SelectItem>
                  <SelectItem value="pro">Pro</SelectItem>
                  <SelectItem value="enterprise">Enterprise</SelectItem>
                </SelectContent>
              </Select>
            </div>
            <div>
              <Label>Owner (nombre del usuario ya registrado)</Label>
              <Input value={ownerEmail} onChange={(e) => setOwnerEmail(e.target.value)} placeholder="Opcional" />
              <p className="text-xs text-muted-foreground mt-1">El usuario debe registrarse primero. Buscamos por nombre.</p>
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setOpen(false)}>Cancelar</Button>
            <Button onClick={create} disabled={!form.name}>Crear empresa</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <Dialog open={!!editing} onOpenChange={(v) => !v && setEditing(null)}>
        <DialogContent>
          <DialogHeader><DialogTitle>Editar empresa</DialogTitle></DialogHeader>
          <div className="space-y-3">
            <div><Label>Nombre *</Label><Input value={editForm.name} onChange={(e) => setEditForm({ ...editForm, name: e.target.value })} /></div>
            <div><Label>Email de contacto</Label><Input type="email" value={editForm.contact_email} onChange={(e) => setEditForm({ ...editForm, contact_email: e.target.value })} /></div>
            <div><Label>URL del logo</Label><Input value={editForm.logo_url} onChange={(e) => setEditForm({ ...editForm, logo_url: e.target.value })} placeholder="https://…" /></div>
            <div>
              <Label>Plan</Label>
              <Select value={editForm.plan_type} onValueChange={(v) => setEditForm({ ...editForm, plan_type: v as Company["plan_type"] })}>
                <SelectTrigger><SelectValue /></SelectTrigger>
                <SelectContent>
                  <SelectItem value="basic">Basic</SelectItem>
                  <SelectItem value="pro">Pro</SelectItem>
                  <SelectItem value="enterprise">Enterprise</SelectItem>
                </SelectContent>
              </Select>
            </div>
            <div>
              <Label>Estado de suscripción</Label>
              <Select value={editForm.subscription_status} onValueChange={(v) => setEditForm({ ...editForm, subscription_status: v as Company["subscription_status"] })}>
                <SelectTrigger><SelectValue /></SelectTrigger>
                <SelectContent>
                  <SelectItem value="trial">Trial</SelectItem>
                  <SelectItem value="active">Active</SelectItem>
                  <SelectItem value="inactive">Inactive</SelectItem>
                </SelectContent>
              </Select>
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setEditing(null)}>Cancelar</Button>
            <Button onClick={saveEdit} disabled={!editForm.name}>Guardar cambios</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
