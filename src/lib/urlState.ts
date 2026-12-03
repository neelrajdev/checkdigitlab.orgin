/**
 * The URL carries what a reader would need to reproduce the screen: which
 * section, which specimen, which scheme was pinned, and the simulation seed.
 * `#validate?code=4006381333931&scheme=ean13&seed=42` is a complete citation.
 */
export interface HashState {
  section: string;
  params: URLSearchParams;
}

export function readHash(hash: string = window.location.hash): HashState {
  const raw = hash.replace(/^#\/?/, '');
  const [section = '', query = ''] = raw.split('?');
  return { section, params: new URLSearchParams(query) };
}

export function writeHash(
  section: string,
  state: { code?: string | null; scheme?: string | null; seed?: number | null },
): void {
  const params = new URLSearchParams();
  if (state.code) params.set('code', state.code);
  if (state.scheme) params.set('scheme', state.scheme);
  if (state.seed !== null && state.seed !== undefined) params.set('seed', String(state.seed));
  const query = params.toString();
  const next = `#${section}${query ? `?${query}` : ''}`;
  // replaceState, not a hash assignment: typing a specimen must not build up
  // one back-button entry per keystroke.
  if (window.location.hash !== next) window.history.replaceState(null, '', next);
}

/** An absolute link to the current specimen, for the copy button and for citations. */
export function permalink(section: string, code: string, scheme: string | null, seed: number): string {
  const url = new URL(window.location.href);
  const params = new URLSearchParams();
  if (code) params.set('code', code);
  if (scheme) params.set('scheme', scheme);
  params.set('seed', String(seed));
  url.hash = `#${section}?${params.toString()}`;
  return url.toString();
}
