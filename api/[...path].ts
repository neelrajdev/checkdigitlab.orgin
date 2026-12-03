import { handle } from 'hono/vercel';
import app from '../src/api/app';

/**
 * Vercel entry. The Edge runtime bundles the whole function, so the same Hono app
 * the dev server and the Worker use is mounted here as one module. vercel.json
 * rewrites every /api/* depth onto this file.
 */
export const config = { runtime: 'edge' };

const handler = handle(app);

export default async function entry(request: Request): Promise<Response> {
  try {
    return await handler(request);
  } catch (error) {
    const detail = error instanceof Error ? `${error.name}: ${error.message}` : String(error);
    return new Response(JSON.stringify({ probe: 'failed', detail }), {
      status: 500,
      headers: { 'content-type': 'application/json' },
    });
  }
}
