
Objetivo: preparar el POS para supermercado/distribuidora con emisión de tickets y escaneo de barras/QR, eligiendo una estrategia fiscal realista para Argentina sin meter complejidad innecesaria de entrada.

## Recomendación
Te recomiendo este enfoque por fases:

1. Fase 1: ticket interno + escaneo completo
- Mantener el flujo rápido de caja.
- Agregar escaneo por cámara además del lector USB actual.
- Generar ticket imprimible de 80mm.
- Guardar cada venta con posibilidad de reimprimir.

2. Fase 2: facturación fiscal
- Integrar primero con un proveedor REST que envuelva AFIP.
- Evitar al inicio la integración directa con AFIP porque requiere certificados, firma y más mantenimiento.
- Soportar comprobante B para retail y dejar listo A/B para distribuidora.

Mi recomendación concreta:
- Si querés salir rápido: usar un proveedor tipo AFIP SDK / TusFacturas.
- Si querés minimizar costos a largo plazo y aceptás más complejidad: luego migrar a integración directa con AFIP.

## Qué construiría

### 1) Ticket imprimible para POS
- Nuevo flujo post-venta:
  - Confirmar venta
  - Guardar venta e ítems
  - Generar ticket de 80mm
  - Mostrar acciones: Imprimir / Reimprimir / Descargar
- Incluir:
  - nombre/logo empresa
  - fecha/hora
  - cajero
  - productos, cantidad, precio, subtotal
  - total
  - método de pago
  - espacio para CAE + QR fiscal cuando AFIP esté activo

### 2) Escaneo de código de barras y QR
- Mantener el input actual para lector USB.
- Agregar botón “Escanear” con cámara.
- Soportar:
  - EAN-13 / EAN-8
  - Code 128
  - QR
- Comportamiento:
  - si detecta código de producto, agrega al carrito
  - si detecta QR fiscal/documental, mostrar manejo especial o aviso
- En móvil/tablet, abrir cámara en modal o sheet.

### 3) Preparar datos para facturación
Actualizar modelo para soportar fiscalización futura:
- `companies`: CUIT, razón social, condición IVA, punto de venta, modo fiscal
- `customers`: CUIT/documento, condición IVA
- `sales`: tipo de comprobante, número, CAE, vencimiento CAE, QR fiscal, estado fiscal
- `products`: alícuota IVA

### 4) Integración fiscal
Dos caminos:

#### Camino recomendado: proveedor REST
- Crear backend para emitir comprobantes con proveedor externo.
- Guardar credenciales como secrets.
- Emitir comprobante desde la venta cerrada.
- Registrar respuesta fiscal y dejar reimpresión.

#### Camino alternativo: AFIP directo
- Implementar autenticación, firma y emisión WSFE.
- Más control, menos costo variable.
- Más riesgo y tiempo de implementación.

## Orden de implementación sugerido
1. Escaneo por cámara + mejoras POS
2. Ticket imprimible 80mm
3. Ajustes de base de datos para datos fiscales
4. Integración fiscal con proveedor REST
5. Reimpresión e historial fiscal
6. Opcional: migrar a AFIP directo más adelante

## Alcance funcional recomendado para supermercado/distribuidora
- Supermercado:
  - venta rápida
  - consumidor final
  - ticket B
  - lector USB + cámara opcional
- Distribuidora:
  - clientes con CUIT
  - factura A/B
  - datos fiscales por cliente
  - reimpresión y control de numeración

## Detalles técnicos
- UI:
  - extender `src/routes/app.pos.tsx`
  - agregar modal/sheet para cámara
  - agregar vista de ticket/reimpresión
- Librerías:
  - escaneo: `html5-qrcode` o `@zxing/browser`
  - QR fiscal: generación desde datos del comprobante
- Backend:
  - server functions para emitir comprobantes
  - secrets para credenciales del proveedor fiscal
- DB:
  - nuevas columnas/tablas para datos fiscales y estado de emisión
- Seguridad:
  - emisión solo para usuarios autenticados de la empresa
  - logs de emisión y errores fiscales

## Resultado esperado
Quedaría un POS listo para retail:
- cobra rápido
- escanea barras/QR
- imprime ticket
- y queda preparado para activar comprobantes fiscales reales sin rehacer el sistema

## Decisión propuesta
Avanzar primero con:
1. escaneo por cámara + QR
2. ticket 80mm imprimible
3. preparación de datos fiscales
4. integración con proveedor REST para AFIP como siguiente iteración

<lov-actions>
<lov-suggestion message="Implementá primero el escaneo por cámara y probemos el flujo completo end-to-end en el POS">Probar flujo end-to-end</lov-suggestion>
<lov-suggestion message="Implementá ticket térmico de 80mm con vista previa, impresión y reimpresión desde el historial de ventas">Agregar ticket 80mm</lov-suggestion>
<lov-suggestion message="Agregá escaneo por cámara para códigos de barras y QR en el POS usando una librería web compatible con móvil">Agregar escaneo por cámara</lov-suggestion>
<lov-suggestion message="Prepará la base de datos y formularios para datos fiscales de empresa, clientes y productos de cara a AFIP">Preparar datos fiscales</lov-suggestion>
<lov-suggestion message="Integrá la emisión fiscal con un proveedor REST compatible con AFIP para comprobantes B y dejar listo A/B">Integrar facturación AFIP</lov-suggestion>
</lov-actions>
