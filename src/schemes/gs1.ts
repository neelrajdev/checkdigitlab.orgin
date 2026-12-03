import type { Explanation, Scheme } from './types';
import { weightedExplanation } from './weighted';

/** GS1 mod-10 weights: the digit immediately left of the check digit is weighted 3. */
function weightsFor(bodyLength: number): number[] {
  return Array.from({ length: bodyLength }, (_, i) => ((bodyLength - 1 - i) % 2 === 0 ? 3 : 1));
}

export function gs1Compute(body: string): string {
  let sum = 0;
  for (let i = 0; i < body.length; i += 1) {
    const fromRight = body.length - 1 - i;
    sum += (body.charCodeAt(i) - 48) * (fromRight % 2 === 0 ? 3 : 1);
  }
  return String((10 - (sum % 10)) % 10);
}

export function gs1Explain(code: string): Explanation {
  return weightedExplanation(code, {
    modulus: 10,
    weights: weightsFor(Math.max(code.length - 1, 1)),
    compute: (sum) => String((10 - (sum % 10)) % 10),
    formula: 'weight 3, 1, 3, 1 … anchored at the right of the body; the check digit lifts the total to a multiple of 10',
  });
}

export interface Gs1Params {
  id: string;
  name: string;
  short: string;
  length: number;
  kind: 'barcode';
  blurb: string;
  example: string;
  misses: string;
  prefix?: string[];
  score: number;
}

export function makeGs1Scheme(params: Gs1Params): Scheme {
  return {
    id: params.id,
    name: params.name,
    short: params.short,
    kind: params.kind,
    family: 'GS1 mod 10',
    blurb: params.blurb,
    modulus: 10,
    lengths: [params.length],
    example: params.example,
    misses: params.misses,
    // The format gate is length + alphabet only. A prefix such as 978 marks a book
    // barcode for detection, but it must not count as an "error caught" when a typo
    // happens to break the prefix.
    fits: (code) => code.length === params.length && /^[0-9]+$/.test(code),
    detectScore: (code) => params.score + (params.prefix && params.prefix.some((p) => code.startsWith(p)) ? 45 : 0),
    compute: gs1Compute,
    explain: gs1Explain,
  };
}

export const EAN8 = makeGs1Scheme({
  id: 'ean8',
  name: 'EAN-8',
  short: 'EAN-8',
  length: 8,
  kind: 'barcode',
  blurb: 'The short retail barcode used on small packaging: 8 digits, one of them the check digit.',
  example: '96385074',
  misses: 'Two neighbouring digits swapped pass whenever they differ by exactly 5 (0↔5, 1↔6, 2↔7, 3↔8, 4↔9).',
  score: 80,
});

export const UPCA = makeGs1Scheme({
  id: 'upca',
  name: 'UPC-A',
  short: 'UPC-A',
  length: 12,
  kind: 'barcode',
  blurb: 'The 12-digit North American retail barcode. Same arithmetic as EAN-13 with a leading zero implied.',
  example: '036000291452',
  misses: 'Adjacent swaps where the digits differ by 5 survive, and the check digit never proves the number is actually assigned.',
  score: 80,
});

export const EAN13 = makeGs1Scheme({
  id: 'ean13',
  name: 'EAN-13',
  short: 'EAN-13',
  length: 13,
  kind: 'barcode',
  blurb: 'The 13-digit retail barcode scanned at every till: 12 data digits plus a mod-10 check digit.',
  example: '4006381333931',
  misses: '88.9% of adjacent swaps are caught, not 100%: a swap of digits that differ by 5 cancels out mod 10.',
  score: 80,
});

export const ISBN13 = makeGs1Scheme({
  id: 'isbn13',
  name: 'ISBN-13',
  short: 'ISBN-13',
  length: 13,
  kind: 'barcode',
  blurb: 'Book barcodes: EAN-13 arithmetic with the 978/979 prefix that marks a book.',
  example: '9780306406157',
  misses: 'Inherits the EAN-13 blind spot: swaps of digits differing by 5 go undetected.',
  prefix: ['978', '979'],
  // Only claims a 13-digit number when the 978/979 book prefix is actually there.
  score: 40,
});
