import { createFileRoute } from "@tanstack/react-router";
import { useEffect, useState, useCallback, useMemo } from "react";
import { useAuth } from "@/lib/auth-context";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { GlassCard } from "@/components/GlassCard";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from "@/components/ui/dialog";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Plus, Edit, Trash2 } from "lucide-react";
import { toast } from "sonner";
import type { DiscountRule, DiscountScope, DiscountMetric, DiscountType } from "@/lib/discounts";

export const Route = createFileRoute("/app/discounts")({
  component: DiscountsPage,
});

interface Option { id: string; label: string }

const empty = {
  id: "",
  name: "",
  active: true,
  priority: 100,
  scope: "global" as DiscountScope,
  customer_id: "" as string,
  product_id: "" as string,
  category: "",
  metric: "amount" as DiscountMetric,
  min_value: "0",
  discount_type: "percent" as DiscountType,
  discount_value: "0",
};

function DiscountsPage() {
  const { company } = useAuth();
  const [rules, setRules] = useState<DiscountRule[]>([]);
  const [customers, setCustomers] = useState<Option[]>([]);
  const [products, setProducts] = useState<Option[]>([]);
  const [open, setOpen] = useState(false);
  const [form, setForm] = useState(empty);

  const load = useCallback(async () => {
    if (!company) return;
    const [r, c, p] = await Promise.all([
      supabase.from("discount_rules").select("*").eq("company_id", company.id).order("priority"),
      supabase.from("customers").select("id,name").eq("company_id", company.id).order("name"),
      supabase.from("products").select("id,name").eq("company_id", company.id).order("name"),
    ]);
    setRules((r.data ?? []) as DiscountRule[]);
    setCustomers((c.data ?? []).map((x) => ({ id: x.id, label: x.name })));
    setProducts((p.data ?? []).map((x) => ({ id: x.id, label: x.name })));
  }, [company]);

  useEffect(() => { load(); }, [load]);

  const openNew = () => { setForm(empty); setOpen(true); };
  const openEdit = (r: DiscountRule) => {
    setForm({
      id: r.id, name: r.name, active: r.active, priority: r.priority,
      scope: r.scope, customer_id: r.customer_id ?? "", product_id: r.product_id ?? "",
      category: r.category ?? "", metric: r.metric,
      min_value: String(r.min_value), discount_type: r.discount_type,
      discount_value: String(r.discount_value),
    });
    setOpen(true);
  };

  const save = async () => {
    if (!company) return;
    const payload = {
      company_id: company.id,
      name: form.name,
      active: form.active,
      priority: Number(form.priority) || 100,
      scope: form.scope,
      customer_id: form.scope === "customer" ? form.customer_id || null : null,
      product_id: form.scope === "product" ? form.product_id || null : null,
      category: form.scope === "category" ? form.category || null : null,
      metric: form.metric,
      min_value: Number(form.min_value) || 0,
      discount_type: form.discount_type,
      discount_value: Number(form.discount_value) || 0,
    };
    const { error } = form.id
      ? await supabase.from("discount_rules").update(payload).eq("id", form.id)
      : await supabase.from("discount_rules").insert(payload);
    if (error) { toast.error(error.message); return; }
    toast.success("Regla guardada");
    setOpen(false); load();
  };

  const remove = async (id: string) => {
    if (!confirm("¿Eliminar regla?")) return;
    const { error } = await supabase.from("discount_rules").delete().eq("id", id);
    if (error) toast.error(error.message);
    else { toast.success("Eliminada"); load(); }
  };

  const toggleActive = async (r: DiscountRule) => {
    await supabase.from("discount_rules").update({ active: !r.active }).eq("id", r.id);
    load();
  };

  const customerLabel = useMemo(() => Object.fromEntries(customers.map((c) => [c.id, c.label])), [customers]);
  const productLabel = useMemo(() => Object.fromEntries(products.map((p) => [p.id, p.label])), [products]);

  const scopeText = (r: DiscountRule) => {
    if (r.scope === "customer") return `Cliente: ${customerLabel[r.customer_id ?? ""] ?? "—"}`;
    if (r.scope === "product") return `Producto: ${productLabel[r.product_id ?? ""] ?? "—"}`;
    if (r.scope === "category") return `Categoría: ${r.category}`;
    return "Global";
  };
  const metricText = (m: DiscountMetric) => m === "qty" ? "cantidad" : m === "volume_m3" ? "m³" : "monto $";

  return (
    <div className="p-4 md:p-6 space-y-4">
      <div className="flex items-center justify-between flex-wrap gap-3">
        <div>
          <h1 className="text-2xl font-bold">Reglas de descuento</h1>
          <p className="text-sm text-muted-foreground">Por cliente, producto, categoría o global · {rules.length} reglas</p>
        </div>
        <Button onClick={openNew}><Plus className="size-4 mr-2" />Nueva regla</Button>
      </div>

      <GlassCard className="p-0 overflow-hidden">
        <table className="w-full text-sm">
          <thead className="bg-muted/30 text-xs text-muted-foreground">
            <tr className="text-left">
              <th className="px-4 py-2">Nombre</th>
              <th className="px-4 py-2">Alcance</th>
              <th className="px-4 py-2">Condición</th>
              <th className="px-4 py-2">Descuento</th>
              <th className="px-4 py-2 text-center">Activa</th>
              <th></th>
            </tr>
          </thead>
          <tbody>
            {rules.map((r) => (
              <tr key={r.id} className="border-t border-border">
                <td className="px-4 py-2 font-medium">{r.name}</td>
                <td className="px-4 py-2 text-xs">{scopeText(r)}</td>
                <td className="px-4 py-2 text-xs">≥ {r.min_value} {metricText(r.metric)}</td>
                <td className="px-4 py-2 font-mono">
                  {r.discount_type === "percent" ? `${r.discount_value}%` : `$${r.discount_value}`}
                </td>
                <td className="px-4 py-2 text-center">
                  <Switch checked={r.active} onCheckedChange={() => toggleActive(r)} />
                </td>
                <td className="px-4 py-2 text-right whitespace-nowrap">
                  <Button size="icon" variant="ghost" onClick={() => openEdit(r)}><Edit className="size-4" /></Button>
                  <Button size="icon" variant="ghost" className="text-destructive" onClick={() => remove(r.id)}><Trash2 className="size-4" /></Button>
                </td>
              </tr>
            ))}
            {rules.length === 0 && (
              <tr><td colSpan={6} className="px-4 py-10 text-center text-muted-foreground">Sin reglas todavía</td></tr>
            )}
          </tbody>
        </table>
      </GlassCard>

      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent className="max-w-2xl">
          <DialogHeader><DialogTitle>{form.id ? "Editar regla" : "Nueva regla"}</DialogTitle></DialogHeader>
          <div className="grid grid-cols-2 gap-3">
            <div className="col-span-2"><Label>Nombre *</Label>
              <Input value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} placeholder="Ej: Mayorista 10+ unidades" /></div>

            <div><Label>Alcance</Label>
              <Select value={form.scope} onValueChange={(v) => setForm({ ...form, scope: v as DiscountScope })}>
                <SelectTrigger className="mt-1"><SelectValue /></SelectTrigger>
                <SelectContent>
                  <SelectItem value="global">Global (todos)</SelectItem>
                  <SelectItem value="customer">Cliente específico</SelectItem>
                  <SelectItem value="product">Producto específico</SelectItem>
                  <SelectItem value="category">Categoría</SelectItem>
                </SelectContent>
              </Select>
            </div>

            <div><Label>Prioridad</Label>
              <Input type="number" value={form.priority} onChange={(e) => setForm({ ...form, priority: Number(e.target.value) })} /></div>

            {form.scope === "customer" && (
              <div className="col-span-2"><Label>Cliente</Label>
                <Select value={form.customer_id} onValueChange={(v) => setForm({ ...form, customer_id: v })}>
                  <SelectTrigger className="mt-1"><SelectValue placeholder="Elegí cliente" /></SelectTrigger>
                  <SelectContent>{customers.map((c) => <SelectItem key={c.id} value={c.id}>{c.label}</SelectItem>)}</SelectContent>
                </Select>
              </div>
            )}
            {form.scope === "product" && (
              <div className="col-span-2"><Label>Producto</Label>
                <Select value={form.product_id} onValueChange={(v) => setForm({ ...form, product_id: v })}>
                  <SelectTrigger className="mt-1"><SelectValue placeholder="Elegí producto" /></SelectTrigger>
                  <SelectContent>{products.map((p) => <SelectItem key={p.id} value={p.id}>{p.label}</SelectItem>)}</SelectContent>
                </Select>
              </div>
            )}
            {form.scope === "category" && (
              <div className="col-span-2"><Label>Categoría</Label>
                <Input value={form.category} onChange={(e) => setForm({ ...form, category: e.target.value })} /></div>
            )}

            <div><Label>Métrica del umbral</Label>
              <Select value={form.metric} onValueChange={(v) => setForm({ ...form, metric: v as DiscountMetric })}>
                <SelectTrigger className="mt-1"><SelectValue /></SelectTrigger>
                <SelectContent>
                  <SelectItem value="qty">Cantidad (unidades)</SelectItem>
                  <SelectItem value="volume_m3">Volumen (m³)</SelectItem>
                  <SelectItem value="amount">Monto ($)</SelectItem>
                </SelectContent>
              </Select>
            </div>
            <div><Label>Aplica a partir de</Label>
              <Input type="number" step="0.01" value={form.min_value} onChange={(e) => setForm({ ...form, min_value: e.target.value })} /></div>

            <div><Label>Tipo descuento</Label>
              <Select value={form.discount_type} onValueChange={(v) => setForm({ ...form, discount_type: v as DiscountType })}>
                <SelectTrigger className="mt-1"><SelectValue /></SelectTrigger>
                <SelectContent>
                  <SelectItem value="percent">Porcentaje (%)</SelectItem>
                  <SelectItem value="fixed">Monto fijo ($)</SelectItem>
                </SelectContent>
              </Select>
            </div>
            <div><Label>Valor</Label>
              <Input type="number" step="0.01" value={form.discount_value} onChange={(e) => setForm({ ...form, discount_value: e.target.value })} /></div>

            <div className="col-span-2 flex items-center gap-3">
              <Switch checked={form.active} onCheckedChange={(v) => setForm({ ...form, active: v })} />
              <Label>Regla activa</Label>
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setOpen(false)}>Cancelar</Button>
            <Button onClick={save} disabled={!form.name}>Guardar</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}