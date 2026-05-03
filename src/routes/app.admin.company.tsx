import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { useState, useEffect } from "react";
import { useAuth } from "@/lib/auth-context";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { GlassCard } from "@/components/GlassCard";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { toast } from "sonner";
import { Building2 } from "lucide-react";

export const Route = createFileRoute("/app/admin/company")({
  component: CompanyAdmin,
});

function CompanyAdmin() {
  const { company, isOwner, refresh, loading } = useAuth();
  const navigate = useNavigate();
  const [form, setForm] = useState({
    razon_social: "",
    cuit: "",
    condicion_iva: "responsable_inscripto",
    direccion: "",
    punto_venta: 1,
    modo_fiscal: "interno",
  });
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (!loading && !isOwner) navigate({ to: "/" });
  }, [loading, isOwner, navigate]);

  useEffect(() => {
    if (company) {
      supabase
        .from("companies")
        .select("razon_social, cuit, condicion_iva, direccion, punto_venta, modo_fiscal")
        .eq("id", company.id)
        .maybeSingle()
        .then(({ data }) => {
          if (data)
            setForm({
              razon_social: data.razon_social ?? "",
              cuit: data.cuit ?? "",
              condicion_iva: data.condicion_iva ?? "responsable_inscripto",
              direccion: data.direccion ?? "",
              punto_venta: data.punto_venta ?? 1,
              modo_fiscal: data.modo_fiscal ?? "interno",
            });
        });
    }
  }, [company]);

  const save = async () => {
    if (!company) return;
    setSaving(true);
    const { error } = await supabase
      .from("companies")
      .update({
        razon_social: form.razon_social || null,
        cuit: form.cuit || null,
        condicion_iva: form.condicion_iva,
        direccion: form.direccion || null,
        punto_venta: form.punto_venta,
        modo_fiscal: form.modo_fiscal,
      })
      .eq("id", company.id);
    setSaving(false);
    if (error) {
      toast.error(error.message);
      return;
    }
    toast.success("Datos fiscales guardados");
    await refresh();
  };

  return (
    <div className="p-4 md:p-6 max-w-2xl space-y-4">
      <header className="flex items-center gap-3">
        <Building2 className="size-6 text-primary" />
        <div>
          <h1 className="text-2xl font-bold">Mi empresa</h1>
          <p className="text-sm text-muted-foreground">Datos fiscales para comprobantes</p>
        </div>
      </header>

      <GlassCard className="space-y-4">
        <div>
          <Label>Razón social</Label>
          <Input
            value={form.razon_social}
            onChange={(e) => setForm({ ...form, razon_social: e.target.value })}
            className="mt-1"
          />
        </div>
        <div className="grid grid-cols-2 gap-3">
          <div>
            <Label>CUIT</Label>
            <Input
              value={form.cuit}
              onChange={(e) => setForm({ ...form, cuit: e.target.value })}
              placeholder="20-XXXXXXXX-X"
              className="mt-1"
            />
          </div>
          <div>
            <Label>Punto de venta</Label>
            <Input
              type="number"
              min={1}
              value={form.punto_venta}
              onChange={(e) => setForm({ ...form, punto_venta: parseInt(e.target.value) || 1 })}
              className="mt-1"
            />
          </div>
        </div>
        <div>
          <Label>Condición frente al IVA</Label>
          <Select
            value={form.condicion_iva}
            onValueChange={(v) => setForm({ ...form, condicion_iva: v })}
          >
            <SelectTrigger className="mt-1">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="responsable_inscripto">Responsable Inscripto</SelectItem>
              <SelectItem value="monotributo">Monotributo</SelectItem>
              <SelectItem value="exento">Exento</SelectItem>
            </SelectContent>
          </Select>
        </div>
        <div>
          <Label>Dirección comercial</Label>
          <Input
            value={form.direccion}
            onChange={(e) => setForm({ ...form, direccion: e.target.value })}
            className="mt-1"
          />
        </div>
        <div>
          <Label>Modo fiscal</Label>
          <Select
            value={form.modo_fiscal}
            onValueChange={(v) => setForm({ ...form, modo_fiscal: v })}
          >
            <SelectTrigger className="mt-1">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="interno">Ticket interno (sin AFIP)</SelectItem>
              <SelectItem value="afip">Comprobantes AFIP</SelectItem>
            </SelectContent>
          </Select>
          <p className="text-xs text-muted-foreground mt-1">
            La integración con AFIP se activa cuando seleccionás "Comprobantes AFIP".
          </p>
        </div>
        <Button onClick={save} disabled={saving}>
          {saving ? "Guardando…" : "Guardar cambios"}
        </Button>
      </GlassCard>
    </div>
  );
}
