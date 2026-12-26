/** npx vite --config zkouska/ui-vite.config.ts  (port 5413). FALESNY=1 nahradí příběh zkušebním. */
import { fileURLToPath } from 'node:url'
import { defineConfig } from 'vite'
const tady = (p: string) => fileURLToPath(new URL(p, import.meta.url))
export default defineConfig({
  root: tady('..'),
  esbuild: { jsx: 'automatic', jsxImportSource: 'preact' },
  resolve: { alias: process.env.FALESNY ? [{ find: /^.*\/hra\/rizeni$/, replacement: tady('./ui-rizeni.ts') }] : [] },
  // bez sledování souborů: cizí zápisy nesmí znovu načíst stránku uprostřed zkoušky (po úpravě server restartuj)
  server: { port: 5413, strictPort: true, hmr: false, watch: null },
})
