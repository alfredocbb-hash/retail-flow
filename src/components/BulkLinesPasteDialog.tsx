import { useMemo, useState } from "react";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogFooter,
  DialogDescription,
} from "@/components/ui/dialog";
import { Badge } from "@/components/ui/badge";

export interface BulkProduct {
  id: string;
  name: string;
  sku: string | null;
  barcode?: string | null;
  cost_price: number;
}

export interface BulkParsedLine {
  product_id: string;
  product_name: string;
  qty: number;
  unit_cost: number;
  expires_at: string;
}

interface PreviewRow {
  raw: string[];
  matched: BulkProduct | null;
  qty: number;
  unit_cost: number;
  expires_at: string;
  status: "ok" | "not_found" | "invalid";
  reason?: string;
}

const HEADER_ALIASES: Record<string, string> = {
  sku: "sku", codigo: "sku", código: "sku", code: "sku", barcode: "sku", "código de barras": "sku", ean: "sku",
  nombre: "name", descripcion: "name", descripción: "name", producto: "name", item: "name", detalle: "name",
  cantidad: "qty", cant: "qty", qty: "qty", unidades: "qty", "u.": "qty", u: "qty",
  costo: "cost", "costo unitario": "cost", "precio unitario": "cost", precio: "cost", "p.unit": "cost", "p. unit": "cost", "unit_cost": "cost",
  vence: "expires", vencimiento: "expires", "fecha vencimiento": "expires", vto: "expires", "vto.": "expires", expires: "expires",
};

function detectDelimiter(line: string): string {
  const tab = (line.match(/\t/g) || []).length;
  const semi = (line.match(/;/g) || []).length;
  const comma = (line.match(/,/g) || []).length;
  if (tab >= semi && tab >= comma && tab > 0) return "\t";
  if (semi >= comma && semi > 0) return ";";
  if (comma > 0) return ",";
  return /\s{2,}/.test(line) ? "\\s{2,}" : "\t";
}

function splitLine(line: string, delim: string): string[] {
  if (delim === "\\s{2,}") return line.split(/\s{2,}/).map((s) => s.trim());
  return line.split(delim).map((s) => s.trim().replace(/^"(.*)"$/, "$1"));
}

function toNumber(s: string | undefined): number {
  if (!s) return 0;
  const clean = s.replace(/[^\d,.-]/g, "").replace(/\.(?=\d{3}(\D|$))/g, "").replace(",", ".");
  const n = parseFloat(clean);
  return Number.isFinite(n) ? n : 0;
}

function parseDate(s: string | undefined): string {
  if (!s) return "";
  const t = s.trim();
  if (/^\d{4}-\d{2}-\d{2}$/.test(t)) return t;
  const m = t.match(/^(\d{1,2})[/-](\d{1,2})[/-](\d{2,4})$/);
  if (m) {
    const [_, d, mo, y] = m;
    const yr = y.length === 2 ? `20${y}` : y;
    return `${yr}-${mo.padStart(2, "0")}-${d.padStart(2, "0")}`;
  }
  return "";
}

export function BulkLinesPasteDialog({
  open,
  onOpenChange,
  products,
  onConfirm,
}: {
  open: boolean;
  onOpenChange: (v: boolean) => void;
  products: BulkProduct[];
  onConfirm: (lines: BulkParsedLine[]) => void;
}) {
  const [raw, setRaw] = useState("");

  const productIndex = useMemo(() => {
    const bySku = new Map<string, BulkProduct>();
    const byName = new Map<string, BulkProduct>();
    for (const p of products) {
      if (p.sku) bySku.set(p.sku.toLowerCase().trim(), p);
      if (p.barcode) bySku.set(String(p.barcode).toLowerCase().trim(), p);
      byName.set(p.name.toLowerCase().trim(), p);
    }
    return { bySku, byName };
  }, [products]);

  const preview: PreviewRow[] = useMemo(() => {
    if (!raw.trim()) return [];
    const lines = raw.split(/\r?\n/).map((l) => l.trim()).filter(Boolean);
    if (lines.length === 0) return [];
    const delim = detectDelimiter(lines[0]);
    let headerMap: Record<string, number> | null = null;
    let body = lines;

    const firstCols = splitLine(lines[0], delim).map((c) => c.toLowerCase());
    const looksLikeHeader = firstCols.some((c) => HEADER_ALIASES[c]);
    if (looksLikeHeader) {
      headerMap = {};
      firstCols.forEach((c, i) => {
        const key = HEADER_ALIASES[c];
        if (key && headerMap![key] === undefined) headerMap![key] = i;
      });
      body = lines.slice(1);
    }

    return body.map((line): PreviewRow => {
      const cols = splitLine(line, delim);
      let sku = "", name = "", qtyStr = "", costStr = "", expStr = "";
      if (headerMap) {
        sku = headerMap.sku !== undefined ? cols[headerMap.sku] ?? "" : "";
        name = headerMap.name !== undefined ? cols[headerMap.name] ?? "" : "";
        qtyStr = headerMap.qty !== undefined ? cols[headerMap.qty] ?? "" : "";
        costStr = headerMap.cost !== undefined ? cols[headerMap.cost] ?? "" : "";
        expStr = headerMap.expires !== undefined ? cols[headerMap.expires] ?? "" : "";
      } else {
        // Heurística: sku | nombre | cantidad | costo | vence
        [sku = "", name = "", qtyStr = "", costStr = "", expStr = ""] = cols;
        // Si la primera columna no parece SKU (tiene espacios o muchas letras), reordenar como nombre | cantidad | costo
        if (/\s/.test(sku) && cols.length <= 4) {
          name = sku;
          sku = "";
          qtyStr = cols[1] ?? "";
          costStr = cols[2] ?? "";
          expStr = cols[3] ?? "";
        }
      }

      const qty = toNumber(qtyStr);
      const unit_cost = toNumber(costStr);
      const expires_at = parseDate(expStr);

      const skuKey = sku.toLowerCase().trim();
      const nameKey = name.toLowerCase().trim();
      const matched =
        (skuKey && productIndex.bySku.get(skuKey)) ||
        (nameKey && productIndex.byName.get(nameKey)) ||
        null;

      if (qty <= 0) {
        return { raw: cols, matched, qty, unit_cost, expires_at, status: "invalid", reason: "Cantidad inválida" };
      }
      if (!matched) {
        return { raw: cols, matched: null, qty, unit_cost, expires_at, status: "not_found", reason: "Producto no encontrado" };
      }
      return {
        raw: cols,
        matched,
        qty,
        unit_cost: unit_cost > 0 ? unit_cost : Number(matched.cost_price) || 0,
        expires_at,
        status: "ok",
      };
    });
  }, [raw, productIndex]);

  const okCount = preview.filter((r) => r.status === "ok").length;

  const confirm = () => {
    const lines: BulkParsedLine[] = preview
      .filter((r) => r.status === "ok" && r.matched)
      .map((r) => ({
        product_id: r.matched!.id,
        product_name: r.matched!.name,
        qty: r.qty,
        unit_cost: r.unit_cost,
        expires_at: r.expires_at,
      }));
    onConfirm(lines);
    setRaw("");
    onOpenChange(false);
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-3xl">
        <DialogHeader>
          <DialogTitle>Pegar desde Excel / planilla</DialogTitle>
          <DialogDescription>
            Copiá desde Excel o Google Sheets (Ctrl+C) y pegá acá (Ctrl+V). Columnas reconocidas:
            <span className="font-mono"> sku · nombre · cantidad · costo · vence</span>.
          </DialogDescription>
        </DialogHeader>
        <Textarea
          value={raw}
          onChange={(e) => setRaw(e.target.value)}
          placeholder={"sku\tnombre\tcantidad\tcosto\tvence\n123\tHarina 1kg\t10\t850,50\t31/12/2026"}
          className="min-h-[160px] font-mono text-xs"
          autoFocus
        />
        {preview.length > 0 && (
          <div className="max-h-72 overflow-auto rounded-md border">
            <table className="w-full text-xs">
              <thead className="bg-muted sticky top-0">
                <tr>
                  <th className="text-left p-2">Estado</th>
                  <th className="text-left p-2">Producto</th>
                  <th className="text-right p-2">Cant.</th>
                  <th className="text-right p-2">Costo</th>
                  <th className="text-left p-2">Vence</th>
                </tr>
              </thead>
              <tbody>
                {preview.map((r, i) => (
                  <tr key={i} className="border-t">
                    <td className="p-2">
                      {r.status === "ok" && <Badge variant="default">OK</Badge>}
                      {r.status === "not_found" && <Badge variant="secondary">Sin match</Badge>}
                      {r.status === "invalid" && <Badge variant="destructive">Error</Badge>}
                    </td>
                    <td className="p-2">
                      {r.matched ? r.matched.name : <span className="text-muted-foreground">{r.raw.join(" · ")}</span>}
                      {r.reason && <div className="text-[10px] text-muted-foreground">{r.reason}</div>}
                    </td>
                    <td className="p-2 text-right font-mono">{r.qty || "—"}</td>
                    <td className="p-2 text-right font-mono">{r.unit_cost ? r.unit_cost.toFixed(2) : "—"}</td>
                    <td className="p-2">{r.expires_at || "—"}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
        <DialogFooter>
          <Button variant="outline" onClick={() => onOpenChange(false)}>Cancelar</Button>
          <Button onClick={confirm} disabled={okCount === 0}>
            Agregar {okCount} línea{okCount === 1 ? "" : "s"}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}