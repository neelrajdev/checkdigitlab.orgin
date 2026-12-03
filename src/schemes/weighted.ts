import type { Explanation, WeightedRow } from './types';

export function digitSum(value: number): number {
  return value > 9 ? (value % 10) + Math.floor(value / 10) : value;
}

export interface WeightedOptions {
  modulus: number;
  /** one weight per body digit, left to right */
  weights: number[];
  contribution?: (digit: number, weight: number) => number;
  compute: (sum: number, modulus: number) => string;
  formula: string;
  totalFor?: (sum: number, given: string) => number;
}

/** Builds the step-by-step weighted-sum explanation shared by GS1, Luhn and ISBN-10. */
export function weightedExplanation(code: string, opts: WeightedOptions): Explanation {
  const body = code.slice(0, -1);
  const given = code.slice(-1);
  const rows: WeightedRow[] = [];
  let sum = 0;

  for (let i = 0; i < body.length; i += 1) {
    const digit = body.charCodeAt(i) - 48;
    const weight = opts.weights[i] ?? 1;
    const product = opts.contribution ? opts.contribution(digit, weight) : digit * weight;
    sum += product;
    rows.push({ position: i + 1, digit: body[i] ?? '', weight, product });
  }

  const computed = opts.compute(sum, opts.modulus);
  const total = opts.totalFor ? opts.totalFor(sum, given) : sum + Number(given);

  return {
    code,
    body,
    given,
    computed,
    valid: computed.toUpperCase() === given.toUpperCase(),
    formula: opts.formula,
    arithmetic: {
      kind: 'weighted',
      rows,
      sum,
      modulus: opts.modulus,
      remainder: sum % opts.modulus,
      total,
    },
  };
}
