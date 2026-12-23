/** Bojová kamera — místa misí: každá mise má své, soubory existují a vejdou se do limitu. */
import { existsSync, readdirSync, statSync } from 'node:fs'
import { describe, expect, it } from 'vitest'
import { SCENARIOS } from '../src/data/missions'
import { MISTA, mistoMise, modelyMista, PRIRAZENI, SABLONY, VYCHOZI, type Misto } from '../src/ui/bojkamera/mista'

const slozka = new URL('../public/models/', import.meta.url)
const vsechna: [string, Misto][] = [['vychozi', VYCHOZI], ...Object.entries(MISTA), ...Object.entries<Misto>(SABLONY)]

describe('místa misí', () => {
  it('každá mise ze scénářů má vlastní místo a žádná dvě nevypadají stejně', () => {
    for (const id of Object.keys(SCENARIOS)) expect(MISTA[id], id).toBeDefined()
    const podpisy = Object.values(MISTA).map(m => JSON.stringify([m.mlha, m.planeta?.druh, m.planeta?.smer, m.planeta?.barvy]))
    expect(new Set(podpisy).size).toBe(podpisy.length)
  })

  it('co má na mapě asteroidy, má je i v záběru', () => {
    for (const sc of Object.values(SCENARIOS)) {
      if (sc.decor?.some(d => d.kind === 'asteroids')) {
        expect(MISTA[sc.id].pole?.some(p => p.druh === 'asteroidy'), sc.id).toBe(true)
      }
    }
    expect(modelyMista(MISTA.mission06)).toContain('vrak')
    expect(modelyMista(MISTA.mission09)).toContain('krizovatka')
    for (const id of ['mission04', 'mission10']) expect(modelyMista(MISTA[id])).toContain('zakladna')
  })

  it('neznámá mise a volná bitva dostanou výchozí oblohu, kamení a nádech podle scénáře', () => {
    expect(mistoMise('skirmish')).toBe(VYCHOZI)
    expect(mistoMise('mission99')).toBe(VYCHOZI)
    const m = mistoMise('mission99', '#0f2438', [{ kind: 'asteroids', center: { x: 0, y: 0 }, radius: 1, count: 70 }])
    expect(m.mlha[0]).toBe('#0f2438')
    expect(m.pole).toEqual([{ druh: 'asteroidy', pocet: 70 }])
    for (const s of Object.values(PRIRAZENI)) expect(SABLONY[s]).toBeDefined()
  })

  it('údaje jsou v mezích a stavby stojí za loděmi', () => {
    for (const [id, m] of vsechna) {
      for (const b of [m.hvezda.barva, m.mlha[0], m.mlha[1], ...(m.planeta?.barvy ?? []), ...(m.mesic?.barvy ?? [])]) {
        expect(b, id).toMatch(/^#[0-9a-f]{6}$/i)
      }
      for (const s of m.stavby ?? []) {
        expect(Math.abs(s.smer[0]), id).toBeLessThan(80)
        if (!s.naPovrchu) expect(s.dalka * Math.cos(s.smer[0] * Math.PI / 180), id).toBeGreaterThan(120)
      }
    }
  })

  it('kulisy existují v obou verzích a vejdou se do limitu', () => {
    const modely = new Set([...vsechna.flatMap(([, m]) => modelyMista(m)), 'plosina'])
    for (const m of modely) {
      expect(statSync(new URL(`${m}.glb`, slozka)).size, m).toBeLessThan(1_200_000)
      expect(statSync(new URL(`${m}-mala.glb`, slozka)).size, m).toBeLessThan(200_000)
    }
    // zdrojový balík asteroidů do repozitáře nepatří
    expect(readdirSync(slozka).some(f => /pack/i.test(f))).toBe(false)
    expect(existsSync(new URL('../docs/ZASLUHY.md', import.meta.url))).toBe(true)
  })
})
