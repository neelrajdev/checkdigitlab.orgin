import { useEffect, useLayoutEffect, useRef } from 'react';
import type { Theme } from '../lib/theme';

/** Both bodies ride one circle centred below the button, like a sky dome. */
const ARC_RADIUS = 115;
const QUARTER_TURN = Math.PI / 2;
const STEPS = 30;
const SWAP_MS = 760;
const MOON_SIDE = -1;
const SUN_SIDE = 1;
const MOON_SPIN = 25;
const SUN_SPIN = 120;

function arc(side: number, angle: number) {
  return { x: side * ARC_RADIUS * Math.sin(angle), y: ARC_RADIUS * (1 - Math.cos(angle)) };
}

const easeInCubic = (t: number) => t * t * t;

function easeOutBack(t: number) {
  const overshoot = 1.4;
  return 1 + (overshoot + 1) * (t - 1) ** 3 + overshoot * (t - 1) ** 2;
}

/** Sinking over the horizon: fast at first, spinning, gone before it lands. */
function setting(side: number, spin: number): Keyframe[] {
  return Array.from({ length: STEPS + 1 }, (_, i) => {
    const t = i / STEPS;
    const travelled = easeInCubic(t);
    const { x, y } = arc(side, travelled * QUARTER_TURN);
    return {
      offset: t,
      transform: `translate(${x}%, ${y}%) rotate(${side * spin * travelled}deg)`,
      opacity: t < 0.55 ? 1 : (1 - t) / 0.45,
    };
  });
}

/** Coming up over the horizon: overshoots its resting spot, then settles. */
function rising(side: number, spin: number): Keyframe[] {
  return Array.from({ length: STEPS + 1 }, (_, i) => {
    const t = i / STEPS;
    const remaining = 1 - easeOutBack(t);
    const { x, y } = arc(side, remaining * QUARTER_TURN);
    return {
      offset: t,
      transform: `translate(${x}%, ${y}%) rotate(${side * spin * remaining}deg) scale(${1 - 0.28 * remaining})`,
      opacity: Math.min(1, t / 0.3),
    };
  });
}

const MOON_SETS = setting(MOON_SIDE, MOON_SPIN);
const SUN_SETS = setting(SUN_SIDE, SUN_SPIN);
const MOON_RISES = rising(MOON_SIDE, MOON_SPIN);
const SUN_RISES = rising(SUN_SIDE, SUN_SPIN);

const reducedMotion = () =>
  typeof window !== 'undefined' && window.matchMedia('(prefers-reduced-motion: reduce)').matches;

const MoonIcon = (
  <svg viewBox="0 0 20 20" width="16" height="16" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
    <path d="M16 12.2A6.4 6.4 0 017.8 4a6.4 6.4 0 108.2 8.2z" />
  </svg>
);

const SunIcon = (
  <svg viewBox="0 0 20 20" width="16" height="16" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" aria-hidden="true">
    <circle cx="10" cy="10" r="3.4" />
    <path d="M10 2.4v1.6M10 16v1.6M2.4 10h1.6M16 10h1.6M4.6 4.6l1.1 1.1M14.3 14.3l1.1 1.1M15.4 4.6l-1.1 1.1M5.7 14.3l-1.1 1.1" />
  </svg>
);

export function ThemeToggle({ theme, onToggle }: { theme: Theme; onToggle: () => void }) {
  const next = theme === 'dark' ? 'light' : 'dark';
  const moon = useRef<HTMLSpanElement>(null);
  const sun = useRef<HTMLSpanElement>(null);
  const flight = useRef<Animation[]>([]);
  const shown = useRef<Theme>(theme);

  useLayoutEffect(() => {
    const previous = shown.current;
    shown.current = theme;
    if (previous === theme) return;

    const moonEl = moon.current;
    const sunEl = sun.current;
    if (!moonEl || !sunEl || typeof moonEl.animate !== 'function' || reducedMotion()) return;

    // Toggling again mid-flight asks for the theme we came from, which is the
    // running swap played backwards from wherever it is now.
    if (flight.current.length > 0) {
      for (const animation of flight.current) animation.reverse();
      return;
    }

    const toLight = theme === 'light';
    const settingBody = (toLight ? moonEl : sunEl).animate(toLight ? MOON_SETS : SUN_SETS, {
      duration: SWAP_MS * 0.65,
      fill: 'both',
    });
    const risingBody = (toLight ? sunEl : moonEl).animate(toLight ? SUN_RISES : MOON_RISES, {
      duration: SWAP_MS * 0.64,
      delay: SWAP_MS * 0.36,
      fill: 'both',
    });

    const pair = [settingBody, risingBody];
    flight.current = pair;
    Promise.all(pair.map((animation) => animation.finished)).then(
      () => {
        if (flight.current !== pair) return;
        flight.current = [];
        for (const animation of pair) animation.cancel();
      },
      (error: unknown) => {
        if (!(error instanceof DOMException && error.name === 'AbortError')) console.error(error);
      },
    );
  }, [theme]);

  useEffect(() => {
    const running = flight;
    return () => {
      for (const animation of running.current) animation.cancel();
    };
  }, []);

  return (
    <button
      type="button"
      className="theme"
      onClick={onToggle}
      aria-label={`Switch to ${next} theme`}
      title={`Switch to ${next} theme`}
    >
      <span ref={moon} className="theme__body theme__body--moon" aria-hidden="true">
        {MoonIcon}
      </span>
      <span ref={sun} className="theme__body theme__body--sun" aria-hidden="true">
        {SunIcon}
      </span>
    </button>
  );
}
