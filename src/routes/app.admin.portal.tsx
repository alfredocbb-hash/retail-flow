import { createFileRoute } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { useAuth } from "@/lib/auth-context";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { GlassCard } from "@/components/GlassCard";
import { ShoppingBag, Copy, ExternalLink } from "lucide-react";
import { toast } from "sonner";

export const Route = createFileRoute("/app/admin/portal")({ component: PortalAdmin });

function PortalAdmin() {
  const { company, refresh } = useAuth();
  const [slug, setSlug] = useState("");
  const [welcome, setWelcome] = useState("");
  const [minOrder, setMinOrder] = useState("0");
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (!company) return;
    supabase.from("companies").select("customer_portal_slug, portal_welcome, portal_min_order")
      .eq("id", company.id).maybeSingle().then(({ data }) => {
        if (data) {
          setSlug(data.customer_portal_slug ?? "");
          setWelcome(data.portal_welcome ?? "");
          setMinOrder(String(data.portal_min_order ?? 0));
        }
      });
  }, [company]);

  if (!company) return null;
  if (!company.module_customer_portal) {
    return <div className="p-6"><GlassCard><p>El módulo Portal de Clientes no está activo en tu plan. Contactá soporte para habilitarlo.</p></GlassCard></div>;
  }

  const url = slug ? `${window.location.origin}/portal/${slug}` : "";

  const save = async () => {
    setSaving(true);
    const cleanSlug = slug.trim().toLowerCase().replace(/[^a-z0-9-]/g, "-").replace(/-+/g, "-");
    const { error } = await supabase.from("companies").update({
      customer_portal_slug: cleanSlug || null,
      portal_welcome: welcome || null,
      portal_min_order: Number(minOrder) || 0,
    }).eq("id", company.id);
    setSaving(false);
    if (error) { toast.error(error.message); return; }
    toast.success("Portal configurado");
    setSlug(cleanSlug);
    await refresh();
  };

  return (
    <div className="p-4 md:p-6 max-w-2xl space-y-4">
      <header className="flex items-center gap-3">
        <ShoppingBag className="size-6 text-primary" />
        <div>
          <h1 className="text-2xl font-bold">Portal de Clientes</h1>
          <p className="text-sm text-muted-foreground">Configurá la URL pública y el mensaje de bienvenida</p>
        </div>
      </header>

      <GlassCard className="space-y-4">
        <div>
          <Label>Identificador (URL)</Label>
          <Input value={slug} onChange={(e) => setSlug(e.target.value)} placeholder="mi-empresa" className="mt-1" />
          {url && (
            <div className="mt-2 flex items-center gap-2 text-xs">
              <span className="text-muted-foreground truncate flex-1">{url}</span>
              <Button size="icon" variant="ghost" onClick={() => { navigator.clipboard.writeText(url); toast.success("Copiado"); }}><Copy className="size-3" /></Button>
              <a href={url} target="_blank" rel="noreferrer"><Button size="icon" variant="ghost"><ExternalLink className="size-3" /></Button></a>
            </div>
          )}
        </div>
        <div>
          <Label>Mensaje de bienvenida</Label>
          <Textarea value={welcome} onChange={(e) => setWelcome(e.target.value)} className="mt-1" />
        </div>
        <div>
          <Label>Pedido mínimo</Label>
          <Input type="number" min={0} step="0.01" value={minOrder} onChange={(e) => setMinOrder(e.target.value)} className="mt-1" />
        </div>
        <Button onClick={save} disabled={saving}>{saving ? "Guardando…" : "Guardar"}</Button>
      </GlassCard>
    </div>
  );
}