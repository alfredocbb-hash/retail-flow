## Imprimir remito al enviar transferencia + registro de usuario

Hoy al apretar "Enviar" en una transferencia solo se cambia el estado a "En tránsito", sin generar ningún documento imprimible y sin registrar quién la creó / envió / recibió. Vamos a:

1. Imprimir un remito interno al enviar.
2. Guardar y mostrar el usuario responsable de cada acción (creó, envió, recibió, canceló).

### Qué se va a hacer

**1. Migración de schema (`stock_transfers`)**
- Agregar columnas: `sent_by uuid`, `received_by uuid`, `cancelled_by uuid`, `cancelled_at timestamptz`.
- `created_by` ya existe — solo se asegura que se complete al crear.

**2. Server functions (`src/server/transfers.functions.ts`)**
- `sendTransfer`: setea `sent_by = userId` además de `sent_at`.
- `receiveTransfer`: setea `received_by = userId` además de `received_at`.
- `cancelTransfer`: setea `cancelled_by = userId` y `cancelled_at = now()`.
- (Los `stock_movements` ya guardan `created_by` con el `userId`.)

**3. Crear borrador (`NewTransferDialog`)**
- Al insertar `stock_transfers`, completar `created_by: auth.user.id`.

**4. Helper de impresión `src/lib/print-transfer.ts`**
- `buildTransferHtml({ company, transfer, fromBranch, toBranch, items, users })` arma un HTML A4 con:
  - Encabezado: empresa (nombre, CUIT, dirección).
  - Título: "REMITO INTERNO DE TRANSFERENCIA Nº {primeros 8 chars del id}".
  - Origen / Destino (nombre + dirección).
  - Fecha de emisión + fecha de envío + nota.
  - Tabla de items: producto, cantidad, vencimiento.
  - Bloque "Responsables": Creó / Envió (con nombre y fecha).
  - Pie con dos firmas: "Entregó" y "Recibió".
- `printTransfer(html)` abre `window.open` y dispara `print()` (mismo patrón que `print-ticket.ts`).

**5. UI (`src/routes/app.inventory.transfers.tsx`)**
- Tras `sendFn` exitoso: recargar la transferencia + sucursales + perfiles de los responsables y abrir `printTransfer` automáticamente.
- Botón **"Imprimir remito"** en cada tarjeta con estado `in_transit` o `received` para reimpresión.
- En cada tarjeta mostrar línea pequeña: *"Creó: Juan · Envió: María · Recibió: —"* usando `profiles.full_name`.

### Lo que NO cambia

- No se agregan tablas nuevas (se reusan `stock_transfers` + `stock_movements` que ya tiene `created_by`).
- No es un comprobante fiscal AFIP, es remito interno entre sucursales propias.
- RLS actual (company members manage transfers) sigue cubriendo los nuevos campos.

### Archivos afectados

- Migración nueva: agregar columnas a `stock_transfers`.
- Nuevo: `src/lib/print-transfer.ts`.
- Editado: `src/server/transfers.functions.ts`, `src/routes/app.inventory.transfers.tsx`.
