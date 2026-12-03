import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useApi } from './lib/useApi';
import type { HealthResponse } from './api/types';
import { candidatesFor, normalise, randomValidCode, SCHEMES } from './schemes/registry';
import { warmBoard } from './sim/batch';
import { mulberry32 } from './sim/rng';
import { SectionNav, type Section } from './components/SectionNav';
import { PageTransition } from './components/PageTransition';
import { ThemeToggle } from './components/ThemeToggle';
import { useTheme } from './lib/theme';
import { ValidateView } from './views/ValidateView';
import { TypoLabView } from './views/TypoLabView';
import { BoardView } from './views/BoardView';
import { ApiView } from './views/ApiView';

const SECTIONS: Section[] = [
  { id: 'validate', label: 'Validate' },
  { id: 'typos', label: 'Typo lab' },
  { id: 'board', label: 'Evidence board' },
  { id: 'api', label: 'Mock API' },
];

type TabId = Section['id'];

const DEFAULT_SECTION: TabId = 'validate';

/** `#typos` in the URL is the section, so a reload or a shared link lands in the same view. */
function sectionFromHash(): TabId {
  const id = window.location.hash.replace(/^#\/?/, '');
  return SECTIONS.some((section) => section.id === id) ? (id as TabId) : DEFAULT_SECTION;
}

export default function App() {
  const [tab, setTab] = useState<TabId>(sectionFromHash);
  const [raw, setRaw] = useState('4006381333931');
  const [pickedId, setPickedId] = useState<string | null>(null);
  const { theme, toggle } = useTheme();

  const code = normalise(raw);
  const candidates = useMemo(() => candidatesFor(code), [code]);
  const picked = pickedId ? candidates.find((candidate) => candidate.id === pickedId) : undefined;
  const scheme = picked ?? candidates[0] ?? null;
  const health = useApi<HealthResponse>('/api/health');

  const sectionIndex = Math.max(
    0,
    SECTIONS.findIndex((section) => section.id === tab),
  );

  // Pay for the evidence board's sweep while the page is idle, not when it opens.
  useEffect(() => {
    warmBoard();
  }, []);

  const tabRef = useRef(tab);

  // One place changes section, so the ref, the hash and the scroll position
  // always agree. The nav marker slides to its new tab on its own.
  const setSection = useCallback((id: TabId) => {
    if (tabRef.current !== id) {
      tabRef.current = id;
      setTab(id);
    }
    // A new section starts at its top, never half-way down the previous one.
    window.scrollTo(0, 0);
  }, []);

  useEffect(() => {
    const sync = () => setSection(sectionFromHash());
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
        <div className="brand">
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
        </div>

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
            if (id === 'typos') return <TypoLabView code={code} scheme={scheme} />;
            if (id === 'board') return <BoardView onLoad={load} currentSchemeId={scheme?.id ?? null} />;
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
              />
            );
          }}
        />
      </main>

      <footer className="footer">
        <div>
          Arithmetic implemented from GS1 mod 10, ISO/IEC 7812 (Luhn), ISO 2108 (ISBN-10), Verhoeff (1969) and Damm
          (2004). Every rate on the evidence board is measured in your browser, not quoted.
        </div>
        <div>
          Mock barcode and card data is fictional, sourced through randomapi.dev for demonstration. No real account data
          is stored, requested or validated here.
        </div>
      </footer>
    </div>
  );
}
