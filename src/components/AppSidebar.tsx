import { Link, useLocation, useNavigate } from "@tanstack/react-router";
import {
  LayoutDashboard,
  ShoppingCart,
  Package,
  Receipt,
  Users,
  Settings,
  LogOut,
  Store,
  Shield,
} from "lucide-react";
import { useAuth } from "@/lib/auth-context";
import { cn } from "@/lib/utils";
import { Button } from "@/components/ui/button";

const navItems = [
  { to: "/app/dashboard", label: "Dashboard", icon: LayoutDashboard, roles: ["owner"] },
  { to: "/app/pos", label: "Punto de Venta", icon: ShoppingCart, roles: ["owner", "cashier"] },
  { to: "/app/products", label: "Productos", icon: Package, roles: ["owner"] },
  { to: "/app/sales", label: "Ventas", icon: Receipt, roles: ["owner"] },
  { to: "/app/customers", label: "Clientes", icon: Users, roles: ["owner", "cashier"] },
  { to: "/app/settings", label: "Configuración", icon: Settings, roles: ["owner"] },
] as const;

export function AppSidebar() {
  const { company, isOwner, isCashier, isSuperAdmin, signOut, user } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();

  const allowed = (roles: readonly string[]) =>
    (isOwner && roles.includes("owner")) || (isCashier && roles.includes("cashier"));

  const handleSignOut = async () => {
    await signOut();
    navigate({ to: "/login" });
  };

  return (
    <aside className="hidden md:flex w-64 shrink-0 flex-col border-r border-border bg-sidebar text-sidebar-foreground">
      <div className="px-5 py-5 border-b border-sidebar-border">
        <div className="flex items-center gap-3">
          <div className="size-9 rounded-lg bg-gradient-to-br from-primary to-accent flex items-center justify-center glow-primary">
            <Store className="size-5 text-primary-foreground" />
          </div>
          <div className="min-w-0">
            <p className="font-semibold truncate">{company?.name ?? "Mi empresa"}</p>
            <p className="text-xs text-muted-foreground truncate">
              {company?.plan_type?.toUpperCase() ?? "—"}
            </p>
          </div>
        </div>
      </div>

      <nav className="flex-1 px-3 py-4 space-y-1 overflow-auto">
        {isSuperAdmin && (
          <Link
            to="/super-admin"
            className={cn(
              "flex items-center gap-3 px-3 py-2 rounded-lg text-sm transition-colors",
              location.pathname.startsWith("/super-admin")
                ? "bg-sidebar-accent text-primary"
                : "hover:bg-sidebar-accent",
            )}
          >
            <Shield className="size-4" />
            Super Admin
          </Link>
        )}
        {navItems.filter((i) => allowed(i.roles)).map((item) => {
          const Icon = item.icon;
          const active = location.pathname === item.to;
          return (
            <Link
              key={item.to}
              to={item.to}
              className={cn(
                "flex items-center gap-3 px-3 py-2 rounded-lg text-sm transition-colors",
                active
                  ? "bg-sidebar-accent text-primary font-medium"
                  : "hover:bg-sidebar-accent",
              )}
            >
              <Icon className="size-4" />
              {item.label}
            </Link>
          );
        })}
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
          <LogOut className="size-4" />
          Cerrar sesión
        </Button>
      </div>
    </aside>
  );
}
