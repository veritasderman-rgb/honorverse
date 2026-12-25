/// <reference types="vitest/config" />
import { defineConfig } from 'vite'
export default defineConfig({
  esbuild: { jsx: 'automatic', jsxImportSource: 'preact' },
  test: { testTimeout: 30_000 },
  build: { chunkSizeWarningLimit: 900 },
})
