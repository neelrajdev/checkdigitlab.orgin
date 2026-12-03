import { useCallback, useEffect, useRef, useState } from 'react';

export interface ApiState<T> {
  loading: boolean;
  data: T | null;
  error: string | null;
  reload: () => void;
}

// Last good payload per path: a remounting view paints data instead of a spinner,
// then revalidates in the background.
const responseCache = new Map<string, unknown>();

export function useApi<T>(path: string | null): ApiState<T> {
  const [loading, setLoading] = useState(false);
  const [data, setData] = useState<T | null>(() => (path ? ((responseCache.get(path) as T | undefined) ?? null) : null));
  const [error, setError] = useState<string | null>(null);
  const [nonce, setNonce] = useState(0);
  const abort = useRef<AbortController | null>(null);

  useEffect(() => {
    if (!path) {
      setData(null);
      setLoading(false);
      return;
    }
    const cached = responseCache.get(path);
    if (cached !== undefined) setData(cached as T);

    abort.current?.abort();
    const controller = new AbortController();
    abort.current = controller;
    setLoading(cached === undefined);
    setError(null);

    fetch(path, { signal: controller.signal })
      .then(async (response) => {
        if (!response.ok) throw new Error(`${response.status} ${response.statusText}`);
        return (await response.json()) as T;
      })
      .then((json) => {
        if (!controller.signal.aborted) {
          responseCache.set(path, json);
          setData(json);
          setLoading(false);
        }
      })
      .catch((cause: unknown) => {
        if (controller.signal.aborted) return;
        setError(cause instanceof Error ? cause.message : 'request failed');
        setLoading(false);
      });

    return () => controller.abort();
  }, [path, nonce]);

  const reload = useCallback(() => setNonce((n) => n + 1), []);
  return { loading, data, error, reload };
}

export interface RequestResult<T> {
  data: T;
  ms: number;
  status: number;
  path: string;
  method: string;
}

export async function requestJson<T>(path: string, method = 'GET', body?: unknown): Promise<RequestResult<T>> {
  const started = performance.now();
  const response = await fetch(path, {
    method,
    headers: body ? { 'content-type': 'application/json' } : undefined,
    body: body ? JSON.stringify(body) : undefined,
  });
  const data = (await response.json()) as T;
  return { data, status: response.status, ms: Math.round(performance.now() - started), path, method };
}
