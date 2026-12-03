import { useEffect, useRef, type CSSProperties } from 'react';

let query: MediaQueryList | null = null;

/** One shared check, so every primitive agrees on whether motion is allowed. */
export function prefersReducedMotion(): boolean {
  if (typeof window === 'undefined') return true;
  query ??= window.matchMedia('(prefers-reduced-motion: reduce)');
  return query.matches;
}

/** Inline custom properties (`--i`, particle vectors) need the cast. */
export const cssVars = (vars: Record<string, string | number>) => vars as unknown as CSSProperties;

const easeOutCubic = (progress: number) => 1 - (1 - progress) ** 3;

/**
 * Counts to `value` once, writing straight to the DOM node — no React render per
 * frame, so a dozen counters cost a dozen text writes and nothing else.
 */
export function CountUp({
  value,
  decimals = 0,
  suffix = '',
  duration = 460,
}: {
  value: number;
  decimals?: number;
  suffix?: string;
  duration?: number;
}) {
  const ref = useRef<HTMLSpanElement>(null);
  const format = (n: number) => `${n.toFixed(decimals)}${suffix}`;

  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    if (prefersReducedMotion() || duration <= 0) {
      el.textContent = format(value);
      return;
    }

    const start = performance.now();
    let frame = 0;
    const step = (now: number) => {
      const progress = Math.min(1, (now - start) / duration);
      el.textContent = format(value * easeOutCubic(progress));
      if (progress < 1) frame = requestAnimationFrame(step);
    };
    frame = requestAnimationFrame(step);
    return () => cancelAnimationFrame(frame);
  }, [value, decimals, suffix, duration]);

  return <span ref={ref} className="countup">{format(0)}</span>;
}

const SPARKS = 14;

/** A short burst of particles; re-render it with a new `token` to fire again. */
export function Burst({ token, count = SPARKS }: { token: number; count?: number }) {
  if (prefersReducedMotion()) return null;

  const drift = (token % 5) * 0.11;
  return (
    <span className="burst" key={token} aria-hidden="true">
      {Array.from({ length: count }, (_, index) => {
        const angle = (index / count) * Math.PI * 2 + drift;
        const distance = 34 + (index % 4) * 11;
        return (
          <span
            className="burst__dot"
            key={index}
            style={cssVars({
              '--tx': `${(Math.cos(angle) * distance).toFixed(1)}px`,
              '--ty': `${(Math.sin(angle) * distance).toFixed(1)}px`,
              '--rot': `${(index % 2 === 0 ? 1 : -1) * (55 + (index % 3) * 25)}deg`,
              '--delay': `${(index % 6) * 14}ms`,
            })}
          />
        );
      })}
    </span>
  );
}
