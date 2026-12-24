/**
 * Povrch lodí — soubory textur, jejich velikost a přidělení stylů modelům.
 * Q-loď a nákladní loď musí vypadat stejně, jinak se prozradí zápletka mise 3.
 */
import { existsSync, readdirSync, readFileSync, statSync } from 'node:fs'
import { describe, expect, it } from 'vitest'
import { VZHLED, vzhledModelu } from '../src/ui/bojkamera/lode'
import { souborPovrchu, type Styl } from '../src/ui/bojkamera/materialy'
import { MODELY } from '../src/ui/bojkamera/pravidla'

const STYLY: Styl[] = ['avalon', 'imperium', 'civil']
const MAPY = ['barva', 'normala', 'hmota'] as const
const verejne = new URL('../public/', import.meta.url)

/** rozměry z hlavičky webp (ztrátový VP8) */
function rozmery(f: URL): [number, number] {
  const b = readFileSync(f)
  expect(b.toString('ascii', 0, 4) + b.toString('ascii', 8, 16)).toBe('RIFFWEBPVP8 ')
  return [b.readUInt16LE(26) & 0x3fff, b.readUInt16LE(28) & 0x3fff]
}

describe('povrch lodí', () => {
  it('každý styl má všechny mapy: 1024 pro počítač, 512 pro telefon', () => {
    for (const styl of STYLY) for (const m of MAPY) for (const telefon of [false, true]) {
      const f = new URL(souborPovrchu('', styl, m, telefon), verejne)
      expect(existsSync(f), f.pathname).toBe(true)
      expect(rozmery(f)).toEqual(telefon ? [512, 512] : [1024, 1024])
    }
  })

  it('dohromady do 1,5 MB, na telefon do 400 kB, a nic navíc', () => {
    const slozka = new URL('img/povrch/', verejne)
    const vse = readdirSync(slozka)
    expect(vse).toHaveLength(STYLY.length * MAPY.length * 2)
    const kolik = (s: string[]): number => s.reduce((a, f) => a + statSync(new URL(f, slozka)).size, 0)
    expect(kolik(vse)).toBeLessThan(1_500_000)
    expect(kolik(vse.filter(f => f.includes('-mala')))).toBeLessThan(400_000)
  })

  it('každá loď hry má určený vzhled podle své flotily', () => {
    for (const m of Object.values(MODELY)) expect(VZHLED[m], m).toBeDefined()
    for (const m of ['vichr', 'sokol', 'bastion', 'praporec', 'vladar', 'kuryr']) expect(VZHLED[m].styl).toBe('avalon')
    for (const m of ['cadiz', 'sevilla', 'burgos', 'aragon', 'toledo']) expect(VZHLED[m].styl).toBe('imperium')
    expect(vzhledModelu('mina').styl).toBe('imperium')
  })

  it('Q-loď se od nákladní lodi povrchem neliší', () => {
    expect(VZHLED.qship).toEqual(VZHLED.freighter)
  })
})
