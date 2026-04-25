import { createFileRoute } from "@tanstack/react-router";
import { useEffect, useState, useCallback } from "react";
import { supabase } from "@/integrations/supabase/client";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Loader2, Trash2, Search } from "lucide-react";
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

function UsersPage() {
  const [rows, setRows] = useState<Row[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState("");
  const [roleFilter, setRoleFilter] = useState<string>("all");

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const { data: roles, error } = await supabase
        .from("user_roles")
        .select("id, user_id, role, company_id, created_at")
        .order("created_at", { ascending: false });
      if (error) throw error;

      const userIds = Array.from(new Set((roles ?? []).map((r) => r.user_id)));
      const companyIds = Array.from(new Set((roles ?? []).map((r) => r.company_id).filter(Boolean) as string[]));

      const profilesMap = new Map<string, string | null>();
      const emailsMap = new Map<string, string | null>();
      const companiesMap = new Map<string, string>();

      if (userIds.length) {
        const { data: profs } = await supabase.from("profiles").select("id, full_name").in("id", userIds);
        (profs ?? []).forEach((p) => profilesMap.set(p.id, p.full_name));
        const { data: emails } = await supabase.rpc("get_user_emails", { _user_ids: userIds });
        (emails ?? []).forEach((e: { id: string; email: string | null }) => emailsMap.set(e.id, e.email));
      }
      if (companyIds.length) {
        const { data: comps } = await supabase.from("companies").select("id, name").in("id", companyIds);
        (comps ?? []).forEach((c) => companiesMap.set(c.id, c.name));
      }

      setRows((roles ?? []).map((r) => ({
        roleId: r.id,
        userId: r.user_id,
        role: r.role as Row["role"],
        companyId: r.company_id,
        companyName: r.company_id ? companiesMap.get(r.company_id) ?? null : null,
        email: emailsMap.get(r.user_id) ?? null,
        fullName: profilesMap.get(r.user_id) ?? null,
        createdAt: r.created_at,
      })));
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Error");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => { load(); }, [load]);

  const remove = async (roleId: string) => {
    const { error } = await supabase.from("user_roles").delete().eq("id", roleId);
    if (error) { toast.error(error.message); return; }
    toast.success("Acceso removido");
    load();
  };

  const filtered = rows.filter((r) => {
    if (roleFilter !== "all" && r.role !== roleFilter) return false;
    if (search) {
      const s = search.toLowerCase();
      return (r.email?.toLowerCase().includes(s) || r.fullName?.toLowerCase().includes(s) || r.companyName?.toLowerCase().includes(s));
    }
    return true;
  });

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
            <Input className="pl-9" placeholder="Email, nombre o empresa…" value={search} onChange={(e) => setSearch(e.target.value)} />
          </div>
        </div>
        <div>
          <Label className="text-xs">Rol</Label>
          <Select value={roleFilter} onValueChange={setRoleFilter}>
            <SelectTrigger className="w-40"><SelectValue /></SelectTrigger>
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
          <div className="py-12 flex justify-center"><Loader2 className="size-6 animate-spin text-primary" /></div>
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
                    <p className="text-xs text-muted-foreground">{r.email ?? r.userId.slice(0, 8)}</p>
                  </td>
                  <td className="p-3 text-muted-foreground">{r.companyName ?? "—"}</td>
                  <td className="p-3">
                    <span className={`text-xs font-mono px-2 py-0.5 rounded ${
                      r.role === "super_admin" ? "bg-destructive/10 text-destructive" :
                      r.role === "owner" ? "bg-primary/10 text-primary" : "bg-accent/10 text-accent"
                    }`}>{r.role}</span>
                  </td>
                  <td className="p-3 text-xs text-muted-foreground hidden md:table-cell">{formatDate(r.createdAt)}</td>
                  <td className="p-3">
                    <Button size="icon" variant="ghost" onClick={() => remove(r.roleId)} aria-label="Quitar">
                      <Trash2 className="size-4 text-destructive" />
                    </Button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>
    </div>
  );
}
