import { createFileRoute, Link, useParams, useNavigate } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { usePortalCompany } from "./portal.$slug";
import { usePortalCart } from "@/lib/portal-cart";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { GlassCard } from "@/components/GlassCard";
import { ArrowLeft, Plus, ShoppingCart, Star } from "lucide-react";
import { toast } from "sonner";
import { formatCurrency } from "@/lib/format";

export const Route = createFileRoute("/portal/$slug/product/$id")({ component: ProductDetail });

interface Product {
  id: string;
  name: string;
  description: string | null;
  sale_price: number;
  category: string | null;
  image_url: string | null;
  featured: boolean;
}

function ProductDetail() {
  const company = usePortalCompany();
  const { slug, id } = useParams({ from: "/portal/$slug/product/$id" });
  const navigate = useNavigate();
  const cart = usePortalCart(slug);
  const [p, setP] = useState<Product | null>(null);
  const [stock, setStock] = useState<number | null>(null);
  const [qty, setQty] = useState(1);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    (async () => {
      const { data } = await supabase.from("products")
        .select("id, name, description, sale_price, category, image_url, featured")
        .eq("id", id).eq("company_id", company.id).eq("active", true).maybeSingle();
      setP(data as Product | null);
      if (data && company.portal_branch_id) {
        const { data: bs } = await supabase.from("branch_stock").select("stock")
          .eq("branch_id", company.portal_branch_id).eq("product_id", id);
        setStock((bs ?? []).reduce((s, r) => s + Number(r.stock), 0));
      }
      setLoading(false);
    })();
  }, [id, company.id, company.portal_branch_id]);

  if (loading) return <p className="text-center py-12 text-muted-foreground">Cargando…</p>;
  if (!p) return (
    <div className="text-center py-12">
      <p className="text-muted-foreground mb-3">Producto no disponible</p>
      <Button asChild variant="outline"><Link to="/portal/$slug/catalog" params={{ slug }}>Volver al catálogo</Link></Button>
    </div>
  );

  const disabled = company.portal_branch_id ? (stock ?? 0) <= 0 : false;

  return (
    <div className="space-y-4">
      <Button variant="ghost" size="sm" onClick={() => navigate({ to: "/portal/$slug/catalog", params: { slug } })}>
        <ArrowLeft className="size-4 mr-1" /> Volver
      </Button>
      <div className="grid md:grid-cols-2 gap-6">
        <div>
          {p.image_url
            ? <img src={p.image_url} alt={p.name} className="w-full aspect-square object-cover rounded-xl" />
            : <div className="w-full aspect-square bg-muted/30 rounded-xl" />}
        </div>
        <GlassCard className="space-y-4">
          {p.featured && (
            <span className="bg-primary text-primary-foreground text-xs rounded-full px-2 py-0.5 inline-flex items-center gap-1 w-fit">
              <Star className="size-3" /> Destacado
            </span>
          )}
          <div>
            <h1 className="text-2xl font-bold">{p.name}</h1>
            {p.category && <p className="text-sm text-muted-foreground">{p.category}</p>}
          </div>
          <p className="text-3xl font-mono font-bold text-primary">{formatCurrency(p.sale_price)}</p>
          {p.description && <p className="text-sm whitespace-pre-line">{p.description}</p>}
          {company.portal_branch_id && (
            <p className="text-sm">
              Disponibilidad:{" "}
              {(stock ?? 0) <= 0 ? <span className="text-destructive font-medium">Sin stock</span>
                : (stock ?? 0) < 5 ? <span className="text-warning font-medium">Pocas unidades ({stock})</span>
                : <span className="text-muted-foreground">En stock</span>}
            </p>
          )}
          <div className="flex items-end gap-2">
            <div className="w-24">
              <label className="text-xs text-muted-foreground">Cantidad</label>
              <Input type="number" min={1} value={qty} onChange={(e) => setQty(Math.max(1, Number(e.target.value) || 1))} />
            </div>
            <Button className="flex-1" disabled={disabled} onClick={() => {
              for (let i = 0; i < qty; i++) cart.add({ product_id: p.id, product_name: p.name, unit_price: Number(p.sale_price) });
              toast.success(`${qty} agregado al carrito`);
            }}>
              <Plus className="size-4 mr-1" /> Agregar al carrito
            </Button>
          </div>
          <Button asChild variant="outline" className="w-full">
            <Link to="/portal/$slug/cart" params={{ slug }}><ShoppingCart className="size-4 mr-2" /> Ver carrito</Link>
          </Button>
        </GlassCard>
      </div>
    </div>
  );
}
