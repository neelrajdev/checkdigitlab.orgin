import { useCallback, useEffect, useRef, useState } from 'react';
import { BarcodeSvg } from '../components/BarcodeSvg';
import { CountUp, cssVars, prefersReducedMotion } from '../lib/motion';
import type { SectionId } from '../components/SectionNav';

const CODE = '4006381333931';
const CHECK = CODE.slice(-1);

/** Softness of the wave's edge, in px. */
const FEATHER = 90;

/** Deterministic segments running down the grid lines; positions are shares of the hero width. */
const PULSES = [
  { left: '9%', dur: 10, delay: 0.4 },
  { left: '23%', dur: 8.5, delay: 2.2 },
  { left: '37%', dur: 11, delay: 1.1 },
  { left: '51%', dur: 9.5, delay: 3.4 },
  { left: '65%', dur: 12, delay: 0.2 },
  { left: '79%', dur: 8.8, delay: 2.8 },
  { left: '92%', dur: 10.5, delay: 1.6 },
];

const STANDARDS = [
  'GS1 mod 10',
  'ISO/IEC 7812',
  'ISO 6166',
  '3GPP TS 23.003',
  'ISO 2108',
  'Verhoeff 1969',
  'Damm 2004',
];

const rise = (ms: number) => cssVars({ '--d': `${ms}ms` });

/**
 * The landing hero. Everything is monochrome until the switch in the headline is thrown, then a lime wave
 * sweeps out from the switch and restores colour to the page as it reaches each instrument. The wave is a
 * masked backdrop-filter written frame by frame, so no dependency and no React render per frame.
 */
export function HomeView({ onNavigate }: { onNavigate: (id: SectionId) => void }) {
  const [verified, setVerified] = useState(false);
  const [interacted, setInteracted] = useState(false);

  const homeRef = useRef<HTMLDivElement>(null);
  const toggleRef = useRef<HTMLButtonElement>(null);
  const waveRef = useRef<HTMLDivElement>(null);

  const origin = useRef({ x: 0, y: 0 });
  const maxR = useRef(1);
  const progress = useRef(0);
  const frame = useRef(0);
  const targets = useRef<{ el: HTMLElement; distance: number }[]>([]);

  const paint = useCallback((value: number) => {
    const wave = waveRef.current;
    if (!wave) return;

    const radius = value * maxR.current;
    wave.style.setProperty('--hx', `${origin.current.x}px`);
    wave.style.setProperty('--hy', `${origin.current.y}px`);
    wave.style.setProperty('--r0', `${Math.max(0, radius - FEATHER)}px`);
    wave.style.setProperty('--r1', `${radius}px`);
    wave.style.setProperty('--band', Math.sin(Math.min(1, value) * Math.PI).toFixed(3));
    wave.dataset.state = value >= 1 ? 'clear' : value <= 0 ? 'mono' : 'moving';

    // Each instrument gets its colour back the moment the wave front passes its centre.
    for (const target of targets.current) {
      target.el.dataset.reached = String(radius >= target.distance);
    }
  }, []);

  const measure = useCallback(() => {
    const home = homeRef.current;
    const toggle = toggleRef.current;
    if (!home || !toggle) return;

    const box = home.getBoundingClientRect();
    const knob = toggle.getBoundingClientRect();
    const x = knob.left + knob.width / 2 - box.left;
    const y = knob.top + knob.height / 2 - box.top;

    origin.current = { x, y };
    maxR.current =
      Math.max(
        Math.hypot(x, y),
        Math.hypot(box.width - x, y),
        Math.hypot(x, box.height - y),
        Math.hypot(box.width - x, box.height - y),
      ) + FEATHER;

    targets.current = [...home.querySelectorAll<HTMLElement>('[data-target]')].map((el) => {
      const rect = el.getBoundingClientRect();
      return {
        el,
        distance: Math.hypot(rect.left + rect.width / 2 - box.left - x, rect.top + rect.height / 2 - box.top - y),
      };
    });
  }, []);

  const settle = useCallback(
    (on: boolean) => {
      setVerified(on);
      setInteracted(true);
      cancelAnimationFrame(frame.current);
      measure();

      if (prefersReducedMotion()) {
        progress.current = on ? 1 : 0;
        paint(progress.current);
        return;
      }

      const from = progress.current;
      const to = on ? 1 : 0;
      const started = performance.now();
      // A reversal mid-wave only travels the distance left, so it never jumps or waits.
      const duration = (on ? 780 : 520) * Math.max(0.35, Math.abs(to - from));

      const step = (now: number) => {
        const t = Math.min(1, (now - started) / duration);
        progress.current = from + (to - from) * (1 - (1 - t) ** 3);
        paint(progress.current);
        if (t < 1) frame.current = requestAnimationFrame(step);
      };

      frame.current = requestAnimationFrame(step);
    },
    [measure, paint],
  );

  // Measure once, then whenever the hero resizes or the fonts land and the headline's width changes.
  useEffect(() => {
    measure();
    paint(0);

    const home = homeRef.current;
    if (!home) return;

    const observer = new ResizeObserver(() => {
      measure();
      paint(progress.current);
    });
    observer.observe(home);
    void document.fonts?.ready.then(() => {
      measure();
      paint(progress.current);
    });

    return () => {
      observer.disconnect();
      cancelAnimationFrame(frame.current);
    };
  }, [measure, paint]);

  // Left alone, it switches itself on once — the wave is the point, so it should be seen at least once.
  useEffect(() => {
    if (interacted || prefersReducedMotion()) return;

    const timer = window.setTimeout(() => settle(true), 3200);
    return () => window.clearTimeout(timer);
  }, [interacted, settle]);

  // V anywhere switches it, unless the visitor is typing.
  useEffect(() => {
    const handleKey = (event: KeyboardEvent) => {
      if (event.key.toLowerCase() !== 'v' || event.repeat || event.metaKey || event.ctrlKey || event.altKey) return;

      const target = event.target as HTMLElement | null;
      if (target?.closest('input, textarea, select, [contenteditable="true"]')) return;

      settle(!verified);
    };

    window.addEventListener('keydown', handleKey);
    return () => window.removeEventListener('keydown', handleKey);
  }, [settle, verified]);

  return (
    <div className="home" ref={homeRef}>
      <div className="home__grid" aria-hidden="true" />
      <div className="home__pulses" aria-hidden="true">
        {PULSES.map((pulse) => (
          <span
            key={pulse.left}
            className="home__pulse"
            style={cssVars({
              left: pulse.left,
              '--dur': `${pulse.dur}s`,
              '--delay': `${pulse.delay}s`,
            })}
          />
        ))}
      </div>

      <div className="home__stage">
        <div className="home__copy">
          <p className="home__eyebrow home__in" style={rise(60)}>
            <svg viewBox="0 0 16 16" width="14" height="14" aria-hidden="true">
              <circle cx="8" cy="8" r="6.4" fill="none" stroke="currentColor" strokeWidth="1.2" />
              <path
                d="M5 8.2l2.1 2.1L11 5.6"
                fill="none"
                stroke="currentColor"
                strokeWidth="1.6"
                strokeLinecap="round"
                strokeLinejoin="round"
              />
            </svg>
            barcodes · cards · id numbers
          </p>

          <h1 className="home__title home__in" style={rise(130)}>
            <span>Every check</span>
            <span>digit,</span>
            <span className="home__last">
              <span className="home__sr">verified.</span>
              <span className="home__switchwrap">
                <button
                  ref={toggleRef}
                  type="button"
                  role="switch"
                  aria-checked={verified}
                  aria-label="Verify the headline"
                  aria-keyshortcuts="V"
                  className="home__switch"
                  onClick={() => settle(!verified)}
                >
                  <span className="home__switch-track" />
                  <span className="home__switch-knob">
                    <svg viewBox="0 0 16 16" aria-hidden="true">
                      <path
                        d="M4 8.4l2.4 2.4L12 5.4"
                        fill="none"
                        stroke="currentColor"
                        strokeWidth="2.4"
                        strokeLinecap="round"
                        strokeLinejoin="round"
                      />
                    </svg>
                  </span>
                </button>
              </span>
              <span aria-hidden="true">erified.</span>
            </span>
          </h1>

          <p className="home__hint" data-gone={interacted} aria-hidden={interacted}>
            click the switch to verify <kbd>V</kbd>
          </p>

          <p className="home__lede home__in" style={rise(210)}>
            Paste a barcode, a card number or an ID. The lab names the scheme that fits, recomputes the one digit the
            rest of the number has to justify, and measures exactly which typing mistakes that digit catches — in your
            browser, in this tab.
          </p>

          <div className="home__actions home__in" style={rise(280)}>
            <button type="button" className="btn btn--primary" onClick={() => onNavigate('validate')}>
              Open the lab
            </button>
            <button type="button" className="btn" onClick={() => onNavigate('board')}>
              See the evidence
            </button>
          </div>

          <p className="home__note home__in" style={rise(340)}>
            12 engines · no account · nothing leaves this tab
          </p>
        </div>

        <div className="home__floats home__in" style={rise(420)}>
          <button
            type="button"
            className="home__card home__card--spec"
            onClick={() => onNavigate('validate')}
            aria-label="Open the lab with an EAN-13 specimen"
          >
            <span className="home__card-head">
              <span className="home__card-kicker">live specimen</span>
              <span className="home__card-chip">EAN-13 · mod 10</span>
            </span>
            <BarcodeSvg code={CODE} height={92} stagger />
            <span className="home__card-row">
              <span>computed check digit</span>
              <span className="home__card-check">{CHECK}</span>
            </span>
          </button>

          <div className="home__card home__card--stats" data-target="true" data-reached="false">
            <span className="home__card-icon" aria-hidden="true">
              <svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round">
                <path d="M5 19V11M12 19V5M19 19v-6" />
              </svg>
            </span>
            <span>
              <span className="home__card-label">
                Engines
                <span className="home__card-state">
                  <span data-when="off">idle</span>
                  <span data-when="on">verified</span>
                </span>
              </span>
              <span className="home__card-value">
                <CountUp value={12} />
              </span>
              <span className="home__card-note">GS1 mod 10 → Damm · 8–19 digits</span>
            </span>
          </div>

          <div className="home__seal" data-target="true" data-reached="false" aria-hidden="true">
            <span className="home__seal-off">
              <svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round">
                <path d="M6 4v16M9 4v16M13 4v16M16 4v10M19 4v16" />
              </svg>
              not yet verified
            </span>
            <span className="home__seal-on">
              <svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
                <path d="M4 12.5l5 5L20 6.5" />
              </svg>
              check digit verified
            </span>
          </div>
        </div>

        <div className="home__trust">
          <span className="home__trust-label">implemented from</span>
          <ul className="home__trust-list">
            {STANDARDS.map((standard) => (
              <li key={standard}>{standard}</li>
            ))}
          </ul>
        </div>
      </div>

      <div ref={waveRef} className="home__wave" data-state="mono" aria-hidden="true">
        <div className="home__mono" />
        <div className="home__band" />
      </div>
    </div>
  );
}
