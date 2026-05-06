import { createFileRoute, Link, useParams } from "@tanstack/react-router";
import { usePortalCompany } from "./portal.$slug";
import { useAuth } from "@/lib/auth-context";
import { Button } from "@/components/ui/button";
import { GlassCard } from "@/components/GlassCard";
import { Package, ClipboardList } from "lucide-react";

export const Route = createFileRoute("/portal/$slug/")({
  component: PortalLanding,
});

function PortalLanding() {
  const company = usePortalCompany();
  const { user } = useAuth();
  const { slug } = useParams({ from: "/portal/$slug/" });
  return (
    <div className="space-y-6">
      <GlassCard>
        <h1 className="text-2xl font-bold">Bienvenido a {company.name}</h1>
        <p className="text-sm text-muted-foreground mt-2">
          {company.portal_welcome ?? "Hacé tus pedidos online y seguí su entrega en tiempo real."}
        </p>
        {company.portal_min_order > 0 && (
          <p className="text-xs text-muted-foreground mt-2">Pedido mínimo: ${company.portal_min_order}</p>
        )}
        <div className="mt-4 flex gap-2 flex-wrap">
          {user ? (
            <>
              <Button asChild><Link to="/portal/$slug/catalog" params={{ slug }}><Package className="size-4 mr-2" />Ver catálogo</Link></Button>
              <Button variant="outline" asChild><Link to="/portal/$slug/orders" params={{ slug }}><ClipboardList className="size-4 mr-2" />Mis pedidos</Link></Button>
            </>
          ) : (
            <>
              <Button asChild><Link to="/portal/$slug/login" params={{ slug }}>Ingresar</Link></Button>
              <Button variant="outline" asChild><Link to="/portal/$slug/register" params={{ slug }}>Crear cuenta</Link></Button>
            </>
          )}
        </div>
      </GlassCard>
    </div>
  );
}