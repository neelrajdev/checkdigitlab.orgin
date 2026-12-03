export interface ProductRecord {
  id: string;
  name: string;
  description: string;
  category: string;
  sku: string;
  ean13: string;
  price: number;
  currency: string;
  rating: number;
  inStock: boolean;
  imageUrl: string | null;
  checkDigit: string;
  checkValid: boolean;
  correctedEan13: string;
}

export interface CardRecord {
  id: string;
  pan: string;
  brand: string;
  brandLabel: string;
  holder: string;
  expMonth: number;
  expYear: number;
  cvv: string;
  luhnValid: boolean;
  lengthOk: boolean;
}

export type Source = 'live' | 'cache' | 'fallback';

export interface ListMeta {
  source: Source;
  upstream: string;
  upstreamStatus: number;
  ms: number;
  fetchedAt: string;
  note: string;
}

export interface ListResponse<T> {
  data: T[];
  meta: ListMeta;
}

export interface ScanResponse {
  accepted: boolean;
  code: string;
  scheme: { id: string; name: string; family: string } | null;
  reason: string;
  expected: string | null;
  given: string | null;
  latencyMs: number;
  checkedAt: string;
}

export interface HealthResponse {
  ok: boolean;
  service: string;
  version: string;
  schemes: { id: string; name: string; kind: string; lengths: number[] }[];
  upstreams: { name: string; url: string }[];
  time: string;
}
