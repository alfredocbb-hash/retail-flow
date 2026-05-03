import { createFileRoute, Outlet, useNavigate } from "@tanstack/react-router";
import { useEffect } from "react";
import { useAuth } from "@/lib/auth-context";
import { AppSidebar } from "@/components/AppSidebar";
import { MobileNav } from "@/components/MobileNav";
import { Loader2 } from "lucide-react";
import { BranchProvider } from "@/lib/branch-context";

export const Route = createFileRoute("/app")({
  component: AppLayout,
});

function AppLayout() {
  const navigate = useNavigate();
  const { user, loading, company, isSuperAdmin, roles } = useAuth();

  useEffect(() => {
    if (loading) return;
    if (!user) {
      navigate({ to: "/login" });
      return;
    }
    if (roles.length === 0) {
      // No role yet — likely awaiting assignment
      return;
    }
    if (isSuperAdmin && !company) {
      navigate({ to: "/super-admin" });
      return;
    }
    if (company && company.subscription_status === "inactive") {
      navigate({ to: "/suspended" });
    }
  }, [user, loading, company, isSuperAdmin, roles, navigate]);

  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center">
        <Loader2 className="size-8 animate-spin text-primary" />
      </div>
    );
  }

  if (!user) return null;

  if (roles.length === 0) {
    return (
      <div className="min-h-screen flex items-center justify-center px-4">
        <div className="glass rounded-xl p-8 max-w-md text-center">
          <h2 className="text-xl font-semibold mb-2">Esperando asignación</h2>
          <p className="text-sm text-muted-foreground">
            Tu cuenta aún no fue asignada a una empresa. Contactá al administrador.
          </p>
        </div>
      </div>
    );
  }

  return (
    <BranchProvider>
      <div className="flex min-h-screen w-full">
        <AppSidebar />
        <main className="flex-1 min-w-0 pb-20 md:pb-0">
          <Outlet />
        </main>
        <MobileNav />
      </div>
    </BranchProvider>
  );
}
