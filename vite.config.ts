import { readdirSync, readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import react from '@vitejs/plugin-react';
import { defineConfig } from 'vite';
import type { Plugin } from 'vite';

const dir = fileURLToPath(new URL('./levels/', import.meta.url));

/** levels/ stays at the root of the repository and is copied as it is, so levels remain plain files. */
function levels(): Plugin {
  return {
    name: 'levels',
    configureServer(server) {
      server.middlewares.use((req, res, next) => {
        const m = /\/levels\/([a-z0-9-]+\.json)(\?.*)?$/.exec(req.url ?? '');
        if (!m || !readdirSync(dir).includes(m[1])) return next();
        res.setHeader('content-type', 'application/json');
        res.end(readFileSync(dir + m[1]));
      });
    },
    generateBundle() {
      for (const f of readdirSync(dir)) if (f.endsWith('.json')) this.emitFile({ type: 'asset', fileName: `levels/${f}`, source: readFileSync(dir + f) });
    },
  };
}

export default defineConfig({
  base: './',
  plugins: [react(), levels()],
  build: { target: 'es2022', assetsInlineLimit: 0 },
});
