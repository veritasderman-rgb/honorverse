/**
 * Bojová kamera — sběr salv z událostí, pravidla spouštění, titulek, časový plán.
 * Čisté moduly bez three.js. Spouštět: npx vitest run tests/bojkamera.test.ts
 */
import { afterEach, describe, expect, it } from 'vitest'
import { existsSync, readdirSync, readFileSync, statSync } from 'node:fs'
import type { SimEvent, SimState } from '../src/sim/types'
import { buildSkirmish } from '../src/data/skirmish'
import { SHIP_CLASSES } from '../src/data/defs'
import { sim } from '../src/sim/engine'
import { SIM_DT } from '../src/sim/constants'
import { setLang } from '../src/ui/i18n'
import { DELKA, planSalvy, podilDrahy, STRIHY } from '../src/ui/bojkamera/casovani'
import { Kvalita, STUPNE } from '../src/ui/bojkamera/kvalita'
import { titulek } from '../src/ui/bojkamera/popis'
import {
  jeZapnuto, MODELY, Rezie, ROZESTUP_MIMORADNE_MS, ROZESTUP_MS, utinaZaber,
} from '../src/ui/bojkamera/pravidla'
import { kolik, palebnyBok, SberacSalv, type VysledekSalvy } from '../src/ui/bojkamera/salvy'
import { volnaPlocha } from '../src/ui/bojkamera'

const souboj = (km = 1_500_000): SimState => {
  const s = sim.create(buildSkirmish({
    player: { 'ca-bastion': 1 }, enemy: { 'ca-burgos': 1 }, rangeKm: km, seed: 7,
  }))
  s.events = []
  return s
}
const uda = (o: Partial<SimEvent>): SimEvent => ({ t: 0, kind: 'message', text: '', ...o })

const vysledek = (o: Partial<VysledekSalvy> = {}): VysledekSalvy => ({
  salvoId: 5,
  strelec: { id: 1, trida: 'ca-bastion', jmeno: 'ANS Vanguard', strana: 'player', kurz: 0, klin: true, odval: null },
  cil: { id: 2, trida: 'ca-burgos', jmeno: 'IDS Polaris', strana: 'enemy', kurz: 3, klin: true, odval: null },
  smer: 0, prilet: 0, dalka: 1e6, bok: 'levobok', raket: 3,
  osudy: ['cm', 'pdlc', 'zasah'], znicen: false, ...o,
})

describe('sběr salv', () => {
  it('salva je hotová až s poslední raketou a nese osud každé z nich', () => {
    const s = souboj()
    const [my, oni] = s.ships
    const sb = new SberacSalv()
    expect(sb.zpracuj([
      uda({ kind: 'launch', shipId: my.id, side: 'player', count: 3, salvoId: 9 }),
      uda({ kind: 'missileKilled', cause: 'cm', shipId: oni.id, salvoId: 9 }),
      uda({ kind: 'missileKilled', cause: 'pdlc', shipId: oni.id, salvoId: 9 }),
    ], { ...s, missiles: [{ salvoId: 9, targetId: oni.id, phase: 'boost' }] as never })).toEqual([])
    const [v] = sb.zpracuj([uda({ kind: 'missileHit', shipId: oni.id, salvoId: 9 })], s)
    expect(v.osudy).toEqual(['cm', 'pdlc', 'zasah'])
    expect([v.strelec.id, v.cil.id, v.raket]).toEqual([my.id, oni.id, 3])
    expect(sb.zpracuj([], s)).toEqual([])
  })

  it('celá salva v jediné dávce (vysoká komprese) se neztratí', () => {
    const s = souboj()
    const v = new SberacSalv().zpracuj([
      uda({ kind: 'launch', shipId: s.ships[0].id, count: 2, salvoId: 4 }),
      uda({ kind: 'missileMiss', cause: 'dud', shipId: s.ships[1].id, salvoId: 4 }),
      uda({ kind: 'missileHit', shipId: s.ships[1].id, salvoId: 4 }),
      uda({ kind: 'shipDestroyed', shipId: s.ships[1].id }),
    ], s)
    expect(v).toHaveLength(1)
    expect(v[0]).toMatchObject({ osudy: ['mimo', 'zasah'], znicen: true })
  })

  it('protiraketa cizí lodi neurčuje cíl; bez známého cíle záběr nevznikne', () => {
    const s = souboj()
    expect(new SberacSalv().zpracuj([
      uda({ kind: 'launch', shipId: s.ships[0].id, count: 1, salvoId: 4 }),
      uda({ kind: 'missileKilled', cause: 'cm', shipId: s.ships[1].id, salvoId: 4 }),
    ], s)).toEqual([])
  })

  it('salva z plošin je poznat: neletí ze šachet', () => {
    const s = souboj()
    const [v] = new SberacSalv().zpracuj([
      uda({ kind: 'launch', shipId: s.ships[0].id, count: 1, salvoId: 4, slowdown: true }),
      uda({ kind: 'missileHit', shipId: s.ships[1].id, salvoId: 4 }),
    ], s)
    expect(v).toMatchObject({ plosiny: true, raket: 1 })
  })

  it('palebný bok je ten přivrácený k cíli', () => {
    expect(palebnyBok(0, 1)).toBe('levobok')
    expect(palebnyBok(0, -1)).toBe('pravobok')
    expect(palebnyBok(3, -3)).toBe('levobok') // přes ±π
  })

  it('skutečná simulace: počty v záběru sedí na události a sběr ji nemění', () => {
    const jed = (sbirat: boolean): { stopa: string; salvy: VysledekSalvy[]; udalosti: SimEvent[] } => {
      const s = souboj()
      const sb = new SberacSalv()
      const salvy: VysledekSalvy[] = []
      const udalosti: SimEvent[] = []
      const [my, oni] = s.ships
      for (let i = 0; i < 1500; i++) {
        if (i % 700 === 100) {
          sim.applyOrder(s, { kind: 'launchSalvo', shipId: my.id, targetId: oni.id, count: 8, mode: 'auto' })
        }
        sim.tick(s, SIM_DT)
        udalosti.push(...s.events)
        if (sbirat) salvy.push(...sb.zpracuj(s.events, s))
        s.events = []
      }
      return { stopa: JSON.stringify(s), salvy, udalosti }
    }
    const a = jed(true)
    expect(a.stopa).toBe(jed(false).stopa)
    expect(a.salvy.length).toBeGreaterThan(0)
    for (const v of a.salvy) {
      const k = a.udalosti.filter(u => u.salvoId === v.salvoId)
      expect(v.raket).toBe(k.find(u => u.kind === 'launch')!.count)
      expect(v.osudy).toHaveLength(v.raket)
      expect(kolik(v, 'zasah')).toBe(k.filter(u => u.kind === 'missileHit').length)
      expect(kolik(v, 'cm', 'pdlc', 'klin')).toBe(k.filter(u => u.kind === 'missileKilled').length)
    }
  })
})

describe('pravidla spouštění', () => {
  it('první salva hráče se zásahem ano, stejná podruhé hned ne', () => {
    const r = new Rezie()
    expect(r.zvaz(vysledek(), 1, 0)).toBe('prvniSalva')
    r.spusteno('prvniSalva', 0)
    expect(r.zvaz(vysledek(), 1, ROZESTUP_MS + 1)).toBeNull()
  })

  it('první zásah do vlastní lodi má svůj záběr, ale až po rozestupu', () => {
    const r = new Rezie()
    const na = vysledek({ strelec: vysledek().cil, cil: vysledek().strelec })
    r.spusteno('prvniSalva', 0)
    expect(r.zvaz(na, 1, ROZESTUP_MS - 1)).toBeNull()
    expect(r.zvaz(na, 1, ROZESTUP_MS)).toBe('prvniZasahDoNas')
  })

  it('později jen mimořádná salva a s dlouhým odstupem', () => {
    const r = new Rezie()
    r.spusteno('prvniSalva', 0)
    const silna = vysledek({ osudy: ['zasah', 'zasah', 'zasah'] })
    expect(r.zvaz(silna, 1, ROZESTUP_MIMORADNE_MS - 1)).toBeNull()
    expect(r.zvaz(silna, 1, ROZESTUP_MIMORADNE_MS)).toBe('mimoradna')
    expect(r.zvaz(vysledek(), 1, ROZESTUP_MIMORADNE_MS)).toBeNull()
    expect(r.zvaz(vysledek({ znicen: true }), 1, ROZESTUP_MIMORADNE_MS)).toBe('mimoradna')
  })

  it('bez zásahu, pro neznámou třídu a pro cizí souboj nic', () => {
    const r = new Rezie()
    expect(r.zvaz(vysledek({ osudy: ['cm', 'cm', 'mimo'] }), 1, 0)).toBeNull()
    expect(r.zvaz(vysledek({ cil: { ...vysledek().cil, trida: 'probe' } }), 1, 0)).toBeNull()
    expect(r.zvaz(vysledek(), 77, 0)).toBeNull()
    expect(r.zvaz(vysledek(), null, 0)).toBeNull()
  })

  it('komunikace a zpráva mise záběr utnou, hláška posádky ne', () => {
    expect(utinaZaber(uda({ kind: 'comm', slowdown: true }))).toBe(true)
    expect(utinaZaber(uda({ kind: 'comm' }))).toBe(false)
    expect(utinaZaber(uda({ kind: 'objective' }))).toBe(true)
    expect(utinaZaber(uda({ kind: 'message', slowdown: true }))).toBe(true)
    expect(utinaZaber(uda({ kind: 'message', slowdown: true, speaker: 'tactical' }))).toBe(false)
    expect(utinaZaber(uda({ kind: 'missileHit', slowdown: true }))).toBe(false)
  })

  it('omezený pohyb kameru ve výchozím stavu vypne, výslovná volba hráče platí', () => {
    expect(jeZapnuto(null, false)).toBe(true)
    expect(jeZapnuto(null, true)).toBe(false)
    expect(jeZapnuto('1', true)).toBe(true)
    expect(jeZapnuto('0', false)).toBe(false)
  })
})

describe('titulek', () => {
  afterEach(() => setLang('cs'))
  it('česky skloňuje počty, rozpad dá dohromady celou salvu', () => {
    setLang('cs')
    const x = titulek(vysledek({ raket: 8, osudy: ['cm', 'cm', 'cm', 'svedena', 'pdlc', 'mimo', 'zasah', 'zasah'] }))
    expect(x).toEqual({
      kdo: 'ANS Vanguard → IDS Polaris', raket: '8 raket', proslo: 'prošly 2',
      obrana: 'protirakety 3 · bodová obrana 1 · rušení a ztráta zámku 1 · mimo cíl 1',
    })
    expect(titulek(vysledek({ raket: 1, osudy: ['zasah'] }))).toMatchObject({ raket: '1 raketa', proslo: 'prošla 1', obrana: '' })
  })
  it('anglicky', () => {
    setLang('en')
    expect(titulek(vysledek())).toMatchObject({ raket: '3 missiles', proslo: '1 got through' })
  })
})

describe('časový plán záběru', () => {
  it('trvá 3 až 6 s a každá raketa v něm vyletí i skončí', () => {
    expect(DELKA).toBeGreaterThanOrEqual(3)
    expect(DELKA).toBeLessThanOrEqual(6)
    const p = planSalvy(['cm', 'cm', 'svedena', 'navnada', 'pdlc', 'klin', 'mimo', 'zasah', 'zasah', 'zasah'], 3)
    expect(p).toHaveLength(10)
    expect(new Set(p.map(x => x.sachta)).size).toBe(10)
    for (const x of p) {
      expect(x.odpal).toBeLessThan(STRIHY[1])
      expect(x.konec).toBeGreaterThan(x.odpal)
      expect(x.konec).toBeLessThan(DELKA - 1)
    }
  })
  it('obrana předchází zásahům a dráha jen roste', () => {
    const p = planSalvy(['cm', 'pdlc', 'zasah'], 1)
    expect(p[0].konec).toBeLessThan(p[1].konec)
    expect(p[1].konec).toBeLessThan(p[2].konec)
    let minule = -1
    for (let t = 0.3; t <= 4.1; t += 0.1) {
      const d = podilDrahy(t, 0.3, 4.1)
      expect(d).toBeGreaterThanOrEqual(minule)
      minule = d
    }
    expect(podilDrahy(4.1, 0.3, 4.1)).toBeCloseTo(1)
  })
})

describe('kvalita podle doby snímku', () => {
  const krm = (k: Kvalita, ms: number, n: number): string[] =>
    Array.from({ length: n }, () => k.zmer(ms)).filter(x => x !== 'stejne')
  it('rychlé zařízení zůstává nahoře, pomalé klesá a nakonec záběr vzdá', () => {
    const a = new Kvalita(0)
    expect(krm(a, 16, 200)).toEqual([])
    expect(a.stupen).toBe(0)
    const b = new Kvalita(0)
    expect(krm(b, 200, 200)).toContain('vzdat')
    expect(b.stupen).toBe(STUPNE.length - 1)
  })
  it('ojedinělé škubnutí ani okno na pozadí kvalitu nesrazí', () => {
    const k = new Kvalita(0)
    for (let i = 0; i < 20; i++) { krm(k, 13, 9); krm(k, i % 2 ? 1000 : 180, 1) }
    expect(k.stupen).toBe(0)
  })
  it('středně pomalé zařízení na nejnižším stupni dohraje', () => {
    expect(krm(new Kvalita(STUPNE.length - 1), 45, 100)).toEqual([])
  })
})

describe('rozvržení a soubory', () => {
  const okraje = (left: number, top: number, right: number, bottom: number) =>
    ({ left, top, right, bottom, width: right - left, height: bottom - top })
  it('volná plocha vynechá panely a zasunutý šuplík ignoruje', () => {
    const c = okraje(0, 0, 1280, 720)
    const pc: Record<string, ReturnType<typeof okraje>> = {
      topbar: okraje(0, 0, 1280, 28), 'hud-tl': okraje(8, 30, 344, 624),
      'hud-tr': okraje(932, 30, 1272, 624), 'hud-bottom': okraje(8, 640, 916, 712),
    }
    expect(volnaPlocha(c, id => pc[id] ?? null)).toEqual({ x: 344, y: 28, w: 588, h: 612 })
    pc['hud-tl'] = okraje(-340, 60, 0, 600)
    expect(volnaPlocha(c, id => pc[id] ?? null).x).toBe(0)
  })

  it('každá loď s modelem existuje v datech a její soubory se vejdou do limitu', () => {
    const slozka = new URL('../public/models/', import.meta.url)
    for (const [trida, model] of Object.entries(MODELY)) {
      expect(SHIP_CLASSES[trida]).toBeDefined()
      expect(statSync(new URL(`${model}.glb`, slozka)).size).toBeLessThan(1_200_000)
      expect(statSync(new URL(`${model}-mala.glb`, slozka)).size).toBeLessThan(200_000)
      // počty šachet a obrany na modelu odpovídají třídě
      const b = readFileSync(new URL(`${model}.glb`, slozka))
      const json = JSON.parse(b.subarray(20, 20 + b.readUInt32LE(12)).toString()) as
        { nodes: { extras: Record<string, unknown[]> }[] }
      const x = json.nodes[0].extras
      const d = SHIP_CLASSES[trida]
      // stavy šachet a uzlů mají v shaderu pevný počet míst
      expect(x['sachty-l'].length).toBeLessThanOrEqual(16)
      expect(x.uzly.length).toBeLessThanOrEqual(32)
      expect(x['sachty-l']).toHaveLength(d.tubesPerBroadside)
      expect(x['sachty-p']).toHaveLength(d.tubesPerBroadside)
      expect(x['cm-l'].length + x['cm-p'].length).toBe(d.cmLaunchers)
      expect(x['pdlc-l'].length + x['pdlc-p'].length).toBe(d.pdlcClusters)
    }
  })

  it('každá loď s modelem má pohled shora na mapu, dohromady do 500 kB', () => {
    const slozka = new URL('../public/img/mapa/', import.meta.url)
    const celkem = Object.values(MODELY).reduce((a, m) => a + statSync(new URL(`${m}.webp`, slozka)).size, 0)
    expect(celkem).toBeLessThan(500_000)
  })

  it('hlavní balík netáhne three.js žádnou statickou cestou', () => {
    const koren = new URL('../src/main.ts', import.meta.url), videne = new Map<string, string | null>([[koren.href, null]])
    for (const [f] of videne) {
      const text = readFileSync(new URL(f), 'utf8')
      for (const m of text.matchAll(/^(?:import|export)\s+(?!type\b)(?:[^'"]*?from\s+)?'([^']+)'/gm)) {
        const cesta: string[] = []
        for (let k: string | null = f; k; k = videne.get(k) ?? null) cesta.push(k.split('/src/')[1])
        expect(m[1], cesta.join(' <= ')).not.toMatch(/^three/)
        if (!m[1].startsWith('.')) continue
        const cil = [`${m[1]}.ts`, `${m[1]}/index.ts`].map(c => new URL(c, f)).find(u => existsSync(u))
        if (cil && !videne.has(cil.href)) videne.set(cil.href, f)
      }
    }
    expect(videne.size).toBeGreaterThan(80)
  })
  it('three.js importují jen moduly líného balíku', () => {
    const slozka = new URL('../src/ui/bojkamera/', import.meta.url)
    expect(existsSync(slozka)).toBe(true)
    const line = new Set([
      'scena.ts', 'lode.ts', 'materialy.ts', 'prostredi.ts', 'efekty.ts',
      'jeviste.ts', 'povrch.ts', 'zaberUdalosti.ts', 'hangar3d.ts',
      'kulisy.ts', 'zaberEnergie.ts', 'zaberSkoku.ts', 'zaberFlotily.ts', 'okoli.ts', 'sum.ts',
    ])
    for (const f of readdirSync(slozka)) {
      if (line.has(f)) continue
      const text = readFileSync(new URL(f, slozka), 'utf8')
      expect(text, f).not.toMatch(/from 'three/)
      // ani oklikou: z líného modulu smí hlavní balík jen typy
      for (const m of text.matchAll(/^import (?!type )[^'"]*from '\.\/(\w+)'/gm)) expect(line.has(`${m[1]}.ts`), `${f} → ${m[1]}`).toBe(false)
    }
  })
})
