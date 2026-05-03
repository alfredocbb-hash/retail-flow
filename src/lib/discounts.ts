export type DiscountScope = "customer" | "product" | "category" | "global";
export type DiscountMetric = "qty" | "volume_m3" | "amount";
export type DiscountType = "percent" | "fixed";

export interface DiscountRule {
  id: string;
  name: string;
  active: boolean;
  priority: number;
  scope: DiscountScope;
  customer_id: string | null;
  product_id: string | null;
  category: string | null;
  metric: DiscountMetric;
  min_value: number;
  discount_type: DiscountType;
  discount_value: number;
}

export interface CartLine {
  product_id: string;
  product_name: string;
  category?: string | null;
  qty: number;
  unit_price: number;
  volume_m3?: number; // m³ por unidad
}

export interface CustomerInfo {
  id: string | null;
  discount_default?: number; // %
}

export interface AppliedRule {
  rule_id: string;
  rule_name: string;
  amount: number;
  scope: DiscountScope;
}

export interface LineComputed {
  product_id: string;
  base: number;          // qty * unit_price
  discount: number;      // total $ off this line
  applied: AppliedRule[];
  final: number;
}

export interface DiscountResult {
  lines: LineComputed[];
  subtotal: number;        // sum of bases
  line_discounts: number;  // sum of per-line discounts
  global_discount: number; // applied to ticket after lines
  total_discount: number;
  total: number;
  applied: AppliedRule[];
}

function applyValue(base: number, type: DiscountType, value: number) {
  if (type === "percent") return Math.max(0, (base * value) / 100);
  return Math.min(base, Math.max(0, value));
}

/**
 * Pure discount engine.
 * Order: line-level rules (product/category) → ticket-level (customer rules) → customer default → global.
 */
export function computeDiscounts(
  cart: CartLine[],
  customer: CustomerInfo | null,
  rules: DiscountRule[],
): DiscountResult {
  const active = rules.filter((r) => r.active).sort((a, b) => a.priority - b.priority);

  const lines: LineComputed[] = cart.map((l) => {
    const base = l.qty * l.unit_price;
    const lineRules = active.filter(
      (r) =>
        (r.scope === "product" && r.product_id === l.product_id) ||
        (r.scope === "category" && !!l.category && r.category === l.category),
    );

    let discount = 0;
    const applied: AppliedRule[] = [];
    for (const r of lineRules) {
      const metricVal =
        r.metric === "qty"
          ? l.qty
          : r.metric === "volume_m3"
          ? l.qty * (l.volume_m3 ?? 0)
          : base;
      if (metricVal < r.min_value) continue;
      const amt = applyValue(base - discount, r.discount_type, r.discount_value);
      if (amt > 0) {
        discount += amt;
        applied.push({ rule_id: r.id, rule_name: r.name, amount: amt, scope: r.scope });
      }
    }
    return { product_id: l.product_id, base, discount, applied, final: base - discount };
  });

  const subtotal = lines.reduce((s, l) => s + l.base, 0);
  const line_discounts = lines.reduce((s, l) => s + l.discount, 0);
  const ticketBase = subtotal - line_discounts;

  // Ticket-level applied (customer + global)
  const ticketApplied: AppliedRule[] = [];
  let ticketDisc = 0;

  const totalQty = cart.reduce((s, l) => s + l.qty, 0);
  const totalVol = cart.reduce((s, l) => s + l.qty * (l.volume_m3 ?? 0), 0);

  const ticketRules = active.filter(
    (r) =>
      (r.scope === "customer" && customer?.id && r.customer_id === customer.id) ||
      r.scope === "global",
  );
  for (const r of ticketRules) {
    const metricVal = r.metric === "qty" ? totalQty : r.metric === "volume_m3" ? totalVol : ticketBase - ticketDisc;
    if (metricVal < r.min_value) continue;
    const amt = applyValue(ticketBase - ticketDisc, r.discount_type, r.discount_value);
    if (amt > 0) {
      ticketDisc += amt;
      ticketApplied.push({ rule_id: r.id, rule_name: r.name, amount: amt, scope: r.scope });
    }
  }

  // Customer default % (after rules)
  if (customer?.discount_default && customer.discount_default > 0) {
    const amt = applyValue(ticketBase - ticketDisc, "percent", customer.discount_default);
    if (amt > 0) {
      ticketDisc += amt;
      ticketApplied.push({
        rule_id: "default",
        rule_name: `Descuento general cliente (${customer.discount_default}%)`,
        amount: amt,
        scope: "customer",
      });
    }
  }

  const total_discount = line_discounts + ticketDisc;
  return {
    lines,
    subtotal,
    line_discounts,
    global_discount: ticketDisc,
    total_discount,
    total: subtotal - total_discount,
    applied: [...lines.flatMap((l) => l.applied), ...ticketApplied],
  };
}