import { createFileRoute, useNavigate, useParams, Link } from "@tanstack/react-router";
import { useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { GlassCard } from "@/components/GlassCard";
import { toast } from "sonner";

export const Route = createFileRoute("/portal/$slug/login")({ component: LoginPage });

function LoginPage() {
  const { slug } = useParams({ from: "/portal/$slug/login" });
  const navigate = useNavigate();
  const [email, setEmail] = useState(""); const [password, setPassword] = useState(""); const [busy, setBusy] = useState(false);

  const submit = async (e: React.FormEvent) => {
    e.preventDefault(); setBusy(true);
    const { error } = await supabase.auth.signInWithPassword({ email, password });
    setBusy(false);
    if (error) { toast.error(error.message); return; }
    navigate({ to: "/portal/$slug/catalog", params: { slug } });
  };

  return (
    <div className="max-w-sm mx-auto">
      <GlassCard>
        <h2 className="text-xl font-bold mb-4">Ingresar</h2>
        <form onSubmit={submit} className="space-y-3">
          <div><Label>Email</Label><Input type="email" value={email} onChange={(e) => setEmail(e.target.value)} required /></div>
          <div><Label>Contraseña</Label><Input type="password" value={password} onChange={(e) => setPassword(e.target.value)} required /></div>
          <Button type="submit" className="w-full" disabled={busy}>{busy ? "Ingresando…" : "Ingresar"}</Button>
        </form>
        <p className="text-xs text-muted-foreground mt-3 text-center">
          ¿Sin cuenta? <Link to="/portal/$slug/register" params={{ slug }} className="text-primary">Solicitala a tu comercio</Link>
        </p>
      </GlassCard>
    </div>
  );
}