import { createFileRoute } from "@tanstack/react-router";
import { useEffect, useState, useCallback } from "react";
import { useAuth } from "@/lib/auth-context";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { GlassCard } from "@/components/GlassCard";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from "@/components/ui/dialog";
import { Plus, Edit, UserPlus } from "lucide-react";
import { toast } from "sonner";
import { inviteCustomerToPortal } from "@/server/orders.functions";

export const Route = createFileRoute("/app/customers")({
  component: CustomersPage,
});

interface Customer {
  id: string;
  name: string;
  document: string | null;
  phone: string | null;
  email: string | null;
  discount_default: number;
  portal_enabled?: boolean;
}
const empty = { id: "", name: "", document: "", phone: "", email: "", discount_default: "0" };

function CustomersPage() {
  const { company } = useAuth();
  const [items, setItems] = useState<Customer[]>([]);
  const [open, setOpen] = useState(false);
  const [form, setForm] = useState(empty);
  const [inviting, setInviting] = useState<Customer | null>(null);
  const [invForm, setInvForm] = useState({ email: "", password: "", full_name: "" });

  const load = useCallback(async () => {
    if (!company) return;
    const { data } = await supabase
      .from("customers").select("*").eq("company_id", company.id).order("name");
    setItems((data ?? []) as Customer[]);
  }, [company]);

  useEffect(() => { load(); }, [load]);

  const save = async () => {
    if (!company) return;
    const payload = {
      company_id: company.id,
      name: form.name,
      document: form.document || null,
      phone: form.phone || null,
      email: form.email || null,
      discount_default: Number(form.discount_default) || 0,
    };
    const { error } = form.id
      ? await supabase.from("customers").update(payload).eq("id", form.id)
      : await supabase.from("customers").insert(payload);
    if (error) { toast.error(error.message); return; }
    toast.success("Cliente guardado");
    setOpen(false); load();
  };

  return (
    <div className="p-4 md:p-6 space-y-4">
      <div className="flex items-center justify-between flex-wrap gap-3">
        <div><h1 className="text-2xl font-bold">Clientes</h1>
        <p className="text-sm text-muted-foreground">{items.length} registrados</p></div>
        <Button onClick={() => { setForm(empty); setOpen(true); }}><Plus className="size-4 mr-2" />Nuevo</Button>
      </div>
      <GlassCard className="p-0 overflow-hidden">
        <table className="w-full text-sm">
          <thead className="bg-muted/30 text-xs text-muted-foreground">
            <tr className="text-left">
              <th className="px-4 py-2">Nombre</th>
              <th className="px-4 py-2">Documento</th>
              <th className="px-4 py-2">Teléfono</th>
              <th className="px-4 py-2">Email</th>
              <th className="px-4 py-2 text-right">Desc. %</th>
              <th></th>
            </tr>
          </thead>
          <tbody>
            {items.map((c) => (
              <tr key={c.id} className="border-t border-border">
                <td className="px-4 py-2 font-medium">{c.name}</td>
                <td className="px-4 py-2 font-mono text-xs">{c.document}</td>
                <td className="px-4 py-2">{c.phone}</td>
                <td className="px-4 py-2 text-muted-foreground">{c.email}</td>
                <td className="px-4 py-2 text-right font-mono">{Number(c.discount_default ?? 0)}%</td>
                <td className="px-4 py-2 text-right">
                  {company?.module_customer_portal && (
                    <Button size="icon" variant="ghost" onClick={() => {
                      setInviting(c);
                      setInvForm({ email: c.email ?? "", password: "", full_name: c.name });
                    }} title="Habilitar en portal">
                      <UserPlus className={`size-4 ${c.portal_enabled ? "text-success" : ""}`} />
                    </Button>
                  )}
                  <Button size="icon" variant="ghost" onClick={() => { setForm({ ...c, document: c.document ?? "", phone: c.phone ?? "", email: c.email ?? "", discount_default: String(c.discount_default ?? 0) }); setOpen(true); }}>
                    <Edit className="size-4" />
                  </Button>
                </td>
              </tr>
            ))}
            {items.length === 0 && (
              <tr><td colSpan={6} className="px-4 py-10 text-center text-muted-foreground">Sin clientes</td></tr>
            )}
          </tbody>
        </table>
      </GlassCard>

      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent>
          <DialogHeader><DialogTitle>{form.id ? "Editar cliente" : "Nuevo cliente"}</DialogTitle></DialogHeader>
          <div className="space-y-3">
            <div><Label>Nombre *</Label><Input value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} /></div>
            <div><Label>Documento</Label><Input value={form.document} onChange={(e) => setForm({ ...form, document: e.target.value })} /></div>
            <div><Label>Teléfono</Label><Input value={form.phone} onChange={(e) => setForm({ ...form, phone: e.target.value })} /></div>
            <div><Label>Email</Label><Input type="email" value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} /></div>
            <div><Label>Descuento general (%)</Label>
              <Input type="number" step="0.01" value={form.discount_default}
                onChange={(e) => setForm({ ...form, discount_default: e.target.value })} />
              <p className="text-xs text-muted-foreground mt-1">Se aplica automáticamente a todas las ventas de este cliente.</p>
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setOpen(false)}>Cancelar</Button>
            <Button onClick={save} disabled={!form.name}>Guardar</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <Dialog open={!!inviting} onOpenChange={(v) => !v && setInviting(null)}>
        <DialogContent>
          <DialogHeader><DialogTitle>Habilitar en portal</DialogTitle></DialogHeader>
          <div className="space-y-3">
            <div><Label>Nombre</Label><Input value={invForm.full_name} onChange={(e) => setInvForm({ ...invForm, full_name: e.target.value })} /></div>
            <div><Label>Email *</Label><Input type="email" value={invForm.email} onChange={(e) => setInvForm({ ...invForm, email: e.target.value })} /></div>
            <div><Label>Contraseña inicial *</Label><Input type="text" value={invForm.password} onChange={(e) => setInvForm({ ...invForm, password: e.target.value })} placeholder="mín. 8 caracteres" /></div>
            <p className="text-xs text-muted-foreground">Compartile estas credenciales para que ingrese al portal.</p>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setInviting(null)}>Cancelar</Button>
            <Button disabled={!inviting || !invForm.email || invForm.password.length < 8} onClick={async () => {
              if (!inviting) return;
              try {
                await inviteCustomerToPortal({ data: { customer_id: inviting.id, email: invForm.email, password: invForm.password, full_name: invForm.full_name } });
                toast.success("Cliente habilitado en el portal");
                setInviting(null); load();
              } catch (e) { toast.error(e instanceof Error ? e.message : "Error"); }
            }}>Habilitar</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
