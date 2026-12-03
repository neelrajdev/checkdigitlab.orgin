import { useCallback, useEffect, useState } from 'react';
import { Badge, Empty, Panel } from '../components/ui';
import { useApi, requestJson, type RequestResult } from '../lib/useApi';
import type { CardRecord, HealthResponse, ListMeta, ListResponse, ProductRecord } from '../api/types';
import { BarcodeSvg } from '../components/BarcodeSvg';

interface Endpoint {
  method: 'GET' | 'POST';
  path: string;
  description: string;
  body?: unknown;
  key: string;
}

function SourceBadge({ meta }: { meta: ListMeta }) {
  const tone = meta.source === 'live' ? 'ok' : meta.source === 'cache' ? 'accent' : 'warn';
  return <Badge tone={tone}>{meta.source === 'live' ? 'live upstream' : meta.source === 'cache' ? 'served from cache' : 'bundled fallback'}</Badge>;
}

// Held across mounts so coming back to this section does not flash "No request yet".
let sessionEntries: RequestResult<unknown>[] = [];

export function ApiView({ code, onLoad }: { code: string; onLoad: (value: string) => void }) {
  const health = useApi<HealthResponse>('/api/health');
  const [entries, setEntries] = useState<RequestResult<unknown>[]>(() => sessionEntries);
  const [active, setActive] = useState(0);
  const [busy, setBusy] = useState<string | null>(null);
  const [failure, setFailure] = useState<string | null>(null);

  const send = useCallback(async (path: string, method: 'GET' | 'POST' = 'GET', body?: unknown) => {
    setBusy(`${method} ${path}`);
    setFailure(null);
    try {
      const result = await requestJson<unknown>(path, method, body);
      setEntries((current) => {
        const next = [result, ...current].slice(0, 15);
        sessionEntries = next;
        return next;
      });
      setActive(0);
    } catch (cause) {
      setFailure(cause instanceof Error ? cause.message : 'request failed');
    } finally {
      setBusy(null);
    }
  }, []);

  useEffect(() => {
    void send('/api/products?category=electronics&count=5&currency=INR&seed=42');
    void send('/api/cards?brand=visa&count=5&seed=42');
  }, [send]);

  const endpoints: Endpoint[] = [
    { key: 'health', method: 'GET', path: '/api/health', description: 'Service metadata, supported schemes and upstream URLs.' },
    {
      key: 'products',
      method: 'GET',
      path: '/api/products?category=electronics&count=5&currency=INR&seed=42',
      description: 'Dummy barcode catalogue, proxied from randomapi.dev and re-checked digit by digit server-side.',
    },
    {
      key: 'cards',
      method: 'GET',
      path: '/api/cards?brand=visa&count=5&seed=42',
      description: 'Fictional card numbers with the Luhn verdict computed on the server.',
    },
    {
      key: 'barcode',
      method: 'GET',
      path: `/api/barcodes/${code || '4006381333931'}`,
      description: 'Catalogue lookup for the current specimen — a valid check digit is not an assignment.',
    },
    {
      key: 'scan',
      method: 'POST',
      path: '/api/scan',
      description: 'The mock till: re-verifies a number server-side with realistic latency and answers accept or reject.',
      body: { code },
    },
  ];

  const current = entries[active];
  const productsEntry = entries.find((entry) => entry.path.startsWith('/api/products')) as
    | RequestResult<ListResponse<ProductRecord>>
    | undefined;
  const cardsEntry = entries.find((entry) => entry.path.startsWith('/api/cards')) as
    | RequestResult<ListResponse<CardRecord>>
    | undefined;

  return (
    <div className="stack">
      <Panel
        eyebrow="mock api"
        title="All the data is fetched, not hardcoded"
        actions={
          <div className={`status ${health.data?.ok ? 'is-live' : health.error ? 'is-down' : ''}`}>
            <span className="status__dot" />
            {health.data ? `online · ${health.data.schemes.length} engines` : health.error ? 'offline' : 'connecting…'}
          </div>
        }
      >
        <p className="prose">
          The UI runs in the browser, the mock backend runs in Node behind the same origin. Card numbers and barcodes
          come from randomapi.dev through this server, which re-validates every record before handing it over — so the
          app still works from its bundled fallback when the upstream is unreachable.
        </p>

        <ul className="endpoints">
          {endpoints.map((endpoint) => (
            <li key={endpoint.key}>
              <span className={`method method--${endpoint.method.toLowerCase()}`}>{endpoint.method}</span>
              <code className="endpoints__path">{endpoint.path}</code>
              <span className="endpoints__desc">{endpoint.description}</span>
              <button
                type="button"
                className="btn btn--tiny"
                disabled={busy !== null}
                onClick={() => send(endpoint.path, endpoint.method, endpoint.body)}
              >
                {busy === `${endpoint.method} ${endpoint.path}` ? 'sending…' : 'send'}
              </button>
            </li>
          ))}
        </ul>

        {failure && <p className="error">Request failed: {failure}</p>}
      </Panel>

      <div className="grid grid--split">
        <Panel
          eyebrow="response"
          title={current ? `${current.method} ${current.path}` : 'No request yet'}
          actions={current ? <Badge tone={current.status < 400 ? 'ok' : 'bad'}>{current.status}</Badge> : undefined}
        >
          {!current ? (
            <Empty>Send a request to see the payload.</Empty>
          ) : (
            <>
              <div className="response__meta">
                <span>{current.ms} ms round trip</span>
                {isList(current.data) && <SourceBadge meta={current.data.meta} />}
              </div>
              {isList(current.data) && <p className="response__note">{current.data.meta.note}</p>}
              <pre className="json" key={`${current.path}-${current.status}`}>
                {JSON.stringify(current.data, null, 2)}
              </pre>
            </>
          )}
          {entries.length > 1 && (
            <div className="history">
              <span className="eyebrow">recent</span>
              {entries.map((entry, index) => (
                <button
                  key={`${entry.path}-${index}`}
                  type="button"
                  className={`history__item ${index === active ? 'is-active' : ''}`}
                  onClick={() => setActive(index)}
                >
                  {entry.method} {entry.path.replace('/api/', '')}
                  <span>{entry.ms}ms</span>
                </button>
              ))}
            </div>
          )}
        </Panel>

        <Panel eyebrow="loaded data" title="Catalogue and cards" actions={<Badge tone="neutral">dummy only</Badge>}>
          <div className="catalogue">
            <div className="catalogue__section">
              <span className="eyebrow">barcodes</span>
              {!productsEntry ? (
                <Empty>Loading products…</Empty>
              ) : (
                productsEntry.data.data.map((product) => (
                  <div className="product" key={product.id}>
                    <div className="product__bar">
                      <BarcodeSvg code={product.ean13} height={54} />
                    </div>
                    <div className="product__body">
                      <div className="product__name">{product.name}</div>
                      <div className="product__meta mono">
                        {product.ean13} · {product.currency} {product.price.toFixed(2)}
                      </div>
                      <div className="product__badges">
                        <Badge tone={product.checkValid ? 'ok' : 'bad'}>
                          {product.checkValid ? 'check digit valid' : `invalid → ${product.correctedEan13.slice(-1)}`}
                        </Badge>
                        <button type="button" className="btn btn--tiny" onClick={() => onLoad(product.ean13)}>
                          load
                        </button>
                      </div>
                    </div>
                  </div>
                ))
              )}
            </div>

            <div className="catalogue__section">
              <span className="eyebrow">card numbers</span>
              {!cardsEntry ? (
                <Empty>Loading cards…</Empty>
              ) : (
                cardsEntry.data.data.map((card) => (
                  <div className="mini-card" key={card.id}>
                    <div className="mini-card__top">
                      <span className="mini-card__brand">{card.brandLabel}</span>
                      <Badge tone={card.luhnValid ? 'ok' : 'bad'}>{card.luhnValid ? 'luhn ok' : 'luhn fails'}</Badge>
                    </div>
                    <div className="mini-card__pan mono">{card.pan.replace(/(.{4})/g, '$1 ').trim()}</div>
                    <div className="mini-card__foot">
                      <span>{card.holder}</span>
                      <button type="button" className="btn btn--tiny" onClick={() => onLoad(card.pan)}>
                        load
                      </button>
                    </div>
                  </div>
                ))
              )}
            </div>
          </div>
        </Panel>
      </div>
    </div>
  );
}

function isList(value: unknown): value is ListResponse<unknown> {
  return typeof value === 'object' && value !== null && Array.isArray((value as { data?: unknown }).data) && 'meta' in value;
}
