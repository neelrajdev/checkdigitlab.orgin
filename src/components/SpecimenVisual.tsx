import type { Scheme } from '../schemes/types';
import { BarcodeSvg } from './BarcodeSvg';
import { CardFace } from './CardFace';
import { IdChip } from './IdChip';

export function SpecimenVisual({ scheme, code }: { scheme: Scheme; code: string }) {
  if (scheme.kind === 'barcode') {
    return (
      <div className="visual visual--barcode">
        <BarcodeSvg code={code} />
        <div className="visual__caption">
          <span className="eyebrow">symbol preview</span>
          <span>
            Bars encode the same digits your arithmetic just checked. A misread symbol is rejected before
            the till ever looks it up.
          </span>
        </div>
      </div>
    );
  }

  if (scheme.kind === 'card') {
    return (
      <div className="visual">
        <CardFace pan={code} holder="LAB PARTICIPANT" expMonth={12} expYear={2031} />
        <div className="visual__caption">
          <span className="eyebrow">card face</span>
          <span>
            The last digit never travels as part of the account number logic — it exists only so a
            mistyped card is refused locally instead of failing at the bank.
          </span>
        </div>
      </div>
    );
  }

  return (
    <div className="visual">
      <IdChip code={code} schemeName={scheme.name} kind={scheme.id === 'isbn10' ? 'book' : 'id'} />
      <div className="visual__caption">
        <span className="eyebrow">identifier</span>
        <span>
          {scheme.id === 'isbn10'
            ? 'A prime modulus lets ISBN-10 catch every swap — the price is that one check digit can be an X.'
            : 'A single check digit state machine: each digit moves the state, and a valid number lands on zero.'}
        </span>
      </div>
    </div>
  );
}
