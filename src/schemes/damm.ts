import type { Explanation, Scheme, StateRow } from './types';

/**
 * Damm's totally anti-symmetric quasigroup of order 10 (2004).
 * The diagonal is all zeros, so the check digit is simply the interim digit.
 */
const TABLE: number[][] = [
  [0, 3, 1, 7, 5, 9, 8, 6, 4, 2],
  [7, 0, 9, 2, 1, 5, 4, 8, 6, 3],
  [4, 2, 0, 6, 8, 7, 1, 3, 5, 9],
  [1, 7, 5, 0, 9, 8, 3, 4, 2, 6],
  [6, 1, 2, 3, 0, 4, 5, 9, 7, 8],
  [3, 6, 7, 4, 2, 0, 9, 5, 8, 1],
  [5, 8, 6, 9, 7, 2, 0, 1, 3, 4],
  [8, 9, 4, 5, 3, 6, 2, 0, 1, 7],
  [9, 4, 3, 8, 6, 1, 7, 2, 0, 5],
  [2, 5, 8, 1, 4, 3, 6, 7, 9, 0],
];

function interim(digits: string): { state: number; rows: StateRow[] } {
  let state = 0;
  const rows: StateRow[] = [];
  for (let i = 0; i < digits.length; i += 1) {
    const digit = digits[i] ?? '0';
    const from = state;
    state = TABLE[from]?.[Number(digit)] ?? 0;
    rows.push({ position: i + 1, digit, from, to: state });
  }
  return { state, rows };
}

export function dammCompute(body: string): string {
  return String(interim(body).state);
}

export function dammExplain(code: string): Explanation {
  const body = code.slice(0, -1);
  const given = code.slice(-1);
  const { state, rows } = interim(body);
  const computed = String(state);
  const valid = interim(code).state === 0;
  return {
    code,
    body,
    given,
    computed,
    valid,
    formula: 'walk the digits left to right through the quasigroup; a valid number ends on state 0',
    arithmetic: { kind: 'stateful', rows, modulus: 10, finalState: state },
  };
}

export const DAMM: Scheme = {
  id: 'damm',
  name: 'Damm',
  short: 'Damm',
  kind: 'id',
  family: 'quasigroup',
  blurb:
    'H. Michael Damm\u2019s 2004 algorithm: one table lookup per digit, no arithmetic. It catches every single-digit error and every adjacent swap — including the 09 ↔ 90 swap Luhn misses.',
  modulus: 10,
  lengths: [10],
  example: '8556585052',
  misses: 'Catches adjacent swaps but not jump transpositions (abc → cba), unlike a prime modulus scheme such as ISBN-10.',
  fits: (code) => code.length === 10 && /^[0-9]+$/.test(code),
  detectScore: () => 50,
  compute: dammCompute,
  explain: dammExplain,
};
