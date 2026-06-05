import { createFileRoute } from "@tanstack/react-router";
import { useEffect, useRef, useState, useCallback } from "react";
import { useAuth } from "@/lib/auth-context";
import { useBranch } from "@/lib/branch-context";
import { supabase } from "@/integrations/supabase/client";
import { useServerFn } from "@tanstack/react-start";
import { processSale } from "@/server/process-sale.functions";
import { emitInvoice } from "@/server/invoicing.functions";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { GlassCard } from "@/components/GlassCard";
import { formatCurrency } from "@/lib/format";
import { toast } from "sonner";
import { Trash2, Plus, Minus, Receipt, X, Camera, AlertTriangle } from "lucide-react";
import { CameraScanner } from "@/components/CameraScanner";
import { printTicket } from "@/lib/print-ticket";
import { Sheet, SheetContent, SheetHeader, SheetTitle } from "@/components/ui/sheet";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from "@/components/ui/dialog";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Label } from "@/components/ui/label";
import { computeDiscounts, type DiscountRule, type CartLine } from "@/lib/discounts";
import { UserPlus } from "lucide-react";

export const Route = createFileRoute("/app/pos")({
  component: POSPage,
});

interface Product {
  id: string;
  name: string;
  barcode: string | null;
  sku: string | null;
  sale_price: number;
  cost_price: number;
  stock: number;
  image_url: string | null;
  category?: string | null;
  volume_m3?: number;
}

interface CartItem {
  product: Product;
  qty: number;
  stock: number;
}

interface CustomerOpt { id: string; name: string; discount_default: number }

function POSPage() {
  const { company, user } = useAuth();
  const { activeBranch } = useBranch();
  const processSaleFn = useServerFn(processSale);
  const emitInvoiceFn = useServerFn(emitInvoice);
  const [scan, setScan] = useState("");
  const [cart, setCart] = useState<CartItem[]>([]);
  const [drawer, setDrawer] = useState<Product | null>(null);
  const [payOpen, setPayOpen] = useState(false);
  const [paymentMethod, setPaymentMethod] = useState<"cash" | "debit">("cash");
  const [tipoComprobante, setTipoComprobante] = useState<"ticket" | "factura_a" | "factura_b" | "factura_c">("ticket");
  const [received, setReceived] = useState("");
  const [scannerOpen, setScannerOpen] = useState(false);
  const inputRef = useRef<HTMLInputElement>(null);
  const [customers, setCustomers] = useState<CustomerOpt[]>([]);
  const [customerId, setCustomerId] = useState<string>("");
  const [rules, setRules] = useState<DiscountRule[]>([]);

  const focusInput = useCallback(() => {
    setTimeout(() => {
      // No robar el foco si hay un diálogo/drawer/cámara abiertos
      if (document.querySelector('[role="dialog"]')) return;
      inputRef.current?.focus();
    }, 50);
  }, []);

  useEffect(() => {
    focusInput();
  }, [focusInput]);

  // Cargar clientes + reglas
  useEffect(() => {
    if (!company) return;
    supabase.from("customers").select("id,name,discount_default").eq("company_id", company.id).order("name")
      .then(({ data }) => setCustomers((data ?? []) as CustomerOpt[]));
    supabase.from("discount_rules").select("*").eq("company_id", company.id).eq("active", true)
      .then(({ data }) => setRules((data ?? []) as DiscountRule[]));
  }, [company]);

  const customer = customers.find((c) => c.id === customerId) ?? null;

  const cartLines: CartLine[] = cart.map((c) => ({
    product_id: c.product.id,
    product_name: c.product.name,
    category: c.product.category ?? null,
    qty: c.qty,
    unit_price: c.product.sale_price,
    volume_m3: c.product.volume_m3 ?? 0,
  }));

  const result = computeDiscounts(
    cartLines,
    customer ? { id: customer.id, discount_default: Number(customer.discount_default) || 0 } : null,
    rules,
  );
  const subtotal = result.subtotal;
  const totalDiscount = result.total_discount;
  const total = result.total;

  const addProduct = useCallback(
    (p: Product, availableStock: number) => {
      if (availableStock <= 0) {
        toast.error(`Sin stock: ${p.name}. No se puede agregar.`);
        return;
      }
      setCart((prev) => {
        const ex = prev.find((c) => c.product.id === p.id);
        if (ex) {
          if (ex.qty + 1 > availableStock) {
            toast.warning(`Stock máximo alcanzado para ${p.name} (${availableStock} disp.)`);
            return prev;
          }
          return prev.map((c) =>
            c.product.id === p.id ? { ...c, qty: c.qty + 1, stock: availableStock } : c,
          );
        }
        return [...prev, { product: p, qty: 1, stock: availableStock }];
      });
      toast.success(`✓ ${p.name}`, { description: `Stock: ${availableStock} · ${formatCurrency(p.sale_price)}`, duration: 1500 });
    },
    [],
  );

  const lookupAndAdd = useCallback(
    async (code: string) => {
      const trimmed = code.trim();
      if (!trimmed) return;
      if (!company) return;
      if (!activeBranch) {
        toast.error("Seleccioná una sucursal activa antes de escanear", {
          description: "Usá el selector de sucursal en la barra lateral.",
        });
        return;
      }
      const { data: prod, error } = await supabase
        .from("products")
        .select("id,name,barcode,sku,sale_price,cost_price,stock,image_url,category,volume_m3")
        .eq("company_id", company.id)
        .eq("active", true)
        .or(`barcode.eq.${trimmed},sku.eq.${trimmed}`)
        .maybeSingle();
      if (error || !prod) {
        toast.error(`No se encontró: ${trimmed}`);
        return;
      }
      // Fetch branch stock (active branch + linked source) for accurate display
      const { data: stockRows } = await supabase
        .from("branch_stock")
        .select("stock, branch_id")
        .eq("product_id", prod.id)
        .in(
          "branch_id",
          activeBranch.source_branch_id
            ? [activeBranch.id, activeBranch.source_branch_id]
            : [activeBranch.id],
        );
      const totalStock = (stockRows ?? []).reduce((s, r) => s + Number(r.stock), 0);
      addProduct({ ...(prod as Product), stock: totalStock }, totalStock);
      focusInput();
    },
    [company, activeBranch, addProduct, focusInput],
  );

  const handleScan = async (e: React.FormEvent) => {
    e.preventDefault();
    const code = scan.trim();
    setScan("");
    await lookupAndAdd(code);
  };

  const handleCameraDetected = useCallback(
    (code: string) => {
      setScannerOpen(false);
      lookupAndAdd(code);
    },
    [lookupAndAdd],
  );

  const updateQty = (id: string, delta: number) => {
    setCart((prev) =>
      prev
        .map((c) => {
          if (c.product.id !== id) return c;
          const next = c.qty + delta;
          if (delta > 0 && next > c.stock) {
            toast.warning(`Stock máximo alcanzado para ${c.product.name} (${c.stock} disp.)`);
            return c;
          }
          return { ...c, qty: Math.max(0, next) };
        })
        .filter((c) => c.qty > 0),
    );
  };

  const setQty = (id: string, qty: number) => {
    setCart((prev) =>
      prev
        .map((c) => {
          if (c.product.id !== id) return c;
          if (qty > c.stock) {
            toast.warning(`Stock máximo alcanzado para ${c.product.name} (${c.stock} disp.)`);
            return { ...c, qty: c.stock };
          }
          return { ...c, qty };
        })
        .filter((c) => c.qty > 0),
    );
  };

  const removeItem = (id: string) => {
    setCart((prev) => prev.filter((c) => c.product.id !== id));
  };

  const cancel = () => {
    setCart([]);
    setDrawer(null);
    setPayOpen(false);
    focusInput();
  };

  // Keyboard shortcuts
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        if (payOpen) setPayOpen(false);
        else if (drawer) setDrawer(null);
        else cancel();
      } else if (e.key === "F8") {
        e.preventDefault();
        if (cart.length > 0) setPayOpen(true);
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [cart, drawer, payOpen]);

  const confirmSale = async () => {
    if (!company || !user || !activeBranch) {
      toast.error("Seleccioná una sucursal activa");
      return;
    }
    if (cart.length === 0) return;
    try {
      const result = await processSaleFn({
        data: {
          branch_id: activeBranch.id,
          payment_method: paymentMethod,
          amount_received: paymentMethod === "cash" ? Number(received) || total : null,
          customer_id: customerId || null,
          discount: totalDiscount,
          items: cart.map((c) => ({
            product_id: c.product.id,
            qty: c.qty,
            unit_price: c.product.sale_price,
            unit_cost: c.product.cost_price,
            product_name: c.product.name,
          })),
        },
      });
      const sale = result.sale;
      let finalSale = sale;

      // Emitir comprobante fiscal si se eligió uno distinto a ticket
      if (tipoComprobante !== "ticket") {
        try {
          const fiscal = await emitInvoiceFn({
            data: { sale_id: sale.id, tipo_comprobante: tipoComprobante },
          });
          finalSale = fiscal.sale;
          toast.success(`Comprobante emitido: ${fiscal.sale.numero_comprobante}`);
        } catch (fe: unknown) {
          const m = fe instanceof Error ? fe.message : "Error al emitir comprobante";
          toast.error(`Venta guardada, pero falló la facturación: ${m}`);
        }
      }

      if (result.crossStockUsed) {
        toast.info("Stock cruzado: parte del pedido se descontó del depósito vinculado");
      }
      if ((result.lowStockWarnings ?? []).length > 0) {
        toast.warning(
          `Stock bajo: ${(result.lowStockWarnings ?? []).map((w) => w.product_name).join(", ")}`,
        );
      }
      if ((result.expiringSoon ?? []).length > 0) {
        toast.warning(
          `Próximos a vencer: ${(result.expiringSoon ?? []).map((w) => `${w.product_name} (${w.expires_at})`).join(", ")}`,
        );
      }

      printTicket({
        company: {
          name: company.name,
          cuit: (company as { cuit?: string | null }).cuit ?? null,
          razon_social: (company as { razon_social?: string | null }).razon_social ?? null,
          condicion_iva: (company as { condicion_iva?: string | null }).condicion_iva ?? null,
          direccion: (company as { direccion?: string | null }).direccion ?? null,
          punto_venta: (company as { punto_venta?: number | null }).punto_venta ?? null,
        },
        saleId: finalSale.id,
        createdAt: finalSale.created_at,
        cashier: user.email ?? null,
        items: cart.map((c) => ({
          product_name: c.product.name,
          qty: c.qty,
          unit_price: c.product.sale_price,
        })),
        total,
        paymentMethod,
        amountReceived: paymentMethod === "cash" ? Number(received) || total : null,
        cae: finalSale.cae,
        caeVencimiento: finalSale.cae_vencimiento,
        qrFiscal: finalSale.qr_fiscal,
        numeroComprobante: finalSale.numero_comprobante,
        tipoComprobante: finalSale.tipo_comprobante,
      });

      toast.success("Venta registrada — Ticket enviado a impresión");
      cancel();
    } catch (err: unknown) {
      let m = "Error al guardar venta";
      if (err instanceof Error) {
        m = err.message;
      } else if (err instanceof Response) {
        try { m = await err.text(); } catch { /* ignore */ }
        if (!m) m = `Error ${err.status}: sesión expirada o sin permisos`;
      } else if (typeof err === "string") {
        m = err;
      }
      toast.error(m);
    }
  };

  const change = paymentMethod === "cash" ? Math.max(0, (Number(received) || 0) - total) : 0;

  return (
    <div className="h-screen flex flex-col p-3 gap-3">
      <div className="flex items-center justify-between gap-3">
        <h1 className="text-xl font-bold">Punto de Venta</h1>
        <div className="text-xs text-muted-foreground">
          <kbd className="px-1.5 py-0.5 rounded bg-muted">F8</kbd> Cobrar ·{" "}
          <kbd className="px-1.5 py-0.5 rounded bg-muted">Esc</kbd> Cancelar
        </div>
      </div>

      <form onSubmit={handleScan} className="flex gap-2">
        <Input
          ref={inputRef}
          value={scan}
          onChange={(e) => setScan(e.target.value)}
          placeholder={activeBranch ? "Escaneá código de barras o SKU y presioná Enter…" : "Seleccioná una sucursal activa para escanear"}
          className="text-lg h-12 font-mono flex-1"
          autoFocus
          onBlur={(e) => {
            const next = e.relatedTarget as HTMLElement | null;
            if (next && (
              next.tagName === "INPUT" ||
              next.tagName === "TEXTAREA" ||
              next.tagName === "SELECT" ||
              next.tagName === "BUTTON" ||
              next.closest('[role="dialog"]')
            )) return;
            focusInput();
          }}
          disabled={!activeBranch}
        />
        <Button type="button" variant="outline" className="h-12 gap-2" onClick={() => setScannerOpen(true)} disabled={!activeBranch}>
          <Camera className="size-5" /> Cámara
        </Button>
      </form>

      {!activeBranch && (
        <div className="rounded-lg border border-warning/40 bg-warning/10 px-4 py-3 text-sm flex items-center gap-2">
          <AlertTriangle className="size-4 text-warning shrink-0" />
          <span>
            No hay sucursal activa seleccionada. Elegí una desde el selector de sucursal en la barra lateral para poder escanear productos y cobrar.
          </span>
        </div>
      )}

      <div className="flex-1 flex gap-3 min-h-0">
        <GlassCard className="flex-1 flex flex-col p-0 overflow-hidden">
          <div className="px-4 py-2 border-b border-border text-sm text-muted-foreground">
            {cart.length} item{cart.length !== 1 && "s"}
          </div>
          <div className="flex-1 overflow-auto">
            {cart.length === 0 ? (
              <div className="h-full flex items-center justify-center text-sm text-muted-foreground">
                Sin items. Escaneá un producto.
              </div>
            ) : (
              <table className="w-full text-sm">
                <thead className="sticky top-0 bg-card/80 backdrop-blur">
                  <tr className="text-left text-xs text-muted-foreground">
                    <th className="px-4 py-2">Producto</th>
                    <th className="px-2 py-2 text-center">Cant.</th>
                    <th className="px-2 py-2 text-right">Precio</th>
                    <th className="px-2 py-2 text-right">Subtotal</th>
                    <th className="px-2 py-2"></th>
                  </tr>
                </thead>
                <tbody>
                  {cart.map((c) => {
                    const overflow = c.qty > c.stock;
                    const atMax = c.qty === c.stock;
                    return (
                    <tr key={c.product.id} className="border-b border-border">
                      <td className="px-4 py-2">
                        <div>{c.product.name}</div>
                        <div className={`text-[11px] flex items-center gap-1 ${overflow ? "text-destructive" : atMax ? "text-warning" : "text-muted-foreground"}`}>
                          {(overflow || atMax) && <AlertTriangle className="size-3" />}
                          Stock: {c.stock}
                        </div>
                      </td>
                      <td className="px-2 py-2">
                        <div className="flex items-center justify-center gap-1">
                          <Button size="icon" variant="ghost" className="size-7" onClick={() => updateQty(c.product.id, -1)}>
                            <Minus className="size-3" />
                          </Button>
                          <Input
                            value={c.qty}
                            onChange={(e) => setQty(c.product.id, Number(e.target.value) || 0)}
                            className="w-14 h-7 text-center font-mono"
                          />
                          <Button size="icon" variant="ghost" className="size-7" onClick={() => updateQty(c.product.id, 1)}>
                            <Plus className="size-3" />
                          </Button>
                        </div>
                      </td>
                      <td className="px-2 py-2 text-right font-mono">{formatCurrency(c.product.sale_price)}</td>
                      <td className="px-2 py-2 text-right font-mono font-semibold">{formatCurrency(c.product.sale_price * c.qty)}</td>
                      <td className="px-2 py-2">
                        <Button size="icon" variant="ghost" className="size-7 text-destructive" onClick={() => removeItem(c.product.id)}>
                          <Trash2 className="size-3" />
                        </Button>
                      </td>
                    </tr>
                    );
                  })}
                </tbody>
              </table>
            )}
          </div>
        </GlassCard>

        <div className="w-72 flex flex-col gap-3">
          <GlassCard className="space-y-2 p-3">
            <Label className="text-xs flex items-center gap-2"><UserPlus className="size-3" /> Cliente</Label>
            <Select value={customerId || "none"} onValueChange={(v) => setCustomerId(v === "none" ? "" : v)}>
              <SelectTrigger className="h-9 text-sm"><SelectValue placeholder="Consumidor final" /></SelectTrigger>
              <SelectContent>
                <SelectItem value="none">Consumidor final</SelectItem>
                {customers.map((c) => (
                  <SelectItem key={c.id} value={c.id}>
                    {c.name}{Number(c.discount_default) > 0 ? ` · ${c.discount_default}%` : ""}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </GlassCard>
          <GlassCard className="text-center">
            {totalDiscount > 0 && (
              <div className="flex justify-between text-xs text-muted-foreground mb-1">
                <span>Subtotal</span><span className="font-mono">{formatCurrency(subtotal)}</span>
              </div>
            )}
            {totalDiscount > 0 && (
              <div className="flex justify-between text-xs text-success mb-2">
                <span>Descuentos</span><span className="font-mono">−{formatCurrency(totalDiscount)}</span>
              </div>
            )}
            <p className="text-xs text-muted-foreground uppercase">Total</p>
            <p className="text-4xl font-bold font-mono text-gradient mt-1">{formatCurrency(total)}</p>
            {result.applied.length > 0 && (
              <div className="mt-2 text-[11px] text-left space-y-0.5">
                {result.applied.map((a, i) => (
                  <div key={i} className="flex justify-between text-muted-foreground">
                    <span className="truncate">{a.rule_name}</span>
                    <span className="font-mono">−{formatCurrency(a.amount)}</span>
                  </div>
                ))}
              </div>
            )}
          </GlassCard>
          <Button
            size="lg"
            className="h-16 text-lg gap-2"
            disabled={cart.length === 0 || cart.some((c) => c.qty > c.stock)}
            onClick={() => setPayOpen(true)}
          >
            <Receipt className="size-5" /> Cobrar (F8)
          </Button>
          <Button variant="outline" onClick={cancel} disabled={cart.length === 0}>
            <X className="size-4 mr-2" /> Cancelar venta (Esc)
          </Button>
        </div>
      </div>

      {/* Drawer producto recién agregado */}
      <Sheet open={!!drawer} onOpenChange={(o) => !o && setDrawer(null)}>
        <SheetContent side="right" className="w-80">
          <SheetHeader>
            <SheetTitle>Producto agregado</SheetTitle>
          </SheetHeader>
          {drawer && (
            <div className="mt-4 space-y-3">
              {drawer.image_url && (
                <img src={drawer.image_url} alt={drawer.name} className="w-full rounded-lg aspect-square object-cover" />
              )}
              <div>
                <p className="text-lg font-semibold">{drawer.name}</p>
                <p className="text-xs text-muted-foreground font-mono">{drawer.barcode ?? drawer.sku}</p>
              </div>
              <div className="grid grid-cols-2 gap-2 text-sm">
                <div className="glass rounded-lg p-3">
                  <p className="text-xs text-muted-foreground">Precio</p>
                  <p className="font-mono font-semibold">{formatCurrency(drawer.sale_price)}</p>
                </div>
                <div className="glass rounded-lg p-3">
                  <p className="text-xs text-muted-foreground">Stock</p>
                  <p className="font-mono font-semibold">{drawer.stock}</p>
                </div>
              </div>
              <Button className="w-full" onClick={() => { setDrawer(null); focusInput(); }}>
                Continuar
              </Button>
            </div>
          )}
        </SheetContent>
      </Sheet>

      {/* Diálogo de cobro */}
      <Dialog open={payOpen} onOpenChange={setPayOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Cobrar venta</DialogTitle>
          </DialogHeader>
          <div className="space-y-4">
            <div className="text-center py-4 glass rounded-xl">
              <p className="text-xs text-muted-foreground">Total a cobrar</p>
              <p className="text-3xl font-bold font-mono text-gradient">{formatCurrency(total)}</p>
            </div>
            <div>
              <Label>Método de pago</Label>
              <Select value={paymentMethod} onValueChange={(v) => setPaymentMethod(v as "cash" | "debit")}>
                <SelectTrigger className="mt-1"><SelectValue /></SelectTrigger>
                <SelectContent>
                  <SelectItem value="cash">Efectivo</SelectItem>
                  <SelectItem value="debit">Débito</SelectItem>
                </SelectContent>
              </Select>
            </div>
            <div>
              <Label>Tipo de comprobante</Label>
              <Select value={tipoComprobante} onValueChange={(v) => setTipoComprobante(v as typeof tipoComprobante)}>
                <SelectTrigger className="mt-1"><SelectValue /></SelectTrigger>
                <SelectContent>
                  <SelectItem value="ticket">Ticket no fiscal</SelectItem>
                  <SelectItem value="factura_c">Factura C (Monotributo)</SelectItem>
                  <SelectItem value="factura_b">Factura B (Resp. Inscripto → CF)</SelectItem>
                  <SelectItem value="factura_a">Factura A (Resp. Inscripto → RI)</SelectItem>
                </SelectContent>
              </Select>
              {tipoComprobante === "factura_a" && (
                <p className="text-xs text-muted-foreground mt-1">Requiere cliente con CUIT (RI).</p>
              )}
            </div>
            {paymentMethod === "cash" && (
              <div>
                <Label>Recibido</Label>
                <Input
                  type="number"
                  step="0.01"
                  value={received}
                  onChange={(e) => setReceived(e.target.value)}
                  className="mt-1 font-mono text-lg"
                  autoFocus
                />
                <p className="mt-2 text-sm">
                  Vuelto: <span className="font-mono font-semibold text-success">{formatCurrency(change)}</span>
                </p>
              </div>
            )}
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setPayOpen(false)}>Cancelar</Button>
            <Button onClick={confirmSale}>Confirmar venta</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <CameraScanner
        open={scannerOpen}
        onClose={() => { setScannerOpen(false); focusInput(); }}
        onDetected={handleCameraDetected}
      />
    </div>
  );
}
