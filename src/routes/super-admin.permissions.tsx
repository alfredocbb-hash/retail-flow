import { createFileRoute } from "@tanstack/react-router";
import { useEffect, useState, Fragment } from "react";
import { supabase } from "@/integrations/supabase/client";
import { Switch } from "@/components/ui/switch";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { toast } from "sonner";
import { Loader2 } from "lucide-react";

export const Route = createFileRoute("/super-admin/permissions")({
  component: PermissionsPage,
});

type Role = "owner" | "admin" | "supervisor" | "cashier" | "stocker";

const MODULES: { key: string; label: string; group: string }[] = [
  { group: "Operación", key: "pos", label: "Punto de venta" },
  { group: "Operación", key: "sales", label: "Historial de ventas" },
  { group: "Operación", key: "invoicing", label: "Emisión de comprobantes A/B/C" },
  { group: "Catálogo", key: "products", label: "Productos / catálogo" },
  { group: "Catálogo", key: "customers", label: "Clientes" },
  { group: "Inventario", key: "inventory", label: "Tablero de inventario" },
  { group: "Inventario", key: "inventory_recv", label: "Recepción de mercadería" },
  { group: "Inventario", key: "inventory_trans", label: "Transferencias" },
  { group: "Inventario", key: "inventory_adj", label: "Ajustes y mermas" },
  { group: "Inventario", key: "inventory_count", label: "Conteo físico" },
  { group: "Análisis", key: "dashboard", label: "Dashboard analítico" },
  { group: "Administración", key: "admin_company", label: "Mi empresa" },
  { group: "Administración", key: "admin_branches", label: "Sucursales" },
  { group: "Administración", key: "admin_team", label: "Usuarios" },
  { group: "Administración", key: "admin_subs", label: "Suscripción" },
  { group: "Administración", key: "admin_settings", label: "Configuración" },
];

const ROLES: { key: Role; label: string }[] = [
  { key: "owner", label: "Dueño" },
  { key: "admin", label: "Administración" },
  { key: "supervisor", label: "Supervisor" },
  { key: "cashier", label: "Cajero" },
  { key: "stocker", label: "Repositor" },
];

function PermissionsPage() {
  const [matrix, setMatrix] = useState<Record<string, boolean>>({});
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState<string | null>(null);

  const load = async () => {
    setLoading(true);
    const { data, error } = await supabase
      .from("role_permissions")
      .select("role, module, enabled");
    if (error) {
      toast.error("Error al cargar permisos");
      setLoading(false);
      return;
    }
    const m: Record<string, boolean> = {};
    (data ?? []).forEach((p: { role: string; module: string; enabled: boolean }) => {
      m[`${p.role}:${p.module}`] = p.enabled;
    });
    setMatrix(m);
    setLoading(false);
  };

  useEffect(() => { load(); }, []);

  const toggle = async (role: Role, module: string, next: boolean) => {
    const key = `${role}:${module}`;
    setSaving(key);
    setMatrix((prev) => ({ ...prev, [key]: next }));
    const { error } = await supabase
      .from("role_permissions")
      .upsert({ role, module, enabled: next }, { onConflict: "role,module" });
    setSaving(null);
    if (error) {
      toast.error("No se pudo guardar");
      setMatrix((prev) => ({ ...prev, [key]: !next }));
    } else {
      toast.success("Permiso actualizado");
    }
  };

  const setColumn = async (role: Role, value: boolean) => {
    const rows = MODULES.map((m) => ({ role, module: m.key, enabled: value }));
    const { error } = await supabase
      .from("role_permissions")
      .upsert(rows, { onConflict: "role,module" });
    if (error) { toast.error("No se pudo guardar"); return; }
    toast.success(value ? "Todo habilitado" : "Todo deshabilitado");
    load();
  };

  if (loading) {
    return (
      <div className="p-6 flex items-center gap-2 text-muted-foreground">
        <Loader2 className="size-4 animate-spin" /> Cargando…
      </div>
    );
  }

  const groups = Array.from(new Set(MODULES.map((m) => m.group)));

  return (
    <div className="p-6 space-y-6 max-w-4xl">
      <div>
        <h1 className="text-2xl font-semibold">Permisos por rol</h1>
        <p className="text-sm text-muted-foreground mt-1">
          Definí qué módulos puede ver cada rol. El super administrador siempre tiene acceso completo.
        </p>
      </div>

      <Card className="overflow-hidden">
        <table className="w-full text-sm">
          <thead className="bg-muted/40">
            <tr>
              <th className="text-left px-4 py-3 font-medium">Módulo</th>
              {ROLES.map((r) => (
                <th key={r.key} className="px-4 py-3 font-medium w-32 text-center">
                  <div>{r.label}</div>
                  <div className="flex justify-center gap-1 mt-1">
                    <Button size="sm" variant="ghost" className="h-6 text-[10px] px-2"
                      onClick={() => setColumn(r.key, true)}>Todos</Button>
                    <Button size="sm" variant="ghost" className="h-6 text-[10px] px-2"
                      onClick={() => setColumn(r.key, false)}>Ninguno</Button>
                  </div>
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {groups.map((group) => (
              <Fragment key={group}>
                <tr className="bg-muted/20">
                  <td colSpan={ROLES.length + 1} className="px-4 py-2 text-xs uppercase tracking-wider text-muted-foreground">
                    {group}
                  </td>
                </tr>
                {MODULES.filter((m) => m.group === group).map((m) => (
                  <tr key={m.key} className="border-t border-border">
                    <td className="px-4 py-3">{m.label}</td>
                    {ROLES.map((r) => {
                      const k = `${r.key}:${m.key}`;
                      return (
                        <td key={r.key} className="px-4 py-3 text-center">
                          <Switch
                            checked={matrix[k] ?? false}
                            disabled={saving === k}
                            onCheckedChange={(v) => toggle(r.key, m.key, v)}
                          />
                        </td>
                      );
                    })}
                  </tr>
                ))}
              </Fragment>
            ))}
          </tbody>
        </table>
      </Card>

      <p className="text-xs text-muted-foreground">
        Los cambios aplican al siguiente inicio de sesión de cada usuario.
      </p>
    </div>
  );
}