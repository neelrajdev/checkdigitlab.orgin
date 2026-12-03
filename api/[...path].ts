import { handle } from 'hono/vercel';
import app from '../src/api/app';

/**
 * Vercel entry. Vercel's Node functions take a Web handler per method, so the same
 * Hono app the dev server and the Worker use is mounted once and exported for each
 * verb. vercel.json rewrites every /api/* depth onto this file.
 */
const handler = handle(app);

const safe = async (request: Request): Promise<Response> => {
  try {
    return await handler(request);
  } catch (error) {
    const detail = error instanceof Error ? `${error.name}: ${error.message}` : String(error);
    return new Response(JSON.stringify({ probe: 'failed', detail }), {
      status: 500,
      headers: { 'content-type': 'application/json' },
    });
  }
};

export const GET = safe;
export const HEAD = safe;
export const POST = safe;
export const PUT = safe;
export const PATCH = safe;
export const DELETE = safe;
export const OPTIONS = safe;
