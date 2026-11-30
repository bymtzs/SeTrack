import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

/**
 * `VITE_BASE_PATH` permite publicar em subpasta (GitHub Pages, por exemplo:
 * `/SeTrack/`). Sem a variável, dev e build locais continuam na raiz.
 * Lido via globalThis para não exigir @types/node no projeto.
 */
const env = (globalThis as { process?: { env?: Record<string, string | undefined> } }).process?.env;

export default defineConfig({
  base: env?.VITE_BASE_PATH || '/',
  plugins: [react()],
  server: {
    host: '127.0.0.1',
    port: 5173,
  },
  build: {
    outDir: 'dist',
    chunkSizeWarningLimit: 1200,
  },
});
