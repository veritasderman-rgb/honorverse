import { describe, expect, it } from 'vitest'
import type { Obtiznost, Strana, Trida, Vec3 } from '../src/jadro/typy'
import { vytvorSystem, type StavPlavby } from '../src/system'
import { komentar, komentarOd, pohled, premyslej, rozbor, zalozMysl, type MyslSoupere, type PovahaPlavby } from '../src/system/souper'
import type { Kontakt, StavSystemu, Teleso, Uskupeni } from '../src/system/typy'
import type { Poslani } from '../src/system/vnitrek'

const svaz = (id: string, trida: Trida, lodi: number) => ({ id, jmeno: id, trida, lodi, maxLodi: lodi, velitel: null, zkusenost: 1 as const, praxe: 0, vylepseni: [], vlajkova: false })
const usk = (id: string, strana: Strana, poloha: Vec3, o: Partial<Uskupeni> = {}, lodi = 60): Uskupeni => ({ id, strana, jmeno: id, svazy: [svaz(`${id}-a`, 'krizniky', lodi / 2), svaz(`${id}-b`, 'fregaty', lodi / 2)], poloha, rychlost: [0, 0, 0], palivo: 90, maxPalivo: 100, naboje: 100, maxNaboje: 100, sestava: 'stit', rozkaz: null, tise: false, rozhazene: 0, ...o })
const majak = (id: string, poloha: Vec3): Teleso => ({ id, druh: 'majak', jmeno: `Maják ${id}`, poloha, polomer: 0.6, drzi: null, vede: 'domu' })
const LED: Teleso = { id: 'led', druh: 'mesic', jmeno: 'Drobek', poloha: [0, 0, -18], polomer: 0.4, zasoby: { palivo: 60 } }
const TELESA: Teleso[] = [majak('sever', [24, 0, -14]), majak('jih', [24, 0, 14]), LED]
const kontakt = (id: string, videno: Vec3, rychlost: Vec3, o: Partial<Kontakt> = {}): Kontakt => ({ id, videno, rychlost, stari: 0.2, lodi: [90, 110], nejistota: 0.1, ztraceny: false, ...o })
function stav(moje: Uskupeni[], kontakty: Kontakt[], o: Partial<StavSystemu> = {}): StavSystemu {
  return { verze: 1, seed: 5, obtiznost: 'stredni', id: 't', jmeno: 'Zkouška', misto: 'mars', hodina: 3, lhuta: 18, telesa: TELESA, uskupeni: [usk('h1', 'hrac', [-20, 0, 0], {}, 100), ...moje], miny: [], kontakty: { hrac: [], souper: kontakty }, stret: null, proslo: [], konec: null, ...o }
}
const mysl = (s: StavSystemu, povahy: Record<string, PovahaPlavby>): MyslSoupere => zalozMysl(s, 'souper', povahy)
const poslani = (povaha: PovahaPlavby, o: Partial<Poslani> = {}): Poslani => ({ povaha, ukol: 'lovi', misto: null, trasa: [], bod: 0, ...o })
const triStrazci = () => [usk('a', 'souper', [22, 0, -12]), usk('b', 'souper', [22, 0, 12]), usk('c', 'souper', [-6, 0, 14])]

describe('soupeř ví jen to, co vidí', () => {
  it('skutečná poloha, kurz, rozkaz ani zásoby hráče rozhodnutí nezmění', () => {
    const k = [kontakt('h1', [-10, 0, 0], [3.5, 0, -1.5])], a = stav(triStrazci(), k), b = structuredClone(a)
    Object.assign(b.uskupeni[0], { poloha: [5, 3, -9], rychlost: [0, 0, -6], rozkaz: { typ: 'majak', teleso: 'jih' }, palivo: 1, naboje: 0, svazy: [] })
    b.uskupeni.push(usk('h2', 'hrac', [20, 0, -13]))
    b.telesa.find((t) => t.id === 'led')!.zasoby = { palivo: 3 }
    b.miny.push({ id: 'm', strana: 'hrac', poloha: [10, 0, 0], polomer: 1, sila: 1, odhalene: false })
    const m = mysl(a, { a: 'krahe', b: 'krahe', c: 'ragna' })
    expect(premyslej(b, 'souper', m)).toEqual(premyslej(a, 'souper', m))
  })
  it('pohled neobsahuje cizí uskupení ani neodhalené miny', () => {
    const s = stav([usk('a', 'souper', [10, 0, 0])], [])
    s.miny.push({ id: 'm', strana: 'hrac', poloha: [10, 0, 0], polomer: 1, sila: 1, odhalene: false })
    const p = pohled(s, 'souper')
    expect(p.moje.map((u) => u.id)).toEqual(['a'])
    expect(p.miny).toEqual([])
    expect(JSON.stringify(p)).not.toContain('h1')
  })
  it('stav ani předanou mysl nemění a vyjde pokaždé stejně', () => {
    const s = stav(triStrazci(), [kontakt('h1', [-10, 0, 0], [3.5, 0, -1.5])]), m = mysl(s, {}), s0 = structuredClone(s), m0 = structuredClone(m)
    const x = premyslej(s, 'souper', m)
    expect(s).toEqual(s0)
    expect(m).toEqual(m0)
    expect(premyslej(s, 'souper', m)).toEqual(x)
  })
  it('na všech obtížnostech si o hráči myslí totéž', () => {
    const co = (['lehka', 'stredni', 'tezka'] as Obtiznost[]).map((obtiznost) => { const s = stav(triStrazci(), [kontakt('h1', [-10, 0, 0], [3.5, 0, -1.5])], { obtiznost }); return premyslej(s, 'souper', mysl(s, {})).mysl.umysl })
    expect(co[1]).toEqual(co[0])
    expect(co[2]).toEqual(co[0])
  })
})

/** Odehraje pozorování po hodinách; soupeř stojí, hýbe se jen to, co vidí. */
function sled(moje: Uskupeni[], povahy: Record<string, PovahaPlavby>, videl: Kontakt[][], o: Partial<StavSystemu> = {}) {
  let m = mysl(stav(moje, [], o), povahy)
  return videl.map((k, i) => { const s = stav(moje, k, { ...o, hodina: i + 1 }), r = premyslej(s, 'souper', m); m = r.mysl; return r })
}
const kurz = (odkud: Vec3, v: Vec3, n: number): Kontakt[][] => Array.from({ length: n }, (_, i) => [kontakt('h1', [odkud[0] + v[0] * i, odkud[1] + v[1] * i, odkud[2] + v[2] * i], v)])

describe('odhad a přelstění', () => {
  it('z dráhy pozná Maják a lovec letí tam, kde hráč bude', () => {
    const [, , r] = sled([usk('c', 'souper', [2, 0, 6])], { c: 'krahe' }, kurz([-20, 0, 0], [3.8, 0, -1.2], 3))
    expect(r.mysl.umysl.sever).toBeGreaterThan(0.6)
    const x = r.rozkazy.c!
    expect(x.typ).toBe('let')
    // hráč byl viděn v x = −12,4
    if (x.typ === 'let') expect(x.kam[0]).toBeGreaterThan(-9)
  })
  it('falešný kurz ho zmate, ale podruhé už témuž Majáku tolik nevěří', () => {
    const sever = kurz([-20, 0, 0], [3.8, 0, -1.2], 4), jih = kurz([-7, 0, -3], [2.6, 0, 3], 2), zas = kurz([-2, 0, 1], [3.6, 0, -2], 1)
    const poctive = sled([usk('c', 'souper', [20, 0, 0])], { c: 'krahe' }, sever), r = sled([usk('c', 'souper', [20, 0, 0])], { c: 'krahe' }, [...sever, ...jih, ...zas])
    expect(r[4].mysl.pamet!.triky.kurz).toBe(1)
    expect(r[4].mysl.pamet!.klam.sever).toBe(1)
    expect(r[5].mysl.umysl.jih).toBeGreaterThan(r[3].mysl.umysl.jih)
    // stejná dráha k severu: kdo ještě neklamal, tomu se věří víc
    const novacek = sled([usk('c', 'souper', [20, 0, 0])], { c: 'krahe' }, zas)
    expect(r.at(-1)!.mysl.umysl.sever).toBeLessThan(novacek[0].mysl.umysl.sever)
    expect(poctive.at(-1)!.mysl.pamet!.triky.kurz).toBe(0)
  })
  it('tiché plutí si zapamatuje, až se hráč objeví jinde, než ho čekal', () => {
    const videl = kontakt('h1', [-12, 0, 6], [3, 0, 3]), ztracen = (stari: number): Kontakt[] => [{ ...videl, stari, ztraceny: true }]
    const r = sled([usk('c', 'souper', [10, 0, 0])], { c: 'krahe' }, [[videl], ztracen(1.2), ztracen(2.2), [kontakt('h1', [-3, 0, 1], [3.8, 0, -1.5])]])
    expect(r[1].mysl.pamet!.sledovani.h1.mizi).toBe('ticho')
    expect(r[2].mysl.pamet!.triky.ticho).toBe(0)
    expect(r[3].mysl.pamet!.triky.ticho).toBe(1)
  })
  it('zmizení za měsícem si pamatuje jako zákryt', () => {
    const videl = kontakt('h1', [-3, 0, -18], [3, 0, 0])
    const r = sled([usk('c', 'souper', [10, 0, 0])], { c: 'krahe' }, [[videl], [{ ...videl, stari: 1.2, ztraceny: true }], [kontakt('h1', [-2, 0, -10], [0, 0, 4])]])
    expect(r[1].mysl.pamet!.sledovani.h1.mizi).toBe('zakryt')
    expect(r[2].mysl.pamet!.triky.zakryt).toBe(1)
  })
  it('návnadu prohlédne, až když ji spočítá, a pak jde po velkém uskupení', () => {
    const svetlo = (x: number, lodi: Kontakt['lodi']) => kontakt('h2', [x, 0, 6], [3.5, 0, 1], { lodi }), velke = (x: number) => kontakt('h1', [x, 0, -8], [3.5, 0, -0.6], { lodi: [80, 100] })
    const r = sled([usk('c', 'souper', [-2, 0, 9])], { c: 'ragna' }, [[svetlo(-14, null)], [svetlo(-10.5, null)], [svetlo(-7, [8, 8]), velke(-8)]])
    expect(r[1].mysl.pamet!.role.c.cil).toBe('h2')
    expect(r[2].mysl.pamet!.triky.navnada).toBe(1)
    expect(r[2].mysl.pamet!.role.c.cil).toBe('h1')
  })
})

describe('povahy', () => {
  it('Rada čeká dvě hodiny na razítko a za hranici okrsku neletí', () => {
    const moje = [usk('r', 'souper', [10, 0, 0])], trasa: Vec3[] = [[10, 0, 0], [10, 0, 6]]
    let m: MyslSoupere = { umysl: {}, polozilMiny: [], poslani: { r: poslani('rada', { ukol: 'hlidkuje', trasa }) } }
    const role = [[-2, 0, 0], [1, 0, 0], [4, 0, 0], [30, 0, -20]].map((p, i) => { const r = premyslej(stav(moje, [kontakt('h1', p as Vec3, [3, 0, 0], { lodi: [40, 40] })], { hodina: i }), 'souper', m); m = r.mysl; return m.pamet!.role.r.role })
    expect(role.slice(0, 2)).toEqual(['hlidkuje', 'hlidkuje'])
    expect(role[2]).not.toBe('hlidkuje')
    expect(role[3]).toBe('hlidkuje')
  })
  it('Krahe s prázdnou nádrží doplňuje, Ragna žene dál', () => {
    const co = (p: PovahaPlavby) => { const s = stav([usk('c', 'souper', [6, 0, 0], { palivo: 20 })], [kontakt('h1', [-8, 0, 0], [3, 0, 0])]); return premyslej(s, 'souper', mysl(s, { c: p })).mysl.pamet!.role.c.role }
    expect(co('krahe')).toBe('doplnuje')
    expect(co('ragna')).toBe('tlaci')
  })
  it('Krahe se stáhne pod 45 %, Ragna až rozbitá pod 40 % síly', () => {
    const co = (p: PovahaPlavby, lodi: number) => {
      const s = stav([usk('c', 'souper', [6, 0, 0])], []), prvni = premyslej(s, 'souper', mysl(s, { c: p }))
      return premyslej(stav([usk('c', 'souper', [6, 0, 0], {}, lodi)], [kontakt('h1', [-8, 0, 0], [3, 0, 0])]), 'souper', prvni.mysl).mysl.poslani.c.ukol
    }
    expect(co('krahe', 26)).toBe('ustup')
    expect(co('ragna', 26)).not.toBe('ustup')
    expect(co('ragna', 20)).toBe('ustup')
  })
  it('Ragna jde do střetu i proti čtyřnásobné přesile, Krahe ne', () => {
    for (const [p, v] of [[[-3, 0, 0], [3, 0, 0]], [[-3, 0, 0], [0, 0, 0]], [[-5, 0, 2], [4, 0, 0]]] as [Vec3, Vec3][]) {
      const co = (kdo: PovahaPlavby) => sled([usk('c', 'souper', [0, 0, 0])], { c: kdo }, [[kontakt('h1', p, v, { lodi: [240, 240] })]])[0]
      const r = co('ragna')
      // buď stíhá, nebo mu stojí v cestě a bojovat chce
      expect(r.rozkazy.c?.typ === 'stret' || (r.rozkazy.c?.typ === 'let' && r.mysl.poslani.c.ukol === 'hlida')).toBe(true)
      expect(co('krahe').rozkazy.c?.typ).not.toBe('stret')
    }
  })
  it('Rook si na silnější uskupení netroufne, na oslabené ano', () => {
    const moje = [usk('k', 'souper', [0, 0, 0])], u = (lodi: [number, number]) => kontakt('h1', [-3, 0, 0], [3, 0, 0], { lodi })
    const [plne, slabe] = sled(moje, { k: 'rook' }, [[u([100, 100])], [u([50, 50])]])
    expect(plne.rozkazy.k?.typ).toBe('tise')
    expect(['stret', 'let']).toContain(slabe.rozkazy.k?.typ)
  })
  it('s prázdnou nádrží tři hodiny nehne motorem', () => {
    const moje = [usk('c', 'souper', [6, 0, 0], { palivo: 3, rychlost: [1, 0, 0] })]
    const r = sled(moje, { c: 'ragna' }, kurz([-8, 0, 0], [3, 0, 0], 3))
    expect(r.map((x) => x.rozkazy.c)).toEqual([null, null, null])
  })
  it('za kořistí z mapy nevyletí', () => {
    const r = sled([usk('c', 'souper', [27, 0, 0], { rychlost: [5, 0, 0] })], { c: 'ragna' }, [[kontakt('h1', [29, 0, 1], [4, 0, 0])]])[0].rozkazy.c!
    expect(r.typ).toBe('let')
    if (r.typ === 'let') expect(r.kam[0]).toBeLessThanOrEqual(28)
  })
})

describe('spolupráce', () => {
  it('jeden zavírá Maják, jiný ho žene, druhý východ nezůstane prázdný', () => {
    const role = sled(triStrazci(), { a: 'krahe', b: 'krahe', c: 'ragna' }, kurz([-20, 0, 0], [3.8, 0, -1.2], 3)).at(-1)!.mysl.pamet!.role
    expect(role.a).toMatchObject({ role: 'zavira', misto: 'sever' })
    expect(role.b).toMatchObject({ role: 'zavira', misto: 'jih' })
    expect(role.c.role).toBe('tlaci')
  })
  it('hlídač u zavřeného Majáku položí miny jednou a Maják drží dál', () => {
    const telesa = TELESA.map((t) => (t.id === 'sever' ? { ...t, drzi: 'souper' as const } : t)), moje = [usk('a', 'souper', [24, 0, -14])]
    let m: MyslSoupere = { umysl: {}, polozilMiny: [], poslani: { a: poslani('krahe', { ukol: 'hlida', misto: 'sever' }) } }
    const typy = [0, 1, 2].map((hodina) => { const r = premyslej(stav(moje, [], { telesa, hodina }), 'souper', m); m = r.mysl; return r.rozkazy.a?.typ })
    expect(typy).toEqual(['miny', 'let', 'let'])
  })
  it('na těžké oddělí návnadu a odštěpek pak svítí stranou', () => {
    const velke = usk('a', 'souper', [22, 0, -12]); velke.svazy.push(svaz('x', 'stihaci', 12), svaz('y', 'torpedovci', 20))
    const s = stav([velke], [], { obtiznost: 'tezka', hodina: 1 }), r = premyslej(s, 'souper', mysl(s, { a: 'krahe' }))
    expect(r.rozdel).toEqual([{ uskupeni: 'a', svazy: ['x'] }])
    const m = r.mysl; m.poslani['a-2'] = structuredClone(m.poslani.a)
    const po = premyslej(stav([velke, usk('a-2', 'souper', [22, 0, -12], {}, 12)], [], { obtiznost: 'tezka', hodina: 2 }), 'souper', m)
    expect(po.mysl.poslani['a-2'].ukol).toBe('navnada')
    expect(po.mysl.poslani.a.ukol).not.toBe('navnada')
    expect(po.rozkazy['a-2']?.typ).toBe('let')
    expect(po.rozdel).toEqual([])
  })
})

describe('komentář štábu', () => {
  it('mluví jen z kontaktů své strany', () => {
    const s = stav([], [])
    expect(komentarOd(s, 'reyes')).toBeNull()
    s.kontakty.hrac = [kontakt('a', [10, 0, 8], [3.5, 0, 1.5])]
    expect(rozbor(s, 'hrac')).toMatchObject({ duvod: 'mirik', cil: 'Maják jih' })
    expect(komentarOd(s, 'reyes')!.text.length).toBeGreaterThan(10)
  })
  it('ozve se jen jednou za čas', () => {
    const s = stav([], []); s.kontakty.hrac = [kontakt('a', [10, 0, 8], [3.5, 0, 1.5])]
    const n = Array.from({ length: 60 }, (_, hodina) => komentar({ ...s, hodina }, 'reyes')).filter(Boolean).length
    expect(n).toBeGreaterThan(0)
    expect(n).toBeLessThan(35)
  })
})

describe('celá plavba', () => {
  it.each(['gen:obr', 'gen:uzel', 'saturn'])('%s: rozkazy platí, mysl se dá uložit a tah je rychlý', (sablona) => {
    const R = vytvorSystem(), casy: number[] = []
    let s = R.novy({ seed: 11, obtiznost: 'tezka', sablona, flotila: [{ ...svaz('f', 'krizniky', 40), vlajkova: true }, svaz('g', 'fregaty', 40)] })
    const cil = s.telesa.filter((t) => t.druh === 'majak' && t.vede !== 'zpet').at(-1)!
    s = R.rozkaz(s, 'h1', { typ: 'majak', teleso: cil.id })
    for (let i = 0; i < 12 && !s.konec && !s.stret; i++) {
      const v = (s as StavPlavby).vnitrek.mysl
      let ms = Infinity, r = premyslej(s, 'souper', v)
      for (let j = 0; j < 3; j++) { const t = performance.now(); r = premyslej(s, 'souper', v); ms = Math.min(ms, performance.now() - t) }
      casy.push(ms)
      expect(JSON.parse(JSON.stringify(r.mysl))).toEqual(r.mysl)
      for (const u of s.uskupeni.filter((x) => x.strana === 'souper')) {
        expect(Object.hasOwn(r.rozkazy, u.id)).toBe(true)
        const x = r.rozkazy[u.id]
        if (x?.typ === 'let') expect(x.kam.every(Number.isFinite) && x.rychlost! > 0).toBe(true)
      }
      s = R.hodina(s).po
    }
    casy.sort((a, b) => a - b)
    expect(casy.length).toBeGreaterThan(3)
    expect(casy[casy.length >> 1]).toBeLessThan(10)
  })
})
