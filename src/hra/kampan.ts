/** Průběh tažení: v jakém pořadí jdou mapa, rozhovory, brífink, bitva a zpráva. Stav drží hra, pravidla src/tazeni. */
import type { StavBitvy, ZadaniMise } from '../jadro/typy'
import type { Misto } from '../jadro/typy'
import { popisStretu } from '../ui/system.texty'
import type { StavSystemu, Stret, ZaznamHodiny } from '../system/typy'
import { bitvaPreletu, cekaPrelet, dopadNaMisi, konecPreletu, mapaPreletu, PRELETY, stabProplavi, SYSTEM, zacniPrelet, type Vysledek } from '../tazeni/plavba'
import type { MisePribehu, Pribeh, Replika, RizeniTazeni, Rozhodnuti, StavTazeni } from '../tazeni/typy'
import type { HraAkce, HraStav } from './hra'

export interface Propojeni {
  stav(): HraStav
  zmen(n: Partial<HraStav>): void
  zahraj(z: ZadaniMise, rozestavit?: boolean): Promise<void>
  /** mapa systému pro přelet před misí, null ji zavře; bez ní se přelety nenabízejí */
  mapaPreletu?(v: null | { system: StavSystemu; uloz(s: StavSystemu): void; prehrano(z: ZaznamHodiny): void; doBoje(st: Stret): void }): void
  zaber(druh: 'uvod' | 'rozhovor' | 'mapa' | 'vyhra' | 'prohra', misto: Misto, bitva?: StavBitvy): void
  uloz(s: StavTazeni | null): void
  klik(d: 'vyber' | 'rozkaz' | 'chyba' | 'provest'): void
  efekt?(d: 'povyseni' | 'nakup'): void
  zvukFaze(): void
}
type Klic = NonNullable<HraStav['rozhovor']>['klic']

/** rozhovor po bitvě ještě nezazněl; po načtení stránky se dohraje */
const CEKA = '_ceka-rozhovor'
export function vytvorKampan(pribeh: Pribeh, r: RizeniTazeni, p: Propojeni) {
  /** stav před misí, aby se prohra dala zkusit znovu */
  let predMisi: StavTazeni | null = null
  let dalsiKrok: () => void = () => {}
  let poZprave: null | (() => void) = null
  /** do loděnice se šlo z brífinku: výběr svazů platí. Z mapy ne, tam brífink začíná od úvodu. */
  let zBrifinku = false
  const t = () => p.stav().tazeni!
  /** akce z obrazovek platí jen na nich: dvojité ťuknutí ani opožděný klik nesmí skočit jinam */
  const ve = (...f: HraStav['faze'][]) => !!p.stav().tazeni && f.includes(p.stav().faze)
  const mise = (): MisePribehu | null => (p.stav().tazeni ? r.mise(t()) : null)
  const nastav = (s: StavTazeni, n: Partial<HraStav> = {}) => { p.uloz(s); p.zmen({ tazeni: s, ulozene: s, ...n }) }

  /** rozhodnutí platí jednou: značka ve stavu brání tomu, aby se po načtení stránky ptalo a platilo znovu */
  const znacka = (x: Rozhodnuti) => `_rozhodnuto-${x.id}`
  function vypravej(klic: Klic, repliky: Replika[], otevrene: Rozhodnuti | undefined, potom: () => void) {
    const s = t(), rozhodnuti = otevrene && !s.priznaky[znacka(otevrene)] ? otevrene : undefined
    const plati = r.repliky(s, repliky), volby = r.volby(s, rozhodnuti)
    const otazka = rozhodnuti && volby.length ? r.repliky(s, rozhodnuti.otazka) : []
    if (!plati.length && !volby.length) { potom(); return }
    dalsiKrok = potom
    p.zmen({ faze: 'rozhovor', rozhovor: { klic, repliky: [...plati, ...otazka], volby, rozhodnuti: volby.length ? rozhodnuti! : null } })
    p.zvukFaze()
  }
  /** stránka se zavřela mezi bitvou a rozhodnutím po ní: nejdřív ho dokončit */
  function dokonciPo() {
    const z = t().historie.at(-1), m = z && pribeh.mise.find((x) => x.id === z.id)
    const po = () => vypravej('po', [], m && (z.vyhra || m.prohraPokracuje) ? m.po : undefined, mapa)
    if (m) p.zaber('rozhovor', m.misto)   // po návratu z menu nesmí za vážným rozhovorem běžet ukázková bitva
    if (m && t().priznaky[CEKA]) vypravej(z.vyhra ? 'poVyhre' : 'poProhre', z.vyhra ? m.poVyhre : m.poProhre, undefined, po)
    else po()
  }
  function mapa() {
    if (t().priznaky[CEKA]) { const { [CEKA]: _, ...priznaky } = t().priznaky; nastav({ ...t(), priznaky }) }
    const s = t()
    const k = s.konec ? r.konec(s) : null
    const m = mise()
    if (k || !m) { konec(); return }
    p.zaber('mapa', m.misto)
    p.zmen({ faze: 'mapa', rozhovor: null, zprava: null, bitva: null }); p.zvukFaze()
  }
  function konec() {
    const k = r.konec(t())
    if (!k) { p.zmen({ faze: 'menu', tazeni: null }); return }
    p.zaber('vyhra', 'zeme')
    vypravej('konec', k.text, undefined, () => { p.zmen({ faze: 'epilog', rozhovor: null }); p.zvukFaze() })
  }
  /* ---- přelet systémem před misí ---- */
  const volbaPreletu = (id: string, text: string, naznak: string | null = null) => ({ id, text, naznak, nasledek: {}, odpoved: [] })
  /** otázka rozhovoru, kterou nevyřizuje tažení, ale přelet; id začíná `plavba-` */
  const otazkaPreletu = (id: string, volby: Rozhodnuti['volby']): Rozhodnuti => ({ id: `plavba-${id}`, otazka: [], volby })
  function nabidniPrelet(m: MisePribehu) {
    const bezi = t().plavba?.mise === m.id && !!t().plavba?.system
    p.zaber('rozhovor', m.misto)
    vypravej('pred', bezi ? [{ kdo: 'varga', text: 'Pořád jsme na cestě. Mapa leží na stole, jak jste ji nechali.' }] : PRELETY[m.id]!.uvod, otazkaPreletu(m.id, [
      volbaPreletu('sami', bezi ? 'Zpátky na mapu' : 'Proletět na mapě', bezi ? null : 'Do dvanácti hodin letu, nejvýš jedna bitva.'),
      volbaPreletu('stab', 'Nechat přelet na štábu', 'Bez bitvy. Pár ztrát a míň nábojů.'),
    ]), () => {})
  }
  function prelet(volba: string) {
    const m = mise()!
    if (volba === 'stab') { dokonciPrelet(stabProplavi(t(), m.id)); return }
    if (t().plavba?.mise !== m.id || !t().plavba?.system) nastav(zacniPrelet(t(), m.id))
    otevriMapu()
  }
  function otevriMapu() {
    const v = konecPreletu(t())
    if (v) { dokonciPrelet(v); return }
    const zapis = (s: StavSystemu) => { if (p.stav().faze === 'plavba' && t().plavba?.system) nastav({ ...t(), plavba: { ...t().plavba!, system: s } }) }
    p.mapaPreletu!({
      system: mapaPreletu(t())!, uloz: zapis,
      prehrano(z) {
        if (p.stav().faze !== 'plavba') return
        zapis(z.po)
        const konecny = konecPreletu(t())
        if (konecny) dokonciPrelet(konecny)
      },
      doBoje(st) { if (p.stav().faze === 'plavba' && t().plavba?.system?.stret?.id === st.id) porada(st) },
    })
  }
  function porada(st: Stret) {
    const system = mapaPreletu(t())!, popis = popisStretu(system, st)
    p.mapaPreletu!(null)
    vypravej('pred', popis.vety.map((text) => ({ kdo: 'varga', text })), otazkaPreletu('boj', [
      // při přepadení není na rozestavování čas
      ...(st.prekvapeny === 'hrac' ? [] : [volbaPreletu('rozestavit', 'Rozestavit a bojovat')]),
      volbaPreletu('boj', 'Rovnou do boje'),
      volbaPreletu('zpet', 'Zpátky na mapu'),
    ]), () => {})
  }
  function dokonciPrelet(v: Vysledek) {
    const m = mise()!
    p.mapaPreletu?.(null)
    nastav(v.stav)
    p.zaber('rozhovor', m.misto)
    vypravej('pred', v.repliky, undefined, () => brifink(m))
  }
  function brifink(m: MisePribehu) {
    p.zaber('rozhovor', m.misto)
    const na = () => { p.zmen({ faze: 'brifink', rozhovor: null, vybrane: vychoziVyber(t(), m) }); p.zvukFaze() }
    // bez vlastní otázky se ptá poslední věta úvodu, volby tedy patří rovnou pod ni
    if (m.pred && !m.pred.otazka.length) vypravej('uvod', m.uvod, m.pred, na)
    else vypravej('uvod', m.uvod, undefined, () => vypravej('pred', [], m.pred, na))
  }
  /** výchozí výběr: nejsilnější svazy, vlajková vždy */
  function vychoziVyber(s: StavTazeni, m: MisePribehu) {
    return [...s.flotila].filter((x) => x.lodi > 0).sort((a, b) => Number(b.vlajkova) - Number(a.vlajkova) || b.lodi / b.maxLodi - a.lodi / a.maxLodi).slice(0, m.mist).map((x) => x.id)
  }

  const akce: Pick<HraAkce, 'noveTazeni' | 'pokracovat' | 'dal' | 'rozhodni' | 'naBrifink' | 'naMapu' | 'doLodenice' | 'prepniSvaz' | 'zacitMisi' | 'oprav' | 'vylepsi' | 'vyzbrojMise' | 'znovuMisi'> = {
    noveTazeni(o) {
      nastav(r.nove({ ...o, seed: (Math.random() * 2 ** 31) | 0 }), { zprava: null, vybrane: [] })
      p.zaber('uvod', mise()?.misto ?? 'saturn')
      vypravej('prolog', pribeh.prolog, undefined, mapa)
    },
    pokracovat() { const u = p.stav().ulozene; if (u && p.stav().faze === 'menu') { p.zmen({ tazeni: u, zprava: null }); dokonciPo() } },
    dal() { if (p.stav().faze === 'rozhovor' && !p.stav().rozhovor?.rozhodnuti) { const f = dalsiKrok; dalsiKrok = () => {}; f() } },
    rozhodni(volba) {
      const x = p.stav().rozhovor, roz = x?.rozhodnuti
      const v = x?.volby.find((y) => y.id === volba)
      if (!x || !roz || !v) return
      if (roz.id.startsWith('plavba-')) {
        p.klik('rozkaz')
        if (volba === 'sami' || volba === 'stab') prelet(volba)
        else if (volba === 'zpet') otevriMapu()
        else { const s = mapaPreletu(t()); if (s?.stret) void p.zahraj(SYSTEM.zadaniStretu(s, s.stret), volba === 'rozestavit') }
        return
      }
      const potom = dalsiKrok
      const n = r.rozhodni(t(), roz, volba)
      nastav({ ...n, priznaky: { ...n.priznaky, [znacka(roz)]: true } })
      p.klik('rozkaz')
      vypravej(x.klic, v.odpoved, undefined, potom)
    },
    naBrifink() {
      const m = mise()
      if (!m || !ve('mapa', 'brifink', 'lodenice')) return
      if (p.stav().faze === 'brifink' || (p.stav().faze === 'lodenice' && zBrifinku)) { p.zmen({ faze: 'brifink' }); return }
      if (p.mapaPreletu && cekaPrelet(t(), m.id)) nabidniPrelet(m)
      else brifink(m)
    },
    naMapu() { if (ve('brifink', 'lodenice')) mapa() },
    doLodenice() { if (!ve('mapa', 'brifink')) return; zBrifinku = p.stav().faze === 'brifink'; p.zmen({ faze: 'lodenice' }); p.zvukFaze() },
    prepniSvaz(id) {
      const m = mise(), v = p.stav().vybrane, s = t().flotila.find((x) => x.id === id)
      if (!m || !s || s.lodi <= 0) return
      if (v.includes(id)) { if (!s.vlajkova) p.zmen({ vybrane: v.filter((x) => x !== id) }) } 
      else if (v.length < m.mist) p.zmen({ vybrane: [...v, id] })
      else p.klik('chyba')
    },
    async zacitMisi() {
      const m = mise()
      if (!m || !ve('brifink') || !p.stav().vybrane.length) return
      predMisi = t()
      p.klik('provest')
      await p.zahraj(dopadNaMisi(t(), m.id, r.zadani(t(), p.stav().vybrane)))
    },
    oprav(svaz, lodi) { const n = r.oprav(t(), svaz, lodi); if (n) { p.efekt?.('nakup'); nastav(n) } else p.klik('chyba') },
    vylepsi(svaz, v) { const n = r.vylepsi(t(), svaz, v); if (n) { p.efekt?.('nakup'); nastav(n) } else p.klik('chyba') },
    vyzbrojMise(svaz, v) { if (!ve('brifink')) return; const n = r.vyzbroj(t(), svaz, v); if (n) { p.klik('rozkaz'); nastav(n) } else p.klik('chyba') },
    znovuMisi() {
      if (!predMisi || !ve('zprava')) return
      nastav(predMisi, { zprava: null })
      p.zmen({ faze: 'brifink', rozhovor: null, bitva: null }); p.zaber('mapa', mise()!.misto); p.zvukFaze()
    },
  }
  return {
    akce,
    /** po poslední kole mise: sečte ztráty, ukáže zprávu a připraví rozhovor */
    poBitve(bitva: StavBitvy) {
      const zPreletu = t().plavba?.system ? bitvaPreletu(t(), bitva) : null
      if (zPreletu) { p.zaber(bitva.konec?.vitez === 'hrac' ? 'vyhra' : 'prohra', mise()!.misto, bitva); dokonciPrelet(zPreletu); return }
      const m = mise()!, vyhra = bitva.konec?.vitez === 'hrac'
      const { stav, zprava } = r.uzavri(t(), bitva, p.stav().vybrane, bitva.kolo)
      p.zaber(vyhra ? 'vyhra' : 'prohra', m.misto, bitva)
      nastav({ ...stav, priznaky: { ...stav.priznaky, [CEKA]: true } }, { faze: 'zprava', zprava }); p.zvukFaze()
      if (zprava.zmeny.some((z) => z.povyseni)) p.efekt?.('povyseni')
      dalsiKrok = () => {}
      poZprave = dokonciPo
    },
    pokracujPoZprave() { const f = poZprave; poZprave = null; if (f) f(); else mapa() },
    nadpis: () => mise()?.nazev ?? '',
    /** odchod do menu: mapa přeletu se zavře, rozehraný stav zůstal uložený */
    odejit() { p.mapaPreletu?.(null) },
  }
}
