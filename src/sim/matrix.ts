import type { Scheme } from '../schemes/types';
import { SCHEMES } from '../schemes/registry';
import { FAMILIES, runSweep, type Family } from './mutations';
import { specimenFor } from './specimens';

export interface MatrixCell {
  family: Family;
  label: string;
  total: number;
  caught: number;
  rate: number;
}

export interface MatrixRow {
  schemeId: string;
  name: string;
  short: string;
  code: string;
  total: number;
  caught: number;
  rate: number;
  cells: MatrixCell[];
}

let cache: MatrixRow[] | null = null;

/**
 * Every scheme measured against the same six mistake families on one specimen
 * each. This is the table the app's whole thesis lives in: swap the scheme, keep
 * the mistake, watch the rate move.
 */
export function getMatrix(): MatrixRow[] {
  if (cache) return cache;
  cache = SCHEMES.map(rowFor);
  return cache;
}

function rowFor(scheme: Scheme): MatrixRow {
  const code = specimenFor(scheme);
  const sweep = runSweep(
    scheme,
    code,
    FAMILIES.map((family) => family.id),
  );
  return {
    schemeId: scheme.id,
    name: scheme.name,
    short: scheme.short,
    code,
    total: sweep.total,
    caught: sweep.caught,
    rate: sweep.rate,
    cells: sweep.byFamily.map((family) => ({
      family: family.family,
      label: family.label,
      total: family.total,
      caught: family.caught,
      rate: family.rate,
    })),
  };
}
