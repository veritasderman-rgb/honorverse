/** Ovladač plavby nad skutečnými pravidly a mapou, která nic nekreslí. */
import { describe, expect, it } from 'vitest'
import type { MapaSystemu, UdalostMapy, ZobrazeniSystemu } from '../src/scena/system/smlouva'
import { hodiny, stari } from '../src/scena/system/texty'
import { PRIBEH } from '../src/pribeh'
import { vytvorSystem } from '../src/system'
import { vytvorTazeni } from '../src/tazeni'
import { PRELETY, zacniPrelet } from '../src/tazeni/plavba'
import type { StavSystemu, Stret } from '../src/system/typy'
import type { SvazTazeni } from '../src/tazeni/typy'
import { vytvorOvladacSystemu } from '../src/ui/system.ovladac'
import { hlaseni, popisStretu, pozde, vetaSetkani, zaHodin } from '../src/ui/system.texty'

const svaz = (id: string, trida: SvazTazeni['trida'], lodi: number, vlajkova = false): SvazTazeni => ({ id, jmeno: id, trida, lodi, maxLodi: lodi, velitel: null, zkusenost: 1, praxe: 0, vylepseni: [], vlajkova })
const FLOTILA = [svaz('Hradba', 'bitevni', 8, true), svaz('Vrata', 'krizniky', 14), svaz('Clona', 'fregaty', 18), svaz('Sršni', 'torpedovci', 16)]
function mapa() {
  let posli: (u: UdalostMapy) => void = () => {}, posledni: ZobrazeniSystemu | null = null; const pauzy: boolean[] = [], ramce: unknown[][] = []
  let pust: (() => void) | null = null
  const m: MapaSystemu = {
    aktivni: true, async otevrit(_, p) { p?.(1) }, zavrit() {}, ukazat(z) { posledni = z },
    async prehrat(z, o) {
      for (const u of z.udalosti) { o.onCas?.(Math.min(1, u.t - z.pred.hodina)); o.onUdalost?.(u); if (pauzy.at(-1)) await new Promise<void>(h => { pust = h }) }
      o.onCas?.(1)
    },
    nastavRychlost() {}, preskocit() { pauzy.push(false); pust?.() }, pozastav(a) { pauzy.push(a); if (!a) pust?.() },
    kamera: { cely() {}, ramec(...a) { ramce.push(a) }, na() {} }, on(f) { posli = f; return () => {} }, snimek() {}, velikost() {}, nastavKvalitu() {}, mereni: () => ({ volani: 0, trojuhelniky: 0 }), znicit() {},
  }
  return { m, posli: (u: UdalostMapy) => posli(u), get posledni() { return posledni }, pauzy, ramce }
}
async function hra(sablona = 'saturn', seed = 1) {
  const x = mapa(), rizeni = vytvorSystem(), ulozeno: StavSystemu[] = [], boje: Stret[] = []; let hodin = 0
  const o = vytvorOvladacSystemu({ mapa: x.m, rizeni, uloz: s => { ulozeno.push(s) }, prehrano: () => { hodin++ }, doBoje: s => { boje.push(s) }, menu() {} })
  await o.otevri(rizeni.novy({ seed, obtiznost: 'stredni', sablona, flotila: FLOTILA }))
  return { o, x, ulozeno, boje, rizeni, get hodin() { return hodin } }
}

describe('ovladač plavby', () => {
  it('po otevření vybere vlajkové uskupení a spočítá předpověď', async () => {
    const { o } = await hra()
    expect(o.stav.faze).toBe('plan'); expect(o.stav.vybrane).toBe('h1'); expect(o.stav.predpovedi.h1.draha.length).toBe(73)
  })
  it('tažení cíle se ukládá až po puštění a vrátí se jedním krokem', async () => {
    const { o, x, ulozeno } = await hra()
    for (const k of [1, 2, 3]) x.posli({ typ: 'kam', uskupeni: 'h1', kam: [k, 0, 0], hotovo: false })
    expect(ulozeno.length).toBe(0)
    x.posli({ typ: 'kam', uskupeni: 'h1', kam: [4, 1, 0], hotovo: true })
    expect(ulozeno.length).toBe(1); expect(o.stav.zpet).toBe(1); expect(o.stav.system!.uskupeni[0].rozkaz).toMatchObject({ typ: 'let', kam: [4, 1, 0] })
    o.akce.zpet(); expect(o.stav.system!.uskupeni[0].rozkaz).toBeNull(); expect(o.stav.zpet).toBe(0)
  })
  it('rozdělí a zase spojí', async () => {
    const { o } = await hra()
    expect(o.akce.rozdel(['Clona'])).toBe(true); expect(o.stav.system!.uskupeni.filter(u => u.strana === 'hrac').length).toBe(2)
    expect(o.stav.spojit).toEqual(['h1']); o.akce.spoj('h1'); expect(o.stav.system!.uskupeni.filter(u => u.strana === 'hrac').length).toBe(1)
  })
  it('karta Majáku nabízí průchod s cenou', async () => {
    const { o } = await hra(); const m = o.stav.system!.telesa.find(t => t.druh === 'majak')!
    o.akce.teleso(m.id); expect(o.stav.nabidka.map(n => n.rozkaz.typ)).toContain('majak')
    o.akce.rozkaz(o.stav.nabidka[0].rozkaz); expect(o.stav.system!.uskupeni[0].rozkaz).toEqual({ typ: 'majak', teleso: m.id }); expect(o.stav.teleso).toBeNull()
  })
  it('letí hodinu za hodinou a zastaví se, když se něco stane', async () => {
    const h = await hra('gen:prazdny', 5), m = Object.keys(h.o.stav.prilety)[0]
    h.o.akce.rozkaz({ typ: 'majak', teleso: m }); expect(h.o.stav.prilety[m]).toBeGreaterThan(3)
    h.o.akce.dokud()
    for (let t = 0; t < 300 && h.o.stav.dokud; t++) { await new Promise(r => setTimeout(r, 10)); if (h.o.stav.faze === 'pauza' && h.o.stav.kontakt) h.o.akce.pokracovat() }
    expect(h.o.stav.dokud).toBe(false); expect(h.hodin).toBeGreaterThan(0); expect(['plan', 'stret']).toContain(h.o.stav.faze)
  }, 20000)
  it('cesta za tři hodiny pokračuje až k cíli', async () => {
    const h = await hra(), m = Object.keys(h.o.stav.prilety)[0]; h.o.akce.rozkaz({ typ: 'majak', teleso: m })
    const t = h.x.posledni!.trasy!.h1, cil = h.o.stav.system!.telesa.find(x => x.id === m)!.poloha
    expect(t.length).toBeGreaterThan(10); expect(Math.hypot(...t.at(-1)!.map((x, i) => x - cil[i]))).toBeLessThan(1.5)
  })
  it('hodina za hodinou nikdy neuvázne a střet předá do boje', async () => {
    const h = await hra('saturn', 3); let stretu = 0
    for (let i = 0; i < 14; i++) {
      const s = h.o.stav.system!; if (s.konec || !s.uskupeni.some(u => u.strana === 'hrac')) break
      const k = s.kontakty.hrac[0]; if (k) h.o.akce.rozkaz({ typ: 'stret', cil: k.id }); else h.x.posli({ typ: 'kam', uskupeni: 'h1', kam: [0, 0, 20], hotovo: true })
      h.o.akce.hodina(); const pred = h.hodin
      for (let t = 0; t < 200 && h.hodin === pred; t++) { await new Promise(r => setTimeout(r, 10)); if (h.o.stav.faze === 'pauza' && h.o.stav.kontakt) h.o.akce.pokracovat() }
      expect(h.hodin).toBe(pred + 1)
      if (h.o.stav.faze === 'stret') { stretu++; h.o.akce.doBoje(); expect(h.boje.length).toBe(stretu); const p = popisStretu(h.o.stav.system!, h.boje[0]); expect(p.vety.length).toBeGreaterThan(1); break }
      expect(h.o.stav.faze).toBe('plan')
    }
    expect(stretu).toBe(1)
  }, 20000)
})

describe('let', () => {
  it('řekne předem, že setrvačnost cíl přestřelí a kde se brzdí', async () => {
    const { o, x } = await hra('gen:prazdny', 5), s = o.stav.system!
    const rychla = { ...s, uskupeni: s.uskupeni.map(q => (q.id === 'h1' ? { ...q, poloha: [0, 0, 0] as [number, number, number], rychlost: [6, 0, 0] as [number, number, number], palivo: 90 } : q)) }
    o.nastav(rychla); x.posli({ typ: 'kam', uskupeni: 'h1', kam: [2, 0, 0], hotovo: true })
    expect(x.posledni!.let!.otocka![0]).toBeGreaterThan(3)
    x.posli({ typ: 'kam', uskupeni: 'h1', kam: [24, 0, 0], hotovo: true })
    const l = x.posledni!.let!; expect(l.otocka).toBeNull(); expect(l.brzdeni.length).toBeGreaterThan(5); expect(l.brzdaZa).toBeGreaterThan(1); expect(Math.abs(l.brzdeni.at(-1)![0] - 24)).toBeLessThan(0.6)
  })
  it('pozdní přílet se pozná a kontakt nabídne průlet i souboj', async () => {
    const { o, x } = await hra(), m = Object.keys(o.stav.prilety)[0]
    o.nastav({ ...o.stav.system!, lhuta: 4 }); o.akce.teleso(m); expect(o.stav.nabidka[0].pozde).toMatch(/^(nestihneme|jen těsně|až po nich), hlavní síly za 4 h$/); expect(x.posledni!.pozde![m]).toBeTruthy()
    const k = o.stav.system!.kontakty.hrac[0]; if (k) { o.akce.kontakt(k.id); expect(o.stav.nabidka.filter(n => n.rozkaz.typ === 'stret').length).toBe(2) }
    expect(pozde(5, { zbyva: 4, dostihnou: null }, 'majak')).toBe('jen těsně, hlavní síly za 4 h')
    expect(pozde(9, { zbyva: 7, dostihnou: null }, 'majak')).toBe('až po nich, hlavní síly za 7 h'); expect(pozde(9, { zbyva: 7, dostihnou: null, konec: true }, 'majak')).toBe('nestihneme, hlavní síly za 7 h')
    expect(pozde(5, { zbyva: 0, dostihnou: 3 }, 'majak')).toBe('nestihneme, dostihnou nás asi za 3 h'); expect(pozde(5, { zbyva: 9, dostihnou: null }, 'majak')).toBe('')
  })
})

describe('pronásledování v přeletu', () => {
  const T0 = vytvorTazeni(PRIBEH)
  async function prelet(volba: 'pridat' | 'schovat' | 'bit') {
    const h = await hra(), t = T0.nove({ obtiznost: 'stredni', osloveni: 'Admirále', seed: 3 }), mise = Object.keys(PRELETY)[0]
    h.o.nastav(zacniPrelet(t, mise).plavba!.system!); const ven = Object.keys(h.o.stav.prilety).at(-1)!
    const leti = async () => { h.o.akce.dokud(); for (let i = 0; i < 600 && (h.o.stav.dokud || h.o.stav.faze === 'prehravani' || h.o.stav.faze === 'pauza'); i++) { await new Promise(r => setTimeout(r, 10)); if (h.o.stav.faze === 'pauza' && h.o.stav.kontakt) h.o.akce.pokracovat() } }
    h.o.akce.rozkaz({ typ: 'majak', teleso: ven })
    for (let i = 0; i < 8 && !h.o.stav.rozhodnuti && h.o.stav.faze === 'plan'; i++) await leti()
    const r = h.o.stav.rozhodnuti; expect(r?.typ).toBe('dohaneji'); expect(h.x.ramce.at(-1)).toEqual([PRELETY[mise].souper]); expect(h.o.stav.honi!.hodin).toBeGreaterThan(0); if (r?.typ !== 'dohaneji') throw new Error()
    h.o.akce.rozkaz(r.volby.find(v => v.id === volba)!.rozkaz); expect(h.o.stav.rozhodnuti).toBeNull()
    return { h, ven, leti }
  }
  it('let se zastaví a nabídne tři cesty; po přidání doletí', async () => {
    const { h, leti } = await prelet('pridat'); for (let i = 0; i < 14 && h.o.stav.faze === 'plan' && !h.o.stav.system!.konec; i++) await leti()
    expect(h.o.stav.system!.konec?.vysledek).toBe('prosli')
  }, 30000)
  it('kdo se schová, dostane po chvíli zpátky původní Maják', async () => {
    const { h, ven, leti } = await prelet('schovat'); for (let i = 0; i < 14 && h.o.stav.faze === 'plan' && !h.o.stav.rozhodnuti; i++) await leti()
    expect(h.o.stav.rozhodnuti).toMatchObject({ typ: 'volno', teleso: ven }); expect(h.x.ramce.at(-1)).toEqual([null, { teleso: ven }])
  }, 30000)
})

describe('varování', () => {
  it('miny v cestě řekne i s odhadem ztrát, který pravidla potvrdí', async () => {
    const { o, rizeni } = await hra('gen:prazdny', 5), s0 = o.stav.system!, u = s0.uskupeni.find(q => q.id === 'h1')!, kam = [u.poloha[0] + 6, u.poloha[1], u.poloha[2]] as [number, number, number]
    const s = { ...s0, miny: [{ id: 'm99', strana: 'souper' as const, poloha: [u.poloha[0] + 1.5, u.poloha[1], u.poloha[2]] as [number, number, number], polomer: 0.9, sila: 1, odhalene: true }], uskupeni: s0.uskupeni.map(q => (q.id === 'h1' ? { ...q, rychlost: [3, 0, 0] as [number, number, number], rozkaz: { typ: 'let' as const, kam } } : q)) }
    o.nastav(s); const m = o.stav.miny!; expect(m.pole).toEqual(['m99']); expect(m.ztraty[0]).toBeLessThanOrEqual(m.ztraty[1])
    const po = rizeni.hodina(o.stav.system!), ztraty = po.udalosti.filter(e => e.typ === 'miny').reduce((a, e) => a + (e.typ === 'miny' ? e.ztraty : 0), 0)
    expect(ztraty).toBeGreaterThanOrEqual(m.ztraty[0]); expect(ztraty).toBeLessThanOrEqual(m.ztraty[1])
  })
  it('skoro prázdné nádrže ohlásí už u rozkazu', async () => {
    const { o, x } = await hra('gen:prazdny', 5), s = o.stav.system!; o.nastav({ ...s, uskupeni: s.uskupeni.map(q => (q.id === 'h1' ? { ...q, palivo: 14 } : q)) })
    expect(o.stav.dojde).toBeNull(); x.posli({ typ: 'kam', uskupeni: 'h1', kam: [0, 0, 20], hotovo: true }); expect(o.stav.dojde).not.toBeNull(); expect(o.stav.dojde!).toBeLessThan(10)
  })
})

describe('věty', () => {
  it('čas a stáří', () => {
    expect(stari(0)).toBe('teď'); expect(stari(0.6)).toBe('před 35 min'); expect(stari(3)).toBe('před 3 h'); expect(stari(2.5)).toBe('před 2,5 h')
    expect(zaHodin(0.5)).toBe('za 30 min'); expect(zaHodin(2.5)).toBe('za 2,5 h'); expect(hodiny(0.25)).toContain('<svg')
  })
  it('popis setkání říká stranu i výšku', () => {
    const k = { id: 'x', videno: [0, 0, 0], rychlost: [0, 0, 2], stari: 0, lodi: null, nejistota: 0, ztraceny: false } as const
    // letíme za nimi shora a mnohem rychleji
    const draha = Array.from({ length: 73 }, (_, i) => [0, 5 - (i / 24) * 5, -6 + (i / 24) * 8] as [number, number, number])
    const v = vetaSetkani({ draha, dosah: { stred: [0, 0, 0], polomer: 1 }, palivo: 0, prilet: 1, setkani: { hodin: 1, poloha: [0, 0, 2], rychlost: 7, druh: 'prulet' } }, k as never)!
    expect(v.nadpis).toBe('Průlet'); expect(v.veta).toBe('Přiletíš jim shora zezadu, čtyři kola a jste od sebe.')
  })
  it('hlášení má pro každou událost větu', async () => {
    const { o } = await hra(); const s = o.stav.system!
    expect(hlaseni({ typ: 'ztracen', t: 1, id: 'x' }, s, [])!.text).toMatch(/Ztratili/)
    expect(hlaseni({ typ: 'miny', t: 1, uskupeni: 'h1', ztraty: 3 }, s, [])!.text).toBe('Flotila vletěla do min. Přišli jsme o 3 lodě.')
  })
})
