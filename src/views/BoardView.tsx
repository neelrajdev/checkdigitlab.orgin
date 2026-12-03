import { useEffect, useRef, useState } from 'react';
import { Badge, Empty, Panel } from '../components/ui';
import { CountUp } from '../lib/motion';
import { computeBoardRow, peekBoard, storeBoard, type BoardRow } from '../sim/batch';
import { SCHEMES, randomValidCode, schemeById } from '../schemes/registry';
import { mulberry32 } from '../sim/rng';
import { ARITHMETIC_FAMILIES, familyMeta } from '../sim/mutations';

function cellClass(rate: number): string {
  if (rate >= 0.995) return 'cell cell--full';
  if (rate >= 0.95) return 'cell cell--high';
  if (rate >= 0.85) return 'cell cell--mid';
  return 'cell cell--low';
}

export function BoardView({ onLoad, currentSchemeId }: { onLoad: (code: string) => void; currentSchemeId: string | null }) {
  const [samples, setSamples] = useState(8);
  const [seed, setSeed] = useState(42);
  // A cached board paints on the first frame; an uncached one is built a scheme
  // at a time, so no single frame ever blocks on the whole sweep (~95ms at 8
  // samples, ~160ms at 16).
  const [rows, setRows] = useState<BoardRow[] | null>(() => peekBoard(8, 42));
  const [busy, setBusy] = useState(false);
  const request = useRef(0);

  useEffect(() => {
    const cached = peekBoard(samples, seed);
    if (cached) {
      setRows(cached);
      setBusy(false);
      return;
    }

    const ticket = (request.current += 1);
    const built: BoardRow[] = [];
    let index = 0;
    let frame = 0;
    setRows(null); // never show the previous sweep's numbers under the new label
    setBusy(true);

    const step = () => {
      if (ticket !== request.current) return;
      built.push(computeBoardRow(SCHEMES[index]!, samples, seed));
      index += 1;
      setRows([...built]);
      if (index < SCHEMES.length) {
        frame = requestAnimationFrame(step);
      } else {
        storeBoard(samples, seed, built);
        setBusy(false);
      }
    };

    frame = requestAnimationFrame(step);
    return () => cancelAnimationFrame(frame);
  }, [samples, seed]);

  return (
    <div className="stack">
      <Panel
        eyebrow="evidence board"
        title="What each scheme actually catches"
        actions={
          <div className="board__controls">
            <label className="field">
              <span className="eyebrow">samples</span>
              <select
                value={samples}
                onChange={(event) => setSamples(Number(event.target.value))}
              >
                <option value={4}>4</option>
                <option value={8}>8</option>
                <option value={16}>16</option>
              </select>
            </label>
            <button
              type="button"
              className="btn btn--primary"
              disabled={busy}
              onClick={() => setSeed(Math.floor(Math.random() * 100000))}
            >
              {busy ? 'Sweeping…' : 'New seed'}
            </button>
          </div>
        }
      >
        <p className="prose">
          Every number in this table was computed just now by sweeping valid codes digit by digit — no percentages are
          copied in. {samples} valid {samples === 1 ? 'number' : 'numbers'} per scheme, every position, every
          replacement, seed {seed}.
        </p>

        <p className="scroll-hint">Scroll the table sideways for all four mistake types →</p>

        {!rows ? (
          <div className="sweep">
            <Empty>Sweeping…</Empty>
          </div>
        ) : (
          <div className="table-wrap">
            <table className="board">
              <thead>
                <tr>
                  <th className="board__scheme">scheme</th>
                  {ARITHMETIC_FAMILIES.map((family) => (
                    <th key={family}>{familyMeta(family).label}</th>
                  ))}
                  <th>overall</th>
                  <th aria-label="load" />
                </tr>
              </thead>
              <tbody>
                {rows.map((row) => (
                  <tr key={row.schemeId} className={row.schemeId === currentSchemeId ? 'is-current' : ''}>
                    <th className="board__scheme">
                      <span>{row.short}</span>
                      <small>
                        <CountUp value={row.caught} /> of {row.total.toLocaleString()}
                      </small>
                    </th>
                    {row.cells.map((cell) => (
                      <td key={cell.family} className={cellClass(cell.rate)}>
                        <span className="cell__value">{(cell.rate * 100).toFixed(1)}%</span>
                        <span className="cell__count">
                          {cell.caught}/{cell.total}
                        </span>
                      </td>
                    ))}
                    <td className={cellClass(row.rate)}>
                      <span className="cell__value">
                        <CountUp value={row.rate * 100} decimals={1} suffix="%" />
                      </span>
                    </td>
                    <td>
                      <button
                        type="button"
                        className="btn btn--tiny"
                        onClick={() => onLoad(demoCodeFor(row.schemeId))}
                      >
                        use
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}

        <div className="legend">
          <span>
            <i className="swatch swatch--full" /> ≥ 99.5%
          </span>
          <span>
            <i className="swatch swatch--high" /> 95–99.5%
          </span>
          <span>
            <i className="swatch swatch--mid" /> 85–95%
          </span>
          <span>
            <i className="swatch swatch--low" /> below 85%
          </span>
        </div>
      </Panel>

      <div className="grid grid--split">
        <Panel eyebrow="reading the table" title="Three lessons, in order of surprise">
          <ol className="lessons">
            <li>
              <Badge tone="ok">0% for everyone</Badge>
              <div>
                <strong>Jump transpositions are invisible to mod 10.</strong>
                <p>
                  Swapping digits two apart leaves both in positions with the same weight, so their contributions
                  cancel exactly. Every GS1 scheme and Luhn score zero here; ISBN-10, Verhoeff and Damm do not,
                  because their weights all differ.
                </p>
              </div>
            </li>
            <li>
              <Badge tone="warn">≈ 89%</Badge>
              <div>
                <strong>Neighbour swaps are not fully covered either.</strong>
                <p>
                  In mod 10 two swapped neighbours change the sum by twice their difference, which is invisible mod 10
                  whenever they differ by exactly 5. EAN-13 measures 88.89% for this reason.
                </p>
              </div>
            </li>
            <li>
              <Badge tone="accent">100%</Badge>
              <div>
                <strong>Twin errors are where the fancy schemes earn their keep.</strong>
                <p>
                  Replacing 33 with 66 is a rare typo, but mod-10 rules miss about one in nine of them. Verhoeff was
                  designed specifically around this family of mistakes.
                </p>
              </div>
            </li>
          </ol>
        </Panel>

        <Panel eyebrow="what a check digit cannot do" title="Limits of the whole idea">
          <div className="caveats">
            <div>
              <h3>It is not a signature</h3>
              <p>
                Anyone who can type digits can compute the right check digit. It catches accidents, never intent — a
                deliberately forged number is trivially self-consistent.
              </p>
            </div>
            <div>
              <h3>Valid ≠ assigned</h3>
              <p>
                A passing check digit says the digits are internally consistent, not that the barcode belongs to a real
                product or the card to a real account. The catalogue lookup is a separate question.
              </p>
            </div>
            <div>
              <h3>One digit is one digit</h3>
              <p>
                With a single decimal check digit roughly one in ten possible multi-digit corruptions still lands on a
                valid-looking number. Two check digits, as in IBAN's mod 97, cut that dramatically.
              </p>
            </div>
          </div>
        </Panel>
      </div>
    </div>
  );
}

/** A valid demo code per scheme for the "use" button. */
function demoCodeFor(schemeId: string): string {
  if (schemeId === 'verhoeff' || schemeId === 'damm') {
    return randomValidCode(schemeById(schemeId), mulberry32(3));
  }
  switch (schemeId) {
    case 'ean13':
      return '4006381333931';
    case 'upca':
      return '036000291452';
    case 'ean8':
      return '96385074';
    case 'isbn13':
      return '9780306406157';
    case 'luhn':
      return '4242424242424242';
    case 'isbn10':
      return '0306406152';
    default:
      return '4006381333931';
  }
}
