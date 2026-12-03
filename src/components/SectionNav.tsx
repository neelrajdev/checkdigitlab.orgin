import { useEffect, useLayoutEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import type { Theme } from '../lib/theme';

export type SectionId = 'home' | 'validate' | 'typos' | 'board' | 'api';

export interface Section {
  id: SectionId;
  label: string;
}

const ICONS: Record<SectionId, ReactNode> = {
  home: (
    <svg viewBox="0 0 20 20" width="15" height="15" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d="M3.4 9.2L10 3.6l6.6 5.6" />
      <path d="M5.2 8.2v8.2h9.6V8.2" />
      <path d="M8.4 16.4v-4.6h3.2v4.6" />
    </svg>
  ),
  validate: (
    <svg viewBox="0 0 20 20" width="15" height="15" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d="M4 10.5l4 4 8-9" />
    </svg>
  ),
  typos: (
    <svg viewBox="0 0 20 20" width="15" height="15" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d="M3.5 7h8.5M9.5 4l3 3-3 3M16.5 13H8M10.5 10l-3 3 3 3" />
    </svg>
  ),
  board: (
    <svg viewBox="0 0 20 20" width="15" height="15" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <rect x="3.2" y="3.2" width="13.6" height="13.6" rx="2.2" />
      <path d="M3.2 8h13.6M8 3.2v13.6" />
    </svg>
  ),
  api: (
    <svg viewBox="0 0 20 20" width="15" height="15" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <rect x="2.8" y="4" width="14.4" height="12" rx="2.2" />
      <path d="M6.4 8.4l2 1.6-2 1.6M10.6 12h3.2" />
    </svg>
  ),
};

/** Light theme only: each letter leaves upward and its twin arrives from below, in random order. */
function SwapWord({ label, hovering }: { label: string; hovering: boolean }) {
  const letters = label.split('');
  const delays = useMemo(() => letters.map(() => Math.random() * 0.12), [label]);

  return (
    <span className={`swap ${hovering ? 'is-hover' : ''}`} aria-hidden="true">
      <span className="swap__row">
        {letters.map((letter, index) => (
          <span
            key={`a${index}`}
            className="swap__letter"
            style={{ transitionDelay: `${delays[index]?.toFixed(3)}s` }}
          >
            {letter === ' ' ? '\u00a0' : letter}
          </span>
        ))}
      </span>
      <span className="swap__row swap__row--twin">
        {letters.map((letter, index) => (
          <span
            key={`b${index}`}
            className="swap__letter"
            style={{ transitionDelay: `${delays[index]?.toFixed(3)}s` }}
          >
            {letter === ' ' ? '\u00a0' : letter}
          </span>
        ))}
      </span>
    </span>
  );
}

export function SectionNav({
  sections,
  active,
  theme,
  onSelect,
}: {
  sections: Section[];
  active: SectionId;
  theme: Theme;
  onSelect: (id: SectionId) => void;
}) {
  const [open, setOpen] = useState(false);
  const [pinned, setPinned] = useState(false);
  const [word, setWord] = useState<string | null>(null);
  const wide = useWide();
  const nav = useRef<HTMLElement>(null);
  const reveal = useRef<HTMLDivElement>(null);
  // The active pill is its own element, measured from the active link: it slides
  // between tabs instead of blinking, and carries no text to distort mid-flight.
  const [marker, setMarker] = useState<{ x: number; width: number } | null>(null);

  useLayoutEffect(() => {
    const measure = () => {
      const container = reveal.current;
      // Collapsed (zero-width) pill: the links are shifted and hidden, so keep the
      // last good measurement instead of recording an offset from nothing.
      if (!container || container.clientWidth === 0) return;
      const activeLink = container.querySelector<HTMLElement>('.nav__link.is-active');
      if (!activeLink) return;
      const linkBox = activeLink.getBoundingClientRect();
      const containerBox = container.getBoundingClientRect();
      setMarker({ x: linkBox.left - containerBox.left, width: linkBox.width });
    };

    measure();
    const observer = new ResizeObserver(measure);
    if (reveal.current) observer.observe(reveal.current);
    window.addEventListener('resize', measure);
    void document.fonts?.ready.then(measure);
    // The dark pill grows over 520ms; re-measure once that lands, or the marker
    // keeps the sub-pixel offset it saw mid-expansion.
    const element = nav.current;
    element?.addEventListener('transitionend', measure);

    return () => {
      observer.disconnect();
      window.removeEventListener('resize', measure);
      element?.removeEventListener('transitionend', measure);
    };
  }, [active, theme, open, wide, sections.length]);

  const collapsible = theme === 'dark' && wide;
  const expanded = !collapsible || open;
  const closeTimer = useRef<number | undefined>(undefined);

  useEffect(() => {
    // Pinning belongs to the dark orb; the open state can stay as the pointer left it.
    setPinned(false);
  }, [theme]);

  useEffect(() => () => window.clearTimeout(closeTimer.current), []);

  const hoverIn = () => {
    window.clearTimeout(closeTimer.current);
    if (collapsible) setOpen(true);
  };

  const hoverOut = () => {
    if (!collapsible || pinned) return;
    closeTimer.current = window.setTimeout(() => setOpen(false), 160);
  };

  return (
    <nav
      ref={nav}
      className={`nav nav--${theme} ${expanded ? 'is-open' : ''} ${pinned ? 'is-pinned' : ''}`}
      aria-label="Lab sections"
      onMouseEnter={hoverIn}
      onMouseLeave={hoverOut}
      onFocus={() => setOpen(true)}
      onBlur={(event) => {
        if (!nav.current?.contains(event.relatedTarget as Node) && !pinned) setOpen(false);
      }}
    >
      {theme === 'dark' && (
        <button
          type="button"
          className="nav__orb"
          aria-expanded={expanded}
          aria-label={pinned ? 'Collapse the section menu' : 'Expand the section menu'}
          onClick={() => {
            setPinned((current) => !current);
            setOpen((current) => !current || !pinned);
          }}
        >
          {/* The bars run 3–20 x and 4–20 y in a 24 box; the viewBox is trimmed to their bounds so the mark sits optically centred, not low and left. */}
          <svg viewBox="2.6 3.6 19 17.2" width="18" height="18" aria-hidden="true">
            <rect x="3" y="4" width="2.6" height="16" fill="currentColor" />
            <rect x="7.2" y="4" width="1.4" height="16" fill="currentColor" opacity="0.5" />
            <rect x="10.2" y="4" width="2.6" height="16" fill="currentColor" />
            <rect x="14.4" y="4" width="1.4" height="16" fill="currentColor" opacity="0.5" />
            <rect x="17.4" y="4" width="2.6" height="16" fill="var(--accent-fill)" />
          </svg>
        </button>
      )}

      <div className="nav__reveal" ref={reveal}>
        <span
          className="nav__marker"
          aria-hidden="true"
          style={
            marker
              ? { transform: `translateX(${marker.x}px)`, width: `${marker.width}px` }
              : { opacity: 0 }
          }
        />
        <ul className="nav__list">
          {sections.map((section) => {
            const isActive = section.id === active;
            return (
              <li key={section.id}>
                <button
                  type="button"
                  className={`nav__link ${isActive ? 'is-active' : ''}`}
                  onClick={() => onSelect(section.id)}
                  aria-current={isActive ? 'page' : undefined}
                  aria-label={section.label}
                  onMouseEnter={() => setWord(section.id)}
                  onMouseLeave={() => setWord(null)}
                  onFocus={() => setWord(section.id)}
                  onBlur={() => setWord(null)}
                >
                  <span className="nav__icon">{ICONS[section.id]}</span>
                  {theme === 'light' ? (
                    <SwapWord label={section.label} hovering={word === section.id} />
                  ) : (
                    section.label
                  )}
                </button>
              </li>
            );
          })}
        </ul>
      </div>
    </nav>
  );
}

function useWide() {
  const [wide, setWide] = useState(() => typeof window !== 'undefined' && window.matchMedia('(min-width: 961px)').matches);

  useEffect(() => {
    const query = window.matchMedia('(min-width: 961px)');
    const sync = () => setWide(query.matches);
    sync();
    query.addEventListener('change', sync);
    return () => query.removeEventListener('change', sync);
  }, []);

  return wide;
}
