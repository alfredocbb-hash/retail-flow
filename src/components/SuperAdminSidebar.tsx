import { Link, useLocation, useNavigate } from "@tanstack/react-router";
import {
  LayoutDashboard,
  Building2,
  Users,
  ScrollText,
  LogOut,
  Shield,
  UserPlus,
} from "lucide-react";
import { useAuth } from "@/lib/auth-context";
import { cn } from "@/lib/utils";
import { Button } from "@/components/ui/button";

const items = [
  { to: "/super-admin/dashboard", label: "Dashboard", icon: LayoutDashboard },
  { to: "/super-admin/companies", label: "Empresas", icon: Building2 },
  { to: "/super-admin/users", label: "Usuarios", icon: Users },
  { to: "/super-admin/logs", label: "Logs", icon: ScrollText },
] as const;

export function SuperAdminSidebar() {
  const { user, signOut } = useAuth();
  const navigate = useNavigate();
  const loc = useLocation();

  const handleSignOut = async () => {
    await signOut();
    navigate({ to: "/login" });
  };

  return (
    <aside className="hidden md:flex w-64 shrink-0 flex-col border-r border-border bg-sidebar text-sidebar-foreground">
      <div className="px-5 py-5 border-b border-sidebar-border">
        <div className="flex items-center gap-3">
          <div className="size-9 rounded-lg bg-gradient-to-br from-primary to-accent flex items-center justify-center glow-primary">
            <Shield className="size-5 text-primary-foreground" />
          </div>
          <div className="min-w-0">
            <p className="font-semibold truncate">Super Admin</p>
            <p className="text-xs text-muted-foreground truncate">Panel global</p>
          </div>
        </div>
      </div>

      <nav className="flex-1 px-3 py-4 space-y-1 overflow-auto">
        {items.map((item) => {
          const Icon = item.icon;
          const active = loc.pathname.startsWith(item.to);
          return (
            <Link
              key={item.to}
              to={item.to}
              className={cn(
                "flex items-center gap-3 px-3 py-2 rounded-lg text-sm transition-colors",
                active ? "bg-sidebar-accent text-primary font-medium" : "hover:bg-sidebar-accent",
              )}
            >
              <Icon className="size-4" />
              {item.label}
            </Link>
          );
        })}
        <Link
          to="/register"
          className={cn(
            "flex items-center gap-3 px-3 py-2 rounded-lg text-sm transition-colors",
            loc.pathname === "/register"
              ? "bg-sidebar-accent text-primary font-medium"
              : "hover:bg-sidebar-accent",
          )}
        >
          <UserPlus className="size-4" />
          Alta de usuario
        </Link>
      </nav>

      <div className="p-3 border-t border-sidebar-border">
        <div className="px-3 py-2 mb-2">
          <p className="text-xs text-muted-foreground truncate">{user?.email}</p>
        </div>
        <Button
          variant="ghost"
          size="sm"
          className="w-full justify-start gap-2"
          onClick={handleSignOut}
        >
          <LogOut className="size-4" /> Cerrar sesión
        </Button>
      </div>
    </aside>
  );
}
