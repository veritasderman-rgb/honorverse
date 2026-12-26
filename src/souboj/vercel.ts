/** Napojení na Vercel a Neon: web Request → obsluz() → web Response. Do prohlížeče se nesmí dostat, volá ho jen api/souboj. */
import { createHash, createHmac } from 'node:crypto'
import { neon } from '@neondatabase/serverless'
import { NEJVIC_BAJTU, obsluz, type Databaze, type Radky } from './server'

/** Ovladač Neonu přes HTTP: jednotlivé příkazy a předem dané transakce. */
export function neonDatabaze(adresa: string): Databaze {
  const sql = neon(adresa)
  return {
    dotaz: async (text, hodnoty = []) => await sql.query(text, hodnoty) as Radky,
    transakce: async (d) => await sql.transaction(d.map((x) => sql.query(x.sql, x.hodnoty ?? []))) as Radky[],
  }
}
const odpoved = (stav: number, telo: unknown, hlavicky: Record<string, string> = {}) =>
  new Response(JSON.stringify(telo), { status: stav, headers: { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store', 'X-Content-Type-Options': 'nosniff', ...hlavicky } })

/** Tělo jen do 64 kB: čte se po kouskách a velké se zahodí hned, ne až celé v paměti. null = moc velké. */
async function precti(r: Request): Promise<string | null> {
  if (Number(r.headers.get('content-length') ?? 0) > NEJVIC_BAJTU) return null
  if (!r.body) return ''
  const kusy: Uint8Array[] = [], c = r.body.getReader()
  for (let n = 0; ;) {
    const { done, value } = await c.read()
    if (done) return Buffer.concat(kusy).toString('utf8')
    if ((n += value.byteLength) > NEJVIC_BAJTU) { void c.cancel().catch(() => {}); return null }
    kusy.push(value)
  }
}
/** Adresu odesílatele doplňuje Vercel sám, zvenku ji podvrhnout nejde. Dál jde jen osolený otisk. */
function otiskAdresy(r: Request, tajne: string): string {
  const ip = r.headers.get('x-real-ip') ?? r.headers.get('x-forwarded-for')?.split(',')[0].trim() ?? 'neznama'
  return createHmac('sha256', createHash('sha256').update(`limity|${tajne}`).digest()).update(ip).digest('base64url').slice(0, 22)
}

let spojeni: { adresa: string; db: Databaze } | null = null
/** `db` a `tajne` se zadávají jen v testu; v provozu se obojí bere z DATABASE_URL. */
export async function obsluzRequest(r: Request, o: { db?: Databaze; tajne?: string } = {}): Promise<Response> {
  const adresa = o.tajne ?? process.env.DATABASE_URL
  if (!adresa) return odpoved(503, { chyba: 'vypnuto', text: 'Souboj na dálku teď nejde.' })
  try {
    const db = o.db ?? (spojeni?.adresa === adresa ? spojeni : (spojeni = { adresa, db: neonDatabaze(adresa) })).db
    // jen JSON: cizí stránka tak nemůže obyčejným formulářem zakládat souboje jménem návštěvníka
    if (r.method === 'POST' && !r.headers.get('content-type')?.startsWith('application/json')) return odpoved(415, { chyba: 'typ', text: 'Čeká se JSON.' })
    const telo = r.method === 'POST' ? await precti(r) : ''
    if (telo === null) return odpoved(413, { chyba: 'velikost', text: 'Odeslaná data jsou moc velká.' })
    const url = new URL(r.url), kus = url.pathname.replace(/\/+$/, '').split('/').pop() ?? ''
    const v = await obsluz({
      // Vercel proměnnou část cesty [akce] přidává i do dotazu
      metoda: r.method, cesta: /^\w+$/.test(kus) ? kus : url.searchParams.get('akce') ?? '', hledani: url.searchParams, telo, opravneni: r.headers.get('authorization'), adresa: otiskAdresy(r, adresa),
    }, db, (druh) => console.error('souboj', druh))
    return odpoved(v.stav, v.telo, v.hlavicky)
  } catch (e) {
    console.error('souboj', e instanceof Error ? e.name : 'chyba')
    return odpoved(500, { chyba: 'server', text: 'Na serveru se něco pokazilo. Zkus to za chvíli.' })
  }
}
