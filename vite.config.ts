import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

/**
 * Extra hostnames the dev server may answer for, supplied per process, e.g.
 *   VITE_ALLOWED_HOSTS=the-preview-host npm run dev
 * Kept in the environment so no preview hostname has to live in this file.
 */
const extraHosts = (process.env.VITE_ALLOWED_HOSTS ?? '')
  .split(',')
  .map((host) => host.trim())
  .filter(Boolean);

export default defineConfig({
  plugins: [react()],
  server: {
    port: 3000,
    host: '0.0.0.0',
    ...(extraHosts.length > 0 ? { allowedHosts: extraHosts } : {}),
    proxy: {
      '/api': {
        target: 'http://127.0.0.1:8787',
        changeOrigin: false,
      },
    },
  },
  build: {
    outDir: 'dist',
    sourcemap: false,
    target: 'es2022',
  },
});
