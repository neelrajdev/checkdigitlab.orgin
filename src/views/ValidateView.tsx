import { useEffect, useMemo, useState } from 'react';
import { Badge, Empty, Panel } from '../components/ui';
import { Burst } from '../lib/motion';
import { Reasoning } from '../components/Reasoning';
import { SpecimenInput } from '../components/SpecimenInput';
import { SpecimenVisual } from '../components/SpecimenVisual';
import { SCHEMES } from '../schemes/registry';
import type { Scheme } from '../schemes/types';

type Mode = 'verify' | 'compute';

export function ValidateView({
  raw,
  onRawChange,
  code,
  scheme,
  candidates,
  onPickScheme,
  onShuffle,
  onSample,
  shareUrl,
}: {
  raw: string;
  onRawChange: (value: string) => void;
  code: string;
  scheme: Scheme | null;
  candidates: Scheme[];
  onPickScheme: (id: string) => void;
  onShuffle: () => void;
  onSample: (code: string, schemeId: string) => void;
  shareUrl: string;
}) {
  const [mode, setMode] = useState<Mode>('verify');
  const [computePick, setComputePick] = useState<string | null>(null);
  // One burst per acceptance — not per keystroke: typing stays still, the
  // verdict is what celebrates.
  const [burstToken, setBurstToken] = useState(0);
  const compute = mode === 'compute';
  const isDigits = /^[0-9]+$/.test(code);

  // Every engine that would accept exactly one more digit than the user typed,
  // ranked by how much the typed digits look like its format.
  const completions = useMemo(() => {
    if (!isDigits || !code) return [];
    return SCHEMES.filter((candidate) => candidate.lengths.includes(code.length + 1))
      .map((candidate) => ({ candidate, score: candidate.detectScore(code) }))
      .sort((a, b) => b.score - a.score)
      .map((entry) => entry.candidate);
  }, [code, isDigits]);

  const target = completions.find((candidate) => candidate.id === computePick) ?? completions[0] ?? null;
  const missing = target ? target.compute(code) : null;
  const completed = missing ? `${code}${missing}` : null;

  const activeScheme: Scheme | null = compute ? target : scheme;
  const activeCode = compute ? completed : code;
  const explanation = useMemo(
    () => (activeScheme && activeCode ? activeScheme.explain(activeCode) : null),
    [activeScheme, activeCode],
  );

  useEffect(() => {
    if (explanation?.valid) setBurstToken((token) => token + 1);
  }, [explanation?.valid]);

  const engines = useMemo(() => {
    if (!isDigits || !code) return [];
    const body = compute ? code : code.slice(0, -1);
    if (body.length < 2) return [];
    return SCHEMES.filter((candidate) => candidate.lengths.includes(body.length + 1)).map((candidate) => ({
      scheme: candidate,
      digit: candidate.compute(body),
      active: candidate.id === activeScheme?.id,
    }));
  }, [code, isDigits, compute, activeScheme]);

  const canComplete = isDigits && code.length > 0 && SCHEMES.some((c) => c.lengths.includes(code.length + 1));
  const bodyLength = compute ? code.length : code.length - 1;
  const countWord = (count: number) =>
    ['no', 'one', 'two', 'three', 'four', 'five', 'six', 'seven', 'eight'][count] ?? String(count);

  return (
    <div className="stack">
      <div className="grid grid--split">
        <Panel eyebrow="step 01" title={compute ? 'The digits you have' : 'The number'}>
          <SpecimenInput
            raw={raw}
            onRawChange={onRawChange}
            code={code}
            candidates={(compute ? completions : candidates).map((c) => ({ id: c.id, short: c.short, kind: c.kind }))}
            activeId={activeScheme?.id ?? null}
            mode={mode}
            onModeChange={setMode}
            onPickScheme={compute ? setComputePick : onPickScheme}
            onShuffle={onShuffle}
            onSample={onSample}
            shareUrl={shareUrl}
          />
        </Panel>

        <div className="stack stack--tight">
          {!code && (
            <Panel eyebrow="step 02" title="Nothing to check yet" className="panel--verdict">
              <Empty>
                {compute ? (
                  <>
                    Type the digits you already have. The lab appends the check digit they demand. Try{' '}
                    <button type="button" className="link" onClick={() => onRawChange('400638133393')}>
                      400638133393
                    </button>{' '}
                    for an EAN-13.
                  </>
                ) : (
                  <>
                    Type a barcode, card number or ID into the specimen field. Try{' '}
                    <button type="button" className="link" onClick={() => onRawChange('4006381333931')}>
                      4006381333931
                    </button>{' '}
                    and then break one digit.
                  </>
                )}
              </Empty>
            </Panel>
          )}

          {code && (!activeScheme || !explanation) && (
            <Panel
              eyebrow="step 02"
              title={compute ? 'No engine ends at this length' : 'No supported scheme accepts these digits'}
              className="panel--verdict"
            >
              <p className="prose">
                {compute ? (
                  <>
                    <strong>{code}</strong> is {code.length} data digits, so the finished number would be{' '}
                    {code.length + 1}. The lab can complete bodies of 7, 9, 11, 12, 13, 14 or 15–18 characters.
                  </>
                ) : (
                  <>
                    <strong>{code}</strong> is {code.length} characters of{' '}
                    {isDigits ? 'digits' : 'mixed characters'}.                     The lab knows 8, 10, 12, 13, 14, 15 and 16–19 digit numbers, plus alphanumeric ISINs
                    (ISBN-10, Verhoeff and Damm share the 10-digit space, which is itself worth noticing).
                  </>
                )}
              </p>
            </Panel>
          )}

          {compute && activeScheme && explanation && missing && completed && (
            <Panel eyebrow="step 02" title="The missing digit" className="panel--verdict">
              <div className="verdict verdict--ok">
                <span className="verdict__ring" />
                <div className="verdict__main">
                  <div className="verdict__label verdict__label--ok">APPEND {missing}</div>
                  <div className="verdict__scheme">{activeScheme.name}</div>
                </div>
                <Badge tone="accent">{completed.length}-digit number</Badge>
              </div>

              <div className="verdict__pairs">
                <div className="pair">
                  <span>digits you gave</span>
                  <strong>{code.length}</strong>
                </div>
                <div className="pair">
                  <span>check digit demanded</span>
                  <strong className="is-ok">{missing}</strong>
                </div>
                <div className="pair">
                  <span>finished number</span>
                  <strong>{completed.length} digits</strong>
                </div>
              </div>

              <p className="verdict__hint">
                <code className="mono">{completed}</code> is the number these digits justify. Every wrong last digit is
                rejected; this one is accepted.
              </p>

              <div className="verdict__actions">
                <button
                  type="button"
                  className="btn btn--primary btn--tiny"
                  onClick={() => {
                    onRawChange(completed);
                    setMode('verify');
                  }}
                >
                  Use this number
                </button>
              </div>
            </Panel>
          )}

          {!compute && activeScheme && explanation && (
            <Panel eyebrow="step 02" title="Verdict" className="panel--verdict">
              {/* keyed, so the stamp and the shake replay only when the verdict flips */}
              <div
                key={`${explanation.valid ? 'ok' : 'bad'}-${activeScheme.id}`}
                className={`verdict ${explanation.valid ? 'verdict--ok' : 'verdict--bad'}`}
              >
                <span className="verdict__ring" />
                {explanation.valid && <Burst token={burstToken} />}
                <div className="verdict__main">
                  <div className={`verdict__label verdict__label--${explanation.valid ? 'ok' : 'bad'}`}>
                    {explanation.valid ? 'ACCEPTED' : 'REJECTED'}
                  </div>
                  <div className="verdict__scheme">{activeScheme.name}</div>
                </div>
                <Badge tone={explanation.valid ? 'ok' : 'bad'}>
                  {explanation.valid ? 'check digit matches' : 'check digit mismatch'}
                </Badge>
              </div>

              <div className="verdict__pairs">
                <div className="pair">
                  <span>check digit as typed</span>
                  <strong className={explanation.valid ? 'is-ok' : 'is-bad'}>{explanation.given}</strong>
                </div>
                <div className="pair">
                  <span>the digits demand</span>
                  <strong>{explanation.computed}</strong>
                </div>
                <div className="pair">
                  <span>body length</span>
                  <strong>{explanation.body.length}</strong>
                </div>
              </div>

              {!explanation.valid && (
                <p className="verdict__hint">
                  Typing <strong>{explanation.computed}</strong> instead of <strong>{explanation.given}</strong> would
                  make this number pass — that is the whole point of the last digit, and also its whole limitation.
                </p>
              )}

              {!explanation.valid && canComplete && (
                <div className="verdict__actions">
                  <button type="button" className="link" onClick={() => setMode('compute')}>
                    Only have the first {code.length} digits? Find the one it needs →
                  </button>
                </div>
              )}
            </Panel>
          )}

          {activeScheme && explanation && (
            <Panel eyebrow="on the object" title="What it looks like" flush>
              <SpecimenVisual scheme={activeScheme} code={explanation.code} />
            </Panel>
          )}
        </div>
      </div>

      {activeScheme && explanation && (
        <div className="grid grid--split">
          <Panel eyebrow="step 03" title="The arithmetic">
            <Reasoning explanation={explanation} scheme={activeScheme} />
          </Panel>

          <div className="stack stack--tight">
            <Panel eyebrow="the rule" title={activeScheme.family}>
              <p className="prose">{activeScheme.blurb}</p>
              <div className="fact">
                <span className="eyebrow">what it cannot see</span>
                <p>{activeScheme.misses}</p>
              </div>
              <dl className="spec-list">
                <div>
                  <dt>modulus</dt>
                  <dd>{activeScheme.modulus}</dd>
                </div>
                <div>
                  <dt>formats</dt>
                  <dd>{activeScheme.lengths.join(' / ')} digits</dd>
                </div>
                <div>
                  <dt>canonical example</dt>
                  <dd className="mono">{activeScheme.example}</dd>
                </div>
              </dl>
            </Panel>

            <Panel
              eyebrow="same digits, every engine"
              title={`One body, ${countWord(engines.length)} answer${engines.length === 1 ? '' : 's'}`}
            >
              {engines.length === 0 ? (
                <Empty>No engine shares this data length.</Empty>
              ) : (
                <>
                  <p className="prose prose--tight">
                    The same {bodyLength} data digits, fed to every rule that accepts a {bodyLength + 1}-digit number.
                    The check digit is an opinion, not a fact.
                  </p>
                  <ul className="engine-list">
                    {engines.map((engine) => (
                      <li key={engine.scheme.id} className={engine.active ? 'is-active' : ''}>
                        <div>
                          <div className="engine-list__name">{engine.scheme.name}</div>
                          <div className="engine-list__family">{engine.scheme.family}</div>
                        </div>
                        <div className="engine-list__digit mono">
                          +{engine.digit}
                          {engine.active && <span className="engine-list__tag">in use</span>}
                        </div>
                      </li>
                    ))}
                  </ul>
                </>
              )}
            </Panel>
          </div>
        </div>
      )}
    </div>
  );
}
