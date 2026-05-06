import { createFileRoute, Link, useParams } from "@tanstack/react-router";
import { usePortalCart } from "@/lib/portal-cart";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { GlassCard } from "@/components/GlassCard";
import { Trash2 } from "lucide-react";

export const Route = createFileRoute("/portal/$slug/cart")({ component: CartPage });

function CartPage() {
  const { slug } = useParams({ from: "/portal/$slug/cart" });
  const cart = usePortalCart(slug);

  return (
    <div className="space-y-4 max-w-3xl">
      <h1 className="text-2xl font-bold">Carrito</h1>
      <GlassCard className="p-0 overflow-hidden">
        {cart.items.length === 0 ? (
          <p className="p-8 text-center text-muted-foreground">El carrito está vacío</p>
        ) : (
          <table className="w-full text-sm">
            <tbody>
              {cart.items.map((i) => (
                <tr key={i.product_id} className="border-t border-border first:border-0">
                  <td className="px-4 py-2">{i.product_name}</td>
                  <td className="px-4 py-2 w-24"><Input type="number" min={1} value={i.qty} onChange={(e) => cart.setQty(i.product_id, Number(e.target.value) || 1)} /></td>
                  <td className="px-4 py-2 font-mono text-right">${(i.qty * i.unit_price).toFixed(2)}</td>
                  <td className="px-4 py-2 text-right">
                    <Button size="icon" variant="ghost" onClick={() => cart.remove(i.product_id)}><Trash2 className="size-4 text-destructive" /></Button>
                  </td>
                </tr>
              ))}
            </tbody>
            <tfoot>
              <tr className="border-t border-border bg-muted/30">
                <td className="px-4 py-3 font-semibold" colSpan={2}>Total</td>
                <td className="px-4 py-3 font-mono font-bold text-right">${cart.total.toFixed(2)}</td>
                <td />
              </tr>
            </tfoot>
          </table>
        )}
      </GlassCard>
      {cart.items.length > 0 && (
        <div className="flex gap-2 justify-end">
          <Button variant="outline" onClick={cart.clear}>Vaciar</Button>
          <Button asChild><Link to="/portal/$slug/checkout" params={{ slug }}>Continuar</Link></Button>
        </div>
      )}
    </div>
  );
}