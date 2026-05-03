import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { useAuth } from "@/lib/auth-context";
import { superAdminCreateUserFn } from "@/server/super-admin-create-user";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { GlassCard } from "@/components/GlassCard";
import { toast } from "sonner";
import { Store } from "lucide-react";

export const Route = createFileRoute("/register")({
  component: RegisterPage,
});

function RegisterPage() {
  const navigate = useNavigate();
  const { user, isSuperAdmin, loading, session } = useAuth();
  const [fullName, setFullName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    if (loading) return;
    if (!user || !isSuperAdmin) {
      navigate({ to: "/login" });
    }
  }, [loading, user, isSuperAdmin, navigate]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (password.length < 8) {
      toast.error("La contraseña debe tener al menos 8 caracteres");
      return;
    }
    const accessToken = session?.access_token;
    if (!accessToken) {
      toast.error("Sesión expirada. Volvé a iniciar sesión.");
      return;
    }
    setSubmitting(true);
    try {
      await superAdminCreateUserFn({
        data: {
          accessToken,
          email,
          password,
          fullName: fullName.trim(),
        },
      });
      toast.success("Usuario creado con contraseña. Asignalo a una empresa desde Empresas.");
      setFullName("");
      setEmail("");
      setPassword("");
      navigate({ to: "/super-admin/companies" });
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "No se pudo crear el usuario");
    } finally {
      setSubmitting(false);
    }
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
        <h1 className="text-2xl font-bold text-center mb-1">Alta de usuario</h1>
        <p className="text-sm text-muted-foreground text-center mb-6">
          Definí la contraseña inicial: el usuario podrá ingresar con email y esa clave. Luego
          asignalo a una empresa.
        </p>
        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <Label htmlFor="name">Nombre completo</Label>
            <Input
              id="name"
              required
              value={fullName}
              onChange={(e) => setFullName(e.target.value)}
              className="mt-1"
            />
          </div>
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
            <Label htmlFor="password">Contraseña inicial</Label>
            <Input
              id="password"
              type="password"
              required
              minLength={8}
              autoComplete="new-password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              className="mt-1"
            />
            <p className="text-xs text-muted-foreground mt-1">
              Mínimo 8 caracteres. Es la clave con la que va a entrar.
            </p>
          </div>
          <Button type="submit" className="w-full" disabled={submitting}>
            {submitting ? "Creando..." : "Crear usuario"}
          </Button>
        </form>
        <p className="text-sm text-center text-muted-foreground mt-4">
          ¿Ya tenés cuenta?{" "}
          <Link to="/login" className="text-primary hover:underline">
            Ingresar
          </Link>
        </p>
      </GlassCard>
    </div>
  );
}
