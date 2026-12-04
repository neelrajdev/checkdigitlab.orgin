import { useEffect, useRef, useState } from 'react';
import { barcodeDetector, startScanner, type ScanStatus } from '../lib/scanner';

/**
 * Thin shell around `startScanner`: it owns the dialog and the `<video>`, and the
 * state machine in `src/lib/scanner.ts` owns every camera outcome. Browsers
 * without `BarcodeDetector` (Safari) never render the button.
 *
 * The overlay is a native `<dialog>` opened with `showModal()`, so the top layer,
 * the inert page behind it, the focus trap and Escape-to-close are the platform's
 * job rather than ours.
 */
export function ScanButton({ onDetected }: { onDetected: (code: string) => void }) {
  const supported = barcodeDetector() !== null;
  const [open, setOpen] = useState(false);
  const [status, setStatus] = useState<ScanStatus>({ state: 'starting' });
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const dialogRef = useRef<HTMLDialogElement | null>(null);
  const latest = useRef(onDetected);

  useEffect(() => {
    latest.current = onDetected;
  }, [onDetected]);

  useEffect(() => {
    if (!open) return;
    const dialog = dialogRef.current;
    const video = videoRef.current;
    if (!dialog || !video) return;

    if (!dialog.open) dialog.showModal();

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

    return () => {
      scanner.stop();
      // Escape and the cancel button both land here; closing twice is harmless.
      if (dialog.open) dialog.close();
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
        <dialog ref={dialogRef} className="scan" aria-label="Scan a barcode" onClose={() => setOpen(false)}>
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
        </dialog>
      )}
    </>
  );
}
