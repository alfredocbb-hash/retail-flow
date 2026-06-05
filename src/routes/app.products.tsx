import { createFileRoute } from "@tanstack/react-router";
import { useEffect, useState, useCallback } from "react";
import { useAuth } from "@/lib/auth-context";
import { useBranch } from "@/lib/branch-context";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { GlassCard } from "@/components/GlassCard";
import { formatCurrency, formatNumber } from "@/lib/format";
import { Plus, Edit, AlertTriangle, Download, Upload } from "lucide-react";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from "@/components/ui/dialog";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { toast } from "sonner";
import * as XLSX from "xlsx";

export const Route = createFileRoute("/app/products")({
  component: ProductsPage,
});

interface Product {
  id: string;
  sku: string | null;
  barcode: string | null;
  name: string;
  category: string | null;
  cost_price: number;
  sale_price: number;
  stock: number;
  min_stock: number;
  active: boolean;
  unit: string;
  volume_m3: number;
  image_url: string | null;
  description: string | null;
  featured: boolean;
}

const empty = {
  id: "",
  sku: "",
  barcode: "",
  name: "",
  category: "",
  cost_price: "0",
  sale_price: "0",
  markup: "0",
  stock: "0",
  min_stock: "0",
  unit: "unidad",
  volume_m3: "0",
  image_url: "",
  description: "",
  featured: false,
};

function ProductsPage() {
  const { company } = useAuth();
  const { activeBranch } = useBranch();
  const [items, setItems] = useState<Product[]>([]);
  const [search, setSearch] = useState("");
  const [open, setOpen] = useState(false);
  const [form, setForm] = useState(empty);
  const [branchStock, setBranchStock] = useState<Record<string, number>>({});
  const [uploading, setUploading] = useState(false);

  const load = useCallback(async () => {
    if (!company) return;
    const { data } = await supabase
      .from("products")
      .select("*")
      .eq("company_id", company.id)
      .order("name");
    setItems((data ?? []) as Product[]);

    if (activeBranch) {
      const branchIds = activeBranch.source_branch_id
        ? [activeBranch.id, activeBranch.source_branch_id]
        : [activeBranch.id];
      const { data: bs } = await supabase
        .from("branch_stock")
        .select("product_id, stock")
        .in("branch_id", branchIds);
      const map: Record<string, number> = {};
      for (const r of bs ?? []) {
        map[r.product_id] = (map[r.product_id] ?? 0) + Number(r.stock);
      }
      setBranchStock(map);
    }
  }, [company, activeBranch]);

  useEffect(() => { load(); }, [load]);

  const filtered = items.filter((i) =>
    [i.name, i.sku, i.barcode, i.category].filter(Boolean).join(" ").toLowerCase().includes(search.toLowerCase()),
  );

  const openNew = () => { setForm(empty); setOpen(true); };
  const openEdit = (p: Product) => {
    setForm({
      id: p.id,
      sku: p.sku ?? "",
      barcode: p.barcode ?? "",
      name: p.name,
      category: p.category ?? "",
      cost_price: String(p.cost_price),
      sale_price: String(p.sale_price),
      markup: p.cost_price > 0 ? (((p.sale_price - p.cost_price) / p.cost_price) * 100).toFixed(2) : "0",
      stock: String(p.stock),
      min_stock: String(p.min_stock),
      unit: p.unit ?? "unidad",
      volume_m3: String(p.volume_m3 ?? 0),
      image_url: p.image_url ?? "",
      description: p.description ?? "",
      featured: !!p.featured,
    });
    setOpen(true);
  };

  const onImageChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file || !company) return;
    if (file.size > 3 * 1024 * 1024) { toast.error("La imagen supera 3MB"); return; }
    setUploading(true);
    const ext = file.name.split(".").pop() || "jpg";
    const path = `${company.id}/${crypto.randomUUID()}.${ext}`;
    const { error } = await supabase.storage.from("product-images").upload(path, file, { upsert: false, contentType: file.type });
    setUploading(false);
    e.target.value = "";
    if (error) { toast.error(error.message); return; }
    const { data } = supabase.storage.from("product-images").getPublicUrl(path);
    setForm((f) => ({ ...f, image_url: data.publicUrl }));
  };

  const save = async () => {
    if (!company) return;
    const payload = {
      company_id: company.id,
      sku: form.sku || null,
      barcode: form.barcode || null,
      name: form.name,
      category: form.category || null,
      cost_price: Number(form.cost_price) || 0,
      sale_price: Number(form.sale_price) || 0,
      stock: Number(form.stock) || 0,
      min_stock: Number(form.min_stock) || 0,
      unit: form.unit || "unidad",
      volume_m3: Number(form.volume_m3) || 0,
      image_url: form.image_url || null,
      description: form.description || null,
      featured: !!form.featured,
    };
    let productId = form.id;
    if (form.id) {
      const { error } = await supabase.from("products").update(payload).eq("id", form.id);
      if (error) { toast.error(error.message); return; }
    } else {
      const { data, error } = await supabase.from("products").insert(payload).select("id").single();
      if (error) { toast.error(error.message); return; }
      productId = data!.id;
    }

    // Sync branch_stock for active branch
    if (activeBranch && productId) {
      const newStock = Number(form.stock) || 0;
      const newMin = Number(form.min_stock) || 0;
      const { data: existing } = await supabase
        .from("branch_stock")
        .select("id, stock")
        .eq("branch_id", activeBranch.id)
        .eq("product_id", productId)
        .is("expires_at", null)
        .maybeSingle();
      const oldStock = existing ? Number(existing.stock) : 0;
      const diff = newStock - oldStock;
      if (existing) {
        await supabase.from("branch_stock").update({ stock: newStock, min_stock: newMin }).eq("id", existing.id);
      } else {
        await supabase.from("branch_stock").insert({
          branch_id: activeBranch.id, product_id: productId, stock: newStock, min_stock: newMin,
        });
      }
      if (diff !== 0) {
        await supabase.from("stock_movements").insert({
          company_id: company.id,
          branch_id: activeBranch.id,
          product_id: productId,
          type: "adjustment",
          qty: diff,
          note: form.id ? "Ajuste desde edición de producto" : "Carga inicial al crear producto",
        });
      }
      toast.success(`Producto guardado · Stock cargado en ${activeBranch.name}`);
    } else {
      toast.success("Producto guardado");
      if (!activeBranch) toast.warning("Sin sucursal activa: el stock no se asignó a ninguna sucursal");
    }
    setOpen(false);
    load();
  };

  const exportXlsx = () => {
    const ws = XLSX.utils.json_to_sheet(
      items.map((p) => ({
        SKU: p.sku, Codigo: p.barcode, Nombre: p.name, Categoria: p.category,
        Costo: p.cost_price, Precio: p.sale_price, Stock: p.stock, "Stock min": p.min_stock,
      })),
    );
    const wb = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(wb, ws, "Inventario");
    XLSX.writeFile(wb, `inventario_${new Date().toISOString().slice(0, 10)}.xlsx`);
  };

  const importCsv = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file || !company) return;
    const buf = await file.arrayBuffer();
    const wb = XLSX.read(buf);
    const rows = XLSX.utils.sheet_to_json<Record<string, unknown>>(wb.Sheets[wb.SheetNames[0]]);
    const payload = rows.map((r) => ({
      company_id: company.id,
      sku: String(r.SKU ?? r.sku ?? "") || null,
      barcode: String(r.Codigo ?? r.barcode ?? "") || null,
      name: String(r.Nombre ?? r.name ?? ""),
      category: String(r.Categoria ?? r.category ?? "") || null,
      cost_price: Number(r.Costo ?? r.cost_price ?? 0),
      sale_price: Number(r.Precio ?? r.sale_price ?? 0),
      stock: Number(r.Stock ?? r.stock ?? 0),
      min_stock: Number(r["Stock min"] ?? r.min_stock ?? 0),
    })).filter((p) => p.name);
    const { data: inserted, error } = await supabase.from("products").insert(payload).select("id, stock, min_stock");
    if (error) { toast.error(error.message); e.target.value = ""; return; }

    if (activeBranch && inserted) {
      const bsRows = inserted
        .filter((p) => Number(p.stock) > 0)
        .map((p) => ({
          branch_id: activeBranch.id,
          product_id: p.id,
          stock: Number(p.stock),
          min_stock: Number(p.min_stock),
        }));
      if (bsRows.length > 0) {
        await supabase.from("branch_stock").insert(bsRows);
      }
      toast.success(`${payload.length} productos importados · stock asignado a ${activeBranch.name}`);
    } else {
      toast.success(`${payload.length} productos importados`);
    }
    load();
    e.target.value = "";
  };

  return (
    <div className="p-4 md:p-6 space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold">Productos</h1>
          <p className="text-sm text-muted-foreground">{items.length} en catálogo</p>
        </div>
        <div className="flex gap-2 flex-wrap">
          <Button variant="outline" onClick={exportXlsx}><Download className="size-4 mr-2" />Exportar</Button>
          <label>
            <Button variant="outline" asChild><span><Upload className="size-4 mr-2" />Importar CSV</span></Button>
            <input type="file" accept=".csv,.xlsx" onChange={importCsv} className="hidden" />
          </label>
          <Button onClick={openNew}><Plus className="size-4 mr-2" />Nuevo</Button>
        </div>
      </div>

      <Input placeholder="Buscar por nombre, SKU o código…" value={search} onChange={(e) => setSearch(e.target.value)} />

      <GlassCard className="p-0 overflow-hidden">
        <div className="overflow-auto">
          <table className="w-full text-sm">
            <thead className="bg-muted/30 text-xs text-muted-foreground">
              <tr className="text-left">
                <th className="px-2 py-2 w-12"></th>
                <th className="px-4 py-2">Producto</th>
                <th className="px-4 py-2">SKU / Código</th>
                <th className="px-4 py-2 text-right">Costo</th>
                <th className="px-4 py-2 text-right">Precio</th>
                <th className="px-4 py-2 text-right">Stock {activeBranch ? `(${activeBranch.name})` : ""}</th>
                <th className="px-4 py-2"></th>
              </tr>
            </thead>
            <tbody>
              {filtered.map((p) => {
                const realStock = activeBranch ? (branchStock[p.id] ?? 0) : Number(p.stock);
                const critical = realStock <= Number(p.min_stock);
                return (
                  <tr key={p.id} className="border-t border-border">
                    <td className="px-2 py-2">
                      {p.image_url
                        ? <img src={p.image_url} alt={p.name} className="size-10 rounded object-cover" />
                        : <div className="size-10 rounded bg-muted/40" />}
                    </td>
                    <td className="px-4 py-2">
                      <p className="font-medium">{p.name}</p>
                      {p.category && <p className="text-xs text-muted-foreground">{p.category}</p>}
                    </td>
                    <td className="px-4 py-2 font-mono text-xs">{p.sku} {p.barcode && `· ${p.barcode}`}</td>
                    <td className="px-4 py-2 text-right font-mono">{formatCurrency(p.cost_price)}</td>
                    <td className="px-4 py-2 text-right font-mono font-semibold">{formatCurrency(p.sale_price)}</td>
                    <td className={`px-4 py-2 text-right font-mono ${critical ? "text-warning" : ""}`}>
                      {critical && <AlertTriangle className="inline size-3 mr-1" />}
                      {formatNumber(realStock, 2)}
                    </td>
                    <td className="px-4 py-2 text-right">
                      <Button size="icon" variant="ghost" onClick={() => openEdit(p)}><Edit className="size-4" /></Button>
                    </td>
                  </tr>
                );
              })}
              {filtered.length === 0 && (
                <tr><td colSpan={7} className="px-4 py-10 text-center text-muted-foreground">Sin productos</td></tr>
              )}
            </tbody>
          </table>
        </div>
      </GlassCard>

      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent className="max-w-2xl">
          <DialogHeader><DialogTitle>{form.id ? "Editar producto" : "Nuevo producto"}</DialogTitle></DialogHeader>
          <div className="grid grid-cols-2 gap-3">
            <div className="col-span-2 flex items-center gap-3">
              {form.image_url
                ? <img src={form.image_url} alt="" className="size-20 rounded-md object-cover border border-border" />
                : <div className="size-20 rounded-md bg-muted/30 border border-dashed border-border flex items-center justify-center text-[10px] text-muted-foreground">Sin foto</div>}
              <div className="flex-1 space-y-1">
                <Label>Foto del producto</Label>
                <div className="flex gap-2">
                  <label>
                    <Button type="button" variant="outline" size="sm" asChild disabled={uploading}>
                      <span><Upload className="size-3 mr-1" />{uploading ? "Subiendo…" : "Subir imagen"}</span>
                    </Button>
                    <input type="file" accept="image/*" className="hidden" onChange={onImageChange} />
                  </label>
                  {form.image_url && (
                    <Button type="button" variant="ghost" size="sm" onClick={() => setForm({ ...form, image_url: "" })}>Quitar</Button>
                  )}
                </div>
                <p className="text-[11px] text-muted-foreground">JPG/PNG, máx 3MB. Se mostrará en el portal del cliente.</p>
              </div>
            </div>
            <div className="col-span-2"><Label>Nombre *</Label><Input value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} /></div>
            <div className="col-span-2"><Label>Descripción</Label><Input value={form.description} onChange={(e) => setForm({ ...form, description: e.target.value })} placeholder="Texto corto que verá el cliente en el portal" /></div>
            <div><Label>SKU</Label><Input value={form.sku} onChange={(e) => setForm({ ...form, sku: e.target.value })} /></div>
            <div><Label>Código de barras</Label><Input value={form.barcode} onChange={(e) => setForm({ ...form, barcode: e.target.value })} /></div>
            <div><Label>Categoría</Label><Input value={form.category} onChange={(e) => setForm({ ...form, category: e.target.value })} /></div>
            <div><Label>Costo</Label>
              <Input type="number" step="0.01" value={form.cost_price} onChange={(e) => {
                const cost = Number(e.target.value) || 0;
                const markup = Number(form.markup) || 0;
                const next = cost > 0 ? +(cost * (1 + markup / 100)).toFixed(2) : 0;
                setForm({ ...form, cost_price: e.target.value, sale_price: String(next) });
              }} />
            </div>
            <div><Label>Markup %</Label>
              <Input
                type="number"
                step="0.01"
                value={form.markup}
                disabled={Number(form.cost_price) <= 0}
                placeholder={Number(form.cost_price) <= 0 ? "—" : "0"}
                onChange={(e) => {
                  const cost = Number(form.cost_price) || 0;
                  const markup = Number(e.target.value) || 0;
                  const next = cost > 0 ? +(cost * (1 + markup / 100)).toFixed(2) : 0;
                  setForm({ ...form, markup: e.target.value, sale_price: String(next) });
                }}
              />
            </div>
            <div><Label>Precio venta</Label>
              <Input type="number" step="0.01" value={form.sale_price} onChange={(e) => {
                const cost = Number(form.cost_price) || 0;
                const sale = Number(e.target.value) || 0;
                const nextMarkup = cost > 0 ? +(((sale - cost) / cost) * 100).toFixed(2) : 0;
                setForm({ ...form, sale_price: e.target.value, markup: cost > 0 ? String(nextMarkup) : form.markup });
              }} />
            </div>
            <div className="col-span-2 grid grid-cols-2 gap-2 -mt-1">
              <div className="glass rounded-lg p-2 text-center">
                <p className="text-[10px] text-muted-foreground uppercase">Ganancia unitaria</p>
                <p className="font-mono font-semibold text-success">{formatCurrency((Number(form.sale_price) || 0) - (Number(form.cost_price) || 0))}</p>
              </div>
              <div className="glass rounded-lg p-2 text-center">
                <p className="text-[10px] text-muted-foreground uppercase">Margen</p>
                <p className="font-mono font-semibold">
                  {Number(form.sale_price) > 0
                    ? `${(((Number(form.sale_price) - Number(form.cost_price)) / Number(form.sale_price)) * 100).toFixed(1)}%`
                    : "—"}
                </p>
              </div>
            </div>
            <div><Label>Stock</Label><Input type="number" step="0.01" value={form.stock} onChange={(e) => setForm({ ...form, stock: e.target.value })} /></div>
            <div><Label>Stock mínimo</Label><Input type="number" step="0.01" value={form.min_stock} onChange={(e) => setForm({ ...form, min_stock: e.target.value })} /></div>
            <div className="col-span-2 text-[11px] text-muted-foreground -mt-1">
              {activeBranch
                ? <>El stock se cargará en la sucursal activa: <span className="font-medium">{activeBranch.name}</span>. Para mover entre sucursales usá <span className="font-medium">Inventario → Transferencias</span>.</>
                : <span className="text-warning">Sin sucursal activa: seleccioná una para que el stock quede disponible en el POS.</span>}
            </div>
            <div><Label>Unidad de venta</Label>
              <Select value={form.unit} onValueChange={(v) => setForm({ ...form, unit: v })}>
                <SelectTrigger className="mt-1"><SelectValue /></SelectTrigger>
                <SelectContent>
                  <SelectItem value="unidad">Unidad</SelectItem>
                  <SelectItem value="m3">Metro cúbico (m³)</SelectItem>
                  <SelectItem value="kg">Kilogramo</SelectItem>
                  <SelectItem value="m2">Metro cuadrado (m²)</SelectItem>
                </SelectContent>
              </Select>
            </div>
            <div><Label>Volumen por unidad (m³)</Label>
              <Input type="number" step="0.0001" value={form.volume_m3}
                onChange={(e) => setForm({ ...form, volume_m3: e.target.value })} />
              <p className="text-[11px] text-muted-foreground mt-1">Para descuentos por volumen total.</p>
            </div>
            <label className="col-span-2 flex items-center gap-2 text-sm cursor-pointer">
              <input type="checkbox" checked={form.featured} onChange={(e) => setForm({ ...form, featured: e.target.checked })} />
              Destacar en el portal del cliente (aparece primero en el catálogo)
            </label>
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
