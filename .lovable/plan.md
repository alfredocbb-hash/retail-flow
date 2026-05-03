## Problema detectado

El remito que "Casa Central" creó hacia "Mayorista" sigue en estado **borrador (`draft`)** en la base de datos — nunca se ejecutó el paso "Enviar". La pantalla de Recepción solo muestra transferencias `in_transit`, por eso Mayorista no la ve.

El flujo actual tiene dos pasos separados (Crear borrador → Enviar) y eso confunde: el usuario asume que al crear ya se envió.

## Cambios propuestos

### 1. `src/routes/app.inventory.transfers.tsx` — Crear y enviar en un solo paso

En el diálogo "Nueva transferencia":
- Reemplazar el botón **"Guardar borrador"** por dos botones:
  - **"Guardar borrador"** (mantiene comportamiento actual, opcional).
  - **"Crear y enviar"** (default, destacado): crea el `stock_transfer` + items y a continuación llama a `sendTransfer({ id })`. Esto descuenta stock del origen, deja la transferencia `in_transit`, registra `sent_by`/`sent_at` y los `stock_movements` con el usuario.
- Tras enviar con éxito: ofrecer imprimir el remito (`printTransfer`) y refrescar la lista.
- Si "Crear y enviar" falla en el envío (ej: stock insuficiente), avisar que quedó como borrador y dejar el botón "Enviar" del listado para reintentar.

### 2. `src/routes/app.inventory.receive.tsx` — Visibilidad de borradores entrantes

Agregar una segunda sub-sección informativa **"Transferencias pendientes de envío en origen"** que liste transferencias con `status='draft'` y `to_branch_id = activeBranch.id`. Solo lectura: muestra origen, fecha de creación, usuario que la creó e ítems, con un botón **"Imprimir remito"**. Sin botón "Recibir" (no se puede recibir lo que no fue enviado). Esto le da contexto al destino de que hay algo en preparación.

### 3. Mensaje claro en la lista de transferencias

En `app.inventory.transfers.tsx`, junto al badge "Borrador", agregar un texto pequeño "⚠ Pendiente de envío" para que sea evidente que falta el paso.

## Archivos afectados

- `src/routes/app.inventory.transfers.tsx` (botón "Crear y enviar", aviso visual en borradores)
- `src/routes/app.inventory.receive.tsx` (sección de borradores entrantes informativa)

Sin cambios en server functions, esquema ni RLS.
