import { serve } from '@hono/node-server';
import app from './src/api/app';

const port = Number(process.env.PORT ?? 8787);

serve({ fetch: app.fetch, port, hostname: '0.0.0.0' }, (info) => {
  console.log(`[mock-api] listening on http://127.0.0.1:${info.port}`);
});
