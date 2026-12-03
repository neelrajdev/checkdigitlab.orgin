import { Hono } from 'hono';
import { brandLengthOk, detectBrand } from '../schemes/brands';
import { EAN13 } from '../schemes/gs1';
import { LUHN } from '../schemes/luhn';
import { candidatesFor, normalise, SCHEMES, schemeById } from '../schemes/registry';
import type {
  CardRecord,
  HealthResponse,
  ListMeta,
  ListResponse,
  ProductRecord,
  ScanResponse,
  Source,
} from './types';

const DEFAULT_SEED = 42;
const API_VERSION = '1.0.0';
const UPSTREAM = {
  cards: 'https://randomapi.dev/api/credit-cards',
  products: 'https://randomapi.dev/api/products',
};

interface CacheEntry {
  at: number;
  json: unknown;
}

const cache = new Map<string, CacheEntry>();
const CACHE_TTL = 5 * 60 * 1000;

type UpstreamResult = { json: unknown; source: Source; status: number; ms: number };

async function fetchUpstream(url: string): Promise<UpstreamResult> {
  const cached = cache.get(url);
  if (cached && Date.now() - cached.at < CACHE_TTL) {
    return { json: cached.json, source: 'cache', status: 200, ms: 0 };
  }
  const started = Date.now();
  try {
    const response = await fetch(url, {
      headers: { accept: 'application/json' },
      signal: AbortSignal.timeout(5000),
    });
    if (!response.ok) throw new Error(`upstream status ${response.status}`);
    const json: unknown = await response.json();
    cache.set(url, { at: Date.now(), json });
    return { json, source: 'live', status: response.status, ms: Date.now() - started };
  } catch {
    return { json: null, source: 'fallback', status: 0, ms: Date.now() - started };
  }
}

function clampInt(raw: string | undefined, fallback: number, min: number, max: number): number {
  const value = Number.parseInt(raw ?? '', 10);
  if (!Number.isFinite(value)) return fallback;
  return Math.min(max, Math.max(min, value));
}

function meta(result: UpstreamResult, upstream: string, note: string): ListMeta {
  return {
    source: result.source,
    upstream,
    upstreamStatus: result.status,
    ms: result.ms,
    fetchedAt: new Date().toISOString(),
    note,
  };
}

/* ---------------------------------------------------------------- fallbacks */

interface RawProduct {
  name?: string;
  description?: string;
  category?: string;
  sku?: string;
  ean13?: string;
  price?: number;
  currency?: string;
  rating?: number;
  inStock?: boolean;
  imageUrl?: string | null;
}

const FALLBACK_PRODUCTS: RawProduct[] = [
  {
    name: 'Ultra-Slim Graphite Webcam',
    description: 'Meet the ultra-slim graphite webcam — a customer favourite from the electronics range.',
    category: 'electronics',
    sku: 'ELE-40701-UY',
    ean13: '7363853868351',
    price: 319.77,
    currency: 'INR',
    rating: 4.2,
    inStock: false,
    imageUrl: 'https://randomapi.dev/api/images/placeholder?width=640&height=480&text=electronics',
  },
  {
    name: 'Wireless Aluminium Monitor',
    description: 'A standout addition to the electronics catalog: a wireless aluminium monitor.',
    category: 'electronics',
    sku: 'ELE-52498-QT',
    ean13: '8877639823896',
    price: 527.62,
    currency: 'INR',
    rating: 3.3,
    inStock: true,
    imageUrl: 'https://randomapi.dev/api/images/placeholder?width=640&height=480&text=electronics',
  },
  {
    name: 'High-Definition Aluminium Speaker',
    description: 'One of the most-wishlisted items in the electronics department.',
    category: 'electronics',
    sku: 'ELE-03255-DU',
    ean13: '0367525997902',
    price: 467.05,
    currency: 'INR',
    rating: 3.8,
    inStock: true,
    imageUrl: 'https://randomapi.dev/api/images/placeholder?width=640&height=480&text=electronics',
  },
  {
    name: 'Smart Carbon-Fibre Headphones',
    description: 'A standout addition to the electronics catalog: smart carbon-fibre headphones.',
    category: 'electronics',
    sku: 'ELE-68724-ID',
    ean13: '9099199740645',
    price: 177.29,
    currency: 'INR',
    rating: 2.2,
    inStock: true,
    imageUrl: null,
  },
  {
    name: 'High-Definition Graphite Monitor',
    description: 'High-definition graphite monitor, new in our electronics collection.',
    category: 'electronics',
    sku: 'ELE-92428-XW',
    ean13: '2857086359915',
    price: 252.78,
    currency: 'INR',
    rating: 4.5,
    inStock: true,
    imageUrl: null,
  },
];

interface RawCard {
  number?: string;
  brand?: string;
  expMonth?: number;
  expYear?: number;
  cvv?: string;
  holderName?: string;
}

const FALLBACK_CARDS: RawCard[] = [
  { number: '4465350047973630', brand: 'visa', expMonth: 10, expYear: 2029, cvv: '319', holderName: 'KAYLIE GORCZANY-CONSIDINE' },
  { number: '4004591256788775', brand: 'visa', expMonth: 8, expYear: 2028, cvv: '942', holderName: 'WAINO MARVIN' },
  { number: '4813450501803676', brand: 'visa', expMonth: 7, expYear: 2028, cvv: '554', holderName: 'HAILEE STREICH' },
  { number: '4150198631909910', brand: 'visa', expMonth: 12, expYear: 2031, cvv: '715', holderName: 'OTIS HODKIEWICZ' },
  { number: '4874206988285704', brand: 'visa', expMonth: 11, expYear: 2030, cvv: '359', holderName: 'MELISA FUNK' },
];

/* ------------------------------------------------------------ normalisation */

function toProduct(raw: RawProduct, index: number): ProductRecord {
  const ean = normalise(raw.ean13 ?? '');
  const looksLikeEan = /^[0-9]{13}$/.test(ean);
  const checkValid = looksLikeEan && EAN13.explain(ean).valid;
  const corrected = looksLikeEan && !checkValid ? `${ean.slice(0, -1)}${EAN13.compute(ean.slice(0, -1))}` : ean;
  return {
    id: `${raw.sku ?? 'sku'}-${index}`,
    name: raw.name ?? 'Unnamed product',
    description: raw.description ?? '',
    category: raw.category ?? 'general',
    sku: raw.sku ?? '—',
    ean13: ean,
    price: typeof raw.price === 'number' ? raw.price : 0,
    currency: raw.currency ?? 'INR',
    rating: typeof raw.rating === 'number' ? raw.rating : 0,
    inStock: Boolean(raw.inStock),
    imageUrl: raw.imageUrl ?? null,
    checkDigit: looksLikeEan ? ean.slice(-1) : '',
    checkValid: Boolean(checkValid),
    correctedEan13: corrected,
  };
}

function toCard(raw: RawCard, index: number): CardRecord {
  const pan = normalise(raw.number ?? '');
  const brand = detectBrand(pan);
  return {
    id: `card-${index}-${pan.slice(-4)}`,
    pan,
    brand: brand.id,
    brandLabel: brand.label,
    holder: raw.holderName ?? 'DUMMY CARDHOLDER',
    expMonth: raw.expMonth ?? 1,
    expYear: raw.expYear ?? 2030,
    cvv: raw.cvv ?? '000',
    luhnValid: /^[0-9]{12,19}$/.test(pan) ? LUHN.explain(pan).valid : false,
    lengthOk: brandLengthOk(pan, brand.id),
  };
}

/* ------------------------------------------------------------------ routes */

const app = new Hono();

app.get('/api/health', (c) => {
  const body: HealthResponse = {
    ok: true,
    service: 'checkdigit-lab-mock-api',
    version: API_VERSION,
    schemes: SCHEMES.map((s) => ({ id: s.id, name: s.name, kind: s.kind, lengths: s.lengths })),
    upstreams: [
      { name: 'credit-cards', url: UPSTREAM.cards },
      { name: 'products', url: UPSTREAM.products },
    ],
    time: new Date().toISOString(),
  };
  return c.json(body);
});

app.get('/api/products', async (c) => {
  const category = c.req.query('category') ?? 'electronics';
  const count = clampInt(c.req.query('count'), 5, 1, 24);
  const currency = c.req.query('currency') ?? 'INR';
  const seed = clampInt(c.req.query('seed'), DEFAULT_SEED, 1, 999999);
  const url = `${UPSTREAM.products}?category=${encodeURIComponent(category)}&count=${count}&currency=${encodeURIComponent(currency)}&seed=${seed}`;
  const result = await fetchUpstream(url);
  const payload = result.json as { data?: RawProduct[] } | null;
  const rows = Array.isArray(payload?.data) ? payload.data : [];
  const data = (rows.length > 0 ? rows : FALLBACK_PRODUCTS.slice(0, count)).map(toProduct);
  const body: ListResponse<ProductRecord> = {
    data,
    meta: meta(
      result,
      url,
      result.source === 'fallback'
        ? 'randomapi.dev was unreachable, so these are the bundled dummy products with identical shape.'
        : 'Dummy catalogue from randomapi.dev, proxied through this mock API.',
    ),
  };
  return c.json(body);
});

app.get('/api/cards', async (c) => {
  const brand = c.req.query('brand') ?? 'visa';
  const count = clampInt(c.req.query('count'), 5, 1, 24);
  const seed = clampInt(c.req.query('seed'), DEFAULT_SEED, 1, 999999);
  const url = `${UPSTREAM.cards}?brand=${encodeURIComponent(brand)}&count=${count}&seed=${seed}`;
  const result = await fetchUpstream(url);
  const payload = result.json as { data?: RawCard[] } | null;
  const rows = Array.isArray(payload?.data) ? payload.data : [];
  const data = (rows.length > 0 ? rows : FALLBACK_CARDS.slice(0, count)).map(toCard);
  const body: ListResponse<CardRecord> = {
    data,
    meta: meta(
      result,
      url,
      result.source === 'fallback'
        ? 'randomapi.dev was unreachable, so these are the bundled dummy cards with identical shape.'
        : 'Fictional card numbers from randomapi.dev, proxied through this mock API. Never real accounts.',
    ),
  };
  return c.json(body);
});

app.get('/api/cards/:pan', (c) => {
  const pan = normalise(c.req.param('pan'));
  if (!/^[0-9]{12,19}$/.test(pan)) {
    return c.json({ error: 'not a card number', pan }, 400);
  }
  const brand = detectBrand(pan);
  const explanation = LUHN.explain(pan);
  return c.json({
    pan,
    brand: brand.id,
    brandLabel: brand.label,
    luhnValid: explanation.valid,
    expectedCheckDigit: explanation.computed,
    givenCheckDigit: explanation.given,
    lengthOk: brandLengthOk(pan, brand.id),
  });
});

app.get('/api/barcodes/:code', (c) => {
  const code = normalise(c.req.param('code'));
  const candidates = candidatesFor(code);
  if (candidates.length === 0) {
    return c.json({ error: 'no known scheme accepts this number', code }, 404);
  }
  const scheme = candidates[0]!;
  const explanation = scheme.explain(code);
  const product = FALLBACK_PRODUCTS.find((p) => p.ean13 === code);
  return c.json({
    code,
    scheme: { id: scheme.id, name: scheme.name, family: scheme.family },
    valid: explanation.valid,
    expectedCheckDigit: explanation.computed,
    givenCheckDigit: explanation.given,
    product: product
      ? { name: product.name, sku: product.sku, price: product.price, currency: product.currency }
      : null,
    note: !explanation.valid
      ? `Arithmetic fails first: the ${scheme.name} check digit should be ${explanation.computed}, not ${explanation.given}.`
      : product
        ? 'Found in the mock catalogue.'
        : 'Arithmetically valid but not in the mock catalogue — a check digit never proves the number is assigned.',
  });
});

app.post('/api/scan', async (c) => {
  let raw = '';
  try {
    const payload = (await c.req.json()) as { code?: string };
    raw = payload.code ?? '';
  } catch {
    return c.json({ error: 'expected a JSON body: { "code": "..." }' }, 400);
  }

  const code = normalise(raw);
  const started = Date.now();
  await new Promise((resolve) => setTimeout(resolve, 120 + Math.random() * 260));
  const candidates = candidatesFor(code);

  if (candidates.length === 0) {
    const body: ScanResponse = {
      accepted: false,
      code,
      scheme: null,
      reason: 'no supported scheme accepts this length or alphabet',
      expected: null,
      given: null,
      latencyMs: Date.now() - started,
      checkedAt: new Date().toISOString(),
    };
    return c.json(body);
  }

  const scheme = schemeById(candidates[0]!.id);
  const explanation = scheme.explain(code);
  const accepted = explanation.valid;
  const body: ScanResponse = {
    accepted,
    code,
    scheme: { id: scheme.id, name: scheme.name, family: scheme.family },
    reason: accepted
      ? `check digit ${explanation.given} matches the ${scheme.name} rule`
      : `check digit ${explanation.given} rejected: ${scheme.name} expects ${explanation.computed}`,
    expected: explanation.computed,
    given: explanation.given,
    latencyMs: Date.now() - started,
    checkedAt: new Date().toISOString(),
  };
  return c.json(body);
});

app.notFound((c) => c.json({ error: 'not found', path: new URL(c.req.url).pathname }, 404));

export default app;
