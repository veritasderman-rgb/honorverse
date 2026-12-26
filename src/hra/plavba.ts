/**
 * Průlom: v jakém pořadí jdou obrazovky. Výběr výpravy → příběh → cesta → mapa systému → porada → bitva → hlášení → mapa → … → konec.
 * Pravidla jsou v src/system, tady se jen přepíná a po každém kroku ukládá, takže stránku jde zavřít kdykoli.
 */
import { prejmenujSvazy } from '../tazeni/jmena'
import { novaMise, provedKolo, rozestav } from '../jadro'
import { smichej } from '../jadro/nahoda'
import { rozestavPodle } from '../jadro/sestavy'
import { kandidatiVeterana, lodeVBitve, nactiPostup, ulozPostup, zapisVypravu, type Lod, type Postup, type ZpravaLodi } from '../flotila'
import type { Misto, Obtiznost, StavBitvy, Trida, ZaznamKola } from '../jadro/typy'
import { naplanuj, poradit } from '../souper'
import { bezBoje, cekajiCluny, padliVelitele, poberCluny, PREVAHA, prevaha, reakceSlabeho, RYCHLOST, vytvorSystem } from '../system'
import {
  novaVyprava, opravVypravu, poStretu, poSystemu, skore, stavCesty, vratZeClunu, vylepsiVypravu, zkontrolujVypravu, zmenVSystemu, zvolCestu,
  type Korist, type StavVypravy, type VolbyVypravy,
} from '../system/pruloma'
import type { RizeniSystemu, StavSystemu, Stret, ZaznamHodiny } from '../system/typy'
import { popisNasledku, repliky, volbyUdalosti, type KdeUdalost } from '../system/udalosti'
import { nabidniUdalost, udalostVypravy, uplatniVypravu } from '../system/udalosti-lodi'
import { VYPRAVY, type IdVypravy } from '../system/vypravy'
import type { Replika } from '../tazeni/typy'
import type { OvladacSystemu, VstupOvladace } from '../ui/system.ovladac'
import { sestavaPodleId } from './rozestaveni'
import { KLIC, pamet, popisPrulomu } from './prulom-popis'

export { KLIC, popisPrulomu }
export const KLIC_SINE = 'velkoadmiral-prulom-sin'

export type Obrazovka = 'vyber' | 'pribeh' | 'cesta' | 'plavba' | 'udalost' | 'porada' | 'hlaseni' | 'konec'
export interface UdalostNaCeste {
  id: string
  /** jmenovitá loď, o kterou jde; událost pro zobrazení dá udalostVypravy(v, id, lod) */ lod?: string | null
  /** uskupení, kterého se týká; null = mezi systémy */ uskupeni: string | null
  /** po volbě: co na to řekli a co to stálo */ vysledek: null | { repliky: Replika[]; stitky: string[] }
}
export interface SvazVHlaseni { jmeno: string; trida: Trida; pred: number; po: number; vlajkova: boolean }
export interface HlaseniStretu {
  vitez: 'hrac' | 'souper' | 'nikdo'; prulet: boolean; kol: number
  svazy: SvazVHlaseni[]; znicili: number; naboje: number; padli: string[]
  /** lodě, které jde vylovit ze člunů; null = není co */
  cluny: null | { lodi: number; volba: null | 'posbirali' | 'nechali' }
  /** nestřílelo se: soupeř se vzdal, nebo prchl */ bezBoje?: 'vzda' | 'prchne'
  /** bitvu odvelel štáb */ stab?: boolean
  /** co se stalo jmenovitým lodím */ zpravy?: ZpravaLodi[]
  /** za rozbité uskupení soupeře */ korist?: Korist | null
  /** padlé jmenovité lodě, které čluny vrátí */ zachranitelne?: string[]
}
/** Co se ukládá. */
export interface Zaznam {
  verze: 1
  obrazovka: Exclude<Obrazovka, 'vyber'>
  v: StavVypravy
  pribeh: null | 'uvod' | 'mezihra'
  udalost: UdalostNaCeste | null
  porada: Stret | null
  hlaseni: HlaseniStretu | null
  /** kde už se událost nabídla: `systém:těleso|cesta|majak`; `systém:!id` = která se stala */
  navstiveno: string[]
  /** skóre už je v síni */
  zapsano: boolean
  /** co se touhle výpravou odemklo */ odemceno?: string[]
}
export interface PlavbaStav extends Omit<Zaznam, 'obrazovka' | 'v'> {
  obrazovka: Obrazovka
  v: StavVypravy | null
  /** rozehraná výprava, kterou nabízí výběr */
  ulozena: { nazev: string; system: number; obtiznost: Obtiznost } | null
  ovladac: OvladacSystemu | null
  /** jmenovité lodě výpravy i s padlými; na poradě mají index podle chystané bitvy */ lode?: Lod[]
  postup?: Postup
}
export interface AkcePlavby {
  /** z výběru do rozehrané výpravy */ pokracovat(): void
  nova(id: IdVypravy, obtiznost: Obtiznost, volby?: VolbyVypravy): void
  /** na konci výpravy: která loď poletí příště znovu */ veteran(lod: string): void
  /** potvrzení příběhu, události nebo hlášení */ dal(): void
  zvol(cesta: string): void
  oprav(svaz: string, lodi: number): void
  vylepsi(svaz: string, vylepseni: string): void
  volba(id: string): void
  sestava(id: string): void
  vyhnout(): void
  boj(rozestavit?: boolean): void
  /** při velké převaze: bitvu dohraje štáb na pozadí a rovnou přijde hlášení */ nechatNaStabu(): Promise<void>
  /** soupeř se vzdává nebo prchá (reakceSlabeho): vzít to na vědomí bez výstřelu */ bezBoje(): void
  cluny(posbirat: boolean): void
  /** zahodí rozehranou výpravu a vrátí se na výběr */ vzdat(): void
  doMenu(): void
}
export interface PropojeniPlavby {
  /** nastaví fázi hry a stav režimu */
  ukaz(faze: 'vyprava' | 'plavba', stav: PlavbaStav): void
  zahraj(bitva: StavBitvy, rozestavit?: boolean): Promise<void>
  vytvorOvladac(v: Omit<VstupOvladace, 'mapa'>): OvladacSystemu
  /** obraz za obrazovkami mimo mapu */ pozadi(misto: Misto): void
  menu(): void
  klik?(d: 'vyber' | 'rozkaz' | 'chyba' | 'provest'): void
}

type Sklad = Pick<Storage, 'getItem' | 'setItem' | 'removeItem'>
const sklad = (): Sklad | null => { try { return globalThis.localStorage ?? null } catch { return null } }
function zapis(z: Zaznam | null) {
  const t = z ? JSON.stringify(z) : null
  try {
    const s = sklad()!
    if (t) s.setItem(KLIC, t); else s.removeItem(KLIC)
    pamet.t = null
  } catch { pamet.t = t }
}

/** Uložená výprava, srovnaná tak, aby se v ní dalo pokračovat. null = žádná nebo poškozená. */
export function ulozenyPrulom(): Zaznam | null {
  try {
    const t = pamet.t ?? sklad()?.getItem(KLIC)
    const x = t ? prejmenujSvazy(JSON.parse(t) as Partial<Zaznam>) : null
    if (!x || x.verze !== 1) return null
    const v = zkontrolujVypravu(x.v)
    if (!v || !VYPRAVY.some((p) => p.id === v.vyprava)) return null
    const z: Zaznam = {
      verze: 1, v, obrazovka: x.obrazovka ?? 'cesta', pribeh: x.pribeh ?? null, udalost: x.udalost && udalostVypravy(v, x.udalost.id, x.udalost.lod) ? x.udalost : null,
      porada: x.porada ?? null, hlaseni: x.hlaseni && Array.isArray(x.hlaseni.svazy) ? x.hlaseni : null,
      navstiveno: Array.isArray(x.navstiveno) ? x.navstiveno : [], zapsano: x.zapsano === true, ...(Array.isArray(x.odemceno) ? { odemceno: x.odemceno } : {}),
    }
    const o = z.obrazovka, stret = v.stavSystemu?.stret
    if (v.faze === 'konec') z.obrazovka = 'konec'
    else if (v.faze === 'system') {
      z.obrazovka = (o === 'udalost' && z.udalost) || (o === 'porada' && z.porada && stret?.id === z.porada.id) || (o === 'hlaseni' && z.hlaseni) ? o : 'plavba'
    } else z.obrazovka = (o === 'udalost' && z.udalost) || (o === 'pribeh' && z.pribeh) ? o : 'cesta'
    return z
  } catch { return null }
}
export interface ZapisSine { datum: string; vyprava: string; body: number; vysledek: 'doma' | 'zniceni' | 'odrizli'; obtiznost: Obtiznost }
export function sinPrulomu(): ZapisSine[] {
  try {
    const x: unknown = JSON.parse(sklad()?.getItem(KLIC_SINE) ?? '[]')
    return Array.isArray(x) ? (x as ZapisSine[]).filter((r) => r && Number.isFinite(r.body) && typeof r.vyprava === 'string').slice(0, 10) : []
  } catch { return [] }
}
function doSine(v: StavVypravy) {
  const radek: ZapisSine = { datum: new Date().toISOString().slice(0, 10), vyprava: v.vyprava, body: skore(v).celkem, vysledek: v.vysledek!, obtiznost: v.obtiznost }
  try { sklad()?.setItem(KLIC_SINE, JSON.stringify([...sinPrulomu(), radek].sort((a, b) => b.body - a.body).slice(0, 10))) } catch { /* plno */ }
}

const R: RizeniSystemu = vytvorSystem()
const vyprava = (v: StavVypravy) => VYPRAVY.find((x) => x.id === v.vyprava)!
/** Repliky úvodu a mezihry pro právě ukazovaný příběh. */
export function replikyPribehu(z: Pick<Zaznam, 'v' | 'pribeh'>): Replika[] {
  const p = vyprava(z.v)
  return repliky(z.v, z.pribeh === 'uvod' ? p.uvod : p.mezihry[Math.max(0, Math.min(1, z.v.system - 2))])
}
const vzdalenost = (a: readonly number[], b: readonly number[]) => Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2])
const pocet = (z: { lode: number[] }[]) => z.reduce((a, x) => a + x.lode.filter((l) => l <= 0).length, 0)
/** Lodě, palivo a náboje pro spodní řádek. Uvnitř systému podle mapy: lodě všech uskupení, palivo a náboje toho, kterého se věc týká. */
export function zasoby(v: StavVypravy, uskupeni?: string | null): { lode: number; palivo: number; naboje: number } {
  const lodi = (f: { lodi: number }[]) => f.reduce((a, x) => a + x.lodi, 0)
  const m = v.faze === 'system' ? v.stavSystemu : null
  if (!m) return { lode: lodi(v.flotila), palivo: Math.round(v.palivo), naboje: Math.round(v.naboje) }
  const nasi = m.uskupeni.filter((u) => u.strana === 'hrac')
  const u = nasi.find((x) => x.id === uskupeni) ?? nasi.find((x) => x.svazy.some((y) => y.vlajkova)) ?? nasi[0]
  // co už prošlo Majákem, na mapě není, ale k flotile patří
  const prosle = (m as { vnitrek?: { prosle?: typeof nasi } }).vnitrek?.prosle ?? []
  return { lode: [...prosle, ...nasi].reduce((a, x) => a + lodi(x.svazy), 0), palivo: Math.round(u?.palivo ?? 0), naboje: Math.round(u?.naboje ?? 0) }
}
/** Co stojí sebrat čluny a co je nechat být. Kolik lodí se vrátí, určují pravidla systému (cekajiCluny). */
export const CLUNY = { hodin: 1, moralka: 5, nechat: -4 }

export function vytvorPlavbu(p: PropojeniPlavby) {
  let z: Zaznam | null = null
  /** jsme na výběru výpravy */ let vyber = true
  let ovladac: OvladacSystemu | null = null
  let mapaOtevrena = false

  function stav(): PlavbaStav {
    const u = vyber ? ulozenyPrulom() : null
    const prazdny = { verze: 1 as const, pribeh: null, udalost: null, porada: null, hlaseni: null, navstiveno: [], zapsano: false }
    const postup = nactiPostup()
    if (vyber || !z) return { ...prazdny, postup, obrazovka: 'vyber', v: null, ulozena: u && u.obrazovka !== 'konec' ? { nazev: vyprava(u.v).nazev, system: u.v.system, obtiznost: u.v.obtiznost } : null, ovladac: null }
    return { ...z, ulozena: null, ovladac: z.obrazovka === 'plavba' ? ovladac : null, postup, lode: lodeTed() }
  }
  /** jmenovité lodě; na poradě rozsazené tak, jak vletí do bitvy */
  function lodeTed(): Lod[] | undefined {
    const lode = z?.v.lode
    if (!lode || z!.obrazovka !== 'porada' || !z!.porada) return lode
    const u = z!.v.stavSystemu?.uskupeni.find((x) => x.id === z!.porada!.hrac), sedi = new Map(lodeVBitve(lode, { svazy: (u?.svazy ?? []).map((x) => ({ id: x.id, lode: new Array<number>(x.lodi).fill(1) })) }).map((l) => [l.id, l]))
    return lode.map((l) => sedi.get(l.id) ?? l)
  }
  function zavriMapu() { if (mapaOtevrena) { mapaOtevrena = false; ovladac?.zavri() } }
  /** ukáže, co je v záznamu */
  function ukaz() {
    const s = stav()
    if (s.obrazovka !== 'plavba') {
      zavriMapu()
      p.ukaz('vyprava', s)
      p.pozadi(z && !vyber ? z.v.stavSystemu?.misto ?? 'saturn' : 'saturn')
      return
    }
    ovladac ??= p.vytvorOvladac({ rizeni: R, uloz: zMapy, prehrano, doBoje, menu: () => akce.doMenu() })
    mapaOtevrena = true
    p.ukaz('plavba', { ...s, ovladac })
    void ovladac.otevri(z!.v.stavSystemu!)
  }
  function uloz(n: Zaznam) {
    if (n.v.faze === 'konec' && !n.zapsano) {
      doSine(n.v)
      const p = zapisVypravu(nactiPostup(), n.v, { datum: new Date().toISOString().slice(0, 10) })
      ulozPostup(p.postup)
      n = { ...n, zapsano: true, odemceno: p.odemceno }
    }
    z = n; zapis(n)
  }
  /** uloží a ukáže */
  function krok(n: Partial<Zaznam>) { if (!z) return; uloz({ ...z, ...n }); ukaz() }
  const na = (o: Obrazovka) => !vyber && z?.obrazovka === o

  /** Po hodině nebo po návratu na mapu: konec systému, nebo událost (u tělesa, po cestě, před Majákem). Nejvýš dvě na systém. */
  function zkontrolujMapu(): boolean {
    const m = z!.v.stavSystemu!
    if (m.konec) { konecSystemu(); return true }
    if (m.stret) return false
    const tady = `${z!.v.system}:`, nasi = m.uskupeni.filter((u) => u.strana === 'hrac')
    const stalo = () => z!.navstiveno.filter((k) => k.startsWith(`${tady}!`)).length
    /** příležitost se nabídne jen jednou, i když se k ní žádná událost nenajde */
    function nabidni(klice: string[], kde: KdeUdalost, u: string): boolean {
      const ud = nabidniUdalost(stavCesty(z!.v), kde, smichej(z!.v.seed, m.hodina * 31 + klice[0].length))
      const navstiveno = [...z!.navstiveno, ...klice.map((k) => tady + k)]
      if (!ud) { uloz({ ...z!, navstiveno }); return false }
      krok({ obrazovka: 'udalost', udalost: { id: ud.id, lod: ud.lod, uskupeni: u, vysledek: null }, navstiveno: [...navstiveno, `${tady}!${ud.id}`] })
      return true
    }
    const volno = (k: string) => stalo() < 2 && !z!.navstiveno.includes(tady + k)
    for (const t of m.telesa) {
      if (!t.udalost || !volno(t.id)) continue
      const u = nasi.find((x) => vzdalenost(x.poloha, t.poloha) <= t.polomer + 1.2)
      if (u && nabidni([t.id], t.udalost as KdeUdalost, u.id)) return true
    }
    // Maják, ke kterému do hodiny doletíme: po příletu už by bylo pozdě
    for (const u of nasi) {
      const r = u.rozkaz
      if (r?.typ !== 'majak' || !volno('majak')) continue
      const t = m.telesa.find((x) => x.id === r.teleso)
      if (t && vzdalenost(u.poloha, t.poloha) <= Math.max(RYCHLOST.let, Math.hypot(...u.rychlost)) && nabidni(['majak', t.id], 'majak', u.id)) return true
    }
    return m.hodina >= 4 && stalo() === 0 && !!nasi[0] && volno('cesta') && nabidni(['cesta'], 'cesta', nasi[0].id)
  }
  function naMapu(n: Partial<Zaznam> = {}) {
    if (!z) return
    uloz({ ...z, ...n, obrazovka: 'plavba', udalost: null, porada: null, hlaseni: null })
    if (!zkontrolujMapu()) ukaz()
  }
  function konecSystemu() {
    const v = poSystemu(z!.v)
    const n: Partial<Zaznam> = { v, udalost: null, porada: null, hlaseni: null }
    if (v.faze === 'konec') krok({ ...n, obrazovka: 'konec' })
    else krok({ ...n, obrazovka: 'pribeh', pribeh: 'mezihra' })
  }

  /* ---- volá ovladač mapy ---- */
  function zMapy(s: StavSystemu) { if (na('plavba')) uloz({ ...z!, v: { ...z!.v, stavSystemu: s } }) }
  function prehrano(h: ZaznamHodiny) {
    if (!na('plavba')) return
    uloz({ ...z!, v: { ...z!.v, stavSystemu: h.po } })
    zkontrolujMapu()
  }
  function doBoje(st: Stret) {
    if (!na('plavba') || z!.v.stavSystemu?.stret?.id !== st.id) return
    krok({ obrazovka: 'porada', porada: z!.v.stavSystemu.stret })
  }

  /** Zavolat hned, jak bitva skončí: spočítá následky a uloží je, i kdyby hráč stránku zavřel. `zaznamy` = všechna odehraná kola, z nich si lodě pamatují. */
  function bitvaSkoncila(bitva: StavBitvy, zaznamy: ZaznamKola[] = [], stab = false) {
    if (!na('porada') || !bitva.konec) return
    const m = z!.v.stavSystemu!, st = z!.porada!
    if (m.stret?.id !== st.id || bitva.mise?.id !== R.zadaniStretu(m, st).id) return
    const h = m.uskupeni.find((u) => u.id === st.hrac)!
    const po = R.vysledekStretu(m, st, bitva)
    const zbylo = new Map(po.uskupeni.filter((u) => u.strana === 'hrac').flatMap((u) => u.svazy).map((x) => [x.id, x.lodi]))
    const svazy = h.svazy.map((x): SvazVHlaseni => ({ jmeno: x.jmeno, trida: x.trida, pred: x.lodi, po: zbylo.get(x.id) ?? 0, vlajkova: x.vlajkova }))
    const znicili = pocet(bitva.svazy.filter((x) => x.strana === 'souper'))
    const padli = padliVelitele(po).filter((k) => !padliVelitele(m).includes(k))
    const vitez = bitva.konec.vitez, prulet = st.druh === 'prulet'
    const lodi = po.konec ? 0 : cekajiCluny(po, h.id)
    const naboje = Math.max(0, Math.round(h.naboje - (po.uskupeni.find((u) => u.id === h.id)?.naboje ?? h.naboje)))
    const v = poStretu(z!.v, po, znicili, { zaznamy, stret: st }), { zpravy, korist, zachranitelne } = v.posledniStret!
    uloz({
      ...z!, v, obrazovka: 'hlaseni', porada: st,
      hlaseni: { vitez, prulet, kol: Math.min(bitva.kolo, bitva.maxKol), svazy, znicili, naboje, padli, cluny: lodi ? { lodi, volba: null } : null, zpravy, korist, zachranitelne, ...(stab ? { stab } : {}) },
    })
  }

  /** Bitva z porady: hotové sestavy rozestaví pravidla samy, vlastní zná jen prohlížeč. */
  function zalozBitvu(): StavBitvy {
    const m = z!.v.stavSystemu!, st = z!.porada!, bitva = novaMise(R.zadaniStretu(m, st)), id = m.uskupeni.find((u) => u.id === st.hrac)?.sestava
    const vlastni = id?.startsWith('vlastni') && st.prekvapeny !== 'hrac' ? sestavaPodleId(id) : null
    return vlastni ? rozestav(bitva, rozestavPodle(bitva, 'hrac', vlastni)) : bitva
  }
  let stabVeli = false

  const akce: AkcePlavby = {
    pokracovat() {
      if (!vyber) return
      const u = ulozenyPrulom()
      if (!u || u.obrazovka === 'konec') return
      vyber = false; z = u
      if (u.obrazovka !== 'plavba' || !zkontrolujMapu()) ukaz()
    },
    nova(id, obtiznost, volby) {
      const d = VYPRAVY.find((x) => x.id === id)
      if (!vyber || !d) return
      const v = novaVyprava(d, { seed: (Math.random() * 2 ** 31) | 0, obtiznost, postup: nactiPostup(), volby })
      vyber = false
      uloz({ verze: 1, obrazovka: 'pribeh', v, pribeh: 'uvod', udalost: null, porada: null, hlaseni: null, navstiveno: [], zapsano: false })
      p.klik?.('provest'); ukaz()
    },
    dal() {
      if (vyber || !z) return
      if (z.obrazovka === 'pribeh') {
        const u = z.pribeh === 'mezihra' ? nabidniUdalost(z.v, 'cesta', smichej(z.v.seed, z.v.system)) : null
        krok(u ? { obrazovka: 'udalost', pribeh: null, udalost: { id: u.id, lod: u.lod, uskupeni: null, vysledek: null } } : { obrazovka: 'cesta', pribeh: null })
      } else if (z.obrazovka === 'udalost' && z.udalost?.vysledek) {
        if (z.v.faze === 'system') naMapu(); else krok({ obrazovka: 'cesta', udalost: null })
      } else if (z.obrazovka === 'hlaseni') {
        if (z.hlaseni?.cluny && !z.hlaseni.cluny.volba) return
        if (z.v.stavSystemu!.konec) konecSystemu(); else naMapu()
      }
    },
    zvol(id) {
      if (!na('cesta')) return
      const v = zvolCestu(z!.v, id)
      if (v === z!.v) return
      p.klik?.('provest')
      krok({ v, obrazovka: 'plavba' })
    },
    oprav(svaz, lodi) { if (!na('cesta')) return; const v = opravVypravu(z!.v, svaz, lodi); if (v) { p.klik?.('rozkaz'); krok({ v }) } else p.klik?.('chyba') },
    vylepsi(svaz, co) { if (!na('cesta')) return; const v = vylepsiVypravu(z!.v, svaz, co); if (v) { p.klik?.('rozkaz'); krok({ v }) } else p.klik?.('chyba') },
    volba(id) {
      if (!na('udalost') || z!.udalost!.vysledek) return
      const x = z!.udalost!, pred = stavCesty(z!.v), ud = udalostVypravy(pred, x.id, x.lod)
      if (!ud) return
      const v = volbyUdalosti(pred, ud).find((y) => y.id === id)
      if (!v?.jde) { p.klik?.('chyba'); return }
      const po = z!.v.faze === 'system' ? zmenVSystemu(z!.v, x.uskupeni ?? '', (s) => uplatniVypravu(s, x.id, x.lod, id)) : uplatniVypravu(z!.v, x.id, x.lod, id)
      p.klik?.('rozkaz')
      krok({ v: po, udalost: { ...x, vysledek: { repliky: repliky(pred, v.odpoved), stitky: popisNasledku(v.nasledek) } } })
    },
    sestava(id) {
      if (!na('porada')) return
      const m = R.sestava(z!.v.stavSystemu!, z!.porada!.hrac, id)
      krok({ v: { ...z!.v, stavSystemu: m } })
    },
    vyhnout() {
      if (!na('porada')) return
      const m = R.vyhnoutStretu(z!.v.stavSystemu!, z!.porada!)
      if (!m) { p.klik?.('chyba'); return }
      naMapu({ v: { ...z!.v, stavSystemu: m } })
    },
    boj(rozestavit) {
      if (!na('porada')) return
      if (stabVeli) return
      const bitva = zalozBitvu()
      p.klik?.('provest')
      void p.zahraj(bitva, rozestavit)
    },
    async nechatNaStabu() {
      if (!na('porada') || stabVeli || prevaha(z!.v.stavSystemu!, z!.porada!) < PREVAHA) return
      const st = z!.porada!, zaznamy: ZaznamKola[] = []
      let bitva = zalozBitvu()
      stabVeli = true
      p.klik?.('provest')
      try {
        while (!bitva.konec) {
          const k = provedKolo(bitva, [...poradit(bitva, []), ...naplanuj(bitva, 'souper')])
          zaznamy.push(k); bitva = k.po
          await new Promise((r) => setTimeout(r))
          // hráč mezitím odešel do menu: nic se nestalo, porada na něj počká
          if (!na('porada') || z!.porada?.id !== st.id) return
        }
        bitvaSkoncila(bitva, zaznamy, true)
        ukaz()
      } finally { stabVeli = false }
    },
    bezBoje() {
      if (!na('porada') || stabVeli) return
      const m = z!.v.stavSystemu!, st = z!.porada!, jak = reakceSlabeho(m, st)
      if (jak !== 'vzda' && jak !== 'prchne') return
      const v = poStretu(z!.v, bezBoje(m, st, jak), 0, { stret: st, bezBoje: true })
      p.klik?.('provest')
      krok({ v, obrazovka: 'hlaseni', hlaseni: {
        vitez: 'hrac', prulet: false, kol: 0, znicili: 0, naboje: 0, padli: [], cluny: null, bezBoje: jak, zpravy: [], korist: v.posledniStret!.korist, zachranitelne: [],
        svazy: m.uskupeni.find((u) => u.id === st.hrac)!.svazy.map((x) => ({ jmeno: x.jmeno, trida: x.trida, pred: x.lodi, po: x.lodi, vlajkova: x.vlajkova })),
      } })
    },
    cluny(posbirat) {
      const h = z?.hlaseni
      if (!na('hlaseni') || !h?.cluny || h.cluny.volba) return
      const hrac = z!.porada?.hrac ?? ''
      let v = zmenVSystemu(z!.v, hrac, (s) => ({ ...s, zdrzeni: s.zdrzeni + (posbirat ? CLUNY.hodin : 0), moralka: Math.max(0, Math.min(100, s.moralka + (posbirat ? CLUNY.moralka : CLUNY.nechat))) }))
      if (v.stavSystemu) v = { ...v, stavSystemu: poberCluny(v.stavSystemu, hrac, posbirat) }
      if (posbirat) v = vratZeClunu(v)
      krok({ v, hlaseni: { ...h, cluny: { ...h.cluny, volba: posbirat ? 'posbirali' : 'nechali' } } })
    },
    veteran(lod) {
      if (!na('konec')) return
      const l = kandidatiVeterana(z!.v).find((x) => x.id === lod)
      if (l) { ulozPostup({ ...nactiPostup(), veteran: l }); p.klik?.('vyber'); ukaz() }
    },
    vzdat() { if (vyber) return; vyber = true; z = null; zapis(null); ukaz() },
    doMenu() { zavriMapu(); p.menu() },
  }

  return {
    akce,
    get stav() { return stav() },
    /** tlačítko v menu */
    otevrit() { vyber = true; z = null; ukaz() },
    bitvaSkoncila,
    /** jmenovité lodě pro scénu bitvy, rozsazené podle svazů */
    lodeBitvy: (b: StavBitvy): Lod[] => (z?.v.lode ? lodeVBitve(z.v.lode, b) : []),
    /** po přehrání posledního kola: ukáže hlášení */
    poBitve(bitva: StavBitvy, zaznamy?: ZaznamKola[]) { bitvaSkoncila(bitva, zaznamy); if (!vyber && z) ukaz() },
    /** hra odchází do menu */
    odejit() { zavriMapu(); vyber = true; z = null },
  }
}
export type Plavba = ReturnType<typeof vytvorPlavbu>
