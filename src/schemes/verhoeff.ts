import type { Explanation, Scheme, StateRow } from './types';

/** Multiplication table of the dihedral group D5 (Verhoeff, 1969). */
const D: number[][] = [
  [0, 1, 2, 3, 4, 5, 6, 7, 8, 9],
  [1, 2, 3, 4, 0, 6, 7, 8, 9, 5],
  [2, 3, 4, 0, 1, 7, 8, 9, 5, 6],
  [3, 4, 0, 1, 2, 8, 9, 5, 6, 7],
  [4, 0, 1, 2, 3, 9, 5, 6, 7, 8],
  [5, 9, 8, 7, 6, 0, 4, 3, 2, 1],
  [6, 5, 9, 8, 7, 1, 0, 4, 3, 2],
  [7, 6, 5, 9, 8, 2, 1, 0, 4, 3],
  [8, 7, 6, 5, 9, 3, 2, 1, 0, 4],
  [9, 8, 7, 6, 5, 4, 3, 2, 1, 0],
];

/** Permutation applied by position. */
const P: number[][] = [
  [0, 1, 2, 3, 4, 5, 6, 7, 8, 9],
  [1, 5, 7, 6, 2, 8, 3, 0, 9, 4],
  [5, 8, 0, 3, 7, 9, 6, 1, 4, 2],
  [8, 9, 1, 6, 0, 4, 3, 5, 2, 7],
  [9, 4, 5, 3, 1, 2, 6, 8, 7, 0],
  [4, 2, 8, 6, 5, 7, 3, 9, 0, 1],
  [2, 7, 9, 3, 8, 0, 6, 4, 1, 5],
  [7, 0, 4, 6, 9, 1, 3, 2, 5, 8],
];

const INV = [0, 4, 3, 2, 1, 5, 6, 7, 8, 9];

/** Runs the dihedral state machine right-to-left. `startIndex` is 0 for verification, 1 for generation. */
function interim(digits: string, startIndex: number): { state: number; rows: StateRow[] } {
  let state = 0;
  const rows: StateRow[] = [];
  for (let k = 0; k < digits.length; k += 1) {
    const pos = digits.length - 1 - k;
    const digit = digits[pos] ?? '0';
    const from = state;
    state = D[state]?.[P[(startIndex + k) % 8]?.[Number(digit)] ?? 0] ?? 0;
    rows.push({ position: pos + 1, digit, from, to: state });
  }
  return { state, rows };
}

export function verhoeffCompute(body: string): string {
  return String(INV[interim(body, 1).state] ?? 0);
}

export function verhoeffExplain(code: string): Explanation {
  const body = code.slice(0, -1);
  const given = code.slice(-1);
  const { state, rows } = interim(body, 1);
  const computed = String(INV[state] ?? 0);
  const valid = interim(code, 0).state === 0;
  return {
    code,
    body,
    given,
    computed,
    valid,
    formula: 'multiply states through the D5 dihedral group; the check digit returns the state to zero',
    arithmetic: { kind: 'stateful', rows, modulus: 10, finalState: state },
  };
}

export const VERHOEFF: Scheme = {
  id: 'verhoeff',
  name: 'Verhoeff',
  short: 'Verhoeff',
  kind: 'id',
  family: 'dihedral D5',
  blurb:
    'Jacobus Verhoeff showed that two typists\u2019 errors — one wrong digit and one neighbour swap — cause most mistakes, then built a scheme that catches both. Used by Aadhaar and many ID systems.',
  modulus: 10,
  lengths: [10],
  example: '8181876292',
  misses: 'Catches every single-digit error and every adjacent swap, plus ~95% of twin errors — not every possible multi-digit error.',
  fits: (code) => code.length === 10 && /^[0-9]+$/.test(code),
  detectScore: () => 55,
  compute: verhoeffCompute,
  explain: verhoeffExplain,
};
