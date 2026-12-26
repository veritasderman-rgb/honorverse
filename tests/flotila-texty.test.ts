import { readFileSync } from 'node:fs'
import { describe, expect, it } from 'vitest'
import { TRIDY } from '../src/jadro/data'
import type { Smer, Trida } from '../src/jadro/typy'
import type { Lod } from '../src/flotila/typy'
import {
  dedictvi, dosadLod, dosadText, JMENA_CIZI, JMENA_NASE, kandidati, KAPITANI, KDE_JIZVA, ODMENY_TEXTY, posledniVeta, POSLEDNI_VETY, postavaKapitana, TEXTY_RYSU, TRIDA_LODI, UDALOSTI_LODI, VETY_DEDICTVI, zapisSine,
  type Okolnost,
} from '../src/flotila/texty'
import { POSTAVY } from '../src/pribeh/postavy'
import { popisNasledku, postavaCesty, UDALOSTI } from '../src/system/udalosti'

const nase = Object.values(JMENA_NASE).flat(), cizi = Object.values(JMENA_CIZI).flat()
const lod = (o: Partial<Lod> = {}): Lod => ({ id: 'l1', jmeno: 'Tetřev', trida: 'fregaty', svaz: 'jezci', index: 0, kapitan: KAPITANI[0].jmeno, vlajkova: false, bitev: 2, znicila: 1, jizvy: [], rysy: [], stav: 'slouzi', ...o })
const nejdelsi = (z: string[]) => [...z].sort((a, b) => b.length - a.length)[0]
const DLOUHA = lod({ jmeno: nejdelsi(nase), kapitan: nejdelsi(KAPITANI.map((k) => k.jmeno)) })
const MUZ = KAPITANI.find((k) => !k.zena)!.jmeno, ZENA = KAPITANI.find((k) => k.zena)!.jmeno
const jizva = (smer: Smer) => ({ smer, kde: 'záď', kolo: 2, kdo: null })
const cisty = (t: string) => { expect(t, t).not.toMatch(/["—–]| - |  |\.\.\.|[{}]|undefined|NaN/); expect(t, t).toMatch(/[.?!…“]$/) }

describe('jména a lidé', () => {
  it('dost jmen, žádné dvakrát, žádné delší než 20 znaků', () => {
    expect(nase.length).toBeGreaterThanOrEqual(160); expect(cizi.length).toBeGreaterThanOrEqual(80)
    for (const t of Object.keys(TRIDY) as Trida[]) expect(JMENA_NASE[t].length, t).toBeGreaterThanOrEqual(t === 'transporty' ? 12 : 25)
    const vse = [...nase, ...cizi], dvakrat = vse.filter((x, i) => vse.indexOf(x) !== i)
    expect(dvakrat).toEqual([]); for (const j of vse) expect(j.length, j).toBeLessThanOrEqual(20)
  })
  it('nepletou se se svazy, uskupeními ani s loděmi z událostí a příběhu', () => {
    const cti = (f: string) => readFileSync(new URL(`../src/${f}`, import.meta.url), 'utf8')
    const jinde = new Set<string>()
    for (const f of ['jadro/nova.ts', 'system/flotily.ts', 'system/sablony.ts', 'hra/denni.ts', 'pribeh/postavy.ts', 'pribeh/saturn.ts', 'pribeh/jupiter.ts', 'pribeh/mars.ts', 'pribeh/zeme.ts', 'system/vypravy.ts']) for (const m of cti(f).matchAll(/'(\p{Lu}[^'.,!?]{1,24})'/gu)) jinde.add(m[1])
    for (const j of ['Ember', 'Ardour', 'Chough', 'Forbearance', 'Headlong', 'Bellwether', 'Lantern', 'Goodwill', 'Reckoning']) jinde.add(j)
    expect([...nase, ...cizi].filter((j) => jinde.has(j))).toEqual([])
  })
  it('kapitánů je přes osmdesát, muži i ženy, každý s povahou', () => {
    expect(KAPITANI.length).toBeGreaterThanOrEqual(80); expect(new Set(KAPITANI.map((k) => k.jmeno)).size).toBe(KAPITANI.length); expect(new Set(KAPITANI.map((k) => k.povaha)).size).toBe(KAPITANI.length)
    expect(KAPITANI.filter((k) => k.zena).length / KAPITANI.length).toBeGreaterThan(0.4); expect(KAPITANI.filter((k) => k.zena).length / KAPITANI.length).toBeLessThan(0.6)
    const lide = new Set(Object.values(POSTAVY).map((p) => p.jmeno))
    for (const k of KAPITANI) { expect(k.povaha.length, k.povaha).toBeLessThanOrEqual(80); cisty(k.povaha); expect(lide.has(k.jmeno)).toBe(false); expect(k.jmeno.length).toBeLessThanOrEqual(22) }
    expect(postavaKapitana(lod({ kapitan: ZENA })).funkce).toBe('Kapitánka, loď Tetřev'); expect(postavaKapitana(lod({ kapitan: MUZ })).funkce).toBe('Kapitán, loď Tetřev')
  })
})

describe('rysy, jizvy, odměny', () => {
  it('všechny domluvené rysy a odměny mají texty', () => {
    expect(Object.keys(TEXTY_RYSU).sort()).toEqual(['destnik', 'lovkyne', 'nedotknutelna', 'pohrbena', 'proklouzla', 'sama', 'sesivana', 'sestry', 'srazilavlajku', 'stitkonvoje'])
    expect(Object.keys(TEXTY_RYSU).filter((r) => TEXTY_RYSU[r].stin).sort()).toEqual(['lovkyne', 'nedotknutelna', 'pohrbena', 'sesivana', 'srazilavlajku'])
    for (const r of Object.values(TEXTY_RYSU)) { expect(r.jmeno.length).toBeLessThanOrEqual(20); for (const t of [r.zaCo, r.stin ?? '.']) { expect(t.length, t).toBeLessThanOrEqual(80); cisty(t) } }
    expect(Object.keys(ODMENY_TEXTY)).toEqual(['lehka', 'tezka', 'minova', 'tove', 'dorn', 'veteran', 'hlasy', 'dluhy'])
    for (const o of Object.values(ODMENY_TEXTY)) { expect(o.zaCo.length, o.zaCo).toBeLessThanOrEqual(60); expect(o.popis.length, o.popis).toBeLessThanOrEqual(100); cisty(o.zaCo); cisty(o.popis) }
  })
  it('na každý směr aspoň čtyři místa', () => { for (const s of ['celo', 'bok', 'zad', 'shora', 'zdola'] as Smer[]) { expect(KDE_JIZVA[s].length).toBeGreaterThanOrEqual(4); for (const k of KDE_JIZVA[s]) expect(k.length).toBeLessThanOrEqual(36) } })
})

describe('poslední věty, dědictví, síň', () => {
  it('nejméně čtyřicet vět do 90 znaků i s nejdelšími jmény', () => {
    const vse = Object.values(POSLEDNI_VETY).flat()
    expect(vse.length).toBeGreaterThanOrEqual(48); expect(new Set(vse).size).toBe(vse.length); expect(POSLEDNI_VETY.nezvestna.length).toBeGreaterThanOrEqual(8)
    for (const [k, z] of Object.entries(POSLEDNI_VETY)) { expect(z.length, k).toBeGreaterThanOrEqual(6); for (const t of z) { const x = dosadText(t, DLOUHA); expect(x.length, x).toBeLessThanOrEqual(90); cisty(x) } }
  })
  it('rod se nikdy neplete: minulý čas o lodi jen se slovem loď', () => {
    for (const t of [...Object.values(POSLEDNI_VETY).flat(), ...VETY_DEDICTVI, ...UDALOSTI_LODI.flatMap((u) => [...u.text, ...u.volby.flatMap((v) => v.odpoved)]).map((r) => r.text)]) expect(t, t).not.toMatch(/(?<!lodi |loď |Loď |[Jj]méno )\{lod\} (se )?\S+la?\b/)
  })
  it('věty se v jedné výpravě neopakují, dokud je z čeho brát', () => {
    for (const o of [['zezadu', 'sama'], ['konvoj'], ['vlajkova'], ['veteran'], ['prvni'], []] as Okolnost[][]) {
      const uz: string[] = []
      for (let i = 0; i < 15 && i < 12 + o.length * 6; i++) { const v = posledniVeta(o, lod(), i * 31, uz); expect(uz, v).not.toContain(v); uz.push(v) }
    }
    expect(posledniVeta(['zezadu'], lod(), 5)).toBe(posledniVeta(['zezadu'], lod(), 5))
    expect(POSLEDNI_VETY.zezadu).toContain(posledniVeta(['zezadu', 'veteran'], lod(), 3))
    // nezvěstná nikdy nepoužije větu z jistého konce, ani když vlastní dojdou
    const nez = POSLEDNI_VETY.nezvestna.map((t) => dosadText(t, lod())), uz: string[] = []
    for (let i = 0; i < 20; i++) { const v = posledniVeta(['sama', 'nezvestna'], lod(), i, uz); expect(nez).toContain(v); uz.push(v) }
  })
  it('dědictví jména', () => {
    expect(VETY_DEDICTVI.length).toBeGreaterThanOrEqual(12)
    const slyseno = new Set<string>()
    for (let i = 0; i < 400; i++) { const t = dedictvi(DLOUHA, { kapitan: i % 2 ? MUZ : ZENA }, i); cisty(t); expect(t.length, t).toBeLessThanOrEqual(140); expect(t).not.toBe(''); slyseno.add(t) }
    expect(slyseno.size).toBeGreaterThanOrEqual(12)
  })
  it('zápis do síně sedí s tím, co loď zažila', () => {
    const z = zapisSine(lod({ kapitan: ZENA, bitev: 5, znicila: 3, stav: 'padla', konec: { kde: 'Lhota Osmá', kolo: 4, kdo: 'Retribution', veta: 'x' } }))
    expect(z).toContain(`Tetřev, fregata, kapitánka ${ZENA}. 5 bitev, 3 zničené lodě. Místo: Lhota Osmá, 4. kolo. Proti ní: Retribution.`)
    expect(zapisSine(lod({ kapitan: MUZ, bitev: 1, znicila: 0 }))).toContain('1 bitva, žádná zničená loď. Lak')
    for (const x of [lod({ vlajkova: true }), lod({ po: 'l0' }), lod({ rysy: ['stitkonvoje:pul'] }), lod({ rysy: ['pohrbena'] }), lod({ rysy: ['nedotknutelna'] }), lod({ jizvy: [jizva('bok'), jizva('zad'), jizva('celo')] }), lod({ znicila: 9 }), lod({ znicila: 0 }), lod()]) { const t = zapisSine(x); cisty(t); expect(t.length).toBeLessThanOrEqual(230) }
    expect(Object.keys(TRIDA_LODI).sort()).toEqual(Object.keys(TRIDY).sort())
  })
})

describe('události kolem lodi', () => {
  it('deset až čtrnáct, s vlastními id, dvě až pět replik a dvě až tři volby', () => {
    expect(UDALOSTI_LODI.length).toBeGreaterThanOrEqual(10); expect(UDALOSTI_LODI.length).toBeLessThanOrEqual(14)
    const id = new Set(UDALOSTI.map((u) => u.id)), nazvy = new Set(UDALOSTI.map((u) => u.nazev))
    for (const u of UDALOSTI_LODI) {
      expect(id.has(u.id), u.id).toBe(false); id.add(u.id); expect(nazvy.has(u.nazev), u.nazev).toBe(false); nazvy.add(u.nazev)
      const bez = (k: string) => u.text.filter((r) => !(k ? r.kdyz?.neni : r.kdyz?.je)).length
      for (const n of [bez('haas'), bez('')]) { expect(n, u.id).toBeGreaterThanOrEqual(2); expect(n, u.id).toBeLessThanOrEqual(5) }
      expect([2, 3], u.id).toContain(u.volby.length); expect(JSON.stringify(u), u.id).toContain('{lod}'); expect(u.text.some((r) => r.kdo === 'kapitan'), u.id).toBe(true)
    }
  })
  it('po dosazení nic nechybí, ani u nejdelších jmen, ani v jiném rodě', () => {
    for (const u of UDALOSTI_LODI) for (const kapitan of [MUZ, ZENA, DLOUHA.kapitan]) {
      const d = dosadLod(u, { ...DLOUHA, kapitan })
      for (const r of [...d.text, ...d.volby.flatMap((v) => v.odpoved)]) { expect(r.text.length, r.text).toBeLessThanOrEqual(160); cisty(r.text); if (r.kdo !== 'kapitan') expect(postavaCesty(r.kdo), r.kdo).toBeDefined() }
      for (const v of d.volby) { expect(v.text.length, v.text).toBeLessThanOrEqual(48); if (v.naznak) { expect(v.naznak.length, v.naznak).toBeLessThanOrEqual(80); cisty(v.naznak) } }
    }
    const o = UDALOSTI_LODI.find((u) => u.id === 'lod-carky')!
    expect(dosadLod(o, lod({ kapitan: MUZ })).text[2].text).toContain('Nechtěl jsem'); expect(dosadLod(o, lod({ kapitan: ZENA })).text[2].text).toContain('Nechtěla jsem')
  })
  it('volby něco mění, žádná není ve všem lepší a odchod lodi neubírá podruhé', () => {
    for (const u of UDALOSTI_LODI) {
      const osy = (v: (typeof u.volby)[number]) => [v.nasledek.palivo ?? 0, v.nasledek.naboje ?? 0, v.nasledek.ocel ?? 0, v.nasledek.moralka ?? 0, -(v.nasledek.cas ?? 0), v.nasledek.mapa?.length ?? 0, v.naLodi?.rys ? 1 : v.naLodi?.ztratiRys ? -1 : 0, v.naLodi?.zhojit ? 1 : 0, v.naLodi?.odejde ? -1 : 0]
      for (const v of u.volby) {
        expect(popisNasledku(v.nasledek).length, `${u.id}/${v.id}`).toBeGreaterThan(0); expect(v.nasledek.lode).toBeUndefined()
        for (const r of [v.naLodi?.rys, v.naLodi?.ztratiRys]) if (r) expect(TEXTY_RYSU[r], r).toBeDefined()
        for (const w of u.volby) if (v !== w) expect(osy(v).every((x, i) => x >= osy(w)[i]), `${u.id}: ${v.id} poráží ${w.id}`).toBe(false)
      }
      expect(u.volby.some((v) => !['palivo', 'naboje', 'ocel'].some((k) => (v.nasledek[k as 'palivo'] ?? 0) < 0)), `${u.id}: volba i pro prázdné sklady`).toBe(true)
    }
  })
  it('najde správnou loď a každá událost svou loď má', () => {
    const flotila = [
      lod({ id: 'nova', bitev: 0, znicila: 0 }), lod({ id: 'vlajka', vlajkova: true, jizvy: [jizva('bok'), jizva('bok'), jizva('zad')], bitev: 4 }), lod({ id: 'stara', jizvy: [jizva('bok'), jizva('celo'), jizva('zad')], bitev: 4, znicila: 6 }), lod({ id: 'dedicka', po: 'x', bitev: 2 }),
      lod({ id: 'mrtva', stav: 'padla', rysy: ['sama'], bitev: 9 }), ...Object.keys(TEXTY_RYSU).map((r, i) => lod({ id: r, bitev: 2, rysy: [i % 2 ? r : `${r}:pul`] })),
    ]
    const kdo = (id: string) => kandidati(UDALOSTI_LODI.find((u) => u.id === id)!, flotila).map((l) => l.id)
    for (const u of UDALOSTI_LODI) { const k = kandidati(u, flotila); expect(k.length, u.id).toBeGreaterThan(0); expect(k.every((l) => l.stav === 'slouzi')).toBe(true) }
    expect(kdo('lod-barva')).toEqual(['stara']); expect(kdo('lod-prostreno')).toEqual(['sama']); expect(kdo('lod-posta')).toEqual(['dedicka']); expect(kdo('lod-sazka')).toEqual(['nova']); expect(kdo('lod-otocka')).toEqual(['vlajka', 'stara'])
  })
})
