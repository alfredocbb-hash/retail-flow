import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { useAuth } from "@/lib/auth-context";
import { GlassCard } from "@/components/GlassCard";
import { Button } from "@/components/ui/button";
import { AlertOctagon } from "lucide-react";

export const Route = createFileRoute("/suspended")({
  component: SuspendedPage,
});

function SuspendedPage() {
  const { company, signOut } = useAuth();
  const navigate = useNavigate();

  const handleLogout = async () => {
    await signOut();
    navigate({ to: "/login" });
  };

  return (
    <div className="min-h-screen flex items-center justify-center px-4">
      <GlassCard className="max-w-lg w-full p-10 text-center">
        {company?.logo_url ? (
          <img
            src={company.logo_url}
            alt={company.name}
            className="size-20 rounded-xl object-cover mx-auto mb-4"
          />
        ) : (
          <div className="size-16 rounded-xl bg-destructive/15 mx-auto mb-4 flex items-center justify-center">
            <AlertOctagon className="size-8 text-destructive" />
          </div>
        )}
        <h1 className="text-2xl font-bold">Servicio Suspendido</h1>
        <p className="mt-2 text-muted-foreground">
          La cuenta de{" "}
          <span className="font-medium text-foreground">{company?.name ?? "tu empresa"}</span> se
          encuentra <span className="text-destructive font-medium">inactiva</span>.
        </p>
        <p className="mt-4 text-sm text-muted-foreground">
          Por favor contactá al administrador para regularizar tu suscripción y reactivar el acceso
          a la plataforma.
        </p>
        {company?.contact_email && (
          <p className="mt-2 text-sm font-mono text-primary">{company.contact_email}</p>
        )}
        <Button variant="outline" className="mt-6" onClick={handleLogout}>
          Cerrar sesión
        </Button>
      </GlassCard>
    </div>
  );
}
