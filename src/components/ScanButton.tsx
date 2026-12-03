import { useEffect, useRef, useState } from 'react';
import { barcodeDetector, startScanner, type ScanStatus } from '../lib/scanner';

/**
 * Thin shell around `startScanner`: it owns the dialog and the `<video>`, and the
 * state machine in `src/lib/scanner.ts` owns every camera outcome. Browsers
 * without `BarcodeDetector` (Safari) never render the button.
 */
export function ScanButton({ onDetected }: { onDetected: (code: string) => void }) {
  const supported = barcodeDetector() !== null;
  const [open, setOpen] = useState(false);
  const [status, setStatus] = useState<ScanStatus>({ state: 'starting' });
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const latest = useRef(onDetected);

  useEffect(() => {
    latest.current = onDetected;
  }, [onDetected]);

  useEffect(() => {
    if (!open) return;
    const video = videoRef.current;
    if (!video) return;

    const media = typeof navigator !== 'undefined' ? navigator.mediaDevices : undefined;
    const scanner = startScanner(
      {
        video,
        getDetector: barcodeDetector,
        getUserMedia: media ? (constraints) => media.getUserMedia(constraints) : null,
        requestFrame: (callback) => requestAnimationFrame(callback),
        cancelFrame: (handle) => cancelAnimationFrame(handle),
      },
      {
        onStatus: setStatus,
        onCode: (code) => {
          latest.current(code);
          setOpen(false);
        },
      },
    );

    const onKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape') setOpen(false);
    };
    window.addEventListener('keydown', onKey);

    return () => {
      window.removeEventListener('keydown', onKey);
      scanner.stop();
    };
  }, [open]);

  if (!supported) return null;

  const message =
    status.state === 'error'
      ? status.message
      : status.state === 'scanning'
        ? 'Hold a barcode or card number inside the frame.'
        : 'Starting the camera…';

  return (
    <>
      <button
        type="button"
        className="btn btn--tiny"
        onClick={() => {
          setStatus({ state: 'starting' });
          setOpen(true);
        }}
      >
        Scan
      </button>

      {open && (
        <div className="scan" role="dialog" aria-modal="true" aria-label="Scan a barcode">
          <div className="scan__frame">
            <video ref={videoRef} muted playsInline className="scan__video" />
            {status.state !== 'error' && <span className="scan__bar" aria-hidden="true" />}
            <p className="scan__hint" role="status" aria-live="polite">
              {message}
            </p>
            <button type="button" className="btn btn--tiny" onClick={() => setOpen(false)}>
              {status.state === 'error' ? 'Close' : 'Cancel'}
            </button>
          </div>
        </div>
      )}
    </>
  );
}
