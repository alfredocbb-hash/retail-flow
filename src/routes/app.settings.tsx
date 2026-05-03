import { createFileRoute } from "@tanstack/react-router";
import { useState, useEffect } from "react";
import { useAuth } from "@/lib/auth-context";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { GlassCard } from "@/components/GlassCard";
import { toast } from "sonner";

export const Route = createFileRoute("/app/settings")({
  component: SettingsPage,
});

function SettingsPage() {
  const { company, refresh } = useAuth();
  const [name, setName] = useState("");
  const [contactEmail, setContactEmail] = useState("");
  const [logoUrl, setLogoUrl] = useState("");

  useEffect(() => {
    if (company) {
      setName(company.name);
      setContactEmail(company.contact_email ?? "");
      setLogoUrl(company.logo_url ?? "");
    }
  }, [company]);

  const save = async () => {
    if (!company) return;
    const { error } = await supabase
      .from("companies")
      .update({ name, contact_email: contactEmail || null, logo_url: logoUrl || null })
      .eq("id", company.id);
    if (error) {
      toast.error(error.message);
      return;
    }
    toast.success("Configuración guardada");
    await refresh();
  };

  return (
    <div className="p-4 md:p-6 max-w-2xl space-y-4">
      <div>
        <h1 className="text-2xl font-bold">Configuración</h1>
        <p className="text-sm text-muted-foreground">Datos de tu empresa</p>
      </div>
      <GlassCard className="space-y-4">
        <div>
          <Label>Nombre de la empresa</Label>
          <Input value={name} onChange={(e) => setName(e.target.value)} className="mt-1" />
        </div>
        <div>
          <Label>Email de contacto</Label>
          <Input
            type="email"
            value={contactEmail}
            onChange={(e) => setContactEmail(e.target.value)}
            className="mt-1"
          />
        </div>
        <div>
          <Label>URL del logo</Label>
          <Input
            value={logoUrl}
            onChange={(e) => setLogoUrl(e.target.value)}
            placeholder="https://…"
            className="mt-1"
          />
        </div>
        <div className="text-xs text-muted-foreground space-y-1">
          <p>
            Plan actual:{" "}
            <span className="text-foreground font-mono">{company?.plan_type?.toUpperCase()}</span>
          </p>
          <p>
            Estado:{" "}
            <span className="text-foreground font-mono">{company?.subscription_status}</span>
          </p>
        </div>
        <Button onClick={save}>Guardar cambios</Button>
      </GlassCard>
    </div>
  );
}
