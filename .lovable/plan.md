# Arreglo: la pistola no agrega productos en el POS

## Causa

En `src/routes/app.pos.tsx`, la función `lookupAndAdd` empieza con:

```ts
if (!trimmed || !company || !activeBranch) return;
```

Cuando no hay **sucursal activa** seleccionada, la función sale en silencio: el input se limpia (porque el form se envió), pero no se muestra ningún mensaje ni se busca el producto. Esto coincide con lo reportado ("no pasa absolutamente nada") y con que no estás seguro de tener sucursal activa.

El mismo guard está en `confirmSale`, pero ahí sí muestra un toast ("Seleccioná una sucursal activa"). En `lookupAndAdd` falta.

## Cambios

1. **Aviso visible cuando no hay sucursal activa** (`src/routes/app.pos.tsx`):
   - Banner arriba del input de escaneo: "Seleccioná una sucursal activa para poder escanear y cobrar" con link/acción para abrir el selector.
   - Deshabilitar el input de escaneo (`disabled` + placeholder explicativo) y el botón "Cámara" cuando `activeBranch` es null, para que la pistola no envíe datos al vacío.

2. **Toast al escanear sin sucursal**:
   - En `lookupAndAdd`, reemplazar el `return` silencioso por `toast.error("Seleccioná una sucursal activa antes de escanear")` cuando falta `activeBranch`.

3. **Robustez del escaneo** (opcional, mismo archivo):
   - Mantener el `autoFocus` + `onBlur={focusInput}` actual (ya correcto para pistolas que envían Enter).
   - Asegurar que el input no quede deshabilitado cuando vuelve a haber sucursal activa.

## Verificación

- Sin sucursal activa: al escanear debe aparecer el banner y un toast claro, no silencio.
- Con sucursal activa: la pistola escribe el código + Enter y agrega el producto como antes.
- El selector de sucursal en el sidebar/header sigue funcionando para elegirla.

## Fuera de alcance

- No se cambia la lógica de búsqueda de productos ni el stock cruzado.
- No se modifica el contexto de sucursales (`branch-context`).
