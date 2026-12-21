/**
 * Service worker — offline hraní a instalace na plochu (PWA).
 * Dvě cache:
 *  - APP (verzovaná): skořápka, tj. HTML, manifest a hashované JS/CSS z buildu.
 *    Naplní se celá při instalaci, stará se smaže až po aktivaci nové.
 *  - MEDIA (trvalá): obrázky, audio a další nehashované soubory z public/.
 *    Stale-while-revalidate: vrátí se z cache a na pozadí se obnoví.
 * Navigace je network-first (čerstvý index po deployi).
 * Hra nemá serverové závislosti — po prvním načtení běží offline.
 */
// verzi i seznam skořápky doplní build (plugin ve vite.config.ts)
const APP = 'wob-app-__BUILD_ID__'
const MEDIA = 'wob-media'
const PRECACHE = ['__PRECACHE__']

const isApp = (path) => path.startsWith('/assets/') || path === '/manifest.webmanifest'
// Vary ignorujeme: moduly se žádají s Origin, precache bez něj
const MATCH = { ignoreVary: true }

/** uloží jen PLNOU 200 odpověď; selhání cache (kvóta apod.) nesmí shodit síťovou odpověď */
async function store(cache, req, res) {
  if (res.status !== 200) return
  try { await cache.put(req, res.clone()) } catch { /* necachovatelná odpověď */ }
}

self.addEventListener('install', (e) => {
  e.waitUntil((async () => {
    const cache = await caches.open(APP)
    // když se něco nestáhne, instalace selže a dál slouží stará verze
    await cache.addAll(PRECACHE.map((url) => new Request(url, { cache: 'reload' })))
    await self.skipWaiting()
  })())
})

self.addEventListener('activate', (e) => {
  e.waitUntil((async () => {
    const old = (await caches.keys())
      .filter((key) => key.startsWith('wob-') && key !== APP && key !== MEDIA)
    // jednorázový přechod z jediné cache wob-v1: stažená média přenes, ať fungují offline
    if (old.includes('wob-v1')) {
      try {
        const from = await caches.open('wob-v1')
        const to = await caches.open(MEDIA)
        for (const req of await from.keys()) {
          const path = new URL(req.url).pathname
          if (!/^\/(img|audio|vid)\//.test(path)) continue
          const res = await from.match(req)
          if (res) await store(to, req, res)
        }
      } catch { /* přenos je jen úspora, média se případně stáhnou znovu */ }
    }
    for (const key of old) await caches.delete(key)
    await self.clients.claim()
  })())
})

self.addEventListener('fetch', (e) => {
  const req = e.request
  if (req.method !== 'GET') return
  const url = new URL(req.url)
  if (url.origin !== self.location.origin) return
  // skripty a sběr statistik Vercelu necháváme síti
  if (url.pathname.startsWith('/_vercel/')) return

  if (req.mode === 'navigate') {
    // navigace: network-first, offline fallback z cache
    e.respondWith((async () => {
      const cache = await caches.open(APP)
      try {
        const fresh = await fetch(req)
        await store(cache, req, fresh)
        return fresh
      } catch {
        // /analytika je na serveru rewrite na analytika.html; query (?mission=) ignoruj
        const page = url.pathname === '/analytika' ? '/analytika.html' : url.pathname
        return (await cache.match(req, MATCH))
          ?? (await cache.match(page, { ...MATCH, ignoreSearch: true }))
          ?? (await cache.match('/', MATCH))
          ?? Response.error()
      }
    })())
    return
  }

  // media/range požadavky (video briefingy) NEcachovat — server je servíruje
  // po částech (HTTP 206) a Cache API partial odpovědi neumí; jinak by
  // cache.put selhal a video by se nepřehrálo (fallback na obrázek)
  if (req.headers.has('range')) {
    e.respondWith(fetch(req))
    return
  }

  if (isApp(url.pathname)) {
    // skořápka: cache-first (hashované soubory se nemění)
    e.respondWith((async () => {
      const cache = await caches.open(APP)
      const hit = await cache.match(req, MATCH)
      if (hit) return hit
      const res = await fetch(req)
      await store(cache, req, res)
      return res
    })())
    return
  }

  // média: stale-while-revalidate
  e.respondWith((async () => {
    const cache = await caches.open(MEDIA)
    const hit = await cache.match(req, MATCH)
    const refresh = fetch(req).then(async (res) => {
      await store(cache, req, res)
      return res
    })
    if (!hit) return refresh
    e.waitUntil(refresh.catch(() => { /* offline: zůstává uložená verze */ }))
    return hit
  })())
})
