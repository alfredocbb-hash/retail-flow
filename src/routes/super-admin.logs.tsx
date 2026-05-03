import { createFileRoute } from "@tanstack/react-router";
import { useEffect, useState, useCallback } from "react";
import { supabase } from "@/integrations/supabase/client";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Loader2, ArrowRight } from "lucide-react";
import { formatDate } from "@/lib/format";

export const Route = createFileRoute("/super-admin/logs")({
  component: LogsPage,
});

interface LogRow {
  id: string;
  companyId: string;
  companyName: string | null;
  oldStatus: string | null;
  newStatus: string;
  changedBy: string | null;
  changedByEmail: string | null;
  createdAt: string;
}

function LogsPage() {
  const [rows, setRows] = useState<LogRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState("");

  const load = useCallback(async () => {
    setLoading(true);
    const { data: logs } = await supabase
      .from("subscription_logs")
      .select("id, company_id, old_status, new_status, changed_by, created_at")
      .order("created_at", { ascending: false })
      .limit(200);

    const companyIds = Array.from(new Set((logs ?? []).map((l) => l.company_id)));
    const userIds = Array.from(
      new Set((logs ?? []).map((l) => l.changed_by).filter(Boolean) as string[]),
    );

    const compMap = new Map<string, string>();
    const emailMap = new Map<string, string | null>();
    if (companyIds.length) {
      const { data: comps } = await supabase
        .from("companies")
        .select("id, name")
        .in("id", companyIds);
      (comps ?? []).forEach((c) => compMap.set(c.id, c.name));
    }
    if (userIds.length) {
      const { data: emails } = await supabase.rpc("get_user_emails", { _user_ids: userIds });
      (emails ?? []).forEach((e: { id: string; email: string | null }) =>
        emailMap.set(e.id, e.email),
      );
    }

    setRows(
      (logs ?? []).map((l) => ({
        id: l.id,
        companyId: l.company_id,
        companyName: compMap.get(l.company_id) ?? null,
        oldStatus: l.old_status,
        newStatus: l.new_status,
        changedBy: l.changed_by,
        changedByEmail: l.changed_by ? (emailMap.get(l.changed_by) ?? null) : null,
        createdAt: l.created_at,
      })),
    );
    setLoading(false);
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  const filtered = rows.filter((r) => {
    if (!search) return true;
    return r.companyName?.toLowerCase().includes(search.toLowerCase());
  });

  const tone = (s: string) =>
    s === "active" ? "text-success" : s === "trial" ? "text-warning" : "text-destructive";

  return (
    <div className="p-4 md:p-6 space-y-6">
      <header>
        <h1 className="text-2xl font-bold">Logs de suscripción</h1>
        <p className="text-sm text-muted-foreground">Historial de cambios de estado</p>
      </header>

      <div>
        <Label className="text-xs">Buscar empresa</Label>
        <Input
          className="max-w-sm"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          placeholder="Nombre…"
        />
      </div>

      <div className="rounded-xl border border-border/50 overflow-hidden">
        {loading ? (
          <div className="py-12 flex justify-center">
            <Loader2 className="size-6 animate-spin text-primary" />
          </div>
        ) : filtered.length === 0 ? (
          <p className="py-12 text-center text-muted-foreground">Sin registros</p>
        ) : (
          <table className="w-full text-sm">
            <thead className="bg-muted/30 text-xs uppercase text-muted-foreground">
              <tr>
                <th className="text-left p-3">Fecha</th>
                <th className="text-left p-3">Empresa</th>
                <th className="text-left p-3">Cambio</th>
                <th className="text-left p-3 hidden md:table-cell">Por</th>
              </tr>
            </thead>
            <tbody>
              {filtered.map((r) => (
                <tr key={r.id} className="border-t border-border/30">
                  <td className="p-3 text-xs text-muted-foreground">{formatDate(r.createdAt)}</td>
                  <td className="p-3 font-medium">{r.companyName ?? "—"}</td>
                  <td className="p-3">
                    <div className="flex items-center gap-2 font-mono text-xs">
                      <span className={tone(r.oldStatus ?? "")}>{r.oldStatus ?? "—"}</span>
                      <ArrowRight className="size-3" />
                      <span className={tone(r.newStatus)}>{r.newStatus}</span>
                    </div>
                  </td>
                  <td className="p-3 text-xs text-muted-foreground hidden md:table-cell">
                    {r.changedByEmail ?? "—"}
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
