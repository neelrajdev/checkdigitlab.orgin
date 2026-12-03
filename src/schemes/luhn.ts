import type { Explanation, Scheme } from './types';
import { digitSum, weightedExplanation } from './weighted';
import { hasKnownIin } from './brands';

/** Luhn doubles every second digit of the body, starting from the rightmost body digit. */
export function luhnWeights(bodyLength: number): number[] {
  return Array.from({ length: bodyLength }, (_, i) => ((bodyLength - 1 - i) % 2 === 0 ? 2 : 1));
}

export function luhnCompute(body: string): string {
  let sum = 0;
  for (let i = 0; i < body.length; i += 1) {
    const digit = body.charCodeAt(i) - 48;
    const weight = (body.length - 1 - i) % 2 === 0 ? 2 : 1;
    sum += digitSum(digit * weight);
  }
  return String((10 - (sum % 10)) % 10);
}

export function luhnExplain(code: string): Explanation {
  return weightedExplanation(code, {
    modulus: 10,
    weights: luhnWeights(Math.max(code.length - 1, 1)),
    contribution: (digit, weight) => digitSum(digit * weight),
    compute: (sum) => String((10 - (sum % 10)) % 10),
    formula:
      'double every second digit from the right of the body, add the digits of each product, and take the check digit that makes the total a multiple of 10',
  });
}

export const LUHN: Scheme = {
  id: 'luhn',
  name: 'Luhn (mod 10)',
  short: 'Luhn',
  kind: 'card',
  family: 'Luhn mod 10',
  blurb:
    'ISO/IEC 7812, designed by Hans Peter Luhn at IBM in 1954. Every payment card, IMEI and many national IDs use it.',
  modulus: 10,
  lengths: [13, 14, 15, 16, 17, 18, 19],
  example: '4242424242424242',
  misses: 'Catches every single wrong digit, but a 09 ↔ 90 swap and the twin pairs 22↔55, 33↔66, 44↔77 still pass.',
  fits: (code) => code.length >= 12 && code.length <= 19 && /^[0-9]+$/.test(code),
  // A card needs a network prefix and a plausible length; otherwise a 13-digit
  // barcode that happens to satisfy Luhn must not be read as a card.
  detectScore: (code) => (hasKnownIin(code) ? 80 : 45),
  compute: luhnCompute,
  explain: luhnExplain,
};
