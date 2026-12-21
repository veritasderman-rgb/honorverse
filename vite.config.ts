/**
 * Vícestránkový build: hra (index.html) + analytický dashboard
 * (analytika.html → /analytika přes rewrite ve vercel.json).
 */
import { defineConfig, type Plugin } from 'vite'
import { fileURLToPath } from 'node:url'
import { readFileSync, writeFileSync } from 'node:fs'
import { resolve } from 'node:path'

/**
 * Verze cache service workeru: hash commitu z Vercelu, jinak čas buildu.
 * public/sw.js Vite jen kopíruje, takže zástupný řetězec nahradíme až v dist.
 */
function swCacheVersion(): Plugin {
  const placeholder = '__BUILD_ID__'
  let swPath = ''
  return {
    name: 'sw-cache-version',
    apply: 'build',
    configResolved(config) {
      swPath = resolve(config.root, config.build.outDir, 'sw.js')
    },
    closeBundle() {
      const source = readFileSync(swPath, 'utf8')
      if (!source.includes(placeholder)) {
        throw new Error(`sw.js neobsahuje ${placeholder}, verzi cache nelze doplnit`)
      }
      const id = process.env.VERCEL_GIT_COMMIT_SHA?.slice(0, 12) || Date.now().toString(36)
      writeFileSync(swPath, source.replaceAll(placeholder, id))
    },
  }
}

export default defineConfig({
  plugins: [swCacheVersion()],
  build: {
    rollupOptions: {
      input: {
        main: fileURLToPath(new URL('./index.html', import.meta.url)),
        analytika: fileURLToPath(new URL('./analytika.html', import.meta.url)),
      },
    },
  },
})
