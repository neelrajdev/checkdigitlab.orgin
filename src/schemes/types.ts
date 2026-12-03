export type SchemeKind = 'barcode' | 'card' | 'id';

export interface WeightedRow {
  position: number;
  digit: string;
  weight: number;
  product: number;
}

export interface StateRow {
  position: number;
  digit: string;
  from: number;
  to: number;
}

export type Arithmetic =
  | {
      kind: 'weighted';
      rows: WeightedRow[];
      sum: number;
      modulus: number;
      remainder: number;
      /** sum plus the check digit as typed, i.e. what the verifier tests for divisibility */
      total: number;
    }
  | {
      kind: 'stateful';
      rows: StateRow[];
      modulus: number;
      finalState: number;
    };

export interface Explanation {
  code: string;
  body: string;
  given: string;
  computed: string;
  valid: boolean;
  formula: string;
  arithmetic: Arithmetic;
}

export interface Scheme {
  id: string;
  name: string;
  short: string;
  kind: SchemeKind;
  family: string;
  blurb: string;
  modulus: number;
  lengths: number[];
  example: string;
  /** the documented blind spot of this scheme, in one sentence */
  misses: string;
  fits(code: string): boolean;
  detectScore(code: string): number;
  compute(body: string): string;
  explain(code: string): Explanation;
}
