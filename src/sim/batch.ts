import type { Scheme } from '../schemes/types';
import { randomValidCode, SCHEMES } from '../schemes/registry';
import { ARITHMETIC_FAMILIES, evaluate, familyMeta, randomMutation, type Family } from './mutations';
import { mulberry32 } from './rng';

const FAMILY_WEIGHTS: { family: Family; weight: number }[] = [
  { family: 'substitution', weight: 0.5 },
  { family: 'transposition', weight: 0.24 },
  { family: 'jump', weight: 0.1 },
  { family: 'twin', weight: 0.08 },
  { family: 'drop', weight: 0.04 },
  { family: 'duplicate', weight: 0.04 },
];

function weightedFamily(rand: () => number): Family {
  const roll = rand();
  let acc = 0;
  for (const entry of FAMILY_WEIGHTS) {
    acc += entry.weight;
    if (roll <= acc) return entry.family;
  }
  return 'substitution';
}

export interface BatchBucket {
  family: Family;
  label: string;
  total: number;
  caught: number;
  escaped: number;
}

export interface BatchExample {
  code: string;
  mutated: string;
  label: string;
  family: Family;
}

export interface BatchResult {
  schemeId: string;
  trials: number;
  caught: number;
  escaped: number;
  rate: number;
  buckets: BatchBucket[];
  escapes: BatchExample[];
}

export function runBatch(scheme: Scheme, trials: number, seed: number): BatchResult {
  const key = `${scheme.id}:${trials}:${seed}`;
  const cached = batchCache.get(key);
  if (cached) return cached;
  return remember(batchCache, key, simulateBatch(scheme, trials, seed));
}

function simulateBatch(scheme: Scheme, trials: number, seed: number): BatchResult {
  const rand = mulberry32(seed);
  const buckets = new Map<Family, BatchBucket>();
  const escapes: BatchExample[] = [];
  let caught = 0;

  for (let t = 0; t < trials; t += 1) {
    const code = randomValidCode(scheme, rand);
    const family = weightedFamily(rand);
    const mutation = randomMutation(code, rand, family) ?? randomMutation(code, rand, 'substitution');
    if (!mutation) continue;
    const outcome = evaluate(scheme, code, mutation);
    const meta = familyMeta(mutation.family);
    const bucket = buckets.get(meta.id) ?? { family: meta.id, label: meta.label, total: 0, caught: 0, escaped: 0 };
    bucket.total += 1;
    if (outcome.caught) bucket.caught += 1;
    else {
      bucket.escaped += 1;
      if (escapes.length < 6) {
        escapes.push({ code, mutated: mutation.mutated, label: mutation.label, family: mutation.family });
      }
    }
    buckets.set(meta.id, bucket);
    if (outcome.caught) caught += 1;
  }

  const total = [...buckets.values()].reduce((sum, b) => sum + b.total, 0);
  return {
    schemeId: scheme.id,
    trials: total,
    caught,
    escaped: total - caught,
    rate: total === 0 ? 0 : caught / total,
    buckets: [...buckets.values()].sort(
      (a, b) =>
        ARITHMETIC_FAMILIES.concat(['drop', 'duplicate']).indexOf(a.family) -
        ARITHMETIC_FAMILIES.concat(['drop', 'duplicate']).indexOf(b.family),
    ),
    escapes,
  };
}

export interface BoardCell {
  family: Family;
  total: number;
  caught: number;
  rate: number;
}

export interface BoardRow {
  schemeId: string;
  name: string;
  short: string;
  samples: number;
  total: number;
  caught: number;
  rate: number;
  cells: BoardCell[];
}

/**
 * A code that is guaranteed to contain an adjacent repeated pair, so twin errors
 * can actually be measured for every scheme.
 */
function codeWithTwinPair(scheme: Scheme, rand: () => number): string | null {
  const base = randomValidCode(scheme, rand);
  if (base.length < 3) return null;
  const at = Math.floor(rand() * (base.length - 2));
  const doubled = base.slice(0, at) + base[at] + base.slice(at + 1);
  const body = doubled.slice(0, -1);
  return `${body}${scheme.compute(body)}`;
}

const boardCache = new Map<string, BoardRow[]>();
const batchCache = new Map<string, BatchResult>();

function remember<T>(cache: Map<string, T>, key: string, value: T): T {
  if (cache.size >= 8) {
    const oldest = cache.keys().next().value;
    if (oldest) cache.delete(oldest);
  }
  cache.set(key, value);
  return value;
}

/** Synchronous cache read, so a revisit can paint before doing any arithmetic. */
export function peekBoard(samplesPerScheme: number, seed: number): BoardRow[] | null {
  return boardCache.get(`${samplesPerScheme}:${seed}`) ?? null;
}

/** Runs a real sweep over random valid numbers for every scheme — nothing here is hardcoded. */
export function computeBoard(samplesPerScheme: number, seed: number): BoardRow[] {
  const key = `${samplesPerScheme}:${seed}`;
  const cached = boardCache.get(key);
  if (cached) return cached;
  return remember(boardCache, key, sweepBoard(samplesPerScheme, seed));
}

function sweepBoard(samplesPerScheme: number, seed: number): BoardRow[] {
  return SCHEMES.map((scheme) => computeBoardRow(scheme, samplesPerScheme, seed));
}

/** One scheme's row, so a view can build the table one scheme per frame. */
export function computeBoardRow(scheme: Scheme, samplesPerScheme: number, seed: number): BoardRow {
  const rand = mulberry32(seed + scheme.id.length * 7919 + scheme.id.charCodeAt(0) * 31);
  const cells = new Map<Family, BoardCell>();
  let total = 0;
  let caught = 0;

  const record = (family: Family, ok: boolean) => {
    const cell = cells.get(family) ?? { family, total: 0, caught: 0, rate: 0 };
    cell.total += 1;
    total += 1;
    if (ok) {
      cell.caught += 1;
      caught += 1;
    }
    cells.set(family, cell);
  };

  for (let s = 0; s < samplesPerScheme; s += 1) {
    const code = randomValidCode(scheme, rand);
    const n = code.length;

    // one wrong digit
    for (let i = 0; i < n; i += 1) {
      for (let d = 0; d <= 9; d += 1) {
        const next = String(d);
        if (next === code[i]) continue;
        const outcome = evaluate(scheme, code, {
          id: 'board',
          family: 'substitution',
          label: '',
          detail: '',
          mutated: code.slice(0, i) + next + code.slice(i + 1),
          positions: [i],
        });
        record('substitution', outcome.caught);
      }
    }

    // neighbours swapped / swapped over one digit
    for (const family of ['transposition', 'jump'] as const) {
      const span = family === 'transposition' ? 1 : 2;
      for (let i = 0; i + span < n; i += 1) {
        const a = code[i];
        const b = code[i + span];
        if (a === undefined || b === undefined || a === b) continue;
        const mutated =
          span === 1
            ? code.slice(0, i) + b + a + code.slice(i + 2)
            : code.slice(0, i) + b + code[i + 1] + a + code.slice(i + 3);
        const outcome = evaluate(scheme, code, {
          id: 'board',
          family,
          label: '',
          detail: '',
          mutated,
          positions: [i],
        });
        record(family, outcome.caught);
      }
    }

    // twin errors, measured on a code that really does contain a repeated pair
    const twinCode = codeWithTwinPair(scheme, rand);
    if (twinCode) {
      for (let i = 0; i + 1 < twinCode.length; i += 1) {
        if (twinCode[i] !== twinCode[i + 1]) continue;
        for (let d = 0; d <= 9; d += 1) {
          const next = String(d);
          if (next === twinCode[i]) continue;
          const outcome = evaluate(scheme, twinCode, {
            id: 'board',
            family: 'twin',
            label: '',
            detail: '',
            mutated: twinCode.slice(0, i) + next + next + twinCode.slice(i + 2),
            positions: [i, i + 1],
          });
          record('twin', outcome.caught);
        }
      }
    }
  }

  return {
    schemeId: scheme.id,
    name: scheme.name,
    short: scheme.short,
    samples: samplesPerScheme,
    total,
    caught,
    rate: total === 0 ? 0 : caught / total,
    cells: ARITHMETIC_FAMILIES.map((family) => {
      const cell = cells.get(family) ?? { family, total: 0, caught: 0, rate: 0 };
      return { ...cell, rate: cell.total === 0 ? 0 : cell.caught / cell.total };
    }),
  };
}

export function storeBoard(samplesPerScheme: number, seed: number, rows: BoardRow[]): void {
  remember(boardCache, `${samplesPerScheme}:${seed}`, rows);
}

let warming = false;

/**
 * Builds the default board during idle time, one scheme per callback, so the
 * first visit to the evidence board already has its rows.
 */
export function warmBoard(samples = 8, seed = 42): void {
  if (warming || peekBoard(samples, seed)) return;
  warming = true;

  const rows: BoardRow[] = [];
  let index = 0;
  const idle =
    typeof window !== 'undefined' && 'requestIdleCallback' in window
      ? (callback: () => void) => window.requestIdleCallback(callback, { timeout: 2000 })
      : (callback: () => void) => window.setTimeout(callback, 16);

  const step = () => {
    rows.push(computeBoardRow(SCHEMES[index]!, samples, seed));
    index += 1;
    if (index < SCHEMES.length) {
      idle(step);
    } else {
      storeBoard(samples, seed, rows);
      warming = false;
    }
  };

  idle(step);
}
