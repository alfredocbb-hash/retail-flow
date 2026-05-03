import { Link, useLocation } from "@tanstack/react-router";
import {
  LayoutDashboard,
  ShoppingCart,
  Package,
  Receipt,
  Users,
  MoreHorizontal,
  Building2,
  UserCog,
  CreditCard,
  Settings,
  Shield,
} from "lucide-react";
import { useAuth } from "@/lib/auth-context";
import { cn } from "@/lib/utils";
import { Sheet, SheetContent, SheetHeader, SheetTitle, SheetTrigger } from "@/components/ui/sheet";
import { useState } from "react";

const primary = [
  { to: "/app/pos", label: "POS", icon: ShoppingCart, roles: ["owner", "cashier"] },
  { to: "/app/products", label: "Stock", icon: Package, roles: ["owner"] },
  { to: "/app/customers", label: "Clientes", icon: Users, roles: ["owner", "cashier"] },
  { to: "/app/dashboard", label: "Inicio", icon: LayoutDashboard, roles: ["owner"] },
] as const;

const moreItems = [
  { to: "/app/sales", label: "Ventas", icon: Receipt, roles: ["owner"] },
  { to: "/app/admin/company", label: "Mi empresa", icon: Building2, roles: ["owner"] },
  { to: "/app/admin/team", label: "Equipo", icon: UserCog, roles: ["owner"] },
  { to: "/app/admin/subscription", label: "Suscripción", icon: CreditCard, roles: ["owner"] },
  { to: "/app/settings", label: "Configuración", icon: Settings, roles: ["owner"] },
] as const;

export function MobileNav() {
  const { isOwner, isCashier, isSuperAdmin } = useAuth();
  const loc = useLocation();
  const [open, setOpen] = useState(false);

  const allowed = (roles: readonly string[]) =>
    (isOwner && roles.includes("owner")) || (isCashier && roles.includes("cashier"));

  const visiblePrimary = primary.filter((i) => allowed(i.roles)).slice(0, 4);
  const visibleMore = moreItems.filter((i) => allowed(i.roles));

  return (
    <nav className="md:hidden fixed bottom-0 inset-x-0 z-30 glass border-t border-border flex justify-around py-2">
      {visiblePrimary.map((item) => {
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
      {(isOwner || isSuperAdmin) && visibleMore.length > 0 && (
        <Sheet open={open} onOpenChange={setOpen}>
          <SheetTrigger asChild>
            <button className="flex flex-col items-center gap-1 px-3 py-1 text-[10px] text-muted-foreground">
              <MoreHorizontal className="size-5" /> Más
            </button>
          </SheetTrigger>
          <SheetContent side="bottom" className="rounded-t-2xl">
            <SheetHeader>
              <SheetTitle>Más opciones</SheetTitle>
            </SheetHeader>
            <div className="grid grid-cols-3 gap-3 mt-4">
              {isSuperAdmin && (
                <Link
                  to="/super-admin"
                  onClick={() => setOpen(false)}
                  className="flex flex-col items-center gap-2 p-3 rounded-lg bg-muted/30 hover:bg-muted/50"
                >
                  <Shield className="size-6 text-primary" />
                  <span className="text-xs">Super Admin</span>
                </Link>
              )}
              {visibleMore.map((item) => {
                const Icon = item.icon;
                return (
                  <Link
                    key={item.to}
                    to={item.to}
                    onClick={() => setOpen(false)}
                    className="flex flex-col items-center gap-2 p-3 rounded-lg bg-muted/30 hover:bg-muted/50"
                  >
                    <Icon className="size-6 text-primary" />
                    <span className="text-xs text-center">{item.label}</span>
                  </Link>
                );
              })}
            </div>
          </SheetContent>
        </Sheet>
      )}
    </nav>
  );
}
