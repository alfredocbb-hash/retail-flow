import { useMemo, useState } from "react";
import { useServerFn } from "@tanstack/react-start";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogFooter,
  DialogDescription,
} from "@/components/ui/dialog";
import { Badge } from "@/components/ui/badge";
import { Loader2, Sparkles } from "lucide-react";
import { toast } from "sonner";
import { parseRemitoDocument, type ParsedRemito } from "@/lib/parse-remito.functions";
import type { BulkProduct, BulkParsedLine } from "@/components/BulkLinesPasteDialog";

interface PreviewRow {
  matched: BulkProduct | null;
  raw_sku: string;
  raw_name: string;
  qty: number;
  unit_cost: number;
  expires_at: string;
  status: "ok" | "not_found" | "invalid";
  reason?: string;
}

function fileToBase64(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const r = new FileReader();
    r.onload = () => {
      const s = String(r.result || "");
      const i = s.indexOf(",");
      resolve(i >= 0 ? s.slice(i + 1) : s);
    };
    r.onerror = () => reject(r.error);
    r.readAsDataURL(file);
  });
}

export function RemitoOcrDialog({
  open,
  onOpenChange,
  products,
  onConfirm,
  onMeta,
}: {
  open: boolean;
  onOpenChange: (v: boolean) => void;
  products: BulkProduct[];
  onConfirm: (lines: BulkParsedLine[]) => void;
  onMeta?: (meta: { provider?: string | null; document_number?: string | null; document_date?: string | null }) => void;
}) {
  const parseFn = useServerFn(parseRemitoDocument);
  const [loading, setLoading] = useState(false);
  const [result, setResult] = useState<ParsedRemito | null>(null);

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
    if (!result) return [];
    return result.items.map((it): PreviewRow => {
      const sku = (it.sku ?? "").toString().toLowerCase().trim();
      const name = (it.name ?? "").toString().toLowerCase().trim();
      const qty = Number(it.qty || 0);
      const unit_cost = Number(it.unit_cost || 0);
      const expires_at = it.expires_at ?? "";
      const matched =
        (sku && productIndex.bySku.get(sku)) ||
        (name && productIndex.byName.get(name)) ||
        // Búsqueda parcial por nombre
        (name && products.find((p) => p.name.toLowerCase().includes(name) || name.includes(p.name.toLowerCase()))) ||
        null;
      if (qty <= 0) {
        return { matched, raw_sku: it.sku ?? "", raw_name: it.name ?? "", qty, unit_cost, expires_at, status: "invalid", reason: "Cantidad inválida" };
      }
      if (!matched) {
        return { matched: null, raw_sku: it.sku ?? "", raw_name: it.name ?? "", qty, unit_cost, expires_at, status: "not_found", reason: "Sin coincidencia" };
      }
      return {
        matched,
        raw_sku: it.sku ?? "",
        raw_name: it.name ?? "",
        qty,
        unit_cost: unit_cost > 0 ? unit_cost : Number(matched.cost_price) || 0,
        expires_at,
        status: "ok",
      };
    });
  }, [result, productIndex, products]);

  const okCount = preview.filter((r) => r.status === "ok").length;

  const handleFile = async (file: File) => {
    if (file.size > 8 * 1024 * 1024) {
      toast.error("El archivo supera 8 MB");
      return;
    }
    setLoading(true);
    setResult(null);
    try {
      const b64 = await fileToBase64(file);
      const res = await parseFn({ data: { file_base64: b64, mime_type: file.type || "application/octet-stream" } });
      setResult(res);
      if (onMeta) onMeta({ provider: res.provider, document_number: res.document_number, document_date: res.document_date });
      toast.success(`${res.items.length} ítem(s) detectados`);
    } catch (e) {
      const msg = e instanceof Error ? e.message : "Error al procesar el archivo";
      toast.error(msg);
    } finally {
      setLoading(false);
    }
  };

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
    setResult(null);
    onOpenChange(false);
  };

  return (
    <Dialog open={open} onOpenChange={(v) => { onOpenChange(v); if (!v) setResult(null); }}>
      <DialogContent className="max-w-3xl">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <Sparkles className="size-4 text-primary" /> Importar remito / factura (PDF o foto)
          </DialogTitle>
          <DialogDescription>
            Subí una foto o PDF del remito/factura. La IA extrae los productos, cantidades, costos y vencimientos.
          </DialogDescription>
        </DialogHeader>

        <div className="space-y-2">
          <Input
            type="file"
            accept="image/*,application/pdf"
            disabled={loading}
            onChange={(e) => {
              const f = e.target.files?.[0];
              if (f) handleFile(f);
            }}
          />
          {loading && (
            <div className="flex items-center gap-2 text-sm text-muted-foreground">
              <Loader2 className="size-4 animate-spin" /> Procesando con IA…
            </div>
          )}
        </div>

        {result && (
          <div className="rounded-md border p-2 text-xs space-y-1 bg-muted/30">
            {result.provider && <div><span className="text-muted-foreground">Proveedor:</span> <span className="font-medium">{result.provider}</span></div>}
            {result.document_number && <div><span className="text-muted-foreground">Nº doc:</span> <span className="font-mono">{result.document_number}</span></div>}
            {result.document_date && <div><span className="text-muted-foreground">Fecha:</span> {result.document_date}</div>}
          </div>
        )}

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
                      {r.matched ? r.matched.name : (
                        <span className="text-muted-foreground">
                          {[r.raw_sku, r.raw_name].filter(Boolean).join(" · ") || "—"}
                        </span>
                      )}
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
          <Button onClick={confirm} disabled={okCount === 0 || loading}>
            Agregar {okCount} línea{okCount === 1 ? "" : "s"}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}