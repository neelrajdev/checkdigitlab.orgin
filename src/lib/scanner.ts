/**
 * The camera scan, with no React and no direct browser access: every dependency
 * (the detector, `getUserMedia`, the frame scheduler) is passed in, so the
 * failure paths can be exercised in Node instead of by hand in a browser.
 *
 * Contract: the scanner always ends in exactly one of three ways — a code, an
 * error with a sentence a reader can act on, or `stop()`. Every ending releases
 * the camera tracks, cancels the pending frame and clears `srcObject`, and no
 * frame that resolves after an ending may emit anything.
 */

export const SCAN_FORMATS = ['ean_13', 'ean_8', 'upc_a', 'upc_e', 'itf', 'code_128', 'codabar'];

/** Consecutive failed detections before the scan gives up and says so. */
export const MAX_FAILURES = 12;

export interface DetectedBarcode {
  rawValue: string;
}

export interface BarcodeDetectorLike {
  detect(source: CanvasImageSource): Promise<DetectedBarcode[]>;
}

export type BarcodeDetectorCtor = new (options?: { formats?: string[] }) => BarcodeDetectorLike;

/** The slice of a `<video>` the scanner needs, so a test can pass a plain object. */
export interface ScanVideo {
  srcObject: unknown;
  readyState: number;
  play(): Promise<void>;
}

export interface ScanDeps {
  video: ScanVideo;
  /** Returns the browser's constructor, or null when the API is missing. */
  getDetector: () => BarcodeDetectorCtor | null;
  /** Null when `navigator.mediaDevices` is absent (insecure context, old browser). */
  getUserMedia: ((constraints: MediaStreamConstraints) => Promise<MediaStream>) | null;
  requestFrame: (callback: () => void) => number;
  cancelFrame: (handle: number) => void;
}

export type ScanStatus =
  | { state: 'starting' }
  | { state: 'scanning' }
  | { state: 'error'; message: string };

export interface ScanHandlers {
  onStatus(status: ScanStatus): void;
  onCode(code: string): void;
}

/** A refused camera, a missing camera and a busy camera are three different answers. */
export function cameraReason(error: unknown): string {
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

/** Renders a detected value as digits and letters only; everything else is noise. */
function cleanCode(raw: string | undefined): string {
  return (raw ?? '').replace(/[^0-9A-Za-z]/g, '');
}

export function startScanner(deps: ScanDeps, handlers: ScanHandlers): { stop: () => void } {
  const { video, getDetector, getUserMedia, requestFrame, cancelFrame } = deps;

  let stopped = false;
  let stream: MediaStream | null = null;
  let frame = 0;
  let detector: BarcodeDetectorLike | null = null;
  let failures = 0;

  const release = () => {
    if (frame) {
      cancelFrame(frame);
      frame = 0;
    }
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
    handlers.onStatus({ state: 'error', message });
  };

  const stop = () => {
    if (stopped) return;
    stopped = true;
    release();
  };

  const schedule = () => {
    frame = requestFrame(() => {
      void tick();
    });
  };

  const tick = async () => {
    if (stopped) return;

    // Before metadata arrives there is no frame to read; waiting is not a failure.
    if (!detector || video.readyState < 2) {
      schedule();
      return;
    }

    try {
      const found = await detector.detect(video as unknown as CanvasImageSource);
      // The dialog may have closed (or the view unmounted) while awaiting.
      if (stopped) return;
      const code = cleanCode(found[0]?.rawValue);
      if (code) {
        handlers.onCode(code);
        stop();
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
    schedule();
  };

  const start = async () => {
    const Ctor = getDetector();
    if (!Ctor) {
      fail('This browser cannot decode barcodes. Type the digits instead.');
      return;
    }
    if (!getUserMedia) {
      fail('This browser has no camera API here. Type the digits instead.');
      return;
    }

    handlers.onStatus({ state: 'starting' });

    try {
      stream = await getUserMedia({ video: { facingMode: 'environment' } });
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

    // Some browsers expose the constructor but reject these formats.
    try {
      detector = new Ctor({ formats: SCAN_FORMATS });
    } catch {
      fail('This browser cannot decode the barcode formats the lab needs. Type the digits instead.');
      return;
    }

    handlers.onStatus({ state: 'scanning' });
    schedule();
  };

  void start();

  return { stop };
}

/** The browser's `BarcodeDetector`, if this browser has one. */
export function barcodeDetector(): BarcodeDetectorCtor | null {
  if (typeof window === 'undefined') return null;
  const candidate = (window as Window & { BarcodeDetector?: BarcodeDetectorCtor }).BarcodeDetector;
  return typeof candidate === 'function' ? candidate : null;
}
