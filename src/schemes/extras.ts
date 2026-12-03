import type { Scheme } from './types';
import { gs1Compute, gs1Explain, makeGs1Scheme } from './gs1';
import { luhnCompute, luhnExplain, luhnWeights } from './luhn';
import { digitSum, weightedExplanation } from './weighted';

const isNumeric = (value: string): boolean => /^[0-9]+$/.test(value);

/**
 * UPC-E is a zero-suppressed form: seven printed digits plus a check digit that
 * expand to a full 12-digit UPC-A before any arithmetic happens. The last
 * payload digit decides which zeros were dropped.
 */
export function upceToUpca(code: string): string | null {
  if (!/^[01][0-9]{7}$/.test(code)) return null;
  const ns = code[0]!;
  const d1 = code[1]!;
  const d2 = code[2]!;
  const d3 = code[3]!;
  const d4 = code[4]!;
  const d5 = code[5]!;
  const d6 = code[6]!;
  const check = code[7]!;

  let body: string;
  if (d6 <= '2') {
    body = `${ns}${d1}${d2}${d6}0000${d3}${d4}${d5}`;
  } else if (d6 === '3') {
    body = `${ns}${d1}${d2}${d3}00000${d4}${d5}`;
  } else if (d6 === '4') {
    body = `${ns}${d1}${d2}${d3}${d4}00000${d5}`;
  } else {
    body = `${ns}${d1}${d2}${d3}${d4}${d5}0000${d6}`;
  }
  return `${body}${check}`;
}

export const UPCE: Scheme = {
  id: 'upce',
  name: 'UPC-E',
  short: 'UPC-E',
  kind: 'barcode',
  family: 'GS1 mod 10',
  blurb:
    'The 8-digit zero-suppressed barcode on small packaging: seven printed digits that expand to a full UPC-A before the check digit is computed.',
  modulus: 10,
  lengths: [8],
  example: '01234565',
  misses:
    'UPC-E inherits every UPC-A blind spot — swaps of digits five apart still cancel — and a mistake in the suppressed zeros cannot be seen, because they were never printed.',
  fits: (code) => /^[01][0-9]{7}$/.test(code),
  // EAN-8 shares the 8-digit space; UPC-E is far more common on real packaging,
  // so it wins the tie while both stay available as chips.
  detectScore: () => 78,
  compute: (body) => {
    const expanded = upceToUpca(`${body}0`);
    if (!expanded) return '0';
    return gs1Compute(expanded.slice(0, 11));
  },
  explain: (code) => {
    const expanded = upceToUpca(code);
    if (!expanded) {
      return {
        ...gs1Explain(code),
        formula: 'UPC-E needs seven digits starting with 0 or 1 before it can be expanded to UPC-A',
      };
    }
    const base = gs1Explain(expanded);
    return {
      ...base,
      code,
      body: expanded.slice(0, -1),
      given: code.slice(-1),
      formula: `expand UPC-E to UPC-A (${expanded.slice(0, -1)}), then run GS1 mod 10 over all twelve digits`,
    };
  },
};

export const ITF14 = makeGs1Scheme({
  id: 'itf14',
  name: 'ITF-14 (GTIN-14)',
  short: 'ITF-14',
  kind: 'barcode',
  length: 14,
  blurb:
    'The carton code printed on shipping cases: 13 digits of GTIN plus one check digit, read with the same weighting as EAN-13.',
  example: '04006381333931',
  misses:
    'Same arithmetic as every other GS1 code, so the same blind spot: two neighbouring digits that differ by five swap without changing the sum.',
  score: 60,
});

/** The reporting-body prefixes a real IMEI uses; an Amex 15-digit PAN must not be read as a phone. */
const IMEI_PREFIXES = new Set(['01', '35', '44', '45', '49', '50', '51', '52', '53', '54', '86', '91', '98', '99']);

export const IMEI: Scheme = {
  id: 'imei',
  name: 'IMEI (Luhn)',
  short: 'IMEI',
  kind: 'id',
  family: 'Luhn mod 10',
  blurb:
    'Every mobile handset carries a 15-digit IMEI, and its last digit is a Luhn check digit — the same arithmetic as a payment card.',
  modulus: 10,
  lengths: [15],
  example: '490154203237518',
  misses:
    'Luhn sees every single wrong digit but not a 09 ↔ 90 swap or the twin pairs 22 ↔ 55, 33 ↔ 66, 44 ↔ 77; a valid IMEI also proves nothing about a real handset.',
  fits: (code) => code.length === 15 && isNumeric(code),
  detectScore: (code) => (IMEI_PREFIXES.has(code.slice(0, 2)) ? 88 : 40),
  compute: luhnCompute,
  explain: (code) => ({
    ...luhnExplain(code),
    formula: 'Luhn over all fifteen digits: double every second digit from the right, add the digit sums, lift the total to a multiple of 10',
  }),
};

/** ISIN letters expand to two digits each (A = 10 … Z = 35); the result is checked with Luhn. */
const A_TO_Z = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ';

export function isinExpand(code: string): string {
  let out = '';
  for (const char of code) {
    const letter = A_TO_Z.indexOf(char);
    out += letter >= 0 ? String(letter + 10) : char;
  }
  return out;
}

export const ISIN: Scheme = {
  id: 'isin',
  name: 'ISIN',
  short: 'ISIN',
  kind: 'id',
  family: 'Luhn mod 10 (expanded)',
  blurb:
    'The 12-character identifier on every share and bond: a two-letter country code, nine alphanumerics, and a Luhn check digit taken after the letters are expanded to numbers.',
  modulus: 10,
  lengths: [12],
  example: 'US0378331005',
  misses:
    'The expansion is lossy in the digits-only sense — different letters can expand to the same digit string — and Luhn still misses 09 ↔ 90 swaps and the usual twin pairs.',
  fits: (code) => /^[A-Z]{2}[A-Z0-9]{9}[0-9]$/.test(code),
  detectScore: () => 95,
  compute: (body) => luhnCompute(isinExpand(body)),
  explain: (code) => {
    const expanded = isinExpand(code);
    const base = weightedExplanation(expanded, {
      modulus: 10,
      weights: luhnWeights(Math.max(expanded.length - 1, 1)),
      contribution: (digit, weight) => digitSum(digit * weight),
      compute: (sum) => String((10 - (sum % 10)) % 10),
      formula:
        'spell the letters as two digits each (A = 10 … Z = 35), then run Luhn over the digit string that remains',
    });
    return {
      ...base,
      code,
      given: code.slice(-1),
      formula: 'letters become two digits each (A = 10 … Z = 35), then Luhn decides the last digit',
    };
  },
};
