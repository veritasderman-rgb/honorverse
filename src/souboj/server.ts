/**
 * Server souboje na dálku, nezávislý na Vercelu i na databázovém ovladači.
 * Neon přes HTTP neumí rozepsanou transakci: každý zápis je proto jeden příkaz s podmínkou (kolo, fáze, lhůta) a RETURNING.
 * Kdo podmínku nesplní, nezapíše nic a jen si přečte, co mezitím udělal ten druhý.
 */
import { createHash, randomInt, timingSafeEqual } from 'node:crypto'
import type { Rozkaz, StavBitvy } from '../jadro/typy'
import { Chyba, id as overId, jeId, jmeno as overJmeno, kolo as overKolo, nastaveni as overNastaveni, objekt, odevzdane, veta as overVetu } from './overeni'
import { pohledRozestaveni, pohledStavu, pohledZaznamu } from './pohled'
import { cista, KDO, otisk, prehrajKolo, proHrace, spoctiKolo, spojRozestaveni, stabPresuny, stabRozkazy, ukonci, verzePravidel, zalozStav, zmeskani, type Kdo } from './pravidla'
import type { BezeZmeny, DuvodKonce, FazeSouboje, NastaveniSouboje, Odevzdane, PohledKola, PohledSouboje, Pozvanka, Veta } from './typy'
import { zrcadloZaznamu } from './zrcadlo'

export type Radky = Record<string, unknown>[]
export interface Dotaz { sql: string; hodnoty?: unknown[] }
export interface Databaze {
  dotaz(sql: string, hodnoty?: unknown[]): Promise<Radky>
  /** předem dané příkazy v jedné transakci; výsledky ve stejném pořadí */ transakce(dotazy: Dotaz[]): Promise<Radky[]>
}
export interface Pozadavek {
  metoda: string
  /** poslední část adresy: zalozit, pripojit, stav, kolo, rozkazy, veta, vzdat, odveta */ cesta: string
  hledani: URLSearchParams
  telo: string
  /** hlavička Authorization */ opravneni: string | null
  /** osolený otisk adresy, nikdy adresa sama */ adresa: string
}
export interface Odpoved { stav: number; telo: unknown; hlavicky?: Record<string, string> }

export const NEJVIC_BAJTU = 64 * 1024
/** Kolik požadavků z jedné adresy: všech za minutu a založených soubojů za hodinu. */
export const LIMIT = { minuta: 150, zalozeni: 12 }
/** Lhůta se zavře přesně, dopočítává se až o chvíli později: rozkaz odeslaný na poslední chvíli už je v tabulce. */
const REZERVA_S = 3
const HLASKY: Record<number, string> = { 401: 'K tomuhle souboji nemáš klíč.', 404: 'Takový souboj tu není. Možná už vypršel.', 405: 'Tohle server neumí.', 413: 'Odeslaná data jsou moc velká.', 429: 'Moc požadavků najednou. Zkus to za chvíli.' }
const chyba = (stav: number, kod: string, text = HLASKY[stav] ?? 'Nejde to.') => new Chyba(stav, kod, text)

/** Souboj bez velkých dat: stačí na oprávnění, na čekání i na rozhodnutí, jestli je co počítat. */
interface Radek {
  id: string; verze: string; nastaveni: NastaveniSouboje & { seed: number; duvod?: DuvodKonce; /** poslední věta hráčů a, b; t = kolikátá, ať se pozná i zopakovaná */ va?: Veta & { t: number }; vb?: Veta & { t: number } }; faze: FazeSouboje; kolo: number
  jmeno_a: string; jmeno_b: string | null; ka: string; kb: string | null; zmeskal_a: number; zmeskal_b: number
  termin: number | null; prosel: boolean; ted: number; vitez: Kdo | '0' | null; odveta: string | null; oa: boolean; ob: boolean; kol: number
}
const RADEK = `SELECT s.id, s.verze_pravidel AS verze, s.nastaveni, s.faze, s.kolo, s.jmeno_a, s.jmeno_b, encode(s.klic_a, 'hex') AS ka, encode(s.klic_b, 'hex') AS kb,
  s.zmeskal_a, s.zmeskal_b, extract(epoch FROM s.termin)::float8 AS termin, coalesce(s.termin + interval '${REZERVA_S} seconds' < now(), false) AS prosel, extract(epoch FROM now())::float8 AS ted, s.vitez, s.odveta,
  EXISTS (SELECT 1 FROM souboje_rozkazy r WHERE r.souboj = s.id AND r.kolo = s.kolo AND r.strana = 'a') AS oa,
  EXISTS (SELECT 1 FROM souboje_rozkazy r WHERE r.souboj = s.id AND r.kolo = s.kolo AND r.strana = 'b') AS ob,
  (SELECT count(*)::int FROM souboje_kola k WHERE k.souboj = s.id) AS kol
  FROM souboje s WHERE s.id = $1`
const POCITADLO = `INSERT INTO souboje_limity (kdo, okno) VALUES ($1, date_trunc($2, now())) ON CONFLICT (kdo, okno) DO UPDATE SET pocet = souboje_limity.pocet + 1 RETURNING pocet`

/** Vyřídí požadavek. Nikdy nevyhodí výjimku a ven nepustí vnitřní chybu; `hlas` dostane jen její druh, žádná data. */
export async function obsluz(p: Pozadavek, db: Databaze, hlas: (druh: string) => void = () => {}): Promise<Odpoved> {
  try {
    const telo = await vyrid(p, db)
    return { stav: 200, telo }
  } catch (e) {
    if (e instanceof Chyba) return { stav: e.stav, telo: { chyba: e.kod, text: e.message }, ...(e.stav === 429 ? { hlavicky: { 'Retry-After': '30' } } : {}) }
    hlas(`${p.cesta}: ${e instanceof Error ? e.name : 'chyba'} ${String((e as { code?: unknown } | null)?.code ?? '').slice(0, 8)}`)
    return { stav: 500, telo: { chyba: 'server', text: 'Na serveru se něco pokazilo. Zkus to za chvíli.' } }
  }
}

const CESTY: Record<string, 'GET' | 'POST'> = { zalozit: 'POST', pripojit: 'POST', stav: 'GET', kolo: 'GET', rozkazy: 'POST', veta: 'POST', vzdat: 'POST', odveta: 'POST' }
async function vyrid(p: Pozadavek, db: Databaze): Promise<unknown> {
  if (!Object.hasOwn(CESTY, p.cesta)) throw chyba(404, 'cesta', HLASKY[405])
  if (CESTY[p.cesta] !== p.metoda) throw chyba(405, 'metoda')
  if (Buffer.byteLength(p.telo) > NEJVIC_BAJTU) throw chyba(413, 'velikost')
  const klic = otiskKlice(p.opravneni)
  if (p.metoda === 'GET') {
    const id = overId(p.hledani.get('id'))
    const r = await nacti(db, id, p.adresa)
    if (p.cesta === 'stav' && !p.opravneni) return pozvanka(r)
    const kdo = hrac(r, klic)
    if (p.cesta === 'kolo') return kolo(db, r, kdo, overKolo(Number(p.hledani.get('kolo') ?? NaN)))
    return pohled(db, await posun(db, r), kdo, p.hledani.get('znam'))
  }
  let telo: unknown
  try { telo = JSON.parse(p.telo) } catch { throw chyba(400, 'vstup', 'Data nejsou čitelná.') }
  if (p.cesta === 'zalozit') {
    const o = objekt(telo, 'požadavek', ['jmeno', 'nastaveni']), j = overJmeno(o.jmeno), n = overNastaveni(o.nastaveni)
    if (!klic) throw chyba(401, 'klic')
    await smiZalozit(db, p.adresa)
    const id = noveId()
    await db.transakce([...UKLID, { sql: `INSERT INTO souboje ${SLOUPCE} VALUES ${HODNOTY}`, hodnoty: hodnoty(id, n, j, klic) }])
    return pohled(db, await znovu(db, id), 'a')
  }
  const NAVIC: Record<string, [string[], string[]]> = { pripojit: [['jmeno'], []], rozkazy: [['kolo'], ['presuny', 'rozkazy', 'sestava']], veta: [['veta'], []], vzdat: [[], []], odveta: [[], []] }
  const o = objekt(telo, 'požadavek', ['id', ...NAVIC[p.cesta][0]], NAVIC[p.cesta][1]), id = overId(o.id), r = await nacti(db, id, p.adresa)
  if (p.cesta === 'pripojit') return pripojit(db, r, klic, overJmeno(o.jmeno))
  const kdo = hrac(r, klic)
  if (p.cesta === 'rozkazy') return odevzdat(db, await posun(db, r), kdo, o)
  if (p.cesta === 'vzdat') return vzdat(db, r, kdo)
  if (p.cesta === 'veta') {
    const v = overVetu(o.veta), k = `v${kdo}` as const
    if (r.jmeno_b) await db.dotaz(`UPDATE souboje SET nastaveni = nastaveni || jsonb_build_object($2::text, jsonb_build_object('veta', $3::int, 'kolo', kolo, 't', coalesce((nastaveni->$2->>'t')::int, 0) + 1)) WHERE id = $1`, [r.id, k, v])
    return pohled(db, await znovu(db, r.id), kdo)
  }
  return odveta(db, await posun(db, r), kdo, klic!, p.adresa)
}

// ================= klíče =================
/** SHA-256 klíče z hlavičky `Bearer <43 znaků base64url>`, tedy přesně 32 bajtů; jinak null. */
export function otiskKlice(opravneni: string | null): Buffer | null {
  const m = /^Bearer ([A-Za-z0-9_-]{43})$/.exec(opravneni ?? ''), b = m && Buffer.from(m[1], 'base64url')
  return b && b.length === 32 ? createHash('sha256').update(b).digest() : null
}
function hrac(r: Radek, klic: Buffer | null): Kdo {
  const nic = Buffer.alloc(32), k = klic ?? nic
  // oba klíče se porovnají vždy celé, doba odpovědi nic neprozradí
  const a = timingSafeEqual(k, Buffer.from(r.ka, 'hex')), b = timingSafeEqual(k, r.kb ? Buffer.from(r.kb, 'hex') : nic)
  if (klic && a) return 'a'
  if (klic && b && r.kb) return 'b'
  throw chyba(401, 'klic')
}
const ABECEDA = 'abcdefghijklmnopqrstuvwxyz0123456789'
export const noveId = () => Array.from({ length: 16 }, () => ABECEDA[randomInt(36)]).join('')

// ================= čtení =================
const nejvys = (radky: Radky, mez: number) => { if (Number(radky[0]?.pocet) > mez) throw chyba(429, 'limit') }
async function nacti(db: Databaze, id: string, adresa: string): Promise<Radek> {
  const [n, r] = await db.transakce([{ sql: POCITADLO, hodnoty: [`p:${adresa}`, 'minute'] }, { sql: RADEK, hodnoty: [id] }])
  nejvys(n, LIMIT.minuta)
  if (!r.length) throw chyba(404, 'neni')
  return r[0] as unknown as Radek
}
async function znovu(db: Databaze, id: string): Promise<Radek> {
  const r = await db.dotaz(RADEK, [id])
  if (!r.length) throw chyba(404, 'neni')
  return r[0] as unknown as Radek
}
const nastaveniVen = (n: Radek['nastaveni']): NastaveniSouboje => ({ velikost: n.velikost, misto: n.misto, lhuta: n.lhuta })
/** Bez klíče se ukáže jen to, co potřebuje pozvaný. */
const pozvanka = (r: Radek): Pozvanka => ({ id: r.id, vyzyvatel: r.jmeno_a, nastaveni: nastaveniVen(r.nastaveni), volno: r.faze === 'ceka' })

async function pohled(db: Databaze, r: Radek, kdo: Kdo, znam: string | null = null, pokus = 0): Promise<PohledSouboje | BezeZmeny> {
  const a = kdo === 'a', moje = a ? r.oa : r.ob, jeho = a ? r.ob : r.oa, bezi = r.faze !== 'konec'
  const vm = r.nastaveni[a ? 'va' : 'vb'], vj = r.nastaveni[a ? 'vb' : 'va'], jen = (v?: Veta): Veta | null => (v ? { veta: v.veta, kolo: v.kolo } : null)
  const rev = `${r.faze}.${r.kolo}.${r.kol}.${+moje}${+jeho}${+!!r.jmeno_b}${+!!r.odveta}.${vm?.t ?? 0}.${vj?.t ?? 0}`, ted = Math.round(r.ted * 1000)
  if (znam === rev) return { bezeZmeny: true, rev, ted }
  const [d] = await db.dotaz(`SELECT stav, (SELECT data FROM souboje_rozkazy WHERE souboj = $1 AND kolo = $2 AND strana = $3) AS moje FROM souboje WHERE id = $1`, [r.id, r.kolo, kdo])
  // mezi dvěma čteními mohl druhý hráč kolo posunout: pak je potřeba začít znovu, jinak by nesouhlasila fáze a stav
  const stav = d?.stav as StavBitvy | undefined
  if (!stav || (r.kolo > 0 && stav.kolo !== r.kolo) || (bezi && stav.konec)) {
    if (pokus > 3) throw chyba(503, 'zmena', 'Souboj se právě mění, zkus to znovu.')
    return pohled(db, await znovu(db, r.id), kdo, null, pokus + 1)
  }
  const o = proHrace(stav, kdo), seed = r.nastaveni.seed, bitva = cista(r.kolo === 0 ? pohledRozestaveni(o, seed) : pohledStavu(o, seed))
  return {
    id: r.id, verze: r.verze, faze: r.faze, kolo: r.kolo, odehrano: r.kol, jmeno: a ? r.jmeno_a : r.jmeno_b!, souper: a ? r.jmeno_b : r.jmeno_a, nastaveni: nastaveniVen(r.nastaveni),
    termin: bezi && r.termin !== null ? Math.round(r.termin * 1000) : null, ted, odevzdano: moje, souperOdevzdal: jeho,
    zmeskal: { ja: a ? r.zmeskal_a : r.zmeskal_b, souper: a ? r.zmeskal_b : r.zmeskal_a }, bitva, otisk: otisk(bitva), moje: (d.moje as Odevzdane | null) ?? null,
    vysledek: bezi ? null : { vitez: r.vitez === kdo ? 'ja' : r.vitez === '0' || !r.vitez ? 'nikdo' : 'souper', duvod: r.nastaveni.duvod ?? 'bitva' }, odveta: r.odveta, vety: { ja: jen(vm), souper: jen(vj) }, rev,
  }
}

/** Spočítané kolo k přehrání: server ho znovu projde z uložených dat a pošle jen to, co hráč smí vidět. */
async function kolo(db: Databaze, r: Radek, kdo: Kdo, k: number): Promise<PohledKola> {
  const [d] = await db.dotaz(`SELECT k.pred, k.rozkazy, k.otisk, coalesce((SELECT n.pred FROM souboje_kola n WHERE n.souboj = k.souboj AND n.kolo = k.kolo + 1), s.stav) AS po
    FROM souboje_kola k JOIN souboje s ON s.id = k.souboj WHERE k.souboj = $1 AND k.kolo = $2`, [r.id, k])
  if (!d) throw chyba(404, 'kolo', 'Tohle kolo se ještě nehrálo.')
  const x = prehrajKolo(d.pred as StavBitvy, d.rozkazy as Rozkaz[])
  // jiná verze hry už kolo nespočítá stejně: platí, co je uložené
  const zaznam = x.otisk === d.otisk ? x.zaznam : { ...x.zaznam, po: d.po as StavBitvy }
  const v = cista(pohledZaznamu(kdo === 'a' ? zaznam : zrcadloZaznamu(zaznam), r.nastaveni.seed))
  return { zaznam: v, otisk: otisk(v.po) }
}

// ================= zápis =================
const SLOUPCE = '(id, verze_pravidel, nastaveni, stav, jmeno_a, klic_a, lhuta_s)', HODNOTY = `($1, $2, $3::jsonb, $4::jsonb, $5, decode($6, 'hex'), $7::int)`
const novyStav = (n: NastaveniSouboje, seed: number) => JSON.stringify(zalozStav(n, seed, randomInt(1, 2 ** 31)))
function hodnoty(id: string, n: NastaveniSouboje, jmeno: string, klic: Buffer): unknown[] {
  const seed = randomInt(1, 2 ** 31)
  return [id, verzePravidel(), JSON.stringify({ ...n, seed }), novyStav(n, seed), jmeno, klic.toString('hex'), n.lhuta]
}
/** Při zakládání se uklidí: nedohrané po 60 dnech, dohrané po roce, počítadla po dvou dnech. */
const UKLID: Dotaz[] = [
  { sql: `DELETE FROM souboje WHERE upraveno < now() - interval '60 days' AND (faze <> 'konec' OR upraveno < now() - interval '1 year')` },
  { sql: `DELETE FROM souboje_limity WHERE okno < now() - interval '2 days'` },
]
async function smiZalozit(db: Databaze, adresa: string) { nejvys(await db.dotaz(POCITADLO, [`z:${adresa}`, 'hour']), LIMIT.zalozeni) }

async function pripojit(db: Databaze, r: Radek, klic: Buffer | null, jmeno: string) {
  if (!klic) throw chyba(401, 'klic')
  // opakovaný požadavek téhož hráče (nedošla odpověď) je v pořádku
  try { return await pohled(db, await posun(db, r), hrac(r, klic)) } catch (e) { if (!(e instanceof Chyba) || e.stav !== 401) throw e }
  // hra se od založení změnila: bitva se založí znovu podle dnešních pravidel, vyzývatel se rozestaví ještě jednou
  const nove = r.verze === verzePravidel() ? null : novyStav(r.nastaveni, r.nastaveni.seed)
  const [ok] = await db.dotaz(`WITH u AS (UPDATE souboje SET jmeno_b = $2, klic_b = decode($3, 'hex'), faze = 'rozestaveni', termin = now() + lhuta_s * interval '1 second', upraveno = now(),
      stav = coalesce($4::jsonb, stav), verze_pravidel = $5 WHERE id = $1 AND faze = 'ceka' AND klic_b IS NULL AND verze_pravidel = $6 RETURNING id),
    d AS (DELETE FROM souboje_rozkazy r USING u WHERE r.souboj = u.id AND $4::jsonb IS NOT NULL RETURNING r.kolo)
    SELECT id FROM u`, [r.id, jmeno, klic.toString('hex'), nove, verzePravidel(), r.verze])
  const n = await znovu(db, r.id)
  if (!ok) { try { return await pohled(db, n, hrac(n, klic)) } catch (e) { if (e instanceof Chyba && e.stav === 401) throw chyba(409, 'obsazeno', 'Souboj už má oba hráče.'); throw e } }
  return pohled(db, await posun(db, n), 'b')
}

async function odevzdat(db: Databaze, r: Radek, kdo: Kdo, o: Record<string, unknown>) {
  const k = overKolo(o.kolo)
  const pozde = () => chyba(409, 'pozde', 'Tohle kolo už je uzavřené. Načetl se nový stav.')
  if (r.faze === 'konec' || k !== r.kolo) throw pozde()
  const [s] = await db.dotaz('SELECT stav FROM souboje WHERE id = $1 AND kolo = $2', [r.id, k])
  if (!s) throw pozde()
  const videny = proHrace(s.stav as StavBitvy, kdo), data = JSON.stringify(odevzdane(o, k, videny))
  const [ok] = await db.dotaz(`WITH s AS (SELECT id FROM souboje WHERE id = $1 AND kolo = $2::int AND faze IN ('ceka', 'rozestaveni', 'rozkazy') AND (termin IS NULL OR termin > now()) FOR SHARE)
    INSERT INTO souboje_rozkazy (souboj, kolo, strana, data) SELECT id, $2::int, $3, $4::jsonb FROM s ON CONFLICT DO NOTHING RETURNING strana`, [r.id, k, kdo, data])
  if (!ok) {
    const [u] = await db.dotaz('SELECT data = $4::jsonb AS stejne FROM souboje_rozkazy WHERE souboj = $1 AND kolo = $2::int AND strana = $3', [r.id, k, kdo, data])
    if (!u) throw pozde()
    if (!u.stejne) throw chyba(409, 'odevzdano', 'Na tohle kolo už jsi rozkazy odeslal. Platí ty první.')
  }
  return pohled(db, await posun(db, await znovu(db, r.id)), kdo)
}

interface Zapis { stav: StavBitvy; faze: FazeSouboje; kolo: number; zmeskal: Record<Kdo, number>; vitez: Kdo | '0' | null; duvod?: DuvodKonce; hotove?: { pred: StavBitvy; rozkazy: Rozkaz[]; otisk: string }; stab?: { strana: Kdo; data: Odevzdane }[] }
/** Posune souboj z kola a fáze, ze kterých se počítalo. Uspěje právě jeden, i když přijde víc požadavků naráz. */
async function zapis(db: Databaze, r: Radek, z: Zapis): Promise<boolean> {
  const h = z.hotove
  const v = await db.dotaz(`WITH u AS (UPDATE souboje SET stav = $4::jsonb, faze = $5, kolo = $6::int, zmeskal_a = $7::int, zmeskal_b = $8::int, vitez = $9, nastaveni = nastaveni || $10::jsonb, upraveno = now(),
      termin = CASE WHEN $5 = 'konec' THEN NULL ELSE now() + lhuta_s * interval '1 second' END WHERE id = $1 AND kolo = $2::int AND faze = $3 RETURNING id),
    k AS (INSERT INTO souboje_kola (souboj, kolo, pred, rozkazy, otisk) SELECT id, $2::int, $11::jsonb, $12::jsonb, $13 FROM u WHERE $11::jsonb IS NOT NULL RETURNING kolo),
    d AS (INSERT INTO souboje_rozkazy (souboj, kolo, strana, data, stab) SELECT u.id, $2::int, x.strana, x.data, true FROM u, jsonb_to_recordset($14::jsonb) AS x(strana text, data jsonb) ON CONFLICT DO NOTHING RETURNING strana)
    SELECT id FROM u`, [r.id, r.kolo, r.faze, JSON.stringify(z.stav), z.faze, z.kolo, z.zmeskal.a, z.zmeskal.b, z.vitez, JSON.stringify(z.duvod ? { duvod: z.duvod } : {}),
    h ? JSON.stringify(h.pred) : null, h ? JSON.stringify(h.rozkazy) : null, h?.otisk ?? null, JSON.stringify(z.stab ?? [])])
  return v.length > 0
}

/** Dožene, co je na řadě: oba odevzdali, vypršela lhůta, nebo se změnila pravidla. Volá se při každém dotazu, server nic neplánuje dopředu. */
async function posun(db: Databaze, r: Radek): Promise<Radek> {
  if (r.faze === 'konec' || r.faze === 'ceka') return r
  const stara = r.verze !== verzePravidel()
  if (!stara && !(r.oa && r.ob) && !r.prosel) return r
  const [d] = await db.dotaz(`SELECT stav, (SELECT data FROM souboje_rozkazy WHERE souboj = $1 AND kolo = $2::int AND strana = 'a') AS a, (SELECT data FROM souboje_rozkazy WHERE souboj = $1 AND kolo = $2::int AND strana = 'b') AS b
    FROM souboje WHERE id = $1 AND kolo = $2::int AND faze = $3`, [r.id, r.kolo, r.faze])
  if (d) await zapis(db, r, dalsi(r, d.stav as StavBitvy, { a: (d.a as Odevzdane | null) ?? null, b: (d.b as Odevzdane | null) ?? null }, stara))
  return znovu(db, r.id)
}
/** Čistý výpočet dalšího stavu. */
function dalsi(r: Radek, stav: StavBitvy, o: Record<Kdo, Odevzdane | null>, stara: boolean): Zapis {
  const dosud = { a: r.zmeskal_a, b: r.zmeskal_b }, konec = (vitez: Kdo | '0', duvod: DuvodKonce, zmeskal = dosud): Zapis => ({ stav: ukonci(stav, vitez), faze: 'konec', kolo: r.kolo, zmeskal, vitez, duvod })
  if (stara) return konec('0', 'pravidla')
  const z = zmeskani(dosud, o)
  if (z.vitez) return konec(z.vitez, 'zmeskani', z.zmeskal)
  const za = (['a', 'b'] as const).filter((k) => !o[k]).map((strana) => ({ strana, data: r.kolo === 0 ? stabPresuny(stav, strana) : stabRozkazy(stav, strana) }))
  const vse = { a: o.a ?? za.find((x) => x.strana === 'a')!.data, b: o.b ?? za.find((x) => x.strana === 'b')!.data }
  if (r.kolo === 0) return { stav: spojRozestaveni(stav, vse), faze: 'rozkazy', kolo: 1, zmeskal: z.zmeskal, vitez: null, stab: za }
  const k = spoctiKolo(stav, vse), v = k.po.konec
  return { stav: k.po, faze: v ? 'konec' : 'rozkazy', kolo: k.po.kolo, zmeskal: z.zmeskal, vitez: v ? KDO[v.vitez] : null, ...(v ? { duvod: 'bitva' as const } : {}), hotove: k, stab: za }
}

async function vzdat(db: Databaze, r0: Radek, kdo: Kdo) {
  let r = r0
  for (let i = 0; i < 4 && r.faze !== 'konec'; i++) {
    const [d] = await db.dotaz('SELECT stav FROM souboje WHERE id = $1 AND kolo = $2::int', [r.id, r.kolo]), vitez = r.faze === 'ceka' ? '0' : kdo === 'a' ? 'b' : 'a'
    if (d) await zapis(db, r, { stav: ukonci(d.stav as StavBitvy, vitez), faze: 'konec', kolo: r.kolo, zmeskal: { a: r.zmeskal_a, b: r.zmeskal_b }, vitez, duvod: r.faze === 'ceka' ? 'zruseno' : 'vzdal' })
    r = await znovu(db, r.id)
  }
  return pohled(db, r, kdo)
}

/** Nový souboj se stejným nastavením; kdo klikne první, je vyzývatel, druhý se k němu připojí jako obvykle. */
async function odveta(db: Databaze, r: Radek, kdo: Kdo, klic: Buffer, adresa: string) {
  if (r.faze !== 'konec' || !r.jmeno_b) throw chyba(409, 'bezi', 'Odveta jde až po konci souboje.')
  if (!r.odveta) {
    await smiZalozit(db, adresa)
    const n = nastaveniVen(r.nastaveni)
    await db.dotaz(`WITH s AS (SELECT id FROM souboje WHERE id = $8 AND odveta IS NULL FOR UPDATE), n AS (INSERT INTO souboje ${SLOUPCE} SELECT $1, $2, $3::jsonb, $4::jsonb, $5, decode($6, 'hex'), $7::int FROM s RETURNING id)
      UPDATE souboje SET odveta = n.id FROM n WHERE souboje.id = $8 RETURNING souboje.odveta`, [...hodnoty(noveId(), n, kdo === 'a' ? r.jmeno_a : r.jmeno_b, klic), r.id])
    r = await znovu(db, r.id)
  }
  if (!r.odveta || !jeId(r.odveta)) throw chyba(409, 'odveta', 'Odvetu se nepodařilo založit.')
  return { id: r.odveta }
}
