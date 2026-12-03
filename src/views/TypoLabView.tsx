import { useMemo, useState } from 'react';
import { Badge, Bar, Empty, Panel, Stat } from '../components/ui';
import { ExportButton } from '../components/ExportButton';
import { CountUp } from '../lib/motion';
import { markdownTable } from '../lib/export';
import { DigitStrip } from '../components/DigitStrip';
import type { Scheme } from '../schemes/types';
import {
  ARITHMETIC_FAMILIES,
  FAMILIES,
  familyMeta,
  runSweep,
  type Family,
  type Outcome,
} from '../sim/mutations';
import { runBatch, type BatchResult } from '../sim/batch';

const ALL_FAMILIES: Family[] = FAMILIES.map((family) => family.id);

function tone(rate: number): 'accent' | 'warn' | 'bad' {
  if (rate >= 0.99) return 'accent';
  if (rate >= 0.85) return 'warn';
  return 'bad';
}

function EscapeRow({ outcome, scheme, code }: { outcome: Outcome; scheme: Scheme; code: string }) {
  const before = outcome.before.sum;
  const after = outcome.after.sum;
  const delta = before !== null && after !== null ? after - before : null;
  const structural = outcome.mutation.family === 'drop' || outcome.mutation.family === 'duplicate';

  return (
    <details className="escape">
      <summary>
        <span className="escape__label">{outcome.mutation.label}</span>
        <span className="escape__code mono">{outcome.mutation.mutated}</span>
        <Badge tone="bad">slipped through</Badge>
      </summary>
      <div className="escape__body">
        <div className="escape__proof">
          {structural ? (
            <>
              <div>
                <span>digits before</span>
                <strong>{code.length}</strong>
              </div>
              <div>
                <span>digits after</span>
                <strong>{outcome.mutation.mutated.length}</strong>
              </div>
              <div>
                <span>lengths this scheme accepts</span>
                <strong>{scheme.lengths.join(' / ')}</strong>
              </div>
              <div>
                <span>verdict</span>
                <strong className="is-bad">still valid</strong>
              </div>
            </>
          ) : delta !== null ? (
            <>
              <div>
                <span>weighted sum before</span>
                <strong>{before}</strong>
              </div>
              <div>
                <span>after the swap</span>
                <strong>{after}</strong>
              </div>
              <div>
                <span>difference</span>
                <strong className="is-bad">{delta}</strong>
              </div>
              <div>
                <span>difference mod 10</span>
                <strong className="is-bad">{((delta % 10) + 10) % 10}</strong>
              </div>
            </>
          ) : (
            <>
              <div>
                <span>state before</span>
                <strong>{outcome.before.state}</strong>
              </div>
              <div>
                <span>state after</span>
                <strong>{outcome.after.state}</strong>
              </div>
              <div>
                <span>state difference</span>
                <strong className="is-bad">
                  {(outcome.after.state ?? 0) - (outcome.before.state ?? 0)}
                </strong>
              </div>
            </>
          )}
        </div>
        <p className="escape__why">
          {outcome.reason === 'length'
            ? `The digit count left ${scheme.name}'s accepted lengths (${scheme.lengths.join(' / ')}), so the reader rejects it before any arithmetic runs.`
            : structural
              ? `${scheme.name} accepts ${scheme.lengths.join(' / ')} digits, so the changed length was still checked — and the remaining digits happened to satisfy the rule. Length alone did not save it.`
              : delta === 0
                ? 'The two digits moved in opposite directions and cancelled exactly, so the checksum is unchanged. The number is wrong and the check digit cannot tell.'
                : 'The checksum landed on the same value mod the modulus, so the same check digit still validates. This collision is the blind spot the rule cannot see.'}
        </p>
      </div>
    </details>
  );
}

export function TypoLabView({ code, scheme }: { code: string; scheme: Scheme | null }) {
  const [families, setFamilies] = useState<Family[]>(ALL_FAMILIES);
  const [batchKey, setBatchKey] = useState(1);
  const [batch, setBatch] = useState<BatchResult | null>(null);

  const sweep = useMemo(() => (scheme ? runSweep(scheme, code, families) : null), [scheme, code, families]);
  const escapes = useMemo(() => (sweep ? sweep.outcomes.filter((o) => !o.caught) : []), [sweep]);

  const runBatchNow = () => {
    if (!scheme) return;
    setBatch(runBatch(scheme, 1000, batchKey));
    setBatchKey((key) => key + 1);
  };

  if (!scheme || !sweep) {
    return (
      <Panel eyebrow="typo lab" title="Pick a number first">
        <Empty>Load a specimen in the Validate tab, then come back and break it on purpose.</Empty>
      </Panel>
    );
  }

  const toggleFamily = (family: Family) => {
    setFamilies((current) =>
      current.includes(family) ? current.filter((f) => f !== family) : [...current, family],
    );
  };

  const checkDigitTypos = sweep.outcomes.filter(
    (outcome) => outcome.mutation.family === 'substitution' && outcome.mutation.positions[0] === code.length - 1,
  );
  const checkDigitCaught = checkDigitTypos.filter((outcome) => outcome.caught).length;

  return (
    <div className="stack">
      <Panel eyebrow="the specimen under attack" title="Break it on purpose">
        <div className="attack">
          <div>
            <DigitStrip code={code} size="sm" />
            <p className="attack__note">
              {scheme.name} · {code.length} digits. Every variant below keeps the original check digit in place, which
              is exactly what a typist does.
            </p>
          </div>
          <div className="attack__filters">
            {FAMILIES.map((family) => (
              <button
                key={family.id}
                type="button"
                className={`chip ${families.includes(family.id) ? 'chip--active' : ''}`}
                onClick={() => toggleFamily(family.id)}
              >
                {family.label}
              </button>
            ))}
          </div>
        </div>
      </Panel>

      <div className="grid grid--stats">
        <Stat label="variants tested" value={<CountUp value={sweep.total} />} hint="every position, every replacement" />
        <Stat label="caught" value={<CountUp value={sweep.caught} />} tone="ok" hint="refused before the lookup" />
        <Stat label="slipped through" value={<CountUp value={sweep.escaped} />} tone="bad" hint="accepted as valid" />
        <Stat
          label="detection rate"
          value={<CountUp value={sweep.rate * 100} decimals={1} suffix="%" />}
          tone={sweep.rate > 0.99 ? 'ok' : undefined}
          hint={`${scheme.name} only`}
        />
      </div>

      <div className="grid grid--split">
        <Panel
          eyebrow="by mistake type"
          title="Where the rule holds"
          actions={
            <ExportButton
              label="Copy table"
              filename={`typo-lab-${scheme.id}.md`}
              getText={() =>
                [
                  `# Typo lab — ${scheme.name}, specimen ${code}`,
                  '',
                  markdownTable(
                    ['family', 'caught', 'tested', 'rate'],
                    sweep.byFamily.map((row) => [
                      row.label,
                      row.caught,
                      row.total,
                      `${(row.rate * 100).toFixed(1)}%`,
                    ]),
                  ),
                  '',
                  `Overall: ${sweep.caught}/${sweep.total} (${(sweep.rate * 100).toFixed(1)}%).`,
                ].join('\n')
              }
            />
          }
        >
          <ul className="family-list">
            {sweep.byFamily.map((row) => (
              <li key={row.family}>
                <div className="family-list__head">
                  <span>{row.label}</span>
                  <span className="family-list__count mono">
                    {row.caught}/{row.total}
                  </span>
                </div>
                <Bar value={row.rate} tone={tone(row.rate)} />
                <div className="family-list__foot">
                  <span className="eyebrow">{familyMeta(row.family).blurb}</span>
                  <strong className={row.rate >= 0.99 ? 'is-ok' : 'is-warn'}>
                    <CountUp value={row.rate * 100} decimals={1} suffix="%" />
                  </strong>
                </div>
              </li>
            ))}
          </ul>
          <p className="note">
            Typing errors in the check digit itself: {checkDigitCaught}/{checkDigitTypos.length} rejected — a wrong
            last digit can never pass, because it is the digit under test.
          </p>
        </Panel>

        <Panel
          eyebrow={`${escapes.length} unpunished`}
          title="Mistakes this scheme cannot see"
          actions={escapes.length > 0 ? <Badge tone="bad">open each for the arithmetic</Badge> : <Badge tone="ok">none</Badge>}
        >
          {escapes.length === 0 ? (
            <Empty>
              With these mistake types selected, {scheme.name} refuses every single variant. Try re-enabling
              neighbour swaps or twin errors to find its blind spot.
            </Empty>
          ) : (
            <div className="escapes">
              {escapes.length > 8 && (
                <p className="note note--list">Scroll inside this list — {escapes.length} mistakes in total.</p>
              )}
              {escapes.slice(0, 40).map((outcome) => (
                <EscapeRow key={outcome.mutation.id} outcome={outcome} scheme={scheme} code={code} />
              ))}
              {escapes.length > 40 && <p className="note">…and {escapes.length - 40} more in the same families.</p>}
            </div>
          )}
        </Panel>
      </div>

      <Panel
        eyebrow="batch run"
        title="Simulate 1,000 typists"
        actions={
          <>
            {batch && (
              <ExportButton
                label="Copy batch"
                filename={`typo-lab-batch-${scheme.id}.md`}
                getText={() =>
                  [
                    `# Typo lab — ${batch.trials} seeded typists, ${scheme.name}`,
                    '',
                    markdownTable(
                      ['family', 'caught', 'tested'],
                      batch.buckets.map((bucket) => [bucket.label, bucket.caught, bucket.total]),
                    ),
                    '',
                    `Overall: ${batch.caught}/${batch.trials} (${(batch.rate * 100).toFixed(1)}%).`,
                  ].join('\n')
                }
              />
            )}
            <button type="button" className="btn btn--primary" onClick={runBatchNow}>
              {batch ? 'Run again with a new seed' : 'Run the batch'}
            </button>
          </>
        }
      >
        {!batch ? (
          <p className="prose prose--tight">
            A seeded simulation: 1,000 valid {scheme.name} numbers, each given one realistic mistake (weighted towards
            single-digit typos, because that is what people actually do). The same seed always produces the same run,
            so the numbers are repeatable.
          </p>
        ) : (
          <div className="batch">
            <div className="batch__summary">
              <Stat label="trials" value={<CountUp value={batch.trials} />} />
              <Stat label="caught" value={<CountUp value={batch.caught} />} tone="ok" />
              <Stat label="slipped" value={<CountUp value={batch.escaped} />} tone="bad" />
              <Stat label="rate" value={<CountUp value={batch.rate * 100} decimals={1} suffix="%" />} />
            </div>
            <ul className="family-list family-list--compact">
              {batch.buckets.map((bucket) => (
                <li key={bucket.family}>
                  <div className="family-list__head">
                    <span>{bucket.label}</span>
                    <span className="family-list__count mono">
                      {bucket.caught}/{bucket.total}
                    </span>
                  </div>
                  <Bar
                    value={bucket.total === 0 ? 0 : bucket.caught / bucket.total}
                    tone={tone(bucket.total === 0 ? 0 : bucket.caught / bucket.total)}
                  />
                </li>
              ))}
            </ul>
            {batch.escapes.length > 0 && (
              <div className="batch__escapes">
                <span className="eyebrow">examples that got through</span>
                <ul>
                  {batch.escapes.map((example) => (
                    <li key={`${example.mutated}-${example.label}`}>
                      <span className="mono is-bad">{example.mutated}</span>
                      <span className="batch__family">{familyMeta(example.family).label}</span>
                      <span className="batch__original">was {example.code}</span>
                    </li>
                  ))}
                </ul>
              </div>
            )}
            <p className="note">
              Identical digits, different seed, different luck — detection is a probability, not a guarantee. Mistake
              types highlighted in the board above are the ones worth knowing about.
            </p>
          </div>
        )}
      </Panel>

      <Panel eyebrow="how to use it" title="Run the lab like an exercise">
        <ol className="steps">
          <li>
            <span>01</span>
            <p>Calculate the check digit by hand for a valid number, then compare with the table.</p>
          </li>
          <li>
            <span>02</span>
            <p>
              Break one digit and confirm the rejection — then swap <code>3</code> and <code>8</code> in an EAN-13
              and watch it pass.
            </p>
          </li>
          <li>
            <span>03</span>
            <p>Switch the same digits to Verhoeff and Damm: the swap that fooled mod 10 is now caught.</p>
          </li>
          <li>
            <span>04</span>
            <p>Use the batch run to argue about which scheme you would put on a real system.</p>
          </li>
        </ol>
        <p className="note">
          Mistake families in play: {ARITHMETIC_FAMILIES.map((f) => familyMeta(f).label.toLowerCase()).join(', ')}.
        </p>
      </Panel>
    </div>
  );
}
