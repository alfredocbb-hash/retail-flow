# Registro para el equipo — Sucursales, POS y stock por transferencias

**Fecha de registro:** 2026-05-03  
**Contexto:** Alineación del plan de brechas (DoD Retail Flow) con el modelo operativo acordado con negocio.

---

## Decisión de producto / arquitectura

- **Mayorista y minorista (supermercado)** se modelan como **puntos de venta y/o sucursales** de la misma operación (misma empresa salvo que se defina explícitamente lo contrario).
- Cada sucursal/POS opera con **stock propio** en su **ubicación** (inventario por ubicación, no un único `stock` global por producto a largo plazo).
- El **alineamiento de inventario** entre el depósito/sucursal mayorista y la sucursal super (u otras sedes) se hace mediante **transferencias documentadas entre ubicaciones** (movimientos con trazabilidad: origen, destino, cantidades, estados de envío/recepción), no como descuento cruzado “silencioso” sin movimiento.

## Implicancias para desarrollo

1. **Modelo de datos:** ubicaciones (`warehouse` / `location` / sucursal) + niveles de inventario por `(product_id, location_id)`; el POS actual debe evolucionar para asociar la sesión/venta a la **ubicación activa**.
2. **Flujo de stock “cruzado”:** priorizar **transferencias** (y, si aplica, solicitudes de reabastecimiento → preparación en origen → transferencia → recepción) antes que reglas del tipo “si góndola = 0, restar del mayorista en el mismo acto de venta” sin documento.
3. **Ventas:** el descuento de stock por `sale_items` debe aplicar al inventario de la **ubicación donde se vende**, una vez el stock esté disponible allí (p. ej. después de recepción de transferencia).
4. **Pedidos mayorista / portal B2B:** siguen asociados a la **ubicación** que cumple rol mayorista; la salida de mercadería es movimiento desde esa ubicación (venta B2B o transferencia hacia otra sucursal según el flujo definido).

## Relación con el documento de brechas (plan DoD)

- El orden recomendado **“Ubicaciones + inventario por ubicación”** sigue siendo el primer bloque.
- El ítem histórico “stock cruzado vía RPC/trigger que reintente desde otro inventario” debe interpretarse en el backlog como **complemento opcional** o automatización; el **mínimo viable alineado a esta decisión** es **transferencias entre sucursales + trazabilidad**.
- La decisión **“una empresa, varias sucursales”** reduce fricción frente a “dos companies”; si existieran dos entidades legales, los movimientos entre ellas serían otro tipo de flujo (inter-empresa).

---

_Este archivo puede citarse en PRs y tickets. Quien actualice el modelo operativo deberá ajustar este registro en la misma PR o en un ADR sucesor._
