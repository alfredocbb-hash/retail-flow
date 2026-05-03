import { useEffect, useRef } from "react";
import { Html5Qrcode } from "html5-qrcode";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { X } from "lucide-react";

interface CameraScannerProps {
  open: boolean;
  onClose: () => void;
  onDetected: (code: string) => void;
}

export function CameraScanner({ open, onClose, onDetected }: CameraScannerProps) {
  const scannerRef = useRef<Html5Qrcode | null>(null);
  const containerId = "camera-scanner-region";

  useEffect(() => {
    if (!open) return;
    let cancelled = false;

    const start = async () => {
      try {
        const scanner = new Html5Qrcode(containerId, { verbose: false });
        scannerRef.current = scanner;
        await scanner.start(
          { facingMode: "environment" },
          { fps: 10, qrbox: { width: 260, height: 160 } },
          (decoded) => {
            if (cancelled) return;
            onDetected(decoded);
          },
          () => {},
        );
      } catch (err) {
        console.error("Camera scanner error:", err);
      }
    };

    start();

    return () => {
      cancelled = true;
      const s = scannerRef.current;
      if (s) {
        s.stop()
          .catch(() => {})
          .finally(() => {
            s.clear();
            scannerRef.current = null;
          });
      }
    };
  }, [open, onDetected]);

  return (
    <Dialog open={open} onOpenChange={(o) => !o && onClose()}>
      <DialogContent className="max-w-md">
        <DialogHeader>
          <DialogTitle>Escanear código</DialogTitle>
        </DialogHeader>
        <div id={containerId} className="w-full rounded-lg overflow-hidden bg-black aspect-video" />
        <p className="text-xs text-muted-foreground text-center">
          Apuntá la cámara al código de barras o QR
        </p>
        <Button variant="outline" onClick={onClose}>
          <X className="size-4 mr-2" /> Cerrar
        </Button>
      </DialogContent>
    </Dialog>
  );
}
