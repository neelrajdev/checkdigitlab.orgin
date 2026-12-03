import { handle } from '@hono/node-server/vercel';
import app from '../src/api/app';

/** Node-runtime variant of the same entry, used to compare runtimes. */
export default handle(app);
