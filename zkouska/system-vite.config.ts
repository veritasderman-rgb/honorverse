/** Skutečná hra i zkušební stránka mapy. npx vite build --config zkouska/system-vite.config.ts, pak npx vite preview se stejným configem (port 5437) */
import { fileURLToPath } from 'node:url'
import { defineConfig } from 'vite'
const tady = (p: string) => fileURLToPath(new URL(p, import.meta.url))
export default defineConfig({
  root: tady('..'), cacheDir: '/tmp/vite-system', esbuild: { jsx: 'automatic', jsxImportSource: 'preact' },
  build: { outDir: '/tmp/dist-system', emptyOutDir: true, minify: false, rollupOptions: { input: [tady('../index.html'), tady('./system.html')] } },
  preview: { port: 5437, strictPort: true },
})
