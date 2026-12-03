import type { Explanation, Scheme } from './types';
import { weightedExplanation } from './weighted';

const WEIGHTS = [10, 9, 8, 7, 6, 5, 4, 3, 2];

function checkFromSum(sum: number): string {
  const value = (11 - (sum % 11)) % 11;
  return value === 10 ? 'X' : String(value);
}

export const ISBN10: Scheme = {
  id: 'isbn10',
  name: 'ISBN-10',
  short: 'ISBN-10',
  kind: 'id',
  family: 'mod 11',
  blurb:
    'The pre-2007 book number. Weights 10 down to 2 with a prime modulus, so a check digit of 10 is written as X.',
  modulus: 11,
  lengths: [10],
  example: '0306406152',
  misses: 'Nothing, for single-digit and transposition errors — the price is that the check digit sometimes has to be an X.',
  fits: (code) => code.length === 10 && /^[0-9]{9}[0-9X]$/.test(code),
  detectScore: () => 60,
  compute: (body) => {
    let sum = 0;
    for (let i = 0; i < body.length; i += 1) {
      sum += (body.charCodeAt(i) - 48) * (WEIGHTS[i] ?? 1);
    }
    return checkFromSum(sum);
  },
  explain: (code): Explanation =>
    weightedExplanation(code, {
      modulus: 11,
      weights: WEIGHTS,
      compute: (sum) => checkFromSum(sum),
      formula: 'weights 10, 9, 8 … 2 on the nine data digits modulo 11; 10 is printed as X',
      totalFor: (sum, given) => sum + (given.toUpperCase() === 'X' ? 10 : Number(given)),
    }),
};
