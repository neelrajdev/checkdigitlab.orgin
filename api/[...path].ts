import { handle } from 'hono/vercel';
import app from '../src/api/app';

/**
 * Vercel entry. The Edge runtime bundles the function into one module, so the same
 * Hono app the dev server and the Worker use is mounted here. vercel.json rewrites
 * every /api/* depth onto this file; the static build is served by Vercel itself.
 */
export const config = { runtime: 'edge' };

export default handle(app);
