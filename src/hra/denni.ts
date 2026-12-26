/** Denní bitva: pro všechny stejná podle data v Praze, s jedním zvláštním pravidlem. A body za bitvu. Čisté funkce. */
import { TRIDY, VYSKA_HLADINY } from '../jadro/data'
import { nahoda, smichej, type Nahoda } from '../jadro/nahoda'
import { novaBitva, posilovySvaz, velitele } from '../jadro/nova'
import type { Misto, Obtiznost, Pole, StavBitvy, Strana, Svaz, Trida, Velikost, ZaznamKola } from '../jadro/typy'

export const ADRESA = 'wallofbattle.com'
/** První den denní bitvy: od něj se číslují dny. */
const POCATEK = '2026-12-01'

export function datumPraha(d: Date = new Date()): string {
  const c = new Intl.DateTimeFormat('en-GB', { timeZone: 'Europe/Prague', year: 'numeric', month: '2-digit', day: '2-digit' }).formatToParts(d)
  const x = (t: string) => c.find((p) => p.type === t)!.value
  return `${x('year')}-${x('month')}-${x('day')}`
}
const dni = (datum: string) => Math.round(Date.parse(`${datum}T00:00:00Z`) / 86_400_000)
export const predchoziDen = (datum: string) => new Date((dni(datum) - 1) * 86_400_000).toISOString().slice(0, 10)
export const cesky = (datum: string) => { const [r, m, d] = datum.split('-').map(Number); return `${d}. ${m}. ${r}` }

/** Co pravidlo dne mění. Všechno ostatní je obyčejná rychlá bitva. */
export interface Pravidlo {
  id: string
  nazev: string
  popis: string
  velikost: Velikost
  /** jinak podle data */
  obtiznost?: Obtiznost
  /** sestava obou stran; bez ní výchozí podle velikosti */
  sestava?: Trida[]
  sestavaSoupere?: Trida[]
  /** záměry soupeře nejsou vidět */
  skryto?: boolean
  uprav?: (b: StavBitvy, r: Nahoda) => void
}

const moji = (b: StavBitvy, s: Strana) => b.svazy.filter((x) => x.strana === s)
const oreze = (s: Svaz, dil: number) => { s.lode = s.lode.slice(0, Math.max(3, Math.round(s.lode.length * dil))) }

export const PRAVIDLA: Pravidlo[] = [
  {
    id: 'stanice', nazev: 'Obsazená stanice', velikost: 'bitva', obtiznost: 'stredni',
    popis: 'Stanice od začátku patří jim. Pálí s nimi a posílá jim posily, dokud ji nevezmeš.',
    uprav: (b) => { b.stanice.drzi = 'souper'; b.stanice.obsazeni = -100 },
  },
  {
    id: 'lehke', nazev: 'Bez velkých trupů', velikost: 'bitva',
    popis: 'Ani jedna bitevní loď. Rozhoduje, kdo komu vpadne do boku.',
    sestava: ['krizniky', 'krizniky', 'krizniky', 'fregaty', 'torpedovci', 'stihaci', 'stihaci'],
  },
  {
    id: 'mlha', nazev: 'Mlha', velikost: 'sarvatka', skryto: true,
    popis: 'Průzkum mlčí. Neuvidíš ani jeden jejich záměr.',
  },
  {
    id: 'kameny', nazev: 'Kamenné pole', velikost: 'bitva',
    popis: 'Asteroidů je dvakrát víc než obvykle. Kdo v nich stojí, hůř se trefuje.',
    uprav: (b, r) => {
      // nové pole je vždy po dvojicích proti sobě, ať nikdo není ve výhodě
      const chci = Math.max(8, b.pole.length * 2)
      for (let i = b.pole.length; i < chci; i += 2) {
        const x = Math.round((r() - 0.5) * 900), z = Math.round(40 + r() * 260), h = Math.floor(r() * 3) - 1
        const polomer = Math.round(80 + r() * 40), y = h * VYSKA_HLADINY
        const p: Pole[] = [{ id: `a${i + 1}`, poloha: [x, y, z], polomer }, { id: `a${i + 2}`, poloha: [-x, y, -z], polomer }]
        b.pole.push(...p)
      }
    },
  },
  {
    id: 'vlajka', nazev: 'Admirál mezi stíhači', velikost: 'sarvatka',
    popis: 'Oba admirálové velí ze stíhacího svazu. Padne-li jeho vlajková loď, je konec.',
    uprav: (b) => {
      for (const s of ['hrac', 'souper'] as const) {
        const novy = moji(b, s).find((x) => x.trida === 'stihaci')
        if (novy) for (const x of moji(b, s)) x.vlajkova = x === novy
      }
    },
  },
  {
    id: 'vlna', nazev: 'Druhá vlna', velikost: 'sarvatka',
    popis: 'Obě strany čekají na posily. Dorazí ve 4. kole, každému jeden svaz.',
    uprav: (b) => {
      const a = posilovySvaz(b, 'hrac', 4, 0.8), c = posilovySvaz(b, 'souper', 4, 0.8)
      c.trida = a.trida; c.formace = a.formace; c.lode = a.lode.slice(); c.poloha = [-a.poloha[0], a.poloha[1], -a.poloha[2]]
      b.svazy.push(a, c)
    },
  },
  {
    id: 'blesk', nazev: 'Sedm kol', velikost: 'sarvatka',
    popis: 'Po sedmém kole rozhodnou body. Dvě padnou na přiblížení, vyčkávat se nevyplácí.',
    uprav: (b) => { b.maxKol = 7 },
  },
  {
    id: 'veterani', nazev: 'Hrstka veteránů', velikost: 'bitva',
    popis: 'Tvým svazům chybí čtvrtina lodí. Zato je vedou legendy a každá umí svůj kousek.',
    uprav: (b) => { for (const s of moji(b, 'hrac')) oreze(s, 0.75) },
  },
  {
    id: 'torpeda', nazev: 'Torpédový den', velikost: 'sarvatka',
    popis: 'Obě strany vyplouvají se třemi svazy torpédovců. Fregaty mají napilno.',
    sestava: ['krizniky', 'torpedovci', 'torpedovci', 'torpedovci', 'fregaty'],
  },
  {
    id: 'vahy', nazev: 'Těžké váhy', velikost: 'bitva',
    popis: 'Bitevní lodě, křižníky a fregaty. Žádní stíhači, žádná torpéda.',
    sestava: ['bitevni', 'bitevni', 'krizniky', 'krizniky', 'krizniky', 'fregaty', 'fregaty'],
  },
  {
    id: 'roj', nazev: 'Roj proti roji', velikost: 'sarvatka',
    popis: 'Samé malé a rychlé lodě. Všechno se děje dvakrát rychleji.',
    sestava: ['stihaci', 'stihaci', 'stihaci', 'fregaty', 'fregaty', 'torpedovci'],
  },
  {
    id: 'shora', nazev: 'Přepadení shora', velikost: 'sarvatka',
    popis: 'Celá jejich flotila začíná nad tebou, v horní hladině.',
    uprav: (b) => { for (const s of moji(b, 'souper')) { s.hladina = 1; s.poloha = [s.poloha[0], VYSKA_HLADINY, s.poloha[2]] } },
  },
  {
    id: 'nervy', nazev: 'Nevyspalé posádky', velikost: 'bitva',
    popis: 'Všichni začínají se slabou morálkou. Stačí málo a svaz uteče.',
    uprav: (b) => { for (const s of b.svazy) s.moralka = 55 },
  },
  {
    id: 'prazdno', nazev: 'Prázdný prostor', velikost: 'sarvatka',
    popis: 'Žádná stanice a žádné kameny. Schovat se není kam.',
    uprav: (b) => { b.stanice.rezim = 'zadna'; b.stanice.sekce = []; b.pole = [] },
  },
  {
    id: 'presila', nazev: 'O svaz navíc', velikost: 'sarvatka',
    popis: 'Mají o jeden svaz fregat víc. Velitele s kousky máš jen ty.',
    sestavaSoupere: ['krizniky', 'krizniky', 'fregaty', 'fregaty', 'torpedovci', 'stihaci'],
  },
]

/** Jména soupeře pro zrcadlenou sestavu. */
const JMENA_SOUPERE: Partial<Record<Trida, string[]>> = {
  bitevni: ['Heavyweight', 'Megalith', 'Millstone'], krizniky: ['Pincer', 'Hatchet', 'Vise', 'Pendulum'], fregaty: ['Thorn', 'Shale', 'Barb'],
  torpedovci: ['Viper', 'Scorpion', 'Conger'], stihaci: ['Raven', 'Nightwing', 'Buzzard'],
}

export interface Denni {
  datum: string
  /** pořadové číslo dne */
  cislo: number
  pravidlo: Pravidlo
  seed: number
  obtiznost: Obtiznost
  misto: Misto
}

export function denniZadani(datum: string): Denni {
  const d = dni(datum), poradi = d - dni(POCATEK), n = PRAVIDLA.length
  // v každém cyklu přijde každé pravidlo právě jednou, pořadí je pokaždé jiné
  const cyklus = Math.floor(poradi / n), r = nahoda(smichej(cyklus, 977))
  const balik = PRAVIDLA.map((_, i) => i)
  for (let i = n - 1; i > 0; i--) { const j = Math.floor(r() * (i + 1)); [balik[i], balik[j]] = [balik[j]!, balik[i]!] }
  const seed = smichej(d, 20261) >>> 1
  const q = nahoda(smichej(seed, 3))
  const pravidlo = PRAVIDLA[balik[((poradi % n) + n) % n]!]!, tezka = q() < 0.3
  return {
    datum, cislo: poradi + 1, seed, pravidlo,
    obtiznost: pravidlo.obtiznost ?? (tezka ? 'tezka' : 'stredni'),
    misto: (['zeme', 'mars', 'jupiter', 'saturn'] as const)[Math.floor(q() * 4)]!,
  }
}

export function denniBitva(datum: string): StavBitvy {
  const d = denniZadani(datum), p = d.pravidlo
  const n = { velikost: p.velikost, obtiznost: d.obtiznost, seed: d.seed, misto: d.misto }
  const b = novaBitva({ ...n, sestava: p.sestava })
  const sestavaSoupere = p.sestavaSoupere ?? p.sestava
  if (sestavaSoupere) {
    // soupeř dostane svou sestavu rozestavenou jako zrcadlo hráčovy
    const vzor = novaBitva({ ...n, sestava: sestavaSoupere }).svazy.filter((s) => s.strana === 'hrac')
    const pouzite: Partial<Record<Trida, number>> = {}
    const souper: Svaz[] = vzor.map((s, i) => {
      const k = pouzite[s.trida] ?? 0
      pouzite[s.trida] = k + 1
      const jmena = JMENA_SOUPERE[s.trida]!
      return {
        ...s, id: `s${i + 1}`, strana: 'souper', jmeno: jmena[k % jmena.length]! + (k >= jmena.length ? ' II' : ''),
        poloha: [-s.poloha[0], s.poloha[1], -s.poloha[2]], celo: [0, 0, 1],
      }
    })
    b.svazy = [...b.svazy.filter((s) => s.strana === 'hrac'), ...souper]
  }
  for (const s of b.svazy) { delete s.kousek; delete s.velitel; delete s.zkusenost }
  velitele(moji(b, 'hrac'), moji(b, 'souper'), n)
  if (p.id === 'presila') for (const s of moji(b, 'souper')) { delete s.kousek; delete s.velitel; delete s.zkusenost }
  if (p.id === 'veterani') veterani(moji(b, 'hrac'), d.seed)
  p.uprav?.(b, nahoda(smichej(d.seed, 11)))
  return b
}

const LEGENDY = ['Vdova Krátká', 'Starý Bureš', 'Kapitánka Ossa', 'Jan Bez Spánku', 'Teta Ruth', 'Poručík Vlk', 'Slepý Okoro', 'Hana Dvakrát', 'Děda Sato']
function veterani(svazy: Svaz[], seed: number) {
  const r = nahoda(smichej(seed, 19))
  const kousky: Record<Trida, NonNullable<Svaz['kousek']>[]> = {
    stihaci: ['prulet', 'lov'], fregaty: ['ruseni', 'navnada'], torpedovci: ['salva', 'ruseni'], krizniky: ['zed', 'oprava', 'navnada'], bitevni: ['slib', 'oprava', 'zed'], transporty: [],
  }
  svazy.forEach((s, i) => {
    const k = kousky[s.trida]
    s.velitel = LEGENDY[i % LEGENDY.length]; s.zkusenost = 3; s.kousek = k[Math.floor(r() * k.length)]
  })
}

/* ---- Body ---- */

export interface Body { celkem: number; radky: { text: string; hodnota: string }[] }
const NASOBEK: Record<Obtiznost, [string, number]> = { lehka: ['Lehká obtížnost', 0.7], stredni: ['Střední obtížnost', 1], tezka: ['Těžká obtížnost', 1.35] }

/** Podíl výdrže flotily, o který strana přišla (zničené lodě; uprchlé se nepočítají). */
export function ztracenyDil(b: StavBitvy, strana: Strana): number {
  let vse = 0, pryc = 0
  for (const s of b.svazy) if (s.strana === strana && s.prilet <= b.kolo) for (const l of s.lode) {
    const t = TRIDY[s.trida].trup
    vse += t; if (l <= 0) pryc += t
  }
  return vse ? pryc / vse : 0
}

export function bodyBitvy(b: StavBitvy): Body {
  const k = b.konec
  if (!k || k.duvod === 'vzdal') return { celkem: 0, radky: [{ text: 'Vzdaná bitva', hodnota: '0' }] }
  const radky: Body['radky'] = []
  let soucet = 0
  const pridej = (text: string, n: number) => { soucet += n; radky.push({ text, hodnota: `+${n.toLocaleString('cs-CZ')}` }) }
  if (k.vitez === 'hrac') pridej('Vítězství', 1000)
  else if (k.vitez === 'nikdo') pridej('Nerozhodně', 300)
  const z = ztracenyDil(b, 'souper'), n = 1 - ztracenyDil(b, 'hrac')
  pridej(`Zničeno ${Math.round(z * 100)} % jejich síly`, Math.round(z * 600))
  pridej(`Zachováno ${Math.round(n * 100)} % tvé síly`, Math.round(n * 400))
  const usetrena = Math.max(0, b.maxKol - b.kolo)
  if (k.vitez === 'hrac' && usetrena) pridej(`Kol v záloze: ${usetrena}`, usetrena * 60)
  const [jmeno, x] = NASOBEK[b.obtiznost]
  if (x !== 1) radky.push({ text: jmeno, hodnota: `× ${x.toLocaleString('cs-CZ')}` })
  return { celkem: Math.round(soucet * x), radky }
}

/** ■ kolo, kde padlo víc jejich síly než tvé; □ ostatní. */
export function prubeh(historie: ZaznamKola[]): string {
  return historie.map((z) => {
    let my = 0, oni = 0
    for (const s of z.po.svazy) {
      const t = (z.bilance[s.id]?.ztratil ?? 0) * TRIDY[s.trida].trup
      if (s.strana === 'hrac') my += t; else oni += t
    }
    return oni > my ? '■' : '□'
  }).join('')
}

/** Text ke zkopírování. Neprozrazuje, jak se vyhrálo. */
export function textSdileni(o: { datum: string; vitez: string; kol: number; body: number; prubeh: string; serie: number }): string {
  const d = denniZadani(o.datum)
  const jak = o.vitez === 'hrac' ? 'Vítězství' : o.vitez === 'souper' ? 'Porážka' : 'Nerozhodně'
  return [
    `Velkoadmirál, denní bitva ${cesky(o.datum)}`,
    d.pravidlo.nazev,
    `${jak} v ${o.kol}. kole, ${o.body.toLocaleString('cs-CZ')} bodů`,
    o.prubeh,
    ...(o.serie > 1 ? [`Série: ${o.serie}. den po sobě`] : []),
    ADRESA,
  ].join('\n')
}
