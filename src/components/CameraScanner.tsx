import { useCallback, useEffect, useRef, useState } from "react";
import { Html5Qrcode, Html5QrcodeSupportedFormats } from "html5-qrcode";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Camera, X } from "lucide-react";

interface CameraScannerProps {
  open: boolean;
  onClose: () => void;
  onDetected: (code: string) => void;
}

type Status = "idle" | "starting" | "scanning" | "error";

const FORMATS = [
  Html5QrcodeSupportedFormats.QR_CODE,
  Html5QrcodeSupportedFormats.EAN_13,
  Html5QrcodeSupportedFormats.EAN_8,
  Html5QrcodeSupportedFormats.UPC_A,
  Html5QrcodeSupportedFormats.UPC_E,
  Html5QrcodeSupportedFormats.CODE_128,
  Html5QrcodeSupportedFormats.CODE_39,
  Html5QrcodeSupportedFormats.ITF,
];

export function CameraScanner({ open, onClose, onDetected }: CameraScannerProps) {
  const scannerRef = useRef<Html5Qrcode | null>(null);
  const containerId = "camera-scanner-region";
  const [status, setStatus] = useState<Status>("idle");
  const [errorMsg, setErrorMsg] = useState<string>("");

  const stop = useCallback(async () => {
    const s = scannerRef.current;
    scannerRef.current = null;
    if (!s) return;
    try {
      await s.stop();
    } catch (error) {
      console.warn("No se pudo detener el escáner", error);
    }
    try {
      s.clear();
    } catch (error) {
      console.warn("No se pudo limpiar el escáner", error);
    }
  }, []);

  const handleClose = useCallback(() => {
    stop().finally(() => {
      setStatus("idle");
      setErrorMsg("");
      onClose();
    });
  }, [stop, onClose]);

  const start = useCallback(async () => {
    setErrorMsg("");
    if (typeof window !== "undefined" && !window.isSecureContext) {
      setStatus("error");
      setErrorMsg("La cámara requiere HTTPS para funcionar.");
      return;
    }
    if (!navigator.mediaDevices?.getUserMedia) {
      setStatus("error");
      setErrorMsg("Tu navegador no soporta acceso a la cámara.");
      return;
    }
    setStatus("starting");

    // Probe permission with a direct gesture-triggered getUserMedia call,
    // then release the stream and let html5-qrcode open its own.
    try {
      const probe = await navigator.mediaDevices.getUserMedia({
        video: { facingMode: { ideal: "environment" } },
        audio: false,
      });
      probe.getTracks().forEach((t) => t.stop());
    } catch (err) {
      const e = err as DOMException;
      setStatus("error");
      if (e?.name === "NotAllowedError") {
        setErrorMsg("Permiso de cámara denegado. Habilitalo en los ajustes del navegador.");
      } else if (e?.name === "NotFoundError") {
        setErrorMsg("No se detectó cámara en este dispositivo.");
      } else if (e?.name === "NotReadableError") {
        setErrorMsg("La cámara está en uso por otra aplicación.");
      } else {
        setErrorMsg(e?.message || "No se pudo acceder a la cámara.");
      }
      return;
    }

    // Wait a tick so the dialog content has real layout dimensions.
    await new Promise((r) => requestAnimationFrame(() => r(null)));
    const container = document.getElementById(containerId);
    if (!container) {
      setStatus("error");
      setErrorMsg("No se pudo inicializar el visor.");
      return;
    }

    try {
      const scanner = new Html5Qrcode(containerId, {
        verbose: false,
        formatsToSupport: FORMATS,
      });
      scannerRef.current = scanner;

      const width = container.clientWidth || 300;
      const qrSize = Math.max(220, Math.min(320, Math.floor(width * 0.8)));

      await scanner.start(
        { facingMode: { ideal: "environment" } },
        {
          fps: 10,
          qrbox: { width: qrSize, height: Math.floor(qrSize * 0.65) },
          aspectRatio: 1.4,
          disableFlip: false,
        },
        (decoded) => {
          onDetected(decoded);
          handleClose();
        },
        () => {},
      );

      // iOS requires playsInline / muted to render the video element inline.
      const video = container.querySelector("video");
      if (video) {
        video.setAttribute("playsinline", "true");
        video.setAttribute("muted", "true");
        video.muted = true;
      }
      setStatus("scanning");
    } catch (err) {
      const e = err as { name?: string; message?: string };
      setStatus("error");
      setErrorMsg(e?.message || "No se pudo iniciar la cámara.");
    }
  }, [handleClose, onDetected]);

  useEffect(() => {
    if (!open) {
      stop();
      setStatus("idle");
      setErrorMsg("");
    }
  }, [open, stop]);

  useEffect(() => () => void stop(), [stop]);

  return (
    <Dialog open={open} onOpenChange={(o) => !o && handleClose()}>
      <DialogContent className="max-w-md">
        <DialogHeader>
          <DialogTitle>Escanear código</DialogTitle>
        </DialogHeader>
        <div className="relative w-full rounded-lg overflow-hidden bg-black aspect-video">
          <div id={containerId} className="absolute inset-0" />
          {status !== "scanning" && (
            <div className="absolute inset-0 flex items-center justify-center p-4 text-center pointer-events-none">
              {status === "idle" && (
                <Button onClick={start} size="lg" className="pointer-events-auto">
                  <Camera className="size-4 mr-2" /> Iniciar cámara
                </Button>
              )}
              {status === "starting" && (
                <p className="text-sm text-muted-foreground">Iniciando cámara…</p>
              )}
            </div>
          )}
        </div>
        {status === "error" && (
          <div className="space-y-2">
            <p className="text-sm text-destructive text-center">{errorMsg}</p>
            <Button variant="outline" className="w-full" onClick={start}>
              Reintentar
            </Button>
          </div>
        )}
        {status === "scanning" && (
          <p className="text-xs text-muted-foreground text-center">
            Apuntá la cámara al código de barras o QR
          </p>
        )}
        <Button variant="outline" onClick={handleClose}>
          <X className="size-4 mr-2" /> Cerrar
        </Button>
      </DialogContent>
    </Dialog>
  );
}
