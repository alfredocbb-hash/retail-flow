import { createFileRoute, useNavigate, useParams } from "@tanstack/react-router";
import { useState } from "react";
import { usePortalCompany } from "./portal.$slug";
import { usePortalCart } from "@/lib/portal-cart";
import { useAuth } from "@/lib/auth-context";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { GlassCard } from "@/components/GlassCard";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";
import { toast } from "sonner";
import { placeOrder } from "@/server/orders.functions";

export const Route = createFileRoute("/portal/$slug/checkout")({ component: CheckoutPage });

function CheckoutPage() {
  const { slug } = useParams({ from: "/portal/$slug/checkout" });
  const company = usePortalCompany();
  const cart = usePortalCart(slug);
  const { user } = useAuth();
  const navigate = useNavigate();
  const [method, setMethod] = useState<"pickup" | "delivery">("pickup");
  const [address, setAddress] = useState("");
  const [notes, setNotes] = useState("");
  const [busy, setBusy] = useState(false);

  if (!user) {
    navigate({ to: "/portal/$slug/login", params: { slug } });
    return null;
  }
  if (cart.items.length === 0) {
    return <p className="text-muted-foreground">El carrito está vacío.</p>;
  }

  const submit = async () => {
    setBusy(true);
    try {
      const res = await placeOrder({ data: {
        company_id: company.id,
        delivery_method: method,
        delivery_address: method === "delivery" ? address : null,
        notes: notes || null,
        items: cart.items.map((i) => ({
          product_id: i.product_id, product_name: i.product_name, qty: i.qty, unit_price: i.unit_price,
        })),
      } });
      toast.success("Pedido enviado");
      cart.clear();
      navigate({ to: "/portal/$slug/orders/$id", params: { slug, id: res.orderId } });
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Error al enviar pedido");
    } finally { setBusy(false); }
  };

  return (
    <div className="max-w-2xl space-y-4">
      <h1 className="text-2xl font-bold">Confirmar pedido</h1>
      <GlassCard className="space-y-3">
        <div>
          <Label>Método de entrega</Label>
          <Select value={method} onValueChange={(v) => setMethod(v as "pickup" | "delivery")}>
            <SelectTrigger className="mt-1"><SelectValue /></SelectTrigger>
            <SelectContent>
              <SelectItem value="pickup">Retiro en sucursal</SelectItem>
              <SelectItem value="delivery">Entrega a domicilio</SelectItem>
            </SelectContent>
          </Select>
        </div>
        {method === "delivery" && (
          <div><Label>Dirección</Label><Input value={address} onChange={(e) => setAddress(e.target.value)} required className="mt-1" /></div>
        )}
        <div><Label>Notas</Label><Textarea value={notes} onChange={(e) => setNotes(e.target.value)} className="mt-1" /></div>
        <div className="border-t border-border pt-3 flex justify-between font-bold">
          <span>Total</span><span className="font-mono">${cart.total.toFixed(2)}</span>
        </div>
        <Button className="w-full" onClick={submit} disabled={busy || (method === "delivery" && !address)}>
          {busy ? "Enviando…" : "Confirmar pedido"}
        </Button>
      </GlassCard>
    </div>
  );
}