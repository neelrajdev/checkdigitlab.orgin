export default async function handler(req: any, res: any) {
  try {
    const { getRequestListener } = await import('@hono/node-server');
    const app = (await import('../src/api/app')).default;
    await getRequestListener(app.fetch)(req, res);
  } catch (error) {
    res.statusCode = 500;
    res.setHeader('content-type', 'application/json');
    res.end(
      JSON.stringify({
        probe: 'failed',
        detail: error instanceof Error ? `${error.name}: ${error.message}` : String(error),
        stack: error instanceof Error ? error.stack?.split('\n').slice(0, 8) : null,
      }),
    );
  }
}
