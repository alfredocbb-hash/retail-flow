import { createFileRoute, Outlet, Link, useNavigate, useParams } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/lib/auth-context";
import { Loader2, ShoppingBag, Package, ClipboardList, LogOut, User } from "lucide-react";
import { Button } from "@/components/ui/button";

export const Route = createFileRoute("/portal/$slug")({
  component: PortalLayout,
});

export interface PortalCompany {
  id: string;
  name: string;
  logo_url: string | null;
  customer_portal_slug: string;
  portal_welcome: string | null;
  portal_min_order: number;
  portal_branch_id: string | null;
}

function PortalLayout() {
  const { slug } = useParams({ from: "/portal/$slug" });
  const navigate = useNavigate();
  const { user, signOut } = useAuth();
  const [company, setCompany] = useState<PortalCompany | null>(null);
  const [loading, setLoading] = useState(true);
  const [notFound, setNotFound] = useState(false);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      const { data } = await supabase.from("companies")
        .select("id, name, logo_url, customer_portal_slug, portal_welcome, portal_min_order, portal_branch_id, module_customer_portal, subscription_status")
        .eq("customer_portal_slug", slug).maybeSingle();
      if (cancelled) return;
      if (!data || !data.module_customer_portal || !["active", "trial"].includes(data.subscription_status)) {
        setNotFound(true); setLoading(false); return;
      }
      setCompany(data as PortalCompany);
      setLoading(false);
    })();
    return () => { cancelled = true; };
  }, [slug]);

  if (loading) return <div className="min-h-screen flex items-center justify-center"><Loader2 className="size-8 animate-spin text-primary" /></div>;
  if (notFound) return (
    <div className="min-h-screen flex items-center justify-center px-4">
      <div className="glass rounded-xl p-8 max-w-md text-center">
        <h2 className="text-xl font-semibold mb-2">Portal no disponible</h2>
        <p className="text-sm text-muted-foreground">Esta empresa no tiene el portal de pedidos activo.</p>
      </div>
    </div>
  );

  return (
    <div className="min-h-screen flex flex-col">
      <header className="border-b border-border bg-card sticky top-0 z-30">
        <div className="max-w-6xl mx-auto px-4 py-3 flex items-center gap-4">
          {company?.logo_url ? (
            <img src={company.logo_url} alt={company.name} className="size-9 rounded-lg object-cover" />
          ) : (
            <div className="size-9 rounded-lg bg-gradient-to-br from-primary to-accent flex items-center justify-center">
              <ShoppingBag className="size-5 text-primary-foreground" />
            </div>
          )}
          <div className="flex-1 min-w-0">
            <p className="font-semibold truncate">{company?.name}</p>
            <p className="text-xs text-muted-foreground">Portal de pedidos</p>
          </div>
          {user ? (
            <div className="flex items-center gap-2">
              <Link to="/portal/$slug/orders" params={{ slug }} className="text-sm hidden sm:flex items-center gap-1 hover:text-primary">
                <ClipboardList className="size-4" /> Mis pedidos
              </Link>
              <Link to="/portal/$slug/catalog" params={{ slug }} className="text-sm hidden sm:flex items-center gap-1 hover:text-primary">
                <Package className="size-4" /> Catálogo
              </Link>
              <Button variant="ghost" size="icon" onClick={async () => { await signOut(); navigate({ to: "/portal/$slug", params: { slug } }); }}>
                <LogOut className="size-4" />
              </Button>
            </div>
          ) : (
            <Link to="/portal/$slug/login" params={{ slug }} className="text-sm flex items-center gap-1 hover:text-primary">
              <User className="size-4" /> Ingresar
            </Link>
          )}
        </div>
      </header>
      <main className="flex-1 max-w-6xl w-full mx-auto px-4 py-6">
        <PortalContext.Provider value={company}>
          <Outlet />
        </PortalContext.Provider>
      </main>
    </div>
  );
}

import { createContext, useContext } from "react";
const PortalContext = createContext<PortalCompany | null>(null);
export function usePortalCompany() {
  const ctx = useContext(PortalContext);
  if (!ctx) throw new Error("usePortalCompany outside of /portal/$slug");
  return ctx;
}