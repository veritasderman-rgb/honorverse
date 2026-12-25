/// <reference types="vitest/config" />
/**
 * Vícestránkový build: hra (index.html) + analytický dashboard
 * (analytika.html → /analytika přes rewrite ve vercel.json).
 */
import { defineConfig, type Plugin } from 'vite'
import { fileURLToPath } from 'node:url'
import { readdirSync, readFileSync, writeFileSync } from 'node:fs'
import { resolve } from 'node:path'

/**
 * Doplní do service workeru verzi cache (hash commitu z Vercelu, jinak čas
 * buildu) a seznam souborů skořápky k předcachování. public/sw.js Vite jen
 * kopíruje, takže zástupné řetězce nahradíme až v dist.
 */
function swBuildInfo(): Plugin {
  let outDir = ''
  return {
    name: 'sw-build-info',
    apply: 'build',
    configResolved(config) {
      outDir = resolve(config.root, config.build.outDir)
    },
    closeBundle() {
      const swPath = resolve(outDir, 'sw.js')
      const id = process.env.VERCEL_GIT_COMMIT_SHA?.slice(0, 12) || Date.now().toString(36)
      const precache = [
        '/', '/index.html', '/analytika.html', '/manifest.webmanifest',
        // 3D bojové kamery se stahuje až při prvním záběru, ne s instalací
        ...readdirSync(resolve(outDir, 'assets'))
          .filter((file) => !/^(bojkamera|scena|telesa)/.test(file))
          .map((file) => `/assets/${file}`),
      ]
      let source = readFileSync(swPath, 'utf8')
      for (const [placeholder, value] of [
        ['__BUILD_ID__', id],
        ["['__PRECACHE__']", JSON.stringify(precache)],
      ]) {
        if (!source.includes(placeholder)) {
          throw new Error(`sw.js neobsahuje ${placeholder}`)
        }
        source = source.replace(placeholder, () => value)
      }
      writeFileSync(swPath, source)
    },
  }
}

export default defineConfig({
  // dlouhé simulace misí se na sdíleném stroji do výchozích pěti sekund nevejdou
  test: { testTimeout: 30_000 },
  plugins: [swBuildInfo()],
  build: {
    // three.js má přes 500 kB záměrně: je v samostatném líném balíku
    chunkSizeWarningLimit: 800,
    rollupOptions: {
      output: {
        chunkFileNames: (chunk) => chunk.moduleIds.some((id) => /\/bojkamera\/scena|node_modules\/three\//.test(id))
          ? 'assets/bojkamera-[hash].js' : 'assets/[name]-[hash].js',
      },
      input: {
        main: fileURLToPath(new URL('./index.html', import.meta.url)),
        analytika: fileURLToPath(new URL('./analytika.html', import.meta.url)),
      },
    },
  },
})
