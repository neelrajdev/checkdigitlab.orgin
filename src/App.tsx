import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { flushSync } from 'react-dom';
import { useApi } from './lib/useApi';
import { prefersReducedMotion } from './lib/motion';
import { permalink, readHash, writeHash } from './lib/urlState';
import type { HealthResponse } from './api/types';
import { candidatesFor, normalise, randomValidCode, SCHEMES } from './schemes/registry';
import { warmBoard } from './sim/batch';
import { mulberry32 } from './sim/rng';
import { SectionNav, type Section } from './components/SectionNav';
import { PageTransition } from './components/PageTransition';
import { ThemeToggle } from './components/ThemeToggle';
import { useTheme } from './lib/theme';
import { HomeView } from './views/HomeView';
import { ValidateView } from './views/ValidateView';
import { TypoLabView } from './views/TypoLabView';
import { BoardView } from './views/BoardView';
import { ApiView } from './views/ApiView';

const SECTIONS: Section[] = [
  { id: 'home', label: 'Home' },
  { id: 'validate', label: 'Validate' },
  { id: 'typos', label: 'Typo lab' },
  { id: 'board', label: 'Evidence board' },
  { id: 'api', label: 'Mock API' },
];

type TabId = Section['id'];

const DEFAULT_SECTION: TabId = 'home';

/** `#typos?code=…&seed=…` is the section plus the whole run, so a link reproduces the screen. */
function sectionFromHash(): TabId {
  const { section } = readHash();
  // A bare URL is the landing page; only a known section overrides it.
  return SECTIONS.some((entry) => entry.id === section) ? (section as TabId) : DEFAULT_SECTION;
}

function numberFrom(value: string | null): number | null {
  if (value === null) return null;
  const parsed = Number(value);
  return Number.isFinite(parsed) && parsed > 0 ? parsed : null;
}

export default function App() {
  const [tab, setTab] = useState<TabId>(sectionFromHash);
  const [raw, setRaw] = useState(() => readHash().params.get('code') ?? '4006381333931');
  const [pickedId, setPickedId] = useState<string | null>(() => readHash().params.get('scheme'));
  const [seed, setSeed] = useState(() => numberFrom(readHash().params.get('seed')) ?? 42);
  const { theme, toggle } = useTheme();

  const code = normalise(raw);
  const candidates = useMemo(() => candidatesFor(code), [code]);
  const picked = pickedId ? candidates.find((candidate) => candidate.id === pickedId) : undefined;
  const scheme = picked ?? candidates[0] ?? null;
  const health = useApi<HealthResponse>('/api/health');
  const shareUrl = useMemo(() => permalink('validate', code, pickedId, seed), [code, pickedId, seed]);

  const sectionIndex = Math.max(
    0,
    SECTIONS.findIndex((section) => section.id === tab),
  );

  // Pay for the evidence board's sweep while the page is idle, not when it opens.
  useEffect(() => {
    warmBoard();
  }, []);

  // The URL is the state: section, specimen, pinned scheme and seed. The landing
  // page keeps a clean `#/` — a shared home link should not carry a specimen.
  useEffect(() => {
    writeHash(tab === 'home' ? '/' : tab, tab === 'home' ? {} : { code: raw, scheme: pickedId, seed });
  }, [tab, raw, pickedId, seed]);

  const tabRef = useRef(tab);

  // View Transitions where the browser has them: the outgoing view animates out
  // and the incoming one in, which the CSS swap alone could not do. The `vt`
  // class lives on <html> only while a transition runs, so a cold load still
  // gets the plain page-in animation.
  const swapSection = useCallback((id: TabId) => {
    tabRef.current = id;
    const commit = () => {
      flushSync(() => setTab(id));
      // A new section starts at its top, never half-way down the previous one.
      window.scrollTo(0, 0);
    };

    const doc = document as Document & {
      startViewTransition?: (callback: () => void) => { finished: Promise<void> };
    };
    if (!doc.startViewTransition || prefersReducedMotion()) {
      commit();
      return;
    }

    const root = document.documentElement;
    root.classList.add('vt');
    const transition = doc.startViewTransition(commit);
    void transition.finished
      .catch(() => undefined)
      .then(() => root.classList.remove('vt'));
  }, []);

  // One place changes section, so the ref, the hash and the scroll position
  // always agree. The nav marker slides to its new tab on its own.
  const setSection = useCallback(
    (id: TabId) => {
      if (tabRef.current !== id) {
        const from = SECTIONS.findIndex((section) => section.id === tabRef.current);
        const to = SECTIONS.findIndex((section) => section.id === id);
        // Travel direction is read by the view-transition keyframes on <html>.
        document.documentElement.style.setProperty('--page-dir', to >= from ? '1' : '-1');
        swapSection(id);
        return;
      }
      window.scrollTo(0, 0);
    },
    [swapSection],
  );

  useEffect(() => {
    // A pasted or edited link is adopted as-is, not just its section.
    const sync = () => {
      const { params } = readHash();
      setSection(sectionFromHash());
      if (params.get('code') !== null) setRaw(params.get('code') ?? '');
      if (params.get('scheme') !== null) setPickedId(params.get('scheme'));
      const nextSeed = numberFrom(params.get('seed'));
      if (nextSeed !== null) setSeed(nextSeed);
    };
    window.addEventListener('hashchange', sync);
    return () => window.removeEventListener('hashchange', sync);
  }, [setSection]);

  const goToSection = useCallback(
    (id: TabId) => {
      setSection(id);
      if (window.location.hash.slice(1) !== id) window.location.hash = id;
    },
    [setSection],
  );

  const shuffle = useCallback(() => {
    const rand = mulberry32(Math.floor(Math.random() * 1_000_000_000));
    const chosen = SCHEMES[Math.floor(rand() * SCHEMES.length)] ?? SCHEMES[0]!;
    setRaw(randomValidCode(chosen, rand));
    setPickedId(chosen.id);
  }, []);

  const load = useCallback(
    (value: string) => {
      setRaw(value);
      setPickedId(null);
      goToSection('validate');
    },
    [goToSection],
  );

  const loadSample = useCallback((value: string, schemeId: string) => {
    setRaw(value);
    setPickedId(schemeId);
  }, []);

  return (
    <div className="app">
      <div className="app__glow" aria-hidden="true" />

      <div className="page-top">
        <button type="button" className="brand brand--button" onClick={() => goToSection('home')} aria-label="Check Digit Lab — home">
          <span className="brand__mark" aria-hidden="true">
            <svg viewBox="0 0 24 24" width="20" height="20">
              <rect x="2" y="2" width="3" height="20" fill="currentColor" />
              <rect x="7" y="2" width="1.5" height="20" fill="currentColor" opacity="0.55" />
              <rect x="10.5" y="2" width="3" height="20" fill="currentColor" />
              <rect x="15.5" y="2" width="1.5" height="20" fill="currentColor" opacity="0.55" />
              <rect x="19" y="2" width="3" height="20" fill="var(--accent-fill)" />
            </svg>
          </span>
          <div className="brand__id">
            <span className="brand__title">Check Digit Lab</span>
            <span className="brand__sub">barcodes · cards · id numbers</span>
          </div>
        </button>

        <div className="page-top__right">
          <div className={`status ${health.data?.ok ? 'is-live' : health.error ? 'is-down' : ''}`}>
            <span className="status__dot" />
            <span className="status__text">
              {health.data ? 'mock api live' : health.error ? 'api offline' : 'connecting'}
            </span>
          </div>
          <ThemeToggle theme={theme} onToggle={toggle} />
        </div>
      </div>

      <SectionNav sections={SECTIONS} active={tab} theme={theme} onSelect={goToSection} />

      <main className="shell">
        <PageTransition
          active={tab}
          index={sectionIndex}
          render={(id) => {
            if (id === 'home') return <HomeView onNavigate={goToSection} />;
            if (id === 'typos') return <TypoLabView code={code} scheme={scheme} />;
            if (id === 'board')
              return (
                <BoardView
                  onLoad={load}
                  currentSchemeId={scheme?.id ?? null}
                  seed={seed}
                  onSeed={setSeed}
                />
              );
            if (id === 'api') return <ApiView code={code} onLoad={load} />;
            return (
              <ValidateView
                raw={raw}
                onRawChange={(value) => {
                  setRaw(value);
                }}
                code={code}
                scheme={scheme}
                candidates={candidates}
                onPickScheme={setPickedId}
                onShuffle={shuffle}
                onSample={loadSample}
                shareUrl={shareUrl}
              />
            );
          }}
        />
      </main>

      <footer className="footer">
        <div>
          Arithmetic implemented from GS1 mod 10 (EAN, UPC, ITF-14), ISO/IEC 7812 (Luhn), ISO 6166 (ISIN), 3GPP TS
          23.003 (IMEI), ISO 2108 (ISBN-10), Verhoeff (1969) and Damm (2004). Every rate on the evidence board and the
          detection matrix is measured in your browser, not quoted.
        </div>
        <div>
          Mock barcode and card data is fictional, sourced through randomapi.dev for demonstration. No real account data
          is stored, requested or validated here.
        </div>
      </footer>
    </div>
  );
}
