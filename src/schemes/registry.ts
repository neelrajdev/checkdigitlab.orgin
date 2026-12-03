import { EAN13, EAN8, ISBN13, UPCA } from './gs1';
import { IMEI, ISIN, ITF14, UPCE } from './extras';
import { LUHN } from './luhn';
import { ISBN10 } from './isbn10';
import { VERHOEFF } from './verhoeff';
import { DAMM } from './damm';
import type { Scheme } from './types';

export const SCHEMES: Scheme[] = [
  EAN13,
  UPCA,
  UPCE,
  EAN8,
  ITF14,
  ISBN13,
  LUHN,
  IMEI,
  ISBN10,
  VERHOEFF,
  DAMM,
  ISIN,
];

export const SCHEME_ORDER = SCHEMES.map((s) => s.id);

export function normalise(input: string): string {
  return input.replace(/[\s\-_.]/g, '').toUpperCase();
}

export function schemeById(id: string): Scheme {
  return SCHEMES.find((s) => s.id === id) ?? EAN13;
}

export function candidatesFor(raw: string): Scheme[] {
  const code = normalise(raw);
  if (!code) return [];
  const fitted = SCHEMES.filter((s) => s.fits(code));
  return fitted
    .map((s) => {
      // Format likelihood decides first; a passing check digit only breaks ties,
      // so a coincidentally Luhn-valid barcode still reads as a barcode.
      let score = s.detectScore(code);
      if (s.explain(code).valid) score += 18;
      return { s, score };
    })
    .sort((a, b) => b.score - a.score)
    .map((entry) => entry.s);
}

export function primaryScheme(raw: string): Scheme | null {
  return candidatesFor(raw)[0] ?? null;
}

/** Best-effort readable name for a scheme + brand combination. */
export function schemeLabel(scheme: Scheme): string {
  return scheme.short;
}

const ISIN_PREFIXES = ['US', 'GB', 'DE', 'FR', 'JP', 'NL'];

const DIGITS = (count: number, rand: () => number): string =>
  Array.from({ length: count }, () => Math.floor(rand() * 10)).join('');

/** A valid code for the given scheme, using plausible prefixes for card-like schemes. */
export function randomValidCode(scheme: Scheme, rand: () => number): string {
  let body: string;
  switch (scheme.id) {
    case 'luhn':
      body = `4${DIGITS(14, rand)}`;
      break;
    case 'isbn13':
      body = `978${DIGITS(9, rand)}`;
      break;
    case 'isbn10':
      body = DIGITS(9, rand);
      break;
    case 'verhoeff':
    case 'damm':
      body = `8${DIGITS(8, rand)}`;
      break;
    case 'upce':
      body = `0${DIGITS(6, rand)}`;
      break;
    case 'itf14':
      body = `1${DIGITS(12, rand)}`;
      break;
    case 'imei':
      body = `35${DIGITS(12, rand)}`;
      break;
    case 'isin':
      body = `${ISIN_PREFIXES[Math.floor(rand() * ISIN_PREFIXES.length)] ?? 'US'}${DIGITS(9, rand)}`;
      break;
    default:
      body = DIGITS((scheme.lengths[0] ?? 13) - 1, rand);
  }
  return `${body}${scheme.compute(body)}`;
}

export function formatGrouped(code: string, group = 4): string {
  const out: string[] = [];
  for (let i = 0; i < code.length; i += group) out.push(code.slice(i, i + group));
  return out.join(' ');
}
