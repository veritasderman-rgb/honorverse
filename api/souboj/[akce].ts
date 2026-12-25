/**
 * Souboj na dálku na Vercelu. Jen obálka, všechno je v src/souboj/server.ts.
 * Vercel soubory nebalí do jednoho, jen je přeloží; Node pak bez přípony nenajde './jadro'. Proto si je tu dohledá sám
 * a server se načítá až potom. Potřebuje Node 22.15 nebo novější.
 */
import { registerHooks } from 'node:module'

registerHooks({
  resolve(co, kde, dalsi) {
    try { return dalsi(co, kde) } catch (e) {
      if (!co.startsWith('.')) throw e
      try { return dalsi(`${co}.js`, kde) } catch { return dalsi(`${co}/index.js`, kde) }
    }
  },
})
const { obsluzRequest } = await import('../../src/souboj/vercel')

export const GET = (r: Request) => obsluzRequest(r)
export const POST = (r: Request) => obsluzRequest(r)
