import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { useAuth } from "@/lib/auth-context";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { GlassCard } from "@/components/GlassCard";
import { toast } from "sonner";
import { Store } from "lucide-react";

export const Route = createFileRoute("/login")({
  component: LoginPage,
});

function LoginPage() {
  const navigate = useNavigate();
  const { user, isSuperAdmin, isOwner, isCashier, loading, roles } = useAuth();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    if (loading || !user) return;
    // Wait for roles to be fetched before deciding where to send the user.
    if (roles.length === 0) return;
    if (isSuperAdmin) navigate({ to: "/super-admin" });
    else if (isOwner) navigate({ to: "/app/dashboard" });
    else if (isCashier) navigate({ to: "/app/pos" });
    else navigate({ to: "/app/dashboard" });
  }, [user, loading, roles, isSuperAdmin, isOwner, isCashier, navigate]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitting(true);
    const { error } = await supabase.auth.signInWithPassword({ email, password });
    setSubmitting(false);
    if (error) {
      toast.error(error.message);
      return;
    }
    toast.success("Bienvenido");
  };

  return (
    <div className="min-h-screen flex items-center justify-center px-4">
      <GlassCard className="w-full max-w-md p-8">
        <div className="flex items-center gap-2 mb-6 justify-center">
          <div className="size-9 rounded-lg bg-gradient-to-br from-primary to-accent glow-primary flex items-center justify-center">
            <Store className="size-5 text-primary-foreground" />
          </div>
          <span className="text-lg font-semibold">MarketOS</span>
        </div>
        <h1 className="text-2xl font-bold text-center mb-1">Iniciar sesión</h1>
        <p className="text-sm text-muted-foreground text-center mb-6">
          Accedé a tu panel de gestión
        </p>
        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <Label htmlFor="email">Email</Label>
            <Input
              id="email"
              type="email"
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              className="mt-1"
            />
          </div>
          <div>
            <Label htmlFor="password">Contraseña</Label>
            <Input
              id="password"
              type="password"
              required
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              className="mt-1"
            />
          </div>
          <Button type="submit" className="w-full" disabled={submitting}>
            {submitting ? "Ingresando..." : "Ingresar"}
          </Button>
        </form>
        <p className="text-sm text-center text-muted-foreground mt-4">
          ¿No tenés cuenta?{" "}
          <Link to="/register" className="text-primary hover:underline">
            Registrate
          </Link>
        </p>
      </GlassCard>
    </div>
  );
}
