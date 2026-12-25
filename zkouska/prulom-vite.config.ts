/** npx vite --config zkouska/prulom-vite.config.ts  (port 5423) */
import { fileURLToPath } from 'node:url'
import { defineConfig } from 'vite'
const tady = (p: string) => fileURLToPath(new URL(p, import.meta.url))
export default defineConfig({
  root: tady('..'), cacheDir: '/tmp/vite-prulom', esbuild: { jsx: 'automatic', jsxImportSource: 'preact' },
  server: { port: 5423, strictPort: true, hmr: false, watch: null },
})
