import { useEffect, useRef, useState } from 'react';

interface DetectedBarcode {
  rawValue: string;
}

interface BarcodeDetectorLike {
  detect(source: CanvasImageSource): Promise<DetectedBarcode[]>;
}

type BarcodeDetectorCtor = new (options?: { formats?: string[] }) => BarcodeDetectorLike;

const FORMATS = ['ean_13', 'ean_8', 'upc_a', 'upc_e', 'itf', 'code_128', 'codabar'];

function barcodeDetector(): BarcodeDetectorCtor | null {
  const candidate = (window as Window & { BarcodeDetector?: BarcodeDetectorCtor }).BarcodeDetector;
  return typeof candidate === 'function' ? candidate : null;
}

/**
 * Reads a real barcode through the camera using the browser's own
 * `BarcodeDetector` — no library, no upload. Browsers without it (Safari) simply
 * do not render the button; nothing else in the lab depends on the camera.
 */
export function ScanButton({ onDetected }: { onDetected: (code: string) => void }) {
  const supported = barcodeDetector() !== null;
  const [open, setOpen] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const latest = useRef(onDetected);

  useEffect(() => {
    latest.current = onDetected;
  }, [onDetected]);

  useEffect(() => {
    if (!open) return;
    const Ctor = barcodeDetector();
    if (!Ctor) return;

    let stream: MediaStream | null = null;
    let frame = 0;
    let stopped = false;
    let detector: BarcodeDetectorLike | null = null;

    const tick = async () => {
      if (stopped || !detector || !videoRef.current) return;
      try {
        const found = await detector.detect(videoRef.current);
        const value = found[0]?.rawValue?.replace(/[^0-9A-Za-z]/g, '');
        if (value) {
          latest.current(value);
          setOpen(false);
          return;
        }
      } catch {
        // A frame that cannot be decoded is normal; keep scanning.
      }
      frame = requestAnimationFrame(() => {
        void tick();
      });
    };

    const start = async () => {
      try {
        stream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: 'environment' } });
        if (stopped) {
          stream.getTracks().forEach((track) => track.stop());
          return;
        }
        const video = videoRef.current;
        if (!video) return;
        video.srcObject = stream;
        await video.play().catch(() => undefined);
        detector = new Ctor({ formats: FORMATS });
        frame = requestAnimationFrame(() => {
          void tick();
        });
      } catch (err) {
        setError(
          err instanceof Error && err.name === 'NotAllowedError'
            ? 'Camera permission was refused. Type the digits instead.'
            : 'No camera could be opened on this device.',
        );
      }
    };

    void start();

    return () => {
      stopped = true;
      cancelAnimationFrame(frame);
      stream?.getTracks().forEach((track) => track.stop());
    };
  }, [open]);

  if (!supported) return null;

  return (
    <>
      <button
        type="button"
        className="btn btn--tiny"
        onClick={() => {
          setError(null);
          setOpen(true);
        }}
      >
        Scan
      </button>

      {open && (
        <div className="scan" role="dialog" aria-modal="true" aria-label="Scan a barcode">
          <div className="scan__frame">
            <video ref={videoRef} muted playsInline className="scan__video" />
            <span className="scan__bar" aria-hidden="true" />
            <p className="scan__hint">{error ?? 'Hold a barcode or card number inside the frame.'}</p>
            <button type="button" className="btn btn--tiny" onClick={() => setOpen(false)}>
              {error ? 'Close' : 'Cancel'}
            </button>
          </div>
        </div>
      )}
    </>
  );
}
