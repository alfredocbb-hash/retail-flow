import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";

const Input = z.object({
  file_base64: z.string().min(10),
  mime_type: z.string().min(3).max(100),
});

const ItemSchema = z.object({
  sku: z.string().nullable().optional(),
  name: z.string().nullable().optional(),
  qty: z.number().nullable().optional(),
  unit_cost: z.number().nullable().optional(),
  expires_at: z.string().nullable().optional(),
});

const ResultSchema = z.object({
  provider: z.string().nullable().optional(),
  document_number: z.string().nullable().optional(),
  document_date: z.string().nullable().optional(),
  items: z.array(ItemSchema).default([]),
});

export type ParsedRemitoItem = z.infer<typeof ItemSchema>;
export type ParsedRemito = z.infer<typeof ResultSchema>;

const SYSTEM = `Extraés datos estructurados de remitos y facturas de proveedores en Argentina.
Devolvé SOLO JSON válido (sin markdown, sin comentarios) con esta forma exacta:
{
  "provider": string|null,
  "document_number": string|null,
  "document_date": "YYYY-MM-DD"|null,
  "items": [
    { "sku": string|null, "name": string|null, "qty": number, "unit_cost": number|null, "expires_at": "YYYY-MM-DD"|null }
  ]
}
Reglas:
- qty siempre numérico (>0). Si la fila no es un producto (totales, IVA, subtotal, descuento) NO la incluyas.
- unit_cost = precio unitario sin IVA si está discriminado; si no, dejá el precio que figure por unidad.
- Aceptá comas o puntos decimales y devolvelos como número.
- Fechas en formato ISO YYYY-MM-DD.
- Si un dato no aparece, usá null.`;

export const parseRemitoDocument = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: unknown) => Input.parse(input))
  .handler(async ({ data }) => {
    const apiKey = process.env.LOVABLE_API_KEY;
    if (!apiKey) throw new Error("AI no configurada (falta LOVABLE_API_KEY)");

    const dataUrl = `data:${data.mime_type};base64,${data.file_base64}`;

    const resp = await fetch("https://ai.gateway.lovable.dev/v1/chat/completions", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "Lovable-API-Key": apiKey,
      },
      body: JSON.stringify({
        model: "google/gemini-2.5-flash",
        messages: [
          { role: "system", content: SYSTEM },
          {
            role: "user",
            content: [
              { type: "text", text: "Extraé los productos del remito/factura adjunto." },
              { type: "image_url", image_url: { url: dataUrl } },
            ],
          },
        ],
        response_format: { type: "json_object" },
      }),
    });

    if (!resp.ok) {
      const text = await resp.text().catch(() => "");
      if (resp.status === 429) throw new Error("Límite de uso de IA alcanzado, intentá en un momento");
      if (resp.status === 402) throw new Error("Sin créditos de IA disponibles");
      throw new Error(`OCR falló (${resp.status}): ${text.slice(0, 200)}`);
    }

    const json = await resp.json() as { choices?: Array<{ message?: { content?: string } }> };
    const raw = json.choices?.[0]?.message?.content ?? "{}";

    let parsed: unknown;
    try {
      parsed = JSON.parse(raw);
    } catch {
      const m = raw.match(/\{[\s\S]*\}/);
      if (!m) throw new Error("La IA no devolvió JSON válido");
      parsed = JSON.parse(m[0]);
    }

    const result = ResultSchema.parse(parsed);
    return result;
  });