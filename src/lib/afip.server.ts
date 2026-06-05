/**
 * Adaptador fiscal AFIP. Permite enchufar un proveedor real (WSAA/WSFEv1)
 * en el futuro sin tocar el server function que emite facturas.
 *
 * Por ahora usa el simulador, que genera CAE/QR con el mismo formato que
 * AFIP devolvería (CAE de 14 dígitos, vencimiento +10 días, QR base64
 * codificando el JSON spec ARCA RG 4291/2018).
 */

export type TipoComprobante = "ticket" | "factura_a" | "factura_b" | "factura_c";

export interface InvoiceLineForAfip {
  qty: number;
  unit_price: number; // PRECIO FINAL (con IVA si corresponde)
  iva_rate: number; // 0, 10.5, 21, 27
}

export interface AfipEmitInput {
  cuit_emisor: string | null;
  punto_venta: number;
  tipo: TipoComprobante;
  numero: number;
  fecha: string; // YYYY-MM-DD
  doc_tipo: number; // 80 CUIT, 96 DNI, 99 consumidor final
  doc_nro: string; // "0" para CF
  importe_total: number;
  importe_neto: number;
  importe_iva: number;
  importe_exento: number;
  iva_breakdown: { id: number; base: number; importe: number }[];
}

export interface AfipEmitResult {
  status: "approved" | "rejected";
  cae: string | null;
  cae_vencimiento: string | null; // YYYY-MM-DD
  qr_url: string | null;
  numero: number;
  raw: Record<string, unknown>;
  error?: string;
}

export interface AfipProvider {
  emit(input: AfipEmitInput): Promise<AfipEmitResult>;
}

/**
 * Simulador. CAE = timestamp + 4 dígitos aleatorios.
 * QR = base64(JSON spec ARCA) en URL https://www.afip.gob.ar/fe/qr/?p=...
 */
function buildSimulatedCae(): { cae: string; venc: string } {
  const ts = Date.now().toString().slice(-10);
  const rnd = Math.floor(1000 + Math.random() * 9000).toString();
  const cae = (ts + rnd).slice(0, 14);
  const v = new Date();
  v.setDate(v.getDate() + 10);
  return { cae, venc: v.toISOString().slice(0, 10) };
}

function buildArcaQr(input: AfipEmitInput, cae: string): string {
  const payload = {
    ver: 1,
    fecha: input.fecha,
    cuit: Number(input.cuit_emisor ?? "0"),
    ptoVta: input.punto_venta,
    tipoCmp: tipoToCode(input.tipo),
    nroCmp: input.numero,
    importe: input.importe_total,
    moneda: "PES",
    ctz: 1,
    tipoDocRec: input.doc_tipo,
    nroDocRec: Number(input.doc_nro || "0"),
    tipoCodAut: "E",
    codAut: Number(cae),
  };
  const b64 =
    typeof Buffer !== "undefined"
      ? Buffer.from(JSON.stringify(payload)).toString("base64")
      : btoa(JSON.stringify(payload));
  return `https://www.afip.gob.ar/fe/qr/?p=${b64}`;
}

function tipoToCode(t: TipoComprobante): number {
  switch (t) {
    case "factura_a": return 1;
    case "factura_b": return 6;
    case "factura_c": return 11;
    default: return 0;
  }
}

const simulator: AfipProvider = {
  async emit(input) {
    if (input.tipo === "ticket") {
      return {
        status: "approved",
        cae: null,
        cae_vencimiento: null,
        qr_url: null,
        numero: input.numero,
        raw: { simulated: true, type: "ticket" },
      };
    }
    const { cae, venc } = buildSimulatedCae();
    const qr = buildArcaQr(input, cae);
    return {
      status: "approved",
      cae,
      cae_vencimiento: venc,
      qr_url: qr,
      numero: input.numero,
      raw: { simulated: true, codAut: cae, vencCae: venc },
    };
  },
};

export function getAfipProvider(): AfipProvider {
  // Aquí en el futuro: si process.env.AFIP_MODE === "real" → real provider.
  return simulator;
}

/**
 * Calcula desglose IVA dado un set de líneas con precio final (IVA incluido).
 * Para Factura A devolveremos también precios netos; para B/C el comprador
 * no discrimina IVA pero igual lo registramos para el libro IVA Ventas.
 */
export function computeIvaBreakdown(lines: InvoiceLineForAfip[]) {
  const buckets = new Map<number, { base: number; iva: number }>();
  let exento = 0;
  for (const l of lines) {
    const total = l.qty * l.unit_price;
    const rate = Number(l.iva_rate) || 0;
    if (rate === 0) {
      exento += total;
      continue;
    }
    const base = total / (1 + rate / 100);
    const iva = total - base;
    const cur = buckets.get(rate) ?? { base: 0, iva: 0 };
    cur.base += base;
    cur.iva += iva;
    buckets.set(rate, cur);
  }
  const round = (n: number) => Math.round(n * 100) / 100;
  const arr = Array.from(buckets.entries()).map(([rate, v]) => ({
    rate,
    base: round(v.base),
    iva: round(v.iva),
  }));
  const neto = round(arr.reduce((s, b) => s + b.base, 0));
  const iva_total = round(arr.reduce((s, b) => s + b.iva, 0));
  return {
    neto,
    iva_total,
    exento: round(exento),
    iva_21: round(arr.find((b) => b.rate === 21)?.iva ?? 0),
    iva_105: round(arr.find((b) => b.rate === 10.5)?.iva ?? 0),
    iva_27: round(arr.find((b) => b.rate === 27)?.iva ?? 0),
    breakdown: arr,
  };
}

// Códigos AFIP de tipos de doc receptor
export function docTypeFor(condIva: string | null | undefined, doc: string | null | undefined): { tipo: number; nro: string } {
  if (!doc) return { tipo: 99, nro: "0" };
  const onlyDigits = doc.replace(/\D/g, "");
  if (onlyDigits.length === 11) return { tipo: 80, nro: onlyDigits }; // CUIT
  if (onlyDigits.length === 7 || onlyDigits.length === 8) return { tipo: 96, nro: onlyDigits }; // DNI
  return { tipo: 99, nro: "0" };
}
