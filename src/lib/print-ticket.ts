import { formatCurrency, formatDate } from "@/lib/format";

export interface TicketCompany {
  name: string;
  cuit?: string | null;
  razon_social?: string | null;
  condicion_iva?: string | null;
  direccion?: string | null;
  punto_venta?: number | null;
}

export interface TicketItem {
  product_name: string;
  qty: number;
  unit_price: number;
}

export interface TicketData {
  company: TicketCompany;
  saleId: string;
  createdAt: string;
  cashier?: string | null;
  items: TicketItem[];
  total: number;
  paymentMethod: "cash" | "debit";
  amountReceived?: number | null;
  cae?: string | null;
  caeVencimiento?: string | null;
  qrFiscal?: string | null;
  numeroComprobante?: string | null;
  tipoComprobante?: string | null;
}

export function buildTicketHtml(t: TicketData): string {
  const change =
    t.paymentMethod === "cash" && t.amountReceived ? Math.max(0, t.amountReceived - t.total) : 0;

  const itemsRows = t.items
    .map(
      (i) => `
      <tr>
        <td colspan="3" class="name">${escapeHtml(i.product_name)}</td>
      </tr>
      <tr class="line">
        <td>${i.qty} x ${formatCurrency(i.unit_price)}</td>
        <td></td>
        <td class="right">${formatCurrency(i.qty * i.unit_price)}</td>
      </tr>`,
    )
    .join("");

  return `<!doctype html>
<html><head><meta charset="utf-8"><title>Ticket ${t.saleId.slice(0, 8)}</title>
<style>
  @page { size: 80mm auto; margin: 4mm; }
  * { box-sizing: border-box; }
  body { font-family: 'Courier New', monospace; font-size: 11px; width: 72mm; margin: 0; color: #000; }
  h1 { font-size: 14px; text-align: center; margin: 0 0 2px; }
  .center { text-align: center; }
  .right { text-align: right; }
  .muted { color: #555; font-size: 10px; }
  hr { border: none; border-top: 1px dashed #000; margin: 6px 0; }
  table { width: 100%; border-collapse: collapse; }
  td { padding: 1px 0; vertical-align: top; }
  .name { font-weight: bold; }
  .line td { font-size: 10px; }
  .total { font-size: 16px; font-weight: bold; }
  .qr { text-align: center; margin-top: 6px; }
  .qr img { width: 110px; height: 110px; }
  @media print { .noprint { display: none; } }
  .noprint { text-align: center; margin-top: 12px; }
  button { padding: 8px 14px; font-size: 12px; }
</style></head>
<body>
  <h1>${escapeHtml(t.company.name)}</h1>
  ${t.company.razon_social ? `<div class="center muted">${escapeHtml(t.company.razon_social)}</div>` : ""}
  ${t.company.cuit ? `<div class="center muted">CUIT: ${escapeHtml(t.company.cuit)}</div>` : ""}
  ${t.company.condicion_iva ? `<div class="center muted">${escapeHtml(t.company.condicion_iva)}</div>` : ""}
  ${t.company.direccion ? `<div class="center muted">${escapeHtml(t.company.direccion)}</div>` : ""}
  <hr/>
  <div class="muted">
    ${t.tipoComprobante ? `<div>${escapeHtml(t.tipoComprobante.toUpperCase())} ${t.numeroComprobante ? "N° " + escapeHtml(t.numeroComprobante) : ""}</div>` : "<div>TICKET NO FISCAL</div>"}
    <div>Fecha: ${formatDate(t.createdAt)}</div>
    <div>Op: ${t.saleId.slice(0, 8)}</div>
    ${t.cashier ? `<div>Cajero: ${escapeHtml(t.cashier)}</div>` : ""}
  </div>
  <hr/>
  <table>${itemsRows}</table>
  <hr/>
  <table>
    <tr><td>TOTAL</td><td class="right total">${formatCurrency(t.total)}</td></tr>
    <tr><td>Pago</td><td class="right">${t.paymentMethod === "cash" ? "Efectivo" : "Débito"}</td></tr>
    ${
      t.paymentMethod === "cash" && t.amountReceived
        ? `
      <tr><td>Recibido</td><td class="right">${formatCurrency(t.amountReceived)}</td></tr>
      <tr><td>Vuelto</td><td class="right">${formatCurrency(change)}</td></tr>`
        : ""
    }
  </table>
  ${
    t.cae
      ? `
    <hr/>
    <div class="muted center">
      CAE: ${escapeHtml(t.cae)}<br/>
      Vto: ${t.caeVencimiento ?? ""}
    </div>`
      : ""
  }
  ${
    t.qrFiscal
      ? `
    <div class="qr">
      <img src="https://api.qrserver.com/v1/create-qr-code/?size=110x110&data=${encodeURIComponent(t.qrFiscal)}" alt="QR fiscal"/>
    </div>`
      : ""
  }
  <hr/>
  <div class="center muted">¡Gracias por su compra!</div>
  <div class="noprint">
    <button onclick="window.print()">Imprimir</button>
  </div>
  <script>window.addEventListener('load',()=>setTimeout(()=>window.print(),300));</script>
</body></html>`;
}

function escapeHtml(s: string): string {
  return s.replace(
    /[&<>"']/g,
    (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]!,
  );
}

export function printTicket(t: TicketData) {
  const html = buildTicketHtml(t);
  const w = window.open("", "_blank", "width=380,height=700");
  if (!w) {
    alert("Habilitá las ventanas emergentes para imprimir el ticket");
    return;
  }
  w.document.open();
  w.document.write(html);
  w.document.close();
}
