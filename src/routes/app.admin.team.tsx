import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { useAuth } from "@/lib/auth-context";
import { supabase } from "@/integrations/supabase/client";
import { GlassCard } from "@/components/GlassCard";
import { Loader2, UserCog, Mail } from "lucide-react";
import { formatDate } from "@/lib/format";
import { toast } from "sonner";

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
}

function TeamPage() {
  const { company, isOwner, loading } = useAuth();
  const navigate = useNavigate();
  const [members, setMembers] = useState<Member[]>([]);
  const [loadingData, setLoadingData] = useState(true);

  useEffect(() => {
    if (!loading && !isOwner) navigate({ to: "/" });
  }, [loading, isOwner, navigate]);

  useEffect(() => {
    if (!company) return;
    supabase.rpc("get_company_users", { _company_id: company.id }).then(({ data, error }) => {
      if (error) toast.error(error.message);
      else
        setMembers(
          (data ?? []).map(
            (r: {
              role_id: string;
              user_id: string;
              role: string;
              full_name: string | null;
              email: string | null;
              created_at: string;
            }) => ({
              roleId: r.role_id,
              userId: r.user_id,
              role: r.role,
              fullName: r.full_name,
              email: r.email,
              createdAt: r.created_at,
            }),
          ),
        );
      setLoadingData(false);
    });
  }, [company]);

  return (
    <div className="p-4 md:p-6 max-w-3xl space-y-4">
      <header className="flex items-center gap-3">
        <UserCog className="size-6 text-primary" />
        <div>
          <h1 className="text-2xl font-bold">Equipo</h1>
          <p className="text-sm text-muted-foreground">Usuarios con acceso a tu empresa</p>
        </div>
      </header>

      <GlassCard>
        <div className="text-xs text-muted-foreground mb-3 flex items-start gap-2">
          <Mail className="size-3.5 mt-0.5 shrink-0" />
          <p>Para sumar o remover usuarios, contactá al administrador del sistema.</p>
        </div>

        {loadingData ? (
          <div className="py-8 flex justify-center">
            <Loader2 className="size-5 animate-spin text-muted-foreground" />
          </div>
        ) : members.length === 0 ? (
          <p className="py-8 text-center text-sm text-muted-foreground">Sin miembros</p>
        ) : (
          <div className="space-y-2">
            {members.map((m) => (
              <div key={m.roleId} className="flex items-center gap-3 p-2 rounded-md bg-muted/20">
                <div className="size-9 rounded-full bg-gradient-to-br from-primary to-accent flex items-center justify-center text-sm font-semibold text-primary-foreground">
                  {(m.fullName ?? m.email ?? "?").slice(0, 1).toUpperCase()}
                </div>
                <div className="min-w-0 flex-1">
                  <p className="text-sm font-medium truncate">
                    {m.fullName ?? m.email ?? "Sin nombre"}
                  </p>
                  <p className="text-xs text-muted-foreground truncate">
                    {m.email ?? "—"} · desde {formatDate(m.createdAt)}
                  </p>
                </div>
                <span
                  className={`text-xs font-mono px-2 py-0.5 rounded ${
                    m.role === "owner" ? "bg-primary/10 text-primary" : "bg-accent/10 text-accent"
                  }`}
                >
                  {m.role}
                </span>
              </div>
            ))}
          </div>
        )}
      </GlassCard>
    </div>
  );
}
