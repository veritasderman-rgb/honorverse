/**
 * Samostatná stránka s ukázkou bojové kamery (mimo produkční build hry).
 * Relativní cesty, žádné cizí domény — výstup jde otevřít z libovolné složky serveru.
 */
import { defineConfig, type Plugin } from 'vite'
import { cpSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import { resolve } from 'node:path'

const koren = fileURLToPath(new URL('.', import.meta.url))
let vystup = ''
const modely: Plugin = {
  name: 'modely-do-ukazky',
  apply: 'build',
  configResolved(c) { vystup = resolve(c.root, c.build.outDir) },
  closeBundle() {
    for (const s of ['models', 'img/povrch']) cpSync(resolve(koren, 'public', s), resolve(vystup, s), { recursive: true })
  },
}

export default defineConfig(({ command }) => ({
  root: resolve(koren, 'ukazky'),
  base: './',
  publicDir: command === 'serve' ? resolve(koren, 'public') : false,
  plugins: [modely],
  build: { target: 'es2022', emptyOutDir: true, outDir: resolve(koren, 'dist-ukazky') },
}))
