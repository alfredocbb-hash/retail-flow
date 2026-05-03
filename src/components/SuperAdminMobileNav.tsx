import { Link, useLocation, useNavigate } from "@tanstack/react-router";
import { LayoutDashboard, Building2, Users, ScrollText, LogOut, UserPlus } from "lucide-react";
import { useAuth } from "@/lib/auth-context";

const items = [
  { to: "/super-admin/dashboard", label: "Inicio", icon: LayoutDashboard },
  { to: "/super-admin/companies", label: "Empresas", icon: Building2 },
  { to: "/super-admin/users", label: "Usuarios", icon: Users },
  { to: "/super-admin/logs", label: "Logs", icon: ScrollText },
  { to: "/register", label: "Alta", icon: UserPlus },
] as const;

export function SuperAdminMobileNav() {
  const loc = useLocation();
  const navigate = useNavigate();
  const { signOut } = useAuth();

  const handleSignOut = async () => {
    await signOut();
    navigate({ to: "/login" });
  };

  return (
    <nav className="md:hidden fixed bottom-0 inset-x-0 z-30 glass border-t border-border">
      <div className="grid grid-cols-6">
        {items.map((item) => {
          const Icon = item.icon;
          const active =
            item.to === "/register"
              ? loc.pathname === "/register"
              : loc.pathname.startsWith(item.to);
          return (
            <Link
              key={item.to}
              to={item.to}
              className={`flex flex-col items-center gap-1 px-2 py-2 text-[10px] ${
                active ? "text-primary" : "text-muted-foreground"
              }`}
            >
              <Icon className="size-5" />
              {item.label}
            </Link>
          );
        })}
        <button
          type="button"
          onClick={handleSignOut}
          className="flex flex-col items-center gap-1 px-2 py-2 text-[10px] text-muted-foreground"
        >
          <LogOut className="size-5" />
          Salir
        </button>
      </div>
    </nav>
  );
}
