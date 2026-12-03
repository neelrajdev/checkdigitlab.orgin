import app from './src/api/app';

interface Env {
  ASSETS?: { fetch(request: Request): Promise<Response> };
}

/**
 * Cloudflare Worker entry: /api/* goes to the Hono mock API, everything else to the
 * static build. Nothing here is needed for local development, but it keeps the app
 * deployable without rewriting the server.
 */
export default {
  async fetch(request: Request, env: Env): Promise<Response> {
    const url = new URL(request.url);
    if (url.pathname.startsWith('/api')) {
      return app.fetch(request);
    }
    if (env.ASSETS) {
      const response = await env.ASSETS.fetch(request);
      if (response.status !== 404) return response;
      return env.ASSETS.fetch(new Request(new URL('/', url.origin), request));
    }
    return new Response('Not found', { status: 404 });
  },
};
