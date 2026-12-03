/**
 * Exercises the camera scan state machine without a camera: refused permission,
 * no camera, a detector that will not start, one that stops answering, and the
 * dialog closing mid-frame. Run with `npm run verify:scanner`; exits non-zero if
 * any path stops behaving.
 */
import {
  MAX_FAILURES,
  cameraReason,
  startScanner,
  type BarcodeDetectorCtor,
  type ScanDeps,
  type ScanStatus,
  type ScanVideo,
} from '../src/lib/scanner';

let checks = 0;
let failures = 0;

function ok(condition: boolean, label: string, detail?: unknown) {
  checks += 1;
  if (condition) {
    console.log(`  ok   ${label}`);
    return;
  }
  failures += 1;
  console.log(`  FAIL ${label}${detail === undefined ? '' : ` — ${String(detail)}`}`);
}

const flush = () => new Promise<void>((resolve) => setImmediate(resolve));

interface Deferred<T> {
  promise: Promise<T>;
  resolve: (value: T) => void;
  reject: (cause: unknown) => void;
}

function deferred<T>(): Deferred<T> {
  let resolve!: (value: T) => void;
  let reject!: (cause: unknown) => void;
  const promise = new Promise<T>((res, rej) => {
    resolve = res;
    reject = rej;
  });
  return { promise, resolve, reject };
}

const errorMessage = (statuses: ScanStatus[]) =>
  statuses.filter((status) => status.state === 'error').map((status) => status.message).join(' | ');

interface Harness {
  video: ScanVideo & { readyState: number };
  statuses: ScanStatus[];
  codes: string[];
  stops: number;
  /** Runs queued frames; each frame is flushed so awaited work settles. */
  run: (count: number) => Promise<void>;
  pending: () => number;
  stop: () => void;
}

function harness(options: {
  detector?: BarcodeDetectorCtor | null;
  getUserMedia?: ((constraints: MediaStreamConstraints) => Promise<MediaStream>) | null;
  readyState?: number;
}): Harness {
  const state = { stops: 0 };
  const frames: { callback: () => void }[] = [];
  const statuses: ScanStatus[] = [];
  const codes: string[] = [];

  const video = {
    srcObject: null as unknown,
    readyState: options.readyState ?? 4,
    play: () => Promise.resolve(),
  };

  const stream = () =>
    ({
      getTracks: () => [
        {
          stop: () => {
            state.stops += 1;
          },
        },
      ],
    }) as unknown as MediaStream;

  const deps: ScanDeps = {
    video,
    getDetector: () => options.detector ?? null,
    getUserMedia: options.getUserMedia === undefined ? () => Promise.resolve(stream()) : options.getUserMedia,
    requestFrame: (callback) => {
      const handle = { callback };
      frames.push(handle);
      return handle as unknown as number;
    },
    cancelFrame: (handle) => {
      const index = frames.indexOf(handle as unknown as { callback: () => void });
      if (index >= 0) frames.splice(index, 1);
    },
  };

  const scanner = startScanner(deps, {
    onStatus: (status) => statuses.push(status),
    onCode: (code) => codes.push(code),
  });

  return {
    video,
    statuses,
    codes,
    get stops() {
      return state.stops;
    },
    run: async (count) => {
      for (let i = 0; i < count; i += 1) {
        const next = frames.shift();
        if (!next) break;
        next.callback();
        await flush();
      }
    },
    pending: () => frames.length,
    stop: () => scanner.stop(),
  };
}

/** A detector whose `detect` never resolves, so teardown can be tested mid-frame. */
function pendingDetector() {
  const pending = deferred<{ rawValue: string }[]>();
  const ctor = class {
    detect() {
      return pending.promise;
    }
  } as unknown as BarcodeDetectorCtor;
  return { ctor, pending };
}

function rejectingDetector() {
  const counts = { detect: 0 };
  const ctor = class {
    detect() {
      counts.detect += 1;
      return Promise.reject(new Error('frame failed'));
    }
  } as unknown as BarcodeDetectorCtor;
  return { ctor, counts };
}

function acceptingDetector(rawValue: string) {
  const counts = { detect: 0 };
  const ctor = class {
    detect() {
      counts.detect += 1;
      return Promise.resolve([{ rawValue }]);
    }
  } as unknown as BarcodeDetectorCtor;
  return { ctor, counts };
}

const idleDetector = class {
  detect() {
    return Promise.resolve([]);
  }
} as unknown as BarcodeDetectorCtor;

async function main() {
  console.log('scanner failure paths');

  // 1. no BarcodeDetector at all
  {
    const h = harness({ detector: null });
    await flush();
    ok(/cannot decode barcodes/i.test(errorMessage(h.statuses)), 'no detector API explains itself', errorMessage(h.statuses));
    ok(h.pending() === 0 && h.stops === 0, 'no detector API starts no frames and opens no camera');
  }

  // 2. no camera API (insecure context)
  {
    const h = harness({ detector: idleDetector, getUserMedia: null });
    await flush();
    ok(/no camera API/i.test(errorMessage(h.statuses)), 'missing camera API explains itself', errorMessage(h.statuses));
  }

  // 3. permission refused
  {
    const h = harness({
      detector: idleDetector,
      getUserMedia: () => Promise.reject(new DOMException('denied', 'NotAllowedError')),
    });
    await flush();
    ok(/permission was refused/i.test(errorMessage(h.statuses)), 'refused permission explains itself', errorMessage(h.statuses));
    ok(h.pending() === 0, 'refused permission schedules no frames');
  }

  // 4. no camera device
  {
    const h = harness({
      detector: idleDetector,
      getUserMedia: () => Promise.reject(new DOMException('none', 'NotFoundError')),
    });
    await flush();
    ok(/No camera was found/i.test(errorMessage(h.statuses)), 'a missing device explains itself', errorMessage(h.statuses));
  }

  // 5. camera busy
  {
    const h = harness({
      detector: idleDetector,
      getUserMedia: () => Promise.reject(new DOMException('busy', 'NotReadableError')),
    });
    await flush();
    ok(/already in use/i.test(errorMessage(h.statuses)), 'a busy camera explains itself', errorMessage(h.statuses));
    ok(cameraReason(new Error('unexpected')) === 'The camera could not be opened.', 'unknown camera errors fall back to a neutral sentence');
  }

  // 6. detector constructor refuses the formats
  {
    const throwing = class {
      constructor() {
        throw new Error('formats unsupported');
      }
    } as unknown as BarcodeDetectorCtor;
    const h = harness({ detector: throwing });
    await flush();
    ok(/cannot decode the barcode formats/i.test(errorMessage(h.statuses)), 'a throwing constructor explains itself', errorMessage(h.statuses));
    ok(h.stops === 1, 'a throwing constructor stops the camera', `stop() calls: ${h.stops}`);
    ok(h.pending() === 0, 'a throwing constructor queues no frames');
  }

  // 7. detector that never answers
  {
    const { ctor, counts } = rejectingDetector();
    const h = harness({ detector: ctor });
    await flush();
    await h.run(MAX_FAILURES + 5);
    ok(/stopped responding/i.test(errorMessage(h.statuses)), 'a dead detector gives up with a sentence', errorMessage(h.statuses));
    ok(counts.detect >= MAX_FAILURES && counts.detect <= MAX_FAILURES + 5, 'it gives up after the failure budget', `${counts.detect} detect calls`);
    ok(h.stops === 1, 'a dead detector stops the camera', `stop() calls: ${h.stops}`);
    ok(h.pending() === 0, 'a dead detector stops scheduling frames', `${h.pending()} frame(s) queued`);
  }

  // 8. closing mid-scan: a late frame must not emit
  {
    const { ctor, pending } = pendingDetector();
    const h = harness({ detector: ctor });
    await flush();
    await h.run(1); // one tick is now awaiting detect()
    ok(h.pending() === 0, 'a pending detection schedules nothing behind it');
    h.stop();
    pending.resolve([{ rawValue: '4006381333931' }]);
    await flush();
    await flush();
    ok(h.codes.length === 0, 'a frame that lands after closing is ignored', h.codes.join(','));
    ok(h.stops === 1, 'closing mid-scan stops the camera', `stop() calls: ${h.stops}`);
    ok(h.pending() === 0, 'closing mid-scan queues no further frames');
  }

  // 9. success path
  {
    const { ctor } = acceptingDetector('4006381333931');
    const h = harness({ detector: ctor });
    await flush();
    await h.run(1);
    ok(h.codes.length === 1 && h.codes[0] === '4006381333931', 'a barcode is emitted once', h.codes.join(','));
    ok(h.stops === 1, 'a successful read stops the camera', `stop() calls: ${h.stops}`);
    ok(h.pending() === 0, 'a successful read queues no further frames');
  }

  // 10. punctuation is stripped, and only once even if more frames run
  {
    const { ctor, counts } = acceptingDetector(' 4006-3813 33931 ');
    const h = harness({ detector: ctor });
    await flush();
    await h.run(4);
    ok(h.codes[0] === '4006381333931', 'detected values are reduced to digits and letters', h.codes[0]);
    ok(h.codes.length === 1, 'a read is emitted exactly once', `${h.codes.length} emissions`);
    ok(counts.detect === 1, 'no further detection runs after a read', `${counts.detect} detect calls`);
  }

  // 11. no frame before the video has metadata, but waiting is not a failure
  {
    const { ctor, counts } = acceptingDetector('4006381333931');
    const h = harness({ detector: ctor, readyState: 0 });
    await flush();
    await h.run(4);
    ok(counts.detect === 0, 'no detection before the video has a frame', `${counts.detect} detect calls`);
    ok(errorMessage(h.statuses) === '', 'waiting for metadata is not an error', errorMessage(h.statuses));
    h.video.readyState = 4;
    await h.run(1);
    ok(h.codes.length === 1, 'scanning starts once the video is ready', h.codes.join(','));
  }

  console.log(
    failures === 0
      ? `\n${checks} checks passed across the scanner state machine`
      : `\n${failures} of ${checks} scanner checks failed`,
  );
  process.exitCode = failures === 0 ? 0 : 1;
}

void main();
