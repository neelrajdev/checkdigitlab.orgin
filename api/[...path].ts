import { handle } from '@hono/node-server/vercel';
import app from '../src/api/app';

/**
 * Vercel entry. A catch-all so /api/health, /api/cards/:pan and the rest all reach
 * the same Hono app the dev server and the Worker use - one implementation, three
 * runtimes. The static build is served by Vercel itself; only /api/* lands here.
 */
export default handle(app);
