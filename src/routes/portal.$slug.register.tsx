import { createFileRoute, Link, useParams } from "@tanstack/react-router";
import { GlassCard } from "@/components/GlassCard";

export const Route = createFileRoute("/portal/$slug/register")({ component: RegisterPage });

function RegisterPage() {
  const { slug } = useParams({ from: "/portal/$slug/register" });
  return (
    <div className="max-w-sm mx-auto">
      <GlassCard>
        <h2 className="text-xl font-bold mb-2">Solicitar acceso</h2>
        <p className="text-sm text-muted-foreground">
          El acceso al portal lo habilita tu comercio. Contactá al administrador para que te envíe tus credenciales.
        </p>
        <Link to="/portal/$slug/login" params={{ slug }} className="text-primary text-sm mt-3 inline-block">Volver al inicio de sesión</Link>
      </GlassCard>
    </div>
  );
}