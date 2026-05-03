## Recepción de transferencias entrantes + fechas por defecto

### Problema
1. La página **Recepción de mercadería** (`/app/inventory/receive`) hoy solo permite cargar entradas manuales (compras). Las transferencias enviadas desde otra sucursal no aparecen ahí — el usuario tiene que ir a **Transferencias** para recibirlas, lo cual es contraintuitivo.
2. Cuando se crea una transferencia o se recepciona, no se muestra ninguna fecha visible — el usuario quiere ver la fecha actual ya cargada.

### Cambios

**1. `src/routes/app.inventory.receive.tsx` — sección "Transferencias entrantes pendientes"**

Arriba del flujo manual de recepción de compra, agregar una sección que muestra automáticamente todas las transferencias con `status = 'in_transit'` y `to_branch_id = activeBranch.id`:

- Listado tipo cards: origen → destino, fecha de envío, items con cantidad y vencimiento.
- Botón **"Recibir"** que llama `receiveTransfer` (server fn ya existente) → suma el stock al `branch_stock` destino, registra `stock_movements` (`transfer_in`) y marca `received_by = userId` + `received_at = now()`.
- Botón **"Imprimir remito"** que reusa `printTransfer` para generar el remito interno A4.
- Si no hay transferencias pendientes para esta sucursal, ocultar la sección.
- Tras recibir, refrescar la lista y mostrar toast.

**2. Fechas visibles con valor por defecto = hoy**

- En el diálogo **Nueva transferencia** (`NewTransferDialog`) agregar un campo `Fecha de emisión` (solo lectura) que muestra la fecha actual con `toLocaleDateString("es-AR")`. Aclara al usuario qué fecha quedará registrada.
- En la nueva sección de **Transferencias pendientes** mostrar la fecha de envío original y la fecha de recepción (hoy) que se va a registrar al apretar "Recibir".

**3. Carga rápida de datos**

Para no romper el flujo existente, las transferencias pendientes se cargan en un `useEffect` separado en la receive page, leyendo:
- `stock_transfers` filtrado por `company_id`, `status = 'in_transit'`, `to_branch_id = activeBranch.id`.
- `stock_transfer_items` para cada una.
- `profiles` para mostrar quién envió.

### Lo que NO cambia
- Server functions (`receiveTransfer`, `sendTransfer`) — ya hacen lo correcto.
- Schema — no se agrega nada.
- El flujo de creación manual de recepción de compra queda igual, solo se agrega arriba la sección de transferencias.

### Archivos
- Editado: `src/routes/app.inventory.receive.tsx`
- Editado: `src/routes/app.inventory.transfers.tsx` (campo "Fecha de emisión: hoy" en el diálogo)
