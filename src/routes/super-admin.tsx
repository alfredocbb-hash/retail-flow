import { createFileRoute, Outlet, useNavigate, useLocation } from "@tanstack/react-router";
import { useEffect } from "react";
import { useAuth } from "@/lib/auth-context";
import { SuperAdminSidebar } from "@/components/SuperAdminSidebar";
import { SuperAdminMobileNav } from "@/components/SuperAdminMobileNav";
import { Loader2 } from "lucide-react";

export const Route = createFileRoute("/super-admin")({
  component: SuperAdminLayout,
});

function SuperAdminLayout() {
  const navigate = useNavigate();
  const loc = useLocation();
  const { user, isSuperAdmin, loading } = useAuth();

  useEffect(() => {
    if (loading) return;
    if (!user) navigate({ to: "/login" });
    else if (!isSuperAdmin) navigate({ to: "/" });
    else if (loc.pathname === "/super-admin") navigate({ to: "/super-admin/dashboard" });
  }, [user, isSuperAdmin, loading, loc.pathname, navigate]);

  if (loading || !isSuperAdmin) {
    return (
      <div className="min-h-screen flex items-center justify-center">
        <Loader2 className="size-8 animate-spin text-primary" />
      </div>
    );
  }

  return (
    <div className="flex min-h-screen w-full">
      <SuperAdminSidebar />
      <main className="flex-1 min-w-0 pb-20 md:pb-0">
        <Outlet />
      </main>
      <SuperAdminMobileNav />
    </div>
  );
}
