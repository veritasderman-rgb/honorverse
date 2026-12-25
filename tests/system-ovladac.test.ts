/** Ovladač plavby nad skutečnými pravidly a mapou, která nic nekreslí. */
import { describe, expect, it } from 'vitest'
import type { MapaSystemu, UdalostMapy, ZobrazeniSystemu } from '../src/scena/system/smlouva'
import { hodiny, stari } from '../src/scena/system/texty'
import { vytvorSystem } from '../src/system'
import type { StavSystemu, Stret } from '../src/system/typy'
import type { SvazTazeni } from '../src/tazeni/typy'
import { vytvorOvladacSystemu } from '../src/ui/system.ovladac'
import { hlaseni, popisStretu, vetaSetkani, zaHodin } from '../src/ui/system.texty'

const svaz = (id: string, trida: SvazTazeni['trida'], lodi: number, vlajkova = false): SvazTazeni => ({ id, jmeno: id, trida, lodi, maxLodi: lodi, velitel: null, zkusenost: 1, praxe: 0, vylepseni: [], vlajkova })
const FLOTILA = [svaz('Hradba', 'bitevni', 8, true), svaz('Vrata', 'krizniky', 14), svaz('Clona', 'fregaty', 18), svaz('Sršni', 'torpedovci', 16)]
function mapa() {
  let posli: (u: UdalostMapy) => void = () => {}, posledni: ZobrazeniSystemu | null = null; const pauzy: boolean[] = []
  let pust: (() => void) | null = null
  const m: MapaSystemu = {
    aktivni: true, async otevrit(_, p) { p?.(1) }, zavrit() {}, ukazat(z) { posledni = z },
    async prehrat(z, o) {
      for (const u of z.udalosti) { o.onCas?.(Math.min(1, u.t - z.pred.hodina)); o.onUdalost?.(u); if (pauzy.at(-1)) await new Promise<void>(h => { pust = h }) }
      o.onCas?.(1)
    },
    nastavRychlost() {}, preskocit() { pauzy.push(false); pust?.() }, pozastav(a) { pauzy.push(a); if (!a) pust?.() },
    kamera: { cely() {}, ramec() {}, na() {} }, on(f) { posli = f; return () => {} }, snimek() {}, velikost() {}, nastavKvalitu() {}, mereni: () => ({ volani: 0, trojuhelniky: 0 }), znicit() {},
  }
  return { m, posli: (u: UdalostMapy) => posli(u), get posledni() { return posledni }, pauzy }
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
