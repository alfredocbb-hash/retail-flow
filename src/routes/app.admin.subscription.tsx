import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { useAuth } from "@/lib/auth-context";
import { supabase } from "@/integrations/supabase/client";
import { GlassCard } from "@/components/GlassCard";
import { CreditCard, ArrowRight, Loader2 } from "lucide-react";
import { formatDate } from "@/lib/format";

export const Route = createFileRoute("/app/admin/subscription")({
  component: SubscriptionPage,
});

interface Log {
  id: string;
  oldStatus: string | null;
  newStatus: string;
  createdAt: string;
}

function SubscriptionPage() {
  const { company, isOwner, loading } = useAuth();
  const navigate = useNavigate();
  const [logs, setLogs] = useState<Log[]>([]);
  const [loadingLogs, setLoadingLogs] = useState(true);

  useEffect(() => {
    if (!loading && !isOwner) navigate({ to: "/" });
  }, [loading, isOwner, navigate]);

  useEffect(() => {
    if (!company) return;
    supabase
      .from("subscription_logs")
      .select("id, old_status, new_status, created_at")
      .eq("company_id", company.id)
      .order("created_at", { ascending: false })
      .then(({ data }) => {
        setLogs(
          (data ?? []).map((l) => ({
            id: l.id,
            oldStatus: l.old_status,
            newStatus: l.new_status,
            createdAt: l.created_at,
          })),
        );
        setLoadingLogs(false);
      });
  }, [company]);

  if (!company) return null;

  const tone = (s: string) =>
    s === "active" ? "text-success" : s === "trial" ? "text-warning" : "text-destructive";

  const trialDays = company.trial_ends_at
    ? Math.ceil((new Date(company.trial_ends_at).getTime() - Date.now()) / 86400000)
    : null;

  return (
    <div className="p-4 md:p-6 max-w-2xl space-y-4">
      <header className="flex items-center gap-3">
        <CreditCard className="size-6 text-primary" />
        <div>
          <h1 className="text-2xl font-bold">Suscripción</h1>
          <p className="text-sm text-muted-foreground">Estado de tu cuenta</p>
        </div>
      </header>

      <div className="grid gap-3 sm:grid-cols-2">
        <GlassCard>
          <p className="text-xs text-muted-foreground">Plan</p>
          <p className="text-2xl font-bold mt-1">{company.plan_type.toUpperCase()}</p>
        </GlassCard>
        <GlassCard>
          <p className="text-xs text-muted-foreground">Estado</p>
          <p className={`text-2xl font-bold mt-1 capitalize ${tone(company.subscription_status)}`}>
            {company.subscription_status}
          </p>
        </GlassCard>
      </div>

      {company.subscription_status === "trial" && trialDays !== null && (
        <GlassCard>
          <p className="text-sm">
            Trial vence el{" "}
            <span className="font-semibold">{formatDate(company.trial_ends_at!)}</span>
            {trialDays > 0 && (
              <span className="text-muted-foreground">
                {" "}
                · {trialDays} día{trialDays === 1 ? "" : "s"} restantes
              </span>
            )}
          </p>
        </GlassCard>
      )}

      <GlassCard>
        <h2 className="font-semibold mb-3">Historial</h2>
        {loadingLogs ? (
          <div className="py-6 flex justify-center">
            <Loader2 className="size-5 animate-spin text-muted-foreground" />
          </div>
        ) : logs.length === 0 ? (
          <p className="text-sm text-muted-foreground py-4">Sin cambios registrados</p>
        ) : (
          <div className="space-y-1">
            {logs.map((l) => (
              <div
                key={l.id}
                className="flex items-center justify-between p-2 text-sm rounded-md hover:bg-muted/20"
              >
                <div className="flex items-center gap-2 font-mono text-xs">
                  <span className={tone(l.oldStatus ?? "")}>{l.oldStatus ?? "—"}</span>
                  <ArrowRight className="size-3" />
                  <span className={tone(l.newStatus)}>{l.newStatus}</span>
                </div>
                <span className="text-xs text-muted-foreground">{formatDate(l.createdAt)}</span>
              </div>
            ))}
          </div>
        )}
      </GlassCard>
    </div>
  );
}
