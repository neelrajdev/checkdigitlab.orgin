import type { Explanation, Scheme } from '../schemes/types';

export type Family = 'substitution' | 'transposition' | 'jump' | 'twin' | 'drop' | 'duplicate';

export interface FamilyMeta {
  id: Family;
  label: string;
  blurb: string;
  sameLength: boolean;
}

export const FAMILIES: FamilyMeta[] = [
  {
    id: 'substitution',
    label: 'One wrong digit',
    blurb: 'A single key press hits the neighbouring key. The most common human error of all.',
    sameLength: true,
  },
  {
    id: 'transposition',
    label: 'Neighbours swapped',
    blurb: 'Two adjacent digits land in the wrong order — fingers outrunning each other.',
    sameLength: true,
  },
  {
    id: 'jump',
    label: 'Digits swapped over one',
    blurb: 'A jump transposition: abc becomes cba. Rarer, and several schemes never see it.',
    sameLength: true,
  },
  {
    id: 'twin',
    label: 'Twin error',
    blurb: 'A repeated pair is mistyped as a different repeated pair, 33 becoming 66.',
    sameLength: true,
  },
  {
    id: 'drop',
    label: 'Digit dropped',
    blurb:
      'A skipped keystroke. Fixed-length schemes reject the new length immediately; a card scheme accepts 12–19 digits, so a shortened number is still checked and can pass.',
    sameLength: false,
  },
  {
    id: 'duplicate',
    label: 'Digit doubled',
    blurb:
      'A key bounces and one digit is typed twice. Fixed-length schemes reject it on length; a card scheme checks the longer number anyway.',
    sameLength: false,
  },
];

export function familyMeta(id: Family): FamilyMeta {
  return FAMILIES.find((f) => f.id === id) ?? FAMILIES[0]!;
}

export const ARITHMETIC_FAMILIES: Family[] = ['substitution', 'transposition', 'jump', 'twin'];

export interface Mutation {
  id: string;
  family: Family;
  label: string;
  detail: string;
  mutated: string;
  positions: number[];
}

const DIGITS = '0123456789';

/**
 * Only digit positions are mutated. Letters (an ISIN's country code) are not
 * digit typos: a reader rejects them on format, so counting them would inflate
 * that scheme's detection rate with errors the checksum never saw.
 */
const isDigit = (char: string | undefined): boolean => char !== undefined && char >= '0' && char <= '9';

export function buildMutations(code: string): Mutation[] {
  const out: Mutation[] = [];
  const n = code.length;
  if (n < 2) return out;

  for (let i = 0; i < n; i += 1) {
    const original = code[i]!;
    if (!isDigit(original)) continue;
    const isCheck = i === n - 1;
    for (const next of DIGITS) {
      if (next === original) continue;
      out.push({
        id: `sub-${i}-${next}`,
        family: 'substitution',
        label: `${original} → ${next} at digit ${i + 1}`,
        detail: isCheck ? 'the check digit itself is mistyped' : `digit ${i + 1} of the number is mistyped`,
        mutated: code.slice(0, i) + next + code.slice(i + 1),
        positions: [i],
      });
    }
  }

  for (let i = 0; i < n - 1; i += 1) {
    if (!isDigit(code[i]) || !isDigit(code[i + 1])) continue;
    if (code[i] === code[i + 1]) continue;
    out.push({
      id: `swap-${i}`,
      family: 'transposition',
      label: `${code[i]}${code[i + 1]} → ${code[i + 1]}${code[i]} at ${i + 1}-${i + 2}`,
      detail: `digits ${i + 1} and ${i + 2} are swapped`,
      mutated: code.slice(0, i) + code[i + 1] + code[i] + code.slice(i + 2),
      positions: [i, i + 1],
    });
  }

  for (let i = 0; i < n - 2; i += 1) {
    if (!isDigit(code[i]) || !isDigit(code[i + 1]) || !isDigit(code[i + 2])) continue;
    if (code[i] === code[i + 2]) continue;
    out.push({
      id: `jump-${i}`,
      family: 'jump',
      label: `${code[i]}${code[i + 1]}${code[i + 2]} → ${code[i + 2]}${code[i + 1]}${code[i]}`,
      detail: `digits ${i + 1} and ${i + 3} are swapped over the middle digit`,
      mutated: code.slice(0, i) + code[i + 2] + code[i + 1] + code[i] + code.slice(i + 3),
      positions: [i, i + 2],
    });
  }

  for (let i = 0; i < n - 1; i += 1) {
    if (code[i] !== code[i + 1] || !isDigit(code[i])) continue;
    for (const next of DIGITS) {
      if (next === code[i]) continue;
      out.push({
        id: `twin-${i}-${next}`,
        family: 'twin',
        label: `${code[i]}${code[i + 1]} → ${next}${next} at ${i + 1}-${i + 2}`,
        detail: `the repeated pair ${code[i]}${code[i + 1]} becomes ${next}${next}`,
        mutated: code.slice(0, i) + next + next + code.slice(i + 2),
        positions: [i, i + 1],
      });
    }
  }

  for (let i = 0; i < n; i += 1) {
    out.push({
      id: `drop-${i}`,
      family: 'drop',
      label: `drop digit ${i + 1} (${code[i]})`,
      detail: `digit ${i + 1} disappears, leaving ${n - 1} digits`,
      mutated: code.slice(0, i) + code.slice(i + 1),
      positions: [i],
    });
  }

  for (let i = 0; i < n; i += 1) {
    out.push({
      id: `dup-${i}`,
      family: 'duplicate',
      label: `double digit ${i + 1} (${code[i]})`,
      detail: `digit ${i + 1} is typed twice, leaving ${n + 1} digits`,
      mutated: code.slice(0, i + 1) + code[i] + code.slice(i + 1),
      positions: [i],
    });
  }

  return out;
}

export interface Snapshot {
  computed: string;
  given: string;
  sum: number | null;
  state: number | null;
}

export interface Outcome {
  mutation: Mutation;
  caught: boolean;
  reason: 'checksum' | 'length';
  before: Snapshot;
  after: Snapshot;
}

function snapshot(explanation: Explanation): Snapshot {
  const a = explanation.arithmetic;
  return {
    computed: explanation.computed,
    given: explanation.given,
    sum: a.kind === 'weighted' ? a.sum : null,
    state: a.kind === 'stateful' ? a.finalState : null,
  };
}

/** Verifies a mutated number the way a reader would: length first, then the arithmetic. */
export function evaluate(scheme: Scheme, original: string, mutation: Mutation): Outcome {
  const fits = scheme.fits(mutation.mutated);
  const after = scheme.explain(mutation.mutated);
  return {
    mutation,
    caught: !fits || !after.valid,
    reason: fits ? 'checksum' : 'length',
    before: snapshot(scheme.explain(original)),
    after: snapshot(after),
  };
}

export interface FamilyStat {
  family: Family;
  label: string;
  total: number;
  caught: number;
  escaped: number;
  rate: number;
}

export interface SweepResult {
  total: number;
  caught: number;
  escaped: number;
  rate: number;
  byFamily: FamilyStat[];
  outcomes: Outcome[];
}

/** Sweeps are pure and deterministic, so a repeat visit can reuse the last result. */
const sweepCache = new Map<string, SweepResult>();

function sweepKey(scheme: Scheme, code: string, families: Family[]): string {
  return `${scheme.id}|${code}|${families.join(',')}`;
}

/** Synchronous cache read, for views that want to render their first frame without computing. */
export function peekSweep(scheme: Scheme, code: string, families?: Family[]): SweepResult | null {
  return sweepCache.get(sweepKey(scheme, code, families ?? FAMILIES.map((f) => f.id))) ?? null;
}

export function runSweep(scheme: Scheme, code: string, families?: Family[]): SweepResult {
  const allowed = families ?? FAMILIES.map((f) => f.id);
  const key = sweepKey(scheme, code, allowed);
  const cached = sweepCache.get(key);
  if (cached) return cached;
  const result = computeSweep(scheme, code, allowed);
  if (sweepCache.size >= 24) {
    const oldest = sweepCache.keys().next().value;
    if (oldest) sweepCache.delete(oldest);
  }
  sweepCache.set(key, result);
  return result;
}

function computeSweep(scheme: Scheme, code: string, allowed: Family[]): SweepResult {
  const mutations = buildMutations(code).filter((m) => allowed.includes(m.family));
  const outcomes = mutations.map((m) => evaluate(scheme, code, m));
  const stats = new Map<Family, FamilyStat>();

  for (const outcome of outcomes) {
    const meta = familyMeta(outcome.mutation.family);
    const row = stats.get(meta.id) ?? { family: meta.id, label: meta.label, total: 0, caught: 0, escaped: 0, rate: 0 };
    row.total += 1;
    if (outcome.caught) row.caught += 1;
    else row.escaped += 1;
    stats.set(meta.id, row);
  }

  const byFamily = [...stats.values()]
    .map((row) => ({ ...row, rate: row.total === 0 ? 0 : row.caught / row.total }))
    .sort((a, b) => FAMILIES.findIndex((f) => f.id === a.family) - FAMILIES.findIndex((f) => f.id === b.family));

  const caught = outcomes.filter((o) => o.caught).length;
  return {
    total: outcomes.length,
    caught,
    escaped: outcomes.length - caught,
    rate: outcomes.length === 0 ? 0 : caught / outcomes.length,
    byFamily,
    outcomes,
  };
}

/** One random mistake, built without enumerating the whole space (used by the batch run). */
export function randomMutation(code: string, rand: () => number, family?: Family): Mutation | null {
  const n = code.length;
  const pickIndex = (limit: number) => Math.min(limit, Math.max(0, Math.floor(rand() * limit)));
  const otherDigit = (current: string) => {
    const candidates = DIGITS.split('').filter((d) => d !== current);
    return candidates[pickIndex(candidates.length)] ?? '0';
  };

  const fam = family ?? 'substitution';
  switch (fam) {
    case 'substitution': {
      const positions = Array.from({ length: n }, (_, i) => i).filter((i) => isDigit(code[i]));
      if (positions.length === 0) return null;
      const i = positions[pickIndex(positions.length)]!;
      return {
        id: `sub-${i}`,
        family: 'substitution',
        label: `${code[i]} → ${otherDigit(code[i]!)} at digit ${i + 1}`,
        detail: `digit ${i + 1} is mistyped`,
        mutated: code.slice(0, i) + otherDigit(code[i]!) + code.slice(i + 1),
        positions: [i],
      };
    }
    case 'transposition': {
      const candidates = Array.from({ length: Math.max(n - 1, 0) }, (_, i) => i).filter(
        (i) => isDigit(code[i]) && isDigit(code[i + 1]) && code[i] !== code[i + 1],
      );
      if (candidates.length === 0) return null;
      const i = candidates[pickIndex(candidates.length)]!;
      return {
        id: `swap-${i}`,
        family: 'transposition',
        label: `${code[i]}${code[i + 1]} → ${code[i + 1]}${code[i]}`,
        detail: `digits ${i + 1} and ${i + 2} swap`,
        mutated: code.slice(0, i) + code[i + 1] + code[i] + code.slice(i + 2),
        positions: [i, i + 1],
      };
    }
    case 'jump': {
      const candidates = Array.from({ length: Math.max(n - 2, 0) }, (_, i) => i).filter(
        (i) => isDigit(code[i]) && isDigit(code[i + 1]) && isDigit(code[i + 2]) && code[i] !== code[i + 2],
      );
      if (candidates.length === 0) return null;
      const i = candidates[pickIndex(candidates.length)]!;
      return {
        id: `jump-${i}`,
        family: 'jump',
        label: `${code[i]}${code[i + 1]}${code[i + 2]} → ${code[i + 2]}${code[i + 1]}${code[i]}`,
        detail: `digits ${i + 1} and ${i + 3} swap over the middle`,
        mutated: code.slice(0, i) + code[i + 2] + code[i + 1] + code[i] + code.slice(i + 3),
        positions: [i, i + 2],
      };
    }
    case 'twin': {
      const candidates = Array.from({ length: Math.max(n - 1, 0) }, (_, i) => i).filter(
        (i) => isDigit(code[i]) && code[i] === code[i + 1],
      );
      if (candidates.length === 0) return null;
      const i = candidates[pickIndex(candidates.length)]!;
      const next = otherDigit(code[i]!);
      return {
        id: `twin-${i}`,
        family: 'twin',
        label: `${code[i]}${code[i + 1]} → ${next}${next}`,
        detail: `the repeated pair ${code[i]}${code[i + 1]} is mistyped as ${next}${next}`,
        mutated: code.slice(0, i) + next + next + code.slice(i + 2),
        positions: [i, i + 1],
      };
    }
    case 'drop': {
      const i = pickIndex(n);
      return {
        id: `drop-${i}`,
        family: 'drop',
        label: `drop digit ${i + 1}`,
        detail: `digit ${i + 1} is skipped`,
        mutated: code.slice(0, i) + code.slice(i + 1),
        positions: [i],
      };
    }
    case 'duplicate': {
      const i = pickIndex(n);
      return {
        id: `dup-${i}`,
        family: 'duplicate',
        label: `double digit ${i + 1}`,
        detail: `digit ${i + 1} is typed twice`,
        mutated: code.slice(0, i + 1) + code[i] + code.slice(i + 1),
        positions: [i],
      };
    }
    default:
      return null;
  }
}
