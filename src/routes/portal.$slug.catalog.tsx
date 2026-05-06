import { createFileRoute, Link, useParams } from "@tanstack/react-router";
import { useEffect, useMemo, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/lib/auth-context";
import { usePortalCompany } from "./portal.$slug";
import { usePortalCart } from "@/lib/portal-cart";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { GlassCard } from "@/components/GlassCard";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Plus, ShoppingCart, Star } from "lucide-react";
import { toast } from "sonner";
import { computeDiscounts, type DiscountRule } from "@/lib/discounts";
import { formatCurrency } from "@/lib/format";

export const Route = createFileRoute("/portal/$slug/catalog")({ component: CatalogPage });

interface Product {
  id: string;
  name: string;
  sale_price: number;
  category: string | null;
  image_url: string | null;
  featured: boolean;
  volume_m3: number;
}

const PAGE_SIZE = 24;

function CatalogPage() {
  const company = usePortalCompany();
  const { user } = useAuth();
  const { slug } = useParams({ from: "/portal/$slug/catalog" });
  const cart = usePortalCart(slug);
  const [items, setItems] = useState<Product[]>([]);
  const [stockMap, setStockMap] = useState<Record<string, number>>({});
  const [rules, setRules] = useState<DiscountRule[]>([]);
  const [customer, setCustomer] = useState<{ id: string; discount_default: number } | null>(null);
  const [search, setSearch] = useState("");
  const [category, setCategory] = useState<string>("all");
  const [sort, setSort] = useState<string>("featured");
  const [visible, setVisible] = useState(PAGE_SIZE);

  useEffect(() => {
    supabase.from("products").select("id, name, sale_price, category, image_url, featured, volume_m3")
      .eq("company_id", company.id).eq("active", true).order("featured", { ascending: false }).order("name")
      .then(({ data }) => setItems((data ?? []) as Product[]));

    if (company.portal_branch_id) {
      supabase.from("branch_stock").select("product_id, stock").eq("branch_id", company.portal_branch_id)
        .then(({ data }) => {
          const m: Record<string, number> = {};
          for (const r of data ?? []) m[r.product_id] = (m[r.product_id] ?? 0) + Number(r.stock);
          setStockMap(m);
        });
    }

    supabase.from("discount_rules").select("*").eq("company_id", company.id).eq("active", true)
      .then(({ data }) => setRules((data ?? []) as DiscountRule[]));
  }, [company.id, company.portal_branch_id]);

  useEffect(() => {
    if (!user) { setCustomer(null); return; }
    supabase.from("customers").select("id, discount_default").eq("user_id", user.id).eq("company_id", company.id).maybeSingle()
      .then(({ data }) => setCustomer(data as { id: string; discount_default: number } | null));
  }, [user, company.id]);

  const categories = useMemo(() => {
    const set = new Set<string>();
    for (const p of items) if (p.category) set.add(p.category);
    return Array.from(set).sort();
  }, [items]);

  const filtered = useMemo(() => {
    let arr = items.filter((p) => p.name.toLowerCase().includes(search.toLowerCase()));
    if (category !== "all") arr = arr.filter((p) => p.category === category);
    if (sort === "name") arr = [...arr].sort((a, b) => a.name.localeCompare(b.name));
    else if (sort === "price_asc") arr = [...arr].sort((a, b) => a.sale_price - b.sale_price);
    else if (sort === "price_desc") arr = [...arr].sort((a, b) => b.sale_price - a.sale_price);
    return arr;
  }, [items, search, category, sort]);

  // Compute price-with-discount per product (qty=1) for catalog display
  const priceMap = useMemo(() => {
    const m: Record<string, { final: number; hasDiscount: boolean }> = {};
    for (const p of items) {
      const res = computeDiscounts(
        [{ product_id: p.id, product_name: p.name, qty: 1, unit_price: Number(p.sale_price), category: p.category, volume_m3: Number(p.volume_m3 ?? 0) }],
        customer ? { id: customer.id, discount_default: Number(customer.discount_default) } : null,
        rules,
      );
      const final = res.lines[0]?.final ?? Number(p.sale_price);
      // ticket-level discounts are quantity-dependent; we ignore them for the catalog price chip
      m[p.id] = { final, hasDiscount: final < Number(p.sale_price) };
    }
    return m;
  }, [items, customer, rules]);

  const stockLabel = (qty: number | undefined) => {
    if (!company.portal_branch_id) return null;
    if (qty === undefined || qty <= 0) return <span className="text-xs text-destructive">Sin stock</span>;
    if (qty < 5) return <span className="text-xs text-warning">Pocas unidades</span>;
    return <span className="text-xs text-muted-foreground">En stock</span>;
  };

  return (
    <div className="space-y-4">
      <div className="flex items-center gap-3 flex-wrap">
        <h1 className="text-2xl font-bold">Catálogo</h1>
        <Input placeholder="Buscar…" value={search} onChange={(e) => { setSearch(e.target.value); setVisible(PAGE_SIZE); }} className="max-w-xs" />
        <Select value={sort} onValueChange={(v) => { setSort(v); setVisible(PAGE_SIZE); }}>
          <SelectTrigger className="w-44"><SelectValue /></SelectTrigger>
          <SelectContent>
            <SelectItem value="featured">Destacados primero</SelectItem>
            <SelectItem value="name">Nombre A-Z</SelectItem>
            <SelectItem value="price_asc">Precio menor</SelectItem>
            <SelectItem value="price_desc">Precio mayor</SelectItem>
          </SelectContent>
        </Select>
        <div className="ml-auto">
          <Button asChild variant="outline" className="relative">
            <Link to="/portal/$slug/cart" params={{ slug }}>
              <ShoppingCart className="size-4 mr-2" /> Carrito
              {cart.count > 0 && <span className="ml-2 bg-primary text-primary-foreground text-xs rounded-full px-2 py-0.5">{cart.count}</span>}
            </Link>
          </Button>
        </div>
      </div>

      {categories.length > 0 && (
        <div className="flex gap-2 overflow-x-auto pb-1">
          <Button size="sm" variant={category === "all" ? "default" : "outline"} onClick={() => { setCategory("all"); setVisible(PAGE_SIZE); }}>Todas</Button>
          {categories.map((c) => (
            <Button key={c} size="sm" variant={category === c ? "default" : "outline"} onClick={() => { setCategory(c); setVisible(PAGE_SIZE); }}>{c}</Button>
          ))}
        </div>
      )}

      <div className="grid gap-3 grid-cols-2 md:grid-cols-3 lg:grid-cols-4">
        {filtered.slice(0, visible).map((p) => {
          const price = priceMap[p.id];
          const qty = stockMap[p.id];
          const disabled = company.portal_branch_id ? (qty ?? 0) <= 0 : false;
          return (
            <GlassCard key={p.id} className="space-y-2 relative">
              {p.featured && (
                <span className="absolute top-2 left-2 z-10 bg-primary text-primary-foreground text-[10px] rounded-full px-2 py-0.5 flex items-center gap-1">
                  <Star className="size-3" /> Destacado
                </span>
              )}
              <Link to="/portal/$slug/product/$id" params={{ slug, id: p.id }}>
                {p.image_url
                  ? <img src={p.image_url} alt={p.name} className="w-full aspect-square object-cover rounded-md" />
                  : <div className="w-full aspect-square bg-muted/30 rounded-md" />}
              </Link>
              <div className="space-y-1">
                <Link to="/portal/$slug/product/$id" params={{ slug, id: p.id }} className="block">
                  <p className="text-sm font-medium line-clamp-2 hover:text-primary">{p.name}</p>
                </Link>
                {p.category && <p className="text-xs text-muted-foreground">{p.category}</p>}
                {price?.hasDiscount ? (
                  <div className="flex items-baseline gap-2">
                    <p className="text-sm font-mono font-semibold text-primary">{formatCurrency(price.final)}</p>
                    <p className="text-xs font-mono line-through text-muted-foreground">{formatCurrency(p.sale_price)}</p>
                  </div>
                ) : (
                  <p className="text-sm font-mono font-semibold">{formatCurrency(p.sale_price)}</p>
                )}
                {stockLabel(qty)}
              </div>
              <Button size="sm" className="w-full" disabled={disabled} onClick={() => {
                cart.add({ product_id: p.id, product_name: p.name, unit_price: Number(p.sale_price) });
                toast.success("Agregado al carrito");
              }}>
                <Plus className="size-4 mr-1" /> Agregar
              </Button>
            </GlassCard>
          );
        })}
        {filtered.length === 0 && <p className="col-span-full text-center text-muted-foreground py-8">Sin productos</p>}
      </div>

      {visible < filtered.length && (
        <div className="flex justify-center">
          <Button variant="outline" onClick={() => setVisible((v) => v + PAGE_SIZE)}>Ver más ({filtered.length - visible} restantes)</Button>
        </div>
      )}
    </div>
  );
}
