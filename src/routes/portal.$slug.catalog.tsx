import { createFileRoute, Link, useParams } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { usePortalCompany } from "./portal.$slug";
import { usePortalCart } from "@/lib/portal-cart";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { GlassCard } from "@/components/GlassCard";
import { Plus, ShoppingCart } from "lucide-react";
import { toast } from "sonner";

export const Route = createFileRoute("/portal/$slug/catalog")({ component: CatalogPage });

interface Product { id: string; name: string; sale_price: number; category: string | null; image_url: string | null; }

function CatalogPage() {
  const company = usePortalCompany();
  const { slug } = useParams({ from: "/portal/$slug/catalog" });
  const cart = usePortalCart(slug);
  const [items, setItems] = useState<Product[]>([]);
  const [search, setSearch] = useState("");

  useEffect(() => {
    supabase.from("products").select("id, name, sale_price, category, image_url")
      .eq("company_id", company.id).eq("active", true).order("name")
      .then(({ data }) => setItems((data ?? []) as Product[]));
  }, [company.id]);

  const filtered = items.filter((p) => p.name.toLowerCase().includes(search.toLowerCase()));

  return (
    <div className="space-y-4">
      <div className="flex items-center gap-3 flex-wrap">
        <h1 className="text-2xl font-bold">Catálogo</h1>
        <Input placeholder="Buscar…" value={search} onChange={(e) => setSearch(e.target.value)} className="max-w-xs" />
        <div className="ml-auto">
          <Button asChild variant="outline" className="relative">
            <Link to="/portal/$slug/cart" params={{ slug }}>
              <ShoppingCart className="size-4 mr-2" /> Carrito
              {cart.count > 0 && <span className="ml-2 bg-primary text-primary-foreground text-xs rounded-full px-2 py-0.5">{cart.count}</span>}
            </Link>
          </Button>
        </div>
      </div>

      <div className="grid gap-3 grid-cols-2 md:grid-cols-3 lg:grid-cols-4">
        {filtered.map((p) => (
          <GlassCard key={p.id} className="space-y-2">
            {p.image_url ? <img src={p.image_url} alt={p.name} className="w-full aspect-square object-cover rounded-md" />
              : <div className="w-full aspect-square bg-muted/30 rounded-md" />}
            <div className="space-y-1">
              <p className="text-sm font-medium line-clamp-2">{p.name}</p>
              {p.category && <p className="text-xs text-muted-foreground">{p.category}</p>}
              <p className="text-sm font-mono font-semibold">${Number(p.sale_price).toFixed(2)}</p>
            </div>
            <Button size="sm" className="w-full" onClick={() => {
              cart.add({ product_id: p.id, product_name: p.name, unit_price: Number(p.sale_price) });
              toast.success("Agregado al carrito");
            }}>
              <Plus className="size-4 mr-1" /> Agregar
            </Button>
          </GlassCard>
        ))}
        {filtered.length === 0 && <p className="col-span-full text-center text-muted-foreground py-8">Sin productos</p>}
      </div>
    </div>
  );
}