/** Pomůcky testů souboje na dálku: skutečný Postgres v paměti se schématem z db/*.sql a prohlížeč bez prohlížeče. */
import { readdirSync, readFileSync } from 'node:fs'
import { PGlite } from '@electric-sql/pglite'
import { vychoziRozkaz, type Rozkaz, type StavBitvy } from '../src/jadro'
import type { Databaze, Radky } from '../src/souboj/server'
import type { Prostredi } from '../src/souboj/klient'
import { obsluzRequest } from '../src/souboj/vercel'

const DB = new URL('../db/', import.meta.url)
export async function databaze() {
  const pg = new PGlite()
  for (const f of readdirSync(DB).filter((x) => x.endsWith('.sql')).sort()) await pg.exec(readFileSync(new URL(f, DB), 'utf8'))
  /** všechny provedené příkazy i s hodnotami, na hledání klíčů */ const zaznam: { sql: string; hodnoty: unknown[]; radku: number }[] = []
  const db: Databaze = {
    dotaz: async (sql, hodnoty = []) => { const r = (await pg.query(sql, hodnoty)).rows as Radky; zaznam.push({ sql, hodnoty, radku: r.length }); return r },
    transakce: (d) => pg.transaction(async (t) => { const v: Radky[] = []; for (const x of d) { const r = (await t.query(x.sql, x.hodnoty ?? [])).rows as Radky; zaznam.push({ sql: x.sql, hodnoty: x.hodnoty ?? [], radku: r.length }); v.push(r) } return v }),
  }
  return { pg, db, zaznam }
}
export const WEB = 'https://hra.test'
export const novyKlic = () => Buffer.from(crypto.getRandomValues(new Uint8Array(32))).toString('base64url')
/** Pošle požadavek stejnou cestou jako Vercel; vrací stav, data a syrový text odpovědi. */
export const posilac = (db: Databaze) => async (cesta: string, o: { klic?: string; telo?: unknown; ip?: string; syrove?: string; hlavicky?: Record<string, string> } = {}) => {
  const telo = o.syrove ?? (o.telo === undefined ? undefined : JSON.stringify(o.telo))
  const r = await obsluzRequest(new Request(`${WEB}/api/souboj/${cesta}`, {
    method: telo === undefined ? 'GET' : 'POST', body: telo, headers: { 'x-real-ip': o.ip ?? '10.0.0.1', ...(telo === undefined ? {} : { 'Content-Type': 'application/json' }), ...(o.klic ? { Authorization: `Bearer ${o.klic}` } : {}), ...o.hlavicky },
  }), { db, tajne: 'test' })
  const text = await r.text()
  return { stav: r.status, text, data: JSON.parse(text) as any, hlavicky: r.headers }
}
/** Všichni vpřed do středu a pálit na nejbližšího; rychlé a dovede bitvu do konce. */
export function vpred(b: StavBitvy): Rozkaz[] {
  return b.svazy.filter((s) => s.strana === 'hrac' && s.stav === 'boj' && s.prilet <= b.kolo).map((s) => {
    const k = Math.min(1, 260 / (Math.hypot(s.poloha[0], s.poloha[2]) || 1))
    return { ...vychoziRozkaz(b, s.id), kam: { x: s.poloha[0] * (1 - k), z: s.poloha[2] * (1 - k), hladina: s.hladina }, postoj: 'utok' as const }
  })
}
/** Prohlížeč pro klienta: vlastní úložiště, ruční hodiny. `sit` jde vyměnit (výpadek, náhled bez serveru). */
export function prohlizec(db: Databaze, ip = '10.0.0.1') {
  const pamet = new Map<string, string>(), casovace = new Map<number, { f: () => void; kdy: number; ms: number }>()
  let cislo = 0, posun = 0, vidi = true, hlas = () => {}
  const o = { adresy: [] as { adresa: string; telo: string }[], sit: (a: string, i: RequestInit) => { const h = new Headers(i.headers); h.set('x-real-ip', ip); return obsluzRequest(new Request(a, { method: i.method, body: i.body, headers: h }), { db, tajne: 'test' }) } }
  const p: Prostredi = {
    fetch: (a, i) => { o.adresy.push({ adresa: a, telo: String(i.body ?? '') }); return o.sit(a, i) },
    uloziste: { getItem: (k) => pamet.get(k) ?? null, setItem: (k, v) => { pamet.set(k, v) } },
    viditelne: () => vidi, naViditelnost: (f) => { hlas = f; return () => { hlas = () => {} } }, nahodne: (n) => crypto.getRandomValues(new Uint8Array(n)), ted: () => Date.now() + posun, web: WEB,
    casovac: (f, ms) => { const c = ++cislo; casovace.set(c, { f, ms, kdy: Date.now() + posun + ms }); return () => { casovace.delete(c) } },
  }
  /** nejbližší naplánovaný dotaz v ms (vypršení spojení má 20 s a do čekání nepatří) */
  const dalsi = () => { const v = [...casovace.values()].filter((x) => x.ms !== 20_000).map((x) => x.ms); return v.length ? Math.min(...v) : null }
  return Object.assign(o, {
    p, pamet, dalsi, posunCas: (ms: number) => { posun += ms }, viditelnost: (v: boolean) => { vidi = v; hlas() },
    /** pustí naplánovaný dotaz hned a počká, až doběhne */
    async tik() { for (const [k, x] of [...casovace]) if (x.ms !== 20_000) { casovace.delete(k); x.f() } await klid() },
  })
}
/** Počká na doběhnutí toho, co běží na pozadí. */
export async function klid(ms = 60) { await new Promise((f) => setTimeout(f, ms)) }
