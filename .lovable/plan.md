## Problema

En el diálogo "Cobrar venta", el campo **Recibido** no acepta números. Cada vez que el usuario hace clic o tipea, el foco vuelve inmediatamente al lector de códigos de barras de arriba.

## Causa

El input del escáner SKU en `src/routes/app.pos.tsx` (línea 365) tiene `onBlur={focusInput}`, que se vuelve a enfocar cada vez que pierde el foco. Eso le roba el foco a "Recibido" (y al de "Cliente", "Descuento", etc.) en cuanto el usuario intenta escribir.

Además, en el `focusInput` (línea 73) hace `inputRef.current?.focus()` sin considerar si hay un diálogo abierto.

## Cambio

Un solo archivo: `src/routes/app.pos.tsx`.

1. Hacer que `focusInput` no haga nada si `payOpen`, `drawer` o `scannerOpen` están activos.
2. En el `onBlur` del input del escáner, no re-enfocar si el nuevo elemento enfocado (`e.relatedTarget`) es otro `input`, `textarea`, `select`, `button` o vive dentro de un `[role="dialog"]`. Así se permite tipear normalmente en "Recibido", "Cliente", "Descuento", etc., y el escáner solo recupera el foco cuando el usuario hace clic en zonas vacías.

## Fuera de alcance

- No se tocan el cálculo de vuelto, `confirmSale`, ni la lógica de stock/AFIP.
- No se modifica ningún otro archivo.
