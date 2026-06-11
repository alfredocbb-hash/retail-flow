# Arreglar el escáner de cámara en móvil

## Problema

En móvil, al abrir "Escanear código" (POS / Recepción), el recuadro queda en negro y no se detecta nada. Causas detectadas en `src/components/CameraScanner.tsx`:

1. `getUserMedia` (vía `html5-qrcode`) se llama dentro de un `useEffect` con `await` previos. En navegadores móviles (sobre todo iOS Safari y algunos Chromium con políticas estrictas) eso rompe el "user gesture" y la cámara nunca arranca o queda congelada en negro.
2. El contenedor `<div id="camera-scanner-region">` está dentro de un `Dialog` de Radix que se monta de forma asíncrona; html5-qrcode intenta adjuntar el `<video>` antes de que el contenedor tenga tamaño real, dejando el video oculto.
3. `html5-qrcode` por defecto solo escanea QR. Para tickets/productos hace falta habilitar explícitamente los formatos 1D (EAN-13, EAN-8, UPC-A, Code-128, Code-39, ITF).
4. Falta `playsInline` / `muted` en el video (requerido por iOS para reproducir inline).
5. No hay manejo visible de errores (permiso denegado, cámara ocupada, contexto no seguro) — el usuario solo ve negro.

## Cambios

Reescribir `src/components/CameraScanner.tsx`:

- Iniciar la cámara desde un botón "Iniciar cámara" dentro del diálogo, no automáticamente en `useEffect`. Eso garantiza el gesto del usuario en móvil y evita el problema de timing con el `Dialog`.
- Tras el click: pedir `navigator.mediaDevices.getUserMedia({ video: { facingMode: { ideal: "environment" } } })` primero para forzar el prompt de permisos, luego pasar el control a `html5-qrcode` con `Html5Qrcode.getCameras()` y elegir la trasera.
- Pasar `formatsToSupport` con: `QR_CODE`, `EAN_13`, `EAN_8`, `UPC_A`, `UPC_E`, `CODE_128`, `CODE_39`, `ITF`.
- Config: `fps: 10`, `qrbox` calculado en función del ancho real del contenedor (mín 220, máx 320), `aspectRatio: 1.4`, `disableFlip: false`, `videoConstraints: { facingMode: { ideal: "environment" } }`.
- Forzar `playsInline`, `muted`, `autoplay` en el `<video>` creado por html5-qrcode (querySelector tras `start`).
- Estado UI: `idle | starting | scanning | error`. Mostrar mensaje claro según `err.name`:
  - `NotAllowedError` → "Permiso de cámara denegado. Habilitalo en los ajustes del navegador."
  - `NotFoundError` → "No se detectó cámara en este dispositivo."
  - `NotReadableError` → "La cámara está en uso por otra app."
  - Contexto inseguro (`!window.isSecureContext`) → "La cámara requiere HTTPS."
  - Otros → mensaje genérico + botón "Reintentar".
- Detener correctamente el stream al cerrar (ya estaba, mantener).
- Cerrar el diálogo automáticamente al detectar un código y llamar `onDetected`.

Sin cambios en los call-sites (`app.pos.tsx`, `app.inventory.receive.tsx`, etc.) — la API del componente (`open`, `onClose`, `onDetected`) se mantiene.

## Verificación

- Build pasa.
- En el preview móvil: abrir POS → "Cámara" → tocar "Iniciar cámara" → ver el feed en vivo y detectar un código de barras impreso.
- Probar denegando permisos para ver el mensaje de error.

## Archivos

- `src/components/CameraScanner.tsx` (reescrito).
