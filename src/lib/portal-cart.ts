import { useEffect, useState } from "react";

export interface CartItem {
  product_id: string;
  product_name: string;
  qty: number;
  unit_price: number;
}

const key = (slug: string) => `portal-cart:${slug}`;

export function usePortalCart(slug: string) {
  const [items, setItems] = useState<CartItem[]>([]);

  useEffect(() => {
    try {
      const raw = localStorage.getItem(key(slug));
      if (raw) setItems(JSON.parse(raw));
    } catch { /* noop */ }
  }, [slug]);

  const persist = (next: CartItem[]) => {
    setItems(next);
    localStorage.setItem(key(slug), JSON.stringify(next));
  };

  const add = (it: Omit<CartItem, "qty"> & { qty?: number }) => {
    const qty = it.qty ?? 1;
    const idx = items.findIndex((x) => x.product_id === it.product_id);
    if (idx >= 0) {
      const next = [...items];
      next[idx] = { ...next[idx], qty: next[idx].qty + qty };
      persist(next);
    } else {
      persist([...items, { product_id: it.product_id, product_name: it.product_name, unit_price: it.unit_price, qty }]);
    }
  };
  const setQty = (product_id: string, qty: number) => {
    if (qty <= 0) return remove(product_id);
    persist(items.map((x) => x.product_id === product_id ? { ...x, qty } : x));
  };
  const remove = (product_id: string) => persist(items.filter((x) => x.product_id !== product_id));
  const clear = () => persist([]);
  const total = items.reduce((s, i) => s + i.qty * i.unit_price, 0);
  const count = items.reduce((s, i) => s + i.qty, 0);

  return { items, add, setQty, remove, clear, total, count };
}