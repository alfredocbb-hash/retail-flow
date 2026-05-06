import { Link, useLocation, useNavigate } from "@tanstack/react-router";
import {
  LayoutDashboard, ShoppingCart, Package, Receipt, Users, Settings,
  LogOut, Store, Shield, Building2, UserCog, CreditCard, ChevronDown, Warehouse, PackagePlus, ClipboardEdit, ArrowRightLeft, ClipboardList, Boxes, Percent, Truck, ShoppingBag,
} from "lucide-react";
import { useAuth } from "@/lib/auth-context";
import { useBranch } from "@/lib/branch-context";
import { cn } from "@/lib/utils";
import { Button } from "@/components/ui/button";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { ThemeSwitcher } from "@/components/ThemeSwitcher";
import { useState, useMemo } from "react";

interface NavItem { to: string; label: string; icon: typeof LayoutDashboard; module: string }
interface NavGroup { id: string; label: string; items: NavItem[] }

const groups: NavGroup[] = [
  {
    id: "operacion", label: "Operación", items: [
      { to: "/app/pos", label: "Punto de Venta", icon: ShoppingCart, module: "pos" },
      { to: "/app/sales", label: "Ventas", icon: Receipt, module: "sales" },
    ],
  },
  {
    id: "catalogo", label: "Catálogo", items: [
      { to: "/app/products", label: "Productos", icon: Package, module: "products" },
      { to: "/app/customers", label: "Clientes", icon: Users, module: "customers" },
      { to: "/app/discounts", label: "Descuentos", icon: Percent, module: "discounts" },
    ],
  },
  {
    id: "inventario", label: "Inventario", items: [
      { to: "/app/inventory", label: "Tablero", icon: Boxes, module: "inventory" },
      { to: "/app/inventory/receive", label: "Recepción", icon: PackagePlus, module: "inventory_recv" },
      { to: "/app/inventory/transfers", label: "Transferencias", icon: ArrowRightLeft, module: "inventory_trans" },
      { to: "/app/inventory/adjustments", label: "Ajustes y mermas", icon: ClipboardEdit, module: "inventory_adj" },
      { to: "/app/inventory/count", label: "Conteo físico", icon: ClipboardList, module: "inventory_count" },
    ],
  },
  {
    id: "analisis", label: "Análisis", items: [
      { to: "/app/dashboard", label: "Dashboard", icon: LayoutDashboard, module: "dashboard" },
    ],
  },
  {
    id: "admin", label: "Administración", items: [
      { to: "/app/admin/company", label: "Mi empresa", icon: Building2, module: "admin_company" },
      { to: "/app/admin/branches", label: "Sucursales", icon: Warehouse, module: "admin_branches" },
      { to: "/app/admin/team", label: "Usuarios", icon: UserCog, module: "admin_team" },
      { to: "/app/admin/subscription", label: "Suscripción", icon: CreditCard, module: "admin_subs" },
      { to: "/app/settings", label: "Configuración", icon: Settings, module: "admin_settings" },
    ],
  },
];

export function AppSidebar() {
  const { company, isSuperAdmin, signOut, user, can } = useAuth();
  const { branches, activeBranch, setActiveBranchId } = useBranch();
  const navigate = useNavigate();
  const location = useLocation();

  const dynamicGroups: NavGroup[] = useMemo(() => {
    const base = [...groups];
    if (company?.module_customer_portal) {
      base.splice(1, 0, {
        id: "portal", label: "Portal de clientes", items: [
          { to: "/app/orders", label: "Pedidos", icon: ShoppingBag, module: "orders" },
          { to: "/app/deliveries", label: "Entregas", icon: Truck, module: "deliveries" },
          { to: "/app/admin/portal", label: "Configurar portal", icon: Settings, module: "admin_portal" },
        ],
      });
    }
    return base;
  }, [company?.module_customer_portal]);

  const visibleGroups = useMemo(() =>
    dynamicGroups.map((g) => ({ ...g, items: g.items.filter((i) => can(i.module)) }))
          .filter((g) => g.items.length > 0)
  // eslint-disable-next-line react-hooks/exhaustive-deps
  , [can, dynamicGroups]);

  const initialOpen = useMemo(() => {
    const o: Record<string, boolean> = {};
    visibleGroups.forEach((g) => {
      o[g.id] = g.items.some((i) => location.pathname === i.to) || g.id === "operacion";
    });
    return o;
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  const [open, setOpen] = useState<Record<string, boolean>>(initialOpen);

  const toggle = (id: string) => setOpen((o) => ({ ...o, [id]: !o[id] }));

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
            <p className="text-xs text-muted-foreground truncate">{company?.plan_type?.toUpperCase() ?? "—"}</p>
          </div>
        </div>
        {branches.length > 0 && (
          <div className="mt-3">
            <Select value={activeBranch?.id ?? ""} onValueChange={setActiveBranchId}>
              <SelectTrigger className="h-9 text-xs">
                <SelectValue placeholder="Sucursal" />
              </SelectTrigger>
              <SelectContent>
                {branches.map((b) => (
                  <SelectItem key={b.id} value={b.id}>
                    {b.type === "warehouse" ? "🏭 " : "🏪 "}{b.name}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
        )}
      </div>

      <nav className="flex-1 px-3 py-4 space-y-3 overflow-auto">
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
            <Shield className="size-4" /> Super Admin
          </Link>
        )}

        {visibleGroups.map((g) => {
          const isOpen = open[g.id] ?? true;
          return (
            <div key={g.id}>
              <button
                onClick={() => toggle(g.id)}
                className="w-full flex items-center justify-between px-3 py-1 text-[10px] uppercase tracking-wider text-muted-foreground hover:text-foreground transition-colors"
              >
                <span>{g.label}</span>
                <ChevronDown className={cn("size-3 transition-transform", isOpen ? "" : "-rotate-90")} />
              </button>
              {isOpen && (
                <div className="mt-1 space-y-0.5">
                  {g.items.map((item) => {
                    const Icon = item.icon;
                    const active = location.pathname === item.to;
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
                </div>
              )}
            </div>
          );
        })}
      </nav>

      <div className="p-3 border-t border-sidebar-border">
        <div className="px-3 py-2 mb-2">
          <p className="text-xs text-muted-foreground truncate">{user?.email}</p>
        </div>
        <ThemeSwitcher />
        <Button variant="ghost" size="sm" className="w-full justify-start gap-2" onClick={handleSignOut}>
          <LogOut className="size-4" /> Cerrar sesión
        </Button>
      </div>
    </aside>
  );
}
