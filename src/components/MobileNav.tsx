import { Link, useLocation } from "@tanstack/react-router";
import { LayoutDashboard, ShoppingCart, Package, Receipt, Users } from "lucide-react";
import { useAuth } from "@/lib/auth-context";
import { cn } from "@/lib/utils";

const items = [
  { to: "/app/dashboard", label: "Inicio", icon: LayoutDashboard, roles: ["owner"] },
  { to: "/app/pos", label: "POS", icon: ShoppingCart, roles: ["owner", "cashier"] },
  { to: "/app/products", label: "Stock", icon: Package, roles: ["owner"] },
  { to: "/app/sales", label: "Ventas", icon: Receipt, roles: ["owner"] },
  { to: "/app/customers", label: "Clientes", icon: Users, roles: ["owner", "cashier"] },
] as const;

export function MobileNav() {
  const { isOwner, isCashier } = useAuth();
  const loc = useLocation();
  const allowed = (roles: readonly string[]) =>
    (isOwner && roles.includes("owner")) || (isCashier && roles.includes("cashier"));

  return (
    <nav className="md:hidden fixed bottom-0 inset-x-0 z-30 glass border-t border-border flex justify-around py-2">
      {items.filter((i) => allowed(i.roles)).map((item) => {
        const Icon = item.icon;
        const active = loc.pathname === item.to;
        return (
          <Link
            key={item.to}
            to={item.to}
            className={cn(
              "flex flex-col items-center gap-1 px-3 py-1 text-[10px]",
              active ? "text-primary" : "text-muted-foreground",
            )}
          >
            <Icon className="size-5" />
            {item.label}
          </Link>
        );
      })}
    </nav>
  );
}
