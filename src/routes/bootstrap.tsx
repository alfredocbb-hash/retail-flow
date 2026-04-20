import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { useAuth } from "@/lib/auth-context";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { GlassCard } from "@/components/GlassCard";
import { toast } from "sonner";
import { Shield, Loader2 } from "lucide-react";

export const Route = createFileRoute("/bootstrap")({
  component: BootstrapPage,
});

function BootstrapPage() {
  const navigate = useNavigate();
  const { user, refresh, loading: authLoading } = useAuth();
  const [checking, setChecking] = useState(true);
  const [exists, setExists] = useState(false);
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [fullName, setFullName] = useState("");
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    supabase.rpc("super_admin_exists").then(({ data }) => {
      setExists(Boolean(data));
      setChecking(false);
    });
  }, []);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitting(true);
    try {
      let userId = user?.id;
      if (!userId) {
        const { data, error } = await supabase.auth.signUp({
          email,
          password,
          options: {
            emailRedirectTo: `${window.location.origin}/login`,
            data: { full_name: fullName },
          },
        });
        if (error) throw error;
        userId = data.user?.id;
        if (!userId) {
          // Try sign in (auto-confirm should make this work)
          const { data: signInData, error: signInErr } = await supabase.auth.signInWithPassword({
            email,
            password,
          });
          if (signInErr) throw signInErr;
          userId = signInData.user.id;
        } else {
          await supabase.auth.signInWithPassword({ email, password });
        }
      }
      const { error: roleErr } = await supabase
        .from("user_roles")
        .insert({ user_id: userId!, role: "super_admin", company_id: null });
      if (roleErr) throw roleErr;
      await refresh();
      toast.success("Super admin creado");
      navigate({ to: "/super-admin" });
    } catch (err: unknown) {
      const message = err instanceof Error ? err.message : "Error desconocido";
      toast.error(message);
    } finally {
      setSubmitting(false);
    }
  };

  if (checking || authLoading) {
    return (
      <div className="min-h-screen flex items-center justify-center">
        <Loader2 className="size-8 animate-spin text-primary" />
      </div>
    );
  }

  if (exists) {
    return (
      <div className="min-h-screen flex items-center justify-center px-4">
        <GlassCard className="max-w-md text-center p-8">
          <Shield className="size-12 text-primary mx-auto mb-4" />
          <h1 className="text-xl font-semibold mb-2">Bootstrap deshabilitado</h1>
          <p className="text-sm text-muted-foreground mb-4">
            Ya existe un super admin en el sistema. Usá la pantalla de login.
          </p>
          <Button onClick={() => navigate({ to: "/login" })}>Ir a login</Button>
        </GlassCard>
      </div>
    );
  }

  return (
    <div className="min-h-screen flex items-center justify-center px-4">
      <GlassCard className="w-full max-w-md p-8">
        <div className="text-center mb-6">
          <div className="size-12 rounded-xl bg-gradient-to-br from-primary to-accent glow-primary mx-auto mb-3 flex items-center justify-center">
            <Shield className="size-6 text-primary-foreground" />
          </div>
          <h1 className="text-2xl font-bold">Configuración inicial</h1>
          <p className="text-sm text-muted-foreground mt-1">
            Creá el primer super administrador del sistema.
          </p>
        </div>
        <form onSubmit={handleSubmit} className="space-y-4">
          {!user && (
            <>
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
                <Label htmlFor="password">Contraseña</Label>
                <Input
                  id="password"
                  type="password"
                  required
                  minLength={6}
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  className="mt-1"
                />
              </div>
            </>
          )}
          {user && (
            <p className="text-sm text-muted-foreground">
              Sesión activa: <span className="text-foreground">{user.email}</span>. Se te
              asignará el rol super admin.
            </p>
          )}
          <Button type="submit" className="w-full" disabled={submitting}>
            {submitting ? "Creando..." : "Crear super admin"}
          </Button>
        </form>
      </GlassCard>
    </div>
  );
}
