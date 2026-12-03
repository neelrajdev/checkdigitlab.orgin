import { useEffect, useRef, useState } from 'react';

interface DetectedBarcode {
  rawValue: string;
}

interface BarcodeDetectorLike {
  detect(source: CanvasImageSource): Promise<DetectedBarcode[]>;
}

type BarcodeDetectorCtor = new (options?: { formats?: string[] }) => BarcodeDetectorLike;

const FORMATS = ['ean_13', 'ean_8', 'upc_a', 'upc_e', 'itf', 'code_128', 'codabar'];

/** Consecutive frames the detector may fail before the scan gives up and says so. */
const MAX_FAILURES = 12;

function barcodeDetector(): BarcodeDetectorCtor | null {
  const candidate = (window as Window & { BarcodeDetector?: BarcodeDetectorCtor }).BarcodeDetector;
  return typeof candidate === 'function' ? candidate : null;
}

/** A refused camera, a missing camera and a busy camera are three different answers. */
function cameraReason(error: unknown): string {
  if (error instanceof DOMException || error instanceof Error) {
    switch (error.name) {
      case 'NotAllowedError':
      case 'SecurityError':
        return 'Camera permission was refused. Type the digits instead.';
      case 'NotFoundError':
      case 'OverconstrainedError':
        return 'No camera was found on this device.';
      case 'NotReadableError':
        return 'The camera is already in use by another app.';
      default:
        break;
    }
  }
  return 'The camera could not be opened.';
}

/**
 * Reads a real barcode through the camera using the browser's own
 * `BarcodeDetector` — no library, no upload. Every failure path ends in a
 * sentence, a stopped stream and a working "type the digits" fallback: no camera
 * API, refused permission, no device, a detector that refuses to start, one that
 * stops answering, or the dialog closing mid-frame.
 */
export function ScanButton({ onDetected }: { onDetected: (code: string) => void }) {
  const supported = barcodeDetector() !== null;
  const [open, setOpen] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [ready, setReady] = useState(false);
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const latest = useRef(onDetected);

  useEffect(() => {
    latest.current = onDetected;
  }, [onDetected]);

  useEffect(() => {
    if (!open) return;
    const Ctor = barcodeDetector();
    const video = videoRef.current;
    if (!Ctor || !video) return;

    let stopped = false;
    let stream: MediaStream | null = null;
    let frame = 0;
    let detector: BarcodeDetectorLike | null = null;
    let failures = 0;

    const release = () => {
      cancelAnimationFrame(frame);
      if (stream) {
        stream.getTracks().forEach((track) => track.stop());
        stream = null;
      }
      if (video.srcObject) video.srcObject = null;
    };

    /** Ends the scan with a sentence the reader can act on. Safe to call twice. */
    const fail = (message: string) => {
      if (stopped) return;
      stopped = true;
      release();
      setError(message);
    };

    const tick = async () => {
      if (stopped) return;
      // Before metadata arrives there is no frame to read; waiting is not a failure.
      if (!detector || video.readyState < 2) {
        frame = requestAnimationFrame(() => {
          void tick();
        });
        return;
      }

      try {
        const found = await detector.detect(video);
        // The dialog may have closed (or the component unmounted) while awaiting.
        if (stopped) return;
        const value = found[0]?.rawValue?.replace(/[^0-9A-Za-z]/g, '');
        if (value) {
          latest.current(value);
          setOpen(false);
          return;
        }
        failures = 0;
      } catch {
        if (stopped) return;
        failures += 1;
        if (failures >= MAX_FAILURES) {
          fail('The barcode detector stopped responding on this device. Type the digits instead.');
          return;
        }
      }

      if (stopped) return;
      frame = requestAnimationFrame(() => {
        void tick();
      });
    };

    const start = async () => {
      const media = navigator.mediaDevices;
      if (!media?.getUserMedia) {
        fail('This browser has no camera API here. Type the digits instead.');
        return;
      }

      try {
        stream = await media.getUserMedia({ video: { facingMode: 'environment' } });
      } catch (cause) {
        fail(cameraReason(cause));
        return;
      }

      // Closed or unmounted while the permission prompt was open.
      if (stopped) {
        release();
        return;
      }

      video.srcObject = stream;
      await video.play().catch(() => undefined);
      if (stopped) return;
      setReady(true);

      try {
        // Some browsers expose the constructor but reject these formats.
        detector = new Ctor({ formats: FORMATS });
      } catch {
        fail('This browser cannot decode the barcode formats the lab needs. Type the digits instead.');
        return;
      }

      frame = requestAnimationFrame(() => {
        void tick();
      });
    };

    void start();

    const onKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape') setOpen(false);
    };
    window.addEventListener('keydown', onKey);

    return () => {
      stopped = true;
      window.removeEventListener('keydown', onKey);
      release();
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
          setReady(false);
          setOpen(true);
        }}
      >
        Scan
      </button>

      {open && (
        <div className="scan" role="dialog" aria-modal="true" aria-label="Scan a barcode">
          <div className="scan__frame">
            <video ref={videoRef} muted playsInline className="scan__video" />
            {!error && <span className="scan__bar" aria-hidden="true" />}
            <p className="scan__hint" role="status" aria-live="polite">
              {error ?? (ready ? 'Hold a barcode or card number inside the frame.' : 'Starting the camera…')}
            </p>
            <button type="button" className="btn btn--tiny" onClick={() => setOpen(false)}>
              {error ? 'Close' : 'Cancel'}
            </button>
          </div>
        </div>
      )}
    </>
  );
}
