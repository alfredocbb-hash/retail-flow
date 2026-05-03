export interface TransferPrintCompany {
  name: string;
  cuit?: string | null;
  direccion?: string | null;
}
export interface TransferPrintBranch {
  name: string;
  address?: string | null;
}
export interface TransferPrintItem {
  product_name: string;
  qty: number;
  expires_at: string | null;
}
export interface TransferPrintData {
  company: TransferPrintCompany;
  id: string;
  createdAt: string;
  sentAt: string | null;
  note: string | null;
  from: TransferPrintBranch;
  to: TransferPrintBranch;
  items: TransferPrintItem[];
  createdByName?: string | null;
  sentByName?: string | null;
  receivedByName?: string | null;
}

function escapeHtml(s: string): string {
  return s.replace(/[&<>"']/g, (c) =>
    ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]!,
  );
}

export function buildTransferHtml(t: TransferPrintData): string {
  const num = t.id.slice(0, 8).toUpperCase();
  const rows = t.items.map((it) => `
    <tr>
      <td>${escapeHtml(it.product_name)}</td>
      <td class="right">${Number(it.qty)}</td>
      <td class="right">${it.expires_at ?? "—"}</td>
    </tr>`).join("");

  return `<!doctype html><html><head><meta charset="utf-8"/>
  <title>Remito ${num}</title>
  <style>
    @page { size: A4; margin: 18mm; }
    body { font-family: Arial, sans-serif; font-size: 12px; color: #111; }
    h1 { font-size: 18px; margin: 0 0 4px; }
    h2 { font-size: 13px; margin: 18px 0 6px; }
    .muted { color: #555; }
    .right { text-align: right; }
    .grid { display: grid; grid-template-columns: 1fr 1fr; gap: 16px; margin-top: 12px; }
    .box { border: 1px solid #ddd; border-radius: 6px; padding: 10px; }
    table { width: 100%; border-collapse: collapse; margin-top: 8px; }
    th, td { border-bottom: 1px solid #eee; padding: 6px 4px; }
    th { text-align: left; background: #f7f7f7; }
    .sigs { display: grid; grid-template-columns: 1fr 1fr; gap: 60px; margin-top: 60px; }
    .sig { border-top: 1px solid #333; padding-top: 6px; text-align: center; }
    .noprint button { padding: 6px 14px; }
    @media print { .noprint { display: none; } }
  </style></head><body>
    <div style="display:flex;justify-content:space-between;align-items:flex-start;">
      <div>
        <h1>${escapeHtml(t.company.name)}</h1>
        <div class="muted">
          ${t.company.cuit ? `CUIT: ${escapeHtml(t.company.cuit)}<br/>` : ""}
          ${t.company.direccion ? escapeHtml(t.company.direccion) : ""}
        </div>
      </div>
      <div class="right">
        <h1>REMITO INTERNO</h1>
        <div><strong>Nº ${num}</strong></div>
        <div class="muted">Emitido: ${new Date(t.createdAt).toLocaleString()}</div>
        ${t.sentAt ? `<div class="muted">Enviado: ${new Date(t.sentAt).toLocaleString()}</div>` : ""}
      </div>
    </div>

    <div class="grid">
      <div class="box">
        <div class="muted">ORIGEN</div>
        <div><strong>${escapeHtml(t.from.name)}</strong></div>
        ${t.from.address ? `<div class="muted">${escapeHtml(t.from.address)}</div>` : ""}
      </div>
      <div class="box">
        <div class="muted">DESTINO</div>
        <div><strong>${escapeHtml(t.to.name)}</strong></div>
        ${t.to.address ? `<div class="muted">${escapeHtml(t.to.address)}</div>` : ""}
      </div>
    </div>

    ${t.note ? `<p><strong>Nota:</strong> ${escapeHtml(t.note)}</p>` : ""}

    <h2>Productos</h2>
    <table>
      <thead><tr><th>Producto</th><th class="right">Cantidad</th><th class="right">Vencimiento</th></tr></thead>
      <tbody>${rows}</tbody>
    </table>

    <h2>Responsables</h2>
    <div class="muted">
      Creó: <strong>${escapeHtml(t.createdByName ?? "—")}</strong><br/>
      Envió: <strong>${escapeHtml(t.sentByName ?? "—")}</strong><br/>
      Recibió: <strong>${escapeHtml(t.receivedByName ?? "—")}</strong>
    </div>

    <div class="sigs">
      <div class="sig">Entregó</div>
      <div class="sig">Recibió</div>
    </div>

    <div class="noprint" style="margin-top:20px;text-align:center;">
      <button onclick="window.print()">Imprimir</button>
    </div>
    <script>window.addEventListener('load',()=>setTimeout(()=>window.print(),300));</script>
  </body></html>`;
}

export function printTransfer(data: TransferPrintData) {
  const html = buildTransferHtml(data);
  const w = window.open("", "_blank", "width=900,height=900");
  if (!w) {
    alert("Habilitá las ventanas emergentes para imprimir el remito");
    return;
  }
  w.document.open();
  w.document.write(html);
  w.document.close();
}