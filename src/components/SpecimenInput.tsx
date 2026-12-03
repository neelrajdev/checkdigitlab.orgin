import { CopyLink } from './CopyLink';
import { DigitStrip } from './DigitStrip';
import { ScanButton } from './ScanButton';
import { mulberry32 } from '../sim/rng';
import { randomValidCode, SCHEMES, schemeById } from '../schemes/registry';

const SAMPLES = [
  { label: 'EAN-13', code: '4006381333931', schemeId: 'ean13' },
  { label: 'UPC-A', code: '036000291452', schemeId: 'upca' },
  { label: 'UPC-E', code: '01234565', schemeId: 'upce' },
  { label: 'ITF-14', code: '04006381333931', schemeId: 'itf14' },
  { label: 'Card', code: '4242424242424242', schemeId: 'luhn' },
  { label: 'IMEI', code: '490154203237518', schemeId: 'imei' },
  { label: 'ISBN-10', code: '0306406152', schemeId: 'isbn10' },
  { label: 'ISIN', code: 'US0378331005', schemeId: 'isin' },
  { label: 'Verhoeff ID', code: randomValidCode(schemeById('verhoeff'), mulberry32(9)), schemeId: 'verhoeff' },
  { label: 'Damm ID', code: randomValidCode(schemeById('damm'), mulberry32(11)), schemeId: 'damm' },
];

export function SpecimenInput({
  raw,
  onRawChange,
  code,
  candidates,
  activeId,
  mode,
  onModeChange,
  onPickScheme,
  onShuffle,
  onSample,
  shareUrl,
}: {
  raw: string;
  onRawChange: (value: string) => void;
  code: string;
  candidates: { id: string; short: string; kind: string }[];
  activeId: string | null;
  mode: 'verify' | 'compute';
  onModeChange: (mode: 'verify' | 'compute') => void;
  onPickScheme: (id: string) => void;
  onShuffle: () => void;
  onSample: (code: string, schemeId: string) => void;
  shareUrl: string;
}) {
  const compute = mode === 'compute';

  return (
    <div className="specimen">
      <div className="specimen__label">
        <span className="eyebrow">specimen</span>

        <div className="modes" role="group" aria-label="What to do with the digits">
          <button
            type="button"
            className={`mode ${compute ? '' : 'is-on'}`}
            aria-pressed={!compute}
            onClick={() => onModeChange('verify')}
          >
            check it
          </button>
          <button
            type="button"
            className={`mode ${compute ? 'is-on' : ''}`}
            aria-pressed={compute}
            onClick={() => onModeChange('compute')}
          >
            find digit
          </button>
        </div>

        <div className="specimen__tools">
          <ScanButton onDetected={onRawChange} />
          <button type="button" className="btn btn--tiny" onClick={onShuffle}>
            Random valid
          </button>
          <CopyLink url={shareUrl} />
          <button type="button" className="btn btn--tiny" onClick={() => onRawChange('')}>
            Clear
          </button>
        </div>
      </div>

      <div className="specimen__field">
        <input
          className="specimen__input"
          value={raw}
          onChange={(event) => onRawChange(event.target.value)}
          placeholder={
            compute ? 'Type the digits you have — the last one is computed…' : 'Type or paste a barcode, card number or ID…'
          }
          spellCheck={false}
          autoComplete="off"
          aria-label={compute ? 'Digits without their check digit' : 'Number to check'}
        />
        <span className={`specimen__count ${code ? 'is-filled' : ''}`}>{code.length || '—'}</span>
      </div>

      <DigitStrip code={code} size="md" showIndex missingCheck={compute} />

      <div className="chips">
        <span className="chips__label">scheme</span>
        {candidates.length === 0 && <span className="chips__none">none match yet</span>}
        {candidates.map((candidate) => (
          <button
            key={candidate.id}
            type="button"
            className={`chip ${activeId === candidate.id ? 'chip--active' : ''}`}
            onClick={() => onPickScheme(candidate.id)}
          >
            {candidate.short}
          </button>
        ))}
      </div>

      <div className="samples">
        <span className="samples__label">load a known-good sample</span>
        <div className="samples__row">
          {SAMPLES.map((sample) => (
            <button
              key={sample.label}
              type="button"
              className="sample"
              onClick={() => onSample(sample.code, sample.schemeId)}
            >
              <span>{sample.label}</span>
              <code>{sample.code.length > 10 ? `${sample.code.slice(0, 6)}…` : sample.code}</code>
            </button>
          ))}
        </div>
      </div>

      <p className="specimen__hint">
        {compute ? (
          <>
            Spaces and dashes are ignored. Everything you type is data: the lab appends the check digit these digits
            demand for the scheme selected above, and you can copy the finished number.
          </>
        ) : (
          <>
            Spaces and dashes are ignored. The highlighted digit is the one the other digits have to justify — exactly
            the digit every scheme computes. {SCHEMES.length} engines cover 8 to 19 digit numbers plus alphanumeric
            ISINs; where two of them fit the same length, both chips are offered above.
          </>
        )}
      </p>
    </div>
  );
}
