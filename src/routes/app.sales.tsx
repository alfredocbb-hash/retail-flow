import { createFileRoute } from "@tanstack/react-router";
import { useEffect, useState, useCallback } from "react";
import { useAuth } from "@/lib/auth-context";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { GlassCard } from "@/components/GlassCard";
import { formatCurrency, formatDate } from "@/lib/format";
import { Download } from "lucide-react";
import * as XLSX from "xlsx";

export const Route = createFileRoute("/app/sales")({
  component: SalesPage,
});

interface Sale {
  id: string;
  total: number;
  payment_method: string;
  created_at: string;
  cashier_id: string | null;
}

function SalesPage() {
  const { company } = useAuth();
  const [sales, setSales] = useState<Sale[]>([]);

  const load = useCallback(async () => {
    if (!company) return;
    const { data } = await supabase
      .from("sales")
      .select("id,total,payment_method,created_at,cashier_id")
      .eq("company_id", company.id)
      .order("created_at", { ascending: false })
      .limit(500);
    setSales((data ?? []) as Sale[]);
  }, [company]);

  useEffect(() => {
    load();
  }, [load]);

  const exportXlsx = () => {
    const ws = XLSX.utils.json_to_sheet(
      sales.map((s) => ({
        Fecha: formatDate(s.created_at),
        Total: s.total,
        Pago: s.payment_method === "cash" ? "Efectivo" : "Débito",
      })),
    );
    const wb = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(wb, ws, "Ventas");
    XLSX.writeFile(wb, `ventas_${new Date().toISOString().slice(0, 10)}.xlsx`);
  };

  const total = sales.reduce((a, s) => a + Number(s.total), 0);

  return (
    <div className="p-4 md:p-6 space-y-4">
      <div className="flex items-center justify-between flex-wrap gap-3">
        <div>
          <h1 className="text-2xl font-bold">Historial de ventas</h1>
          <p className="text-sm text-muted-foreground">
            {sales.length} ventas · Total {formatCurrency(total)}
          </p>
        </div>
        <Button variant="outline" onClick={exportXlsx}>
          <Download className="size-4 mr-2" />
          Exportar Excel
        </Button>
      </div>

      <GlassCard className="p-0 overflow-hidden">
        <div className="overflow-auto">
          <table className="w-full text-sm">
            <thead className="bg-muted/30 text-xs text-muted-foreground">
              <tr className="text-left">
                <th className="px-4 py-2">Fecha</th>
                <th className="px-4 py-2">Pago</th>
                <th className="px-4 py-2 text-right">Total</th>
              </tr>
            </thead>
            <tbody>
              {sales.map((s) => (
                <tr key={s.id} className="border-t border-border">
                  <td className="px-4 py-2 font-mono text-xs">{formatDate(s.created_at)}</td>
                  <td className="px-4 py-2">
                    <span className="inline-block px-2 py-0.5 rounded bg-primary/10 text-primary text-xs">
                      {s.payment_method === "cash" ? "Efectivo" : "Débito"}
                    </span>
                  </td>
                  <td className="px-4 py-2 text-right font-mono font-semibold">
                    {formatCurrency(s.total)}
                  </td>
                </tr>
              ))}
              {sales.length === 0 && (
                <tr>
                  <td colSpan={3} className="px-4 py-10 text-center text-muted-foreground">
                    Sin ventas registradas
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </GlassCard>
    </div>
  );
}
