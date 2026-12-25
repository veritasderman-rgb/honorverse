/**
 * Souboj na dálku v prohlížeči: spojení se serverem, čekání na soupeře, uložené souboje a stav pro UI. Nic nekreslí a nic nepočítá:
 * kolo se přehraje ze záznamu ze serveru, protože k výpočtu by hráč musel dostat i to, co vidět nesmí.
 * Bez serveru jen řekne, že to teď nejde. Žádná funkce nevyhazuje výjimku.
 */
import type { Rozestaveni } from '../jadro/rozestaveni'
import type { Rozkaz, ZaznamKola } from '../jadro/typy'
import { otisk, verzePravidel } from './otisk'
import type { BezeZmeny, ChybaServeru, FazeSouboje, NastaveniSouboje, Odevzdane, PohledKola, PohledSouboje, Pozvanka } from './typy'

export const NEJDE = 'Souboj na dálku teď nejde. Zbytek hry běží dál.'
const VYPADEK = 'Spojení vypadlo, zkouším to dál.', STARA = 'Hra se mezitím změnila. Načti stránku znovu.'
const DOTAZ = 4_000, KLIDNY = 60_000
/** Bez změny se po deseti minutách ptá jen jednou za minutu a skryté okno po čtvrthodině mlčí, ať se databáze může uspat. */
const OCHLADNE = 10 * 60_000, SKRYTE_MLCI = 15 * 60_000

export interface UlozenySouboj { id: string; klic: string; jmeno: string; souper: string | null; faze: FazeSouboje; kolo: number; /** poslední kolo, které hráč viděl přehrané */ videl: number; naTahu: boolean; kdy: number }
export interface StavKlienta {
  /** nic = žádný souboj; pozvanka = otevřený cizí odkaz, čeká se na jméno; hra = hraje se (dál rozhoduje souboj.faze); nejde = server tu není */
  rezim: 'nic' | 'pozvanka' | 'hra' | 'nejde'
  pracuje: boolean
  /** věta pro hráče, česky */ hlaska: string | null
  pozvanka: Pozvanka | null
  souboj: PohledSouboje | null
  /** spočítané kolo, které hráč ještě neviděl: nejdřív ho přehrát a zavolat prehrano(), pak teprve plánovat nad souboj.bitva */ kPrehrani: ZaznamKola | null
  /** kolik spočítaných kol hráč ještě neviděl (kPrehrani je první z nich, jakmile se stáhne) */ nevidel: number
  /** o kolik ms jde server napřed proti hodinám prohlížeče: zbývá = termin − (Date.now() + posun) */ posun: number
  ulozene: UlozenySouboj[]
}
export interface Prostredi {
  fetch: (adresa: string, o: RequestInit) => Promise<Response>
  uloziste: Pick<Storage, 'getItem' | 'setItem'> | null
  viditelne(): boolean
  /** ohlásí změnu viditelnosti okna, vrací odhlášení */ naViditelnost(f: () => void): () => void
  nahodne(bajtu: number): Uint8Array
  ted(): number
  casovac(f: () => void, ms: number): () => void
  /** začátek webu bez lomítka, např. https://hra.cz */ web: string
}
function prohlizec(): Prostredi {
  // testy a měření bez prohlížeče: klient jen říká, že to nejde
  if (typeof document === 'undefined') return { fetch: () => Promise.reject(new Error('bez prohlížeče')), uloziste: null, viditelne: () => false, naViditelnost: () => () => {}, nahodne: (n) => new Uint8Array(n), ted: () => Date.now(), casovac: () => () => {}, web: '' }
  let uloziste: Prostredi['uloziste'] = null
  try { uloziste = localStorage } catch { /* zakázané úložiště */ }
  return {
    fetch: (a, o) => fetch(a, o), uloziste, viditelne: () => document.visibilityState !== 'hidden',
    naViditelnost: (f) => { document.addEventListener('visibilitychange', f); return () => document.removeEventListener('visibilitychange', f) },
    nahodne: (n) => crypto.getRandomValues(new Uint8Array(n)), ted: () => Date.now(), casovac: (f, ms) => { const t = setTimeout(f, ms); return () => clearTimeout(t) }, web: location.origin,
  }
}

// ================= odkazy =================
const ID = /^[a-z0-9]{10,16}$/, KLIC = /^[A-Za-z0-9_-]{43}$/
/** Co je v adrese stránky. Klíč z odkazu pro návrat se hned smaže: volat dřív než cokoli, co adresu někam posílá (statistiky). */
export function zAdresy(l: Pick<Location, 'pathname' | 'search' | 'hash'> = location, h: Pick<History, 'replaceState'> = history): { id: string; klic: string | null } | null {
  const id = new URLSearchParams(l.search).get('souboj') ?? '', klic = new URLSearchParams(l.hash.replace(/^#/, '')).get('klic')
  if (klic !== null) try { h.replaceState(null, '', l.pathname + l.search) } catch { /* vložená stránka */ }
  return ID.test(id) ? { id, klic: klic && KLIC.test(klic) ? klic : null } : null
}

// ================= uložené souboje =================
const ULOZISTE = 'velkoadmiral-souboje', NEJVIC = 20
function overUlozeny(x: unknown): UlozenySouboj | null {
  const u = (typeof x === 'object' && x !== null ? x : {}) as Partial<UlozenySouboj>, c = (n: unknown) => (typeof n === 'number' && Number.isFinite(n) && n >= 0 ? n : 0)
  if (typeof u.id !== 'string' || !ID.test(u.id) || typeof u.klic !== 'string' || !KLIC.test(u.klic)) return null
  return {
    id: u.id, klic: u.klic, jmeno: typeof u.jmeno === 'string' ? u.jmeno.slice(0, 20) : '', souper: typeof u.souper === 'string' ? u.souper.slice(0, 20) : null,
    faze: u.faze === 'rozestaveni' || u.faze === 'rozkazy' || u.faze === 'konec' ? u.faze : 'ceka', kolo: c(u.kolo), videl: c(u.videl), naTahu: u.naTahu === true, kdy: c(u.kdy),
  }
}
const base64url = (b: Uint8Array) => btoa(String.fromCharCode(...b)).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '')
/** Jen pole, která server zná: rozkazy sestavené v UI si s sebou nesou i pomocné údaje. */
const cistyRozkaz = (r: Rozkaz): Rozkaz => ({ svaz: r.svaz, kam: r.kam && { x: r.kam.x, z: r.kam.z, hladina: r.kam.hladina }, formace: r.formace, postoj: r.postoj, cil: r.cil, kryje: r.kryje, zasah: r.zasah, ...(r.miny ? { miny: true } : {}), ...(r.kousek ? { kousek: true } : {}) })
const cistyPresun = (p: Rozestaveni): Rozestaveni => ({ svaz: p.svaz, x: p.x, z: p.z, hladina: p.hladina, ...(p.formace ? { formace: p.formace } : {}), ...(p.vyzbroj ? { vyzbroj: p.vyzbroj } : {}), ...(p.celo ? { celo: p.celo } : {}) })

type Vysledek<T> = { ok: true; data: T } | { ok: false; druh: 'nejde' | 'vypadek' | 'server'; stav: number; kod: string; text: string }

export function vytvorKlienta(castecne: Partial<Prostredi> = {}) {
  const p: Prostredi = { ...prohlizec(), ...castecne }
  const nacti = (): UlozenySouboj[] => {
    try {
      const x: unknown = JSON.parse(p.uloziste?.getItem(ULOZISTE) ?? '[]')
      return Array.isArray(x) ? x.map(overUlozeny).filter((u): u is UlozenySouboj => !!u).slice(0, NEJVIC) : []
    } catch { return pamet }
  }
  let pamet: UlozenySouboj[] = []
  pamet = nacti()
  const seznam = () => (p.uloziste ? nacti() : pamet)
  let s: StavKlienta = { rezim: 'nic', pracuje: false, hlaska: null, pozvanka: null, souboj: null, kPrehrani: null, nevidel: 0, posun: 0, ulozene: pamet }
  let muj: UlozenySouboj | null = null
  /** roste s každým otevřením nebo zavřením souboje, opožděné odpovědi se podle něj zahodí */ let beh = 0
  let zrusCekani: (() => void) | null = null, zmenaV = 0, skrytoOd = p.ted(), vypadku = 0, dotazBezi = false, odmitnuto = false
  const odberatele = new Set<(s: StavKlienta) => void>()
  const zmen = (n: Partial<StavKlienta>) => { s = { ...s, ...n }; for (const f of odberatele) f(s) }

  function uloz(u: UlozenySouboj) {
    // jiná karta mohla mezitím zapsat jiný souboj
    const jine = seznam().filter((x) => x.id !== u.id)
    pamet = [u, ...jine].sort((a, b) => +(a.faze === 'konec') - +(b.faze === 'konec') || b.kdy - a.kdy).slice(0, NEJVIC)
    try { p.uloziste?.setItem(ULOZISTE, JSON.stringify(pamet)) } catch { /* soukromé okno: platí do zavření stránky */ }
    zmen({ ulozene: pamet })
  }
  function zapomen(id: string) {
    pamet = seznam().filter((x) => x.id !== id)
    try { p.uloziste?.setItem(ULOZISTE, JSON.stringify(pamet)) } catch { /* soukromé okno */ }
    zmen({ ulozene: pamet })
  }
  async function volej<T>(cesta: string, o: { klic?: string | null; telo?: unknown } = {}): Promise<Vysledek<T>> {
    const stop = new AbortController(), zrus = p.casovac(() => stop.abort(), 20_000)
    try {
      const r = await p.fetch(`${p.web}/api/souboj/${cesta}`, {
        method: o.telo === undefined ? 'GET' : 'POST', signal: stop.signal, cache: 'no-store', credentials: 'omit',
        headers: { ...(o.telo === undefined ? {} : { 'Content-Type': 'application/json' }), ...(o.klic ? { Authorization: `Bearer ${o.klic}` } : {}) }, ...(o.telo === undefined ? {} : { body: JSON.stringify(o.telo) }),
      })
      // náhled bez serveru místo odpovědi vrátí stránku hry nebo 404
      if (!r.headers.get('content-type')?.includes('json')) return { ok: false, druh: r.status >= 500 ? 'vypadek' : 'nejde', stav: r.status, kod: 'nejde', text: r.status >= 500 ? VYPADEK : NEJDE }
      const x = await r.json() as T & ChybaServeru
      if (r.ok) return { ok: true, data: x }
      const nejde = r.status === 503 && x.chyba === 'vypnuto'
      return { ok: false, druh: nejde ? 'nejde' : r.status >= 500 || r.status === 429 ? 'vypadek' : 'server', stav: r.status, kod: String(x.chyba), text: nejde ? NEJDE : typeof x.text === 'string' ? x.text : VYPADEK }
    } catch { return { ok: false, druh: 'vypadek', stav: 0, kod: 'sit', text: VYPADEK } } finally { zrus() }
  }

  /** Nový pohled ze serveru: uloží se, a co hráč ještě neviděl, se stáhne k přehrání. */
  async function prijmi(d: PohledSouboje, b: number) {
    if (!muj || b !== beh) return
    // opožděná starší odpověď nesmí vrátit hru zpátky
    if (s.souboj && (d.odehrano < s.souboj.odehrano || (s.souboj.faze === 'konec' && d.faze !== 'konec'))) return
    if (d.rev !== s.souboj?.rev) zmenaV = p.ted()
    const videl = Math.min(muj.videl, d.odehrano)
    muj = { ...poznamenej(muj, d), videl }
    uloz(muj)
    zmen({ rezim: 'hra', souboj: d, pozvanka: null, nevidel: d.odehrano - videl, posun: d.ted - p.ted(), hlaska: d.verze !== verzePravidel() && d.faze !== 'konec' ? STARA : null })
    if (videl < d.odehrano && !s.kPrehrani) await stahniKolo(videl + 1, b)
  }
  async function stahniKolo(k: number, b: number) {
    const v = await volej<PohledKola>(`kolo?id=${muj!.id}&kolo=${k}`, { klic: muj!.klic })
    if (b !== beh || !muj || !s.souboj) return
    if (!v.ok) {
      if (v.druh === 'vypadek') { zmen({ hlaska: v.text }); return }   // zkusí se s dalším dotazem
      prehrano(k); return
    }
    const d = s.souboj, { zaznam } = v.data
    // platí stav ze serveru: nesedí-li otisk záznamu, konec kola se vezme z něj
    const sedi = otisk(zaznam.po) === (k === d.odehrano ? d.otisk : v.data.otisk)
    zmen({ kPrehrani: sedi || k !== d.odehrano ? zaznam : { ...zaznam, po: d.bitva } })
  }
  /** UI dohrálo kolo: další nezhlédnuté, nebo plánování. */
  function prehrano(k: number) {
    if (!muj || !s.souboj) return
    if (k > muj.videl) { muj = { ...muj, videl: k }; uloz(muj) }
    zmen({ kPrehrani: null, nevidel: s.souboj.odehrano - muj.videl })
    if (muj.videl < s.souboj.odehrano) void stahniKolo(muj.videl + 1, beh)
  }

  // ---------- čekání ----------
  const ceka = () => { const d = s.souboj; return !d || (d.faze === 'ceka' || (d.faze !== 'konec' && d.odevzdano) || (d.faze === 'konec' && !d.odveta)) }
  function naplanuj() {
    zrusCekani?.(); zrusCekani = null
    if (!muj || s.rezim !== 'hra' || (s.souboj?.faze === 'konec' && s.souboj.odveta)) return
    const ted = p.ted(), vidi = p.viditelne()
    if (!vidi && ted - skrytoOd > SKRYTE_MLCI) return   // probudí ho návrat do okna
    let ms = vidi && ceka() && s.souboj?.faze !== 'konec' && ted - zmenaV < OCHLADNE ? DOTAZ : KLIDNY
    if (vypadku) ms = Math.min(KLIDNY, Math.max(ms, DOTAZ * 2 ** Math.min(vypadku, 4)))
    // lhůta vyprší dřív: zeptat se hned po ní, ať se kolo dopočítá
    const t = s.souboj?.termin
    if (t) { const zbyva = t - (ted + s.posun) + 4_000; if (zbyva > 0) ms = Math.min(ms, Math.max(1_000, zbyva)) }
    zrusCekani = p.casovac(() => { zrusCekani = null; void zeptejSe() }, ms)
  }
  async function zeptejSe() {
    if (!muj || dotazBezi) return
    dotazBezi = true
    const b = beh, v = await volej<PohledSouboje | BezeZmeny>(`stav?id=${muj.id}${s.souboj ? `&znam=${s.souboj.rev}` : ''}`, { klic: muj.klic })
    dotazBezi = false
    if (b !== beh) { naplanuj(); return }
    if (v.ok) {
      vypadku = 0
      if ('bezeZmeny' in v.data) {
        if (s.hlaska === VYPADEK) zmen({ hlaska: null })
        if (muj && s.souboj && muj.videl < s.souboj.odehrano && !s.kPrehrani) await stahniKolo(muj.videl + 1, b)
      } else await prijmi(v.data, b)
    } else if (v.druh === 'vypadek') { vypadku++; zmen({ hlaska: v.text }) } else { zmen({ hlaska: v.text, ...(v.druh === 'nejde' && !s.souboj ? { rezim: 'nejde' as const } : {}) }); if (!s.souboj) return }
    naplanuj()
  }
  const odhlas = p.naViditelnost?.(() => {
    if (p.viditelne()) { zmenaV = p.ted(); if (muj && s.rezim === 'hra') { zrusCekani?.(); zrusCekani = null; void zeptejSe() } } else { skrytoOd = p.ted(); if (muj) naplanuj() }
  })

  /** Společný průběh akce: jedna naráz, výsledek do stavu, vrací úspěch. */
  async function akce<T>(cesta: string, telo: unknown, klic: string | null, hotovo: (d: T, b: number) => Promise<void> | void): Promise<boolean> {
    if (s.pracuje) return false
    const b = beh
    zmen({ pracuje: true, hlaska: null })
    const v = await volej<T>(cesta, { klic, telo })
    if (b !== beh) return false
    odmitnuto = !v.ok && v.druh === 'server'
    if (v.ok) { vypadku = 0; await hotovo(v.data, b) } else {
      const bezSpojeni = v.druh === 'nejde' || v.stav === 0
      zmen({ hlaska: !bezSpojeni ? v.text : s.souboj ? 'Spojení vypadlo, zkus to znovu.' : NEJDE, ...(bezSpojeni && !s.souboj && !s.pozvanka ? { rezim: 'nejde' as const } : {}) })
      // odmítnuté kvůli změně na serveru: rovnou načíst, co platí
      if (v.stav === 409 && muj && s.souboj) { const h = s.hlaska; await zeptejSe(); if (b === beh) zmen({ hlaska: h }) }
    }
    zmen({ pracuje: false })
    naplanuj()
    return v.ok
  }
  function otevri(u: UlozenySouboj | null) {
    beh++; zrusCekani?.(); zrusCekani = null; muj = u; vypadku = 0; zmenaV = p.ted()
    zmen({ rezim: 'nic', souboj: null, pozvanka: null, kPrehrani: null, nevidel: 0, hlaska: null, pracuje: false })
  }
  /** stav uloženého souboje podle odpovědi serveru */
  const poznamenej = (u: UlozenySouboj, d: PohledSouboje): UlozenySouboj => ({ ...u, jmeno: d.jmeno, souper: d.souper, faze: d.faze, kolo: d.kolo, naTahu: (d.faze === 'rozkazy' || d.faze === 'rozestaveni') && !d.odevzdano, kdy: p.ted() })
  const novyKlic = () => base64url(p.nahodne(32))
  const novy = (id: string, klic: string, jmeno: string): UlozenySouboj => ({ id, klic, jmeno, souper: null, faze: 'ceka', kolo: 0, videl: 0, naTahu: false, kdy: p.ted() })
  const odevzdej = (o: Odevzdane) => (muj && s.souboj ? akce<PohledSouboje>('rozkazy', { id: muj.id, kolo: s.souboj.kolo, ...o }, muj.klic, prijmi) : Promise.resolve(false))
  const sestava_ = (x?: string | null) => (x ? { sestava: x } : {})

  return {
    get stav() { return s },
    odber(f: (s: StavKlienta) => void) { odberatele.add(f); return () => { odberatele.delete(f) } },
    /** vyzyvatel; vrátí true, když server souboj založil. Odkaz pro soupeře pak dá odkaz(). */
    async zalozit(jmeno: string, nastaveni: NastaveniSouboje): Promise<boolean> {
      otevri(null)
      const klic = novyKlic()
      return akce<PohledSouboje>('zalozit', { jmeno, nastaveni }, klic, (d, b) => { muj = novy(d.id, klic, d.jmeno); return prijmi(d, b) })
    },
    /** otevře souboj z odkazu nebo ze seznamu: vlastní rozehraný, jinak pozvánku */
    async otevrit(id: string, klic?: string | null): Promise<void> {
      const u = seznam().find((x) => x.id === id) ?? null
      otevri(klic && klic !== u?.klic ? novy(id, klic, '') : u)
      if (muj) {
        // na novém zařízení se nepřehrává celá historie, jen poslední kolo
        const b = beh, cizi = !u, v = await volej<PohledSouboje>(`stav?id=${id}`, { klic: muj.klic })
        if (b !== beh) return
        if (v.ok) { if (cizi) muj = { ...muj!, videl: Math.max(0, v.data.odehrano - 1) }; await prijmi(v.data, b); naplanuj(); return }
        if (v.stav !== 401 || cizi) {
          zmen({ rezim: v.druh === 'nejde' ? 'nejde' : v.druh === 'vypadek' ? 'hra' : 'nic', hlaska: v.text })
          if (v.druh === 'vypadek') { vypadku++; naplanuj() } else muj = null
          return
        }
        // připojení se minule nedokončilo: uložený klíč nic neznamená, platí zase pozvánka
        muj = null; zapomen(id)
      }
      const b = beh, v = await volej<Pozvanka>(`stav?id=${id}`)
      if (b !== beh) return
      if (v.ok) zmen({ rezim: 'pozvanka', pozvanka: v.data, hlaska: v.data.volno ? null : 'Tenhle souboj už má oba hráče.' }); else { const n = v.druh === 'nejde' || v.stav === 0; zmen({ rezim: n ? 'nejde' : 'nic', hlaska: n ? NEJDE : v.text }) }
    },
    /** přijme pozvánku */
    async pripojit(jmeno: string): Promise<boolean> {
      const id = s.pozvanka?.id
      if (!id) return false
      // klíč se uloží dřív, než odejde: když se odpověď ztratí, druhý pokus pozná téhož hráče
      const u = seznam().find((x) => x.id === id) ?? novy(id, novyKlic(), jmeno.slice(0, 20))
      uloz(u)
      const ok = await akce<PohledSouboje>('pripojit', { id, jmeno }, u.klic, (d, b) => { muj = novy(d.id, u.klic, d.jmeno); return prijmi(d, b) })
      if (!ok && odmitnuto) zapomen(id)
      return ok
    },
    odeslatRozestaveni: (presuny: Rozestaveni[], sestava?: string | null) => odevzdej({ presuny: presuny.map(cistyPresun), ...sestava_(sestava) }),
    odeslatRozkazy: (rozkazy: Rozkaz[], sestava?: string | null) => odevzdej({ rozkazy: rozkazy.map(cistyRozkaz), ...sestava_(sestava) }),
    prehrano: (z: Pick<ZaznamKola, 'kolo'>) => prehrano(z.kolo),
    /** starší kolo pro opakování; null, když se nestáhlo */
    async kolo(k: number): Promise<ZaznamKola | null> { if (!muj) return null; const v = await volej<PohledKola>(`kolo?id=${muj.id}&kolo=${k}`, { klic: muj.klic }); return v.ok ? v.data.zaznam : null },
    /** jedna z VETY; posílá se jen číslo */
    veta: (veta: number) => (muj ? akce<PohledSouboje>('veta', { id: muj.id, veta }, muj.klic, prijmi) : Promise.resolve(false)),
    /** projde rozehrané souboje v seznamu a zjistí, kde je hráč na tahu */
    async obnov(): Promise<void> {
      for (const u of seznam().filter((x) => x.faze !== 'konec').slice(0, 8)) {
        if (u.id === muj?.id) continue
        const v = await volej<PohledSouboje>(`stav?id=${u.id}`, { klic: u.klic })
        if (v.ok) { if (u.id !== muj?.id) uloz(poznamenej(u, v.data)) } else if (v.stav === 404 || v.stav === 401) zapomen(u.id); else if (v.druh !== 'server') return
      }
    },
    vzdat: () => (muj ? akce<PohledSouboje>('vzdat', { id: muj.id }, muj.klic, prijmi) : Promise.resolve(false)),
    /** založí odvetu, nebo se přidá k té, kterou už založil soupeř */
    async odveta(): Promise<boolean> {
      const u = muj
      if (!u) return false
      let id = ''
      if (!await akce<{ id: string }>('odveta', { id: u.id }, u.klic, (d) => { id = d.id }) || !ID.test(id)) return false
      otevri(null)
      // stejný klíč: server podle něj pozná, kdo odvetu založil, a druhého připojí jako soupeře
      return akce<PohledSouboje>('pripojit', { id, jmeno: u.jmeno }, u.klic, (d, b) => { muj = novy(d.id, u.klic, d.jmeno); return prijmi(d, b) })
    },
    /** odkaz pro soupeře */
    odkaz: () => (muj ? `${p.web}/?souboj=${muj.id}` : null),
    /** odkaz pro návrat na jiném zařízení; kdo ho má, hraje za hráče. Klíč je za #, na server se s adresou neposílá. */
    odkazProNavrat: () => (muj ? `${p.web}/?souboj=${muj.id}#klic=${muj.klic}` : null),
    /** smaže souboj ze seznamu v prohlížeči; na serveru zůstane */
    zapomen(id: string) { if (muj?.id === id) otevri(null); zapomen(id) },
    /** odchod do menu: přestane se ptát, souboj zůstane uložený */
    zavrit() { otevri(null) },
    znicit() { otevri(null); odhlas?.(); odberatele.clear() },
  }
}
export type KlientSouboje = ReturnType<typeof vytvorKlienta>
