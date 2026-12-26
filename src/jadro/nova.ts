/** Založení bitvy a mise: rozestavení, jména, stanice, pevnost, asteroidy. */
import { BOJISTE, LODI_VE_SVAZU, MORALKA, PASMO, PEVNOST, PRULET, TRIDY, VELENI_ZA_KOLO, VELIKOSTI, VELITELE, VYSKA_HLADINY, VYZBROJ } from './data'
import { polomerSvazu } from './geometrie'
import { nahoda, smichej, type Nahoda } from './nahoda'
import { rozestavPodle } from './sestavy'
import { vyzbrojSvazu } from './vyzbroj'
import type { Formace, Hladina, Kousek, NastaveniBitvy, Pole, Sekce, SestavaSvazu, Stanice, StavBitvy, Strana, StranaPevnosti, Svaz, Trida, Vec3, Velikost, ZadaniMise } from './typy'

const JMENA: Record<Strana, Record<Trida | 'posily', string[]>> = {
  hrac: {
    bitevni: ['High Keep', 'Bastion', 'Limestone'], krizniky: ['Meridian', 'Palisade', 'Sledgehammer', 'Ploughshare'], fregaty: ['Sentry', 'Watchmen', 'Collies'],
    torpedovci: ['Halberd', 'Wasps', 'Anglers'], stihaci: ['Kestrel', 'Harrier', 'Swallow'], transporty: ['Caravan', 'Ark'],
    posily: ['Reserve', 'Second Watch', 'Volunteers', 'Veterans', 'Final Watch', 'Apprentice'],
  },
  souper: {
    bitevni: ['Heavyweight', 'Megalith', 'Millstone'], krizniky: ['Pincer', 'Hatchet', 'Vise', 'Pendulum'], fregaty: ['Thorn', 'Shale', 'Barb'],
    torpedovci: ['Viper', 'Scorpion', 'Conger'], stihaci: ['Raven', 'Nightwing', 'Buzzard'], transporty: ['Freight', 'Levy'],
    posily: ['Reprisal', 'Tithe', 'Retribution', 'Old Debt', 'Vendetta', 'Hammerfall'],
  },
}
function volneJmeno(strana: Strana, druh: Trida | 'posily', obsazena: Set<string>): string {
  const r = JMENA[strana][druh]
  for (let kolik = 1; ; kolik++) for (const j of r) {
    const jm = kolik === 1 ? j : `${j} ${'I'.repeat(kolik)}`
    if (!obsazena.has(jm)) return jm
  }
}
export const pocetLodi = (trida: Trida, velikost: Velikost) => Math.max(3, Math.round(LODI_VE_SVAZU[trida] * VELIKOSTI[velikost].nasobek))

/** Místa v sestavě hráče: x, hladina, z v pásmu rozestavení. Soupeř je má otočená o 180°. */
const MISTA: Record<Trida, [number, Hladina, number][]> = {
  krizniky: [[-160, 0, 660], [160, 0, 660], [0, 1, 690], [0, -1, 690]],
  bitevni: [[0, 0, 770], [-220, 0, 780]],
  fregaty: [[0, 0, 640], [230, 0, 770], [-350, 0, 710]],
  torpedovci: [[200, -1, 730], [-200, -1, 730], [0, 1, 780]],
  transporty: [[0, 0, 790], [130, 0, 790]],
  stihaci: [[-420, 1, 630], [420, 0, 630], [420, 1, 700], [-420, -1, 700]],
}
/** Větší svazy potřebují víc místa vedle sebe. */
const SIRKA: Record<Velikost, number> = { sarvatka: 1, bitva: 1, velkobitva: 1.15, armagedon: 1.35 }
export const FORMACE_START: Record<Trida, Formace> = { krizniky: 'stena', bitevni: 'stena', fregaty: 'koule', torpedovci: 'rozptyl', stihaci: 'kuzel', transporty: 'rozptyl' }

/**
 * Rozstrčí svazy téže strany, které by ve stejné hladině stály přes sebe (viz prekryv). Počítá se z pohledu strany,
 * takže zrcadlové flotily zůstanou zrcadlové. Vlajkový svaz drží místo.
 */
export function rozestrkej<T extends Pick<Svaz, 'strana' | 'trida' | 'lode' | 'poloha' | 'hladina' | 'vlajkova'>>(svazy: T[]): T[] {
  const z = svazy.length && svazy[0].strana === 'souper' ? -1 : 1
  const m = svazy.map((s) => ({ x: z * s.poloha[0], z: z * s.poloha[2], r: polomerSvazu(s.trida, s.lode.length) }))
  const mez = (v: number, od: number, po: number) => Math.min(po, Math.max(od, v))
  for (let kolo = 0; kolo < 80; kolo++) {
    let klid = true
    for (let a = 0; a < m.length; a++) for (let b = a + 1; b < m.length; b++) {
      if (svazy[a].hladina !== svazy[b].hladina) continue
      const p = m[a], q = m[b], min = (p.r + q.r) * 0.75
      let dx = q.x - p.x, dz = q.z - p.z
      if (Math.hypot(dx, dz) >= min) continue
      if (Math.abs(dx) < 1) dx = q.x >= 0 ? 1 : -1
      const l = Math.hypot(dx, dz), t = (min - l) / l + 0.02, wa = svazy[a].vlajkova ? 0 : svazy[b].vlajkova ? 1 : 0.5
      p.x = mez(p.x - dx * t * wa, -PASMO.x, PASMO.x); q.x = mez(q.x + dx * t * (1 - wa), -PASMO.x, PASMO.x)
      p.z = mez(p.z - dz * t * wa, PASMO.od, PASMO.do); q.z = mez(q.z + dz * t * (1 - wa), PASMO.od, PASMO.do)
      klid = false
    }
    if (klid) break
  }
  return svazy.map((s, i) => ({ ...s, poloha: [z * Math.round(m[i].x) || 0, s.poloha[1], z * Math.round(m[i].z) || 0] as Vec3 }))
}

function flotila(strana: Strana, sestava: Trida[], n: NastaveniBitvy, posun: (trida: Trida, poradi: number) => [number, number]): Svaz[] {
  const z = strana === 'hrac' ? 1 : -1
  const jmena = new Set<string>()
  const poradi: Partial<Record<Trida, number>> = {}
  const vlajka = ['bitevni', 'krizniky', 'fregaty', 'torpedovci', 'stihaci'].map((t) => sestava.indexOf(t as Trida)).find((i) => i >= 0)
  return rozestrkej(sestava.map((trida, i): Svaz => {
    const p = poradi[trida] ?? 0
    poradi[trida] = p + 1
    const mista = MISTA[trida]
    // křižníková vlajková začíná ve druhé řadě, aby malá bitva neskončila hned
    const [mx, hladina, mz] = i === vlajka && trida === 'krizniky' ? [-60, 0 as Hladina, 770] : mista[p % mista.length]
    const [ox, oz] = posun(trida, p)
    const navic = Math.floor(p / mista.length) * 90
    const jmeno = volneJmeno(strana, trida, jmena)
    jmena.add(jmeno)
    return {
      id: `${strana === 'hrac' ? 'h' : 's'}${i + 1}`, strana, jmeno, trida, vlajkova: i === vlajka,
      lode: new Array<number>(pocetLodi(trida, n.velikost)).fill(1),
      poloha: [z * (mx * SIRKA[n.velikost] + ox + navic), hladina * VYSKA_HLADINY, z * Math.max(PASMO.od, Math.min(PASMO.do, mz + oz + navic * 0.5))] as Vec3,
      hladina, celo: [0, 0, -z] as Vec3, formace: FORMACE_START[trida], moralka: MORALKA.start, stav: 'boj' as const, prilet: 0, urceny: false,
    }
  }))
}
function asteroidy(r: Nahoda): Pole[] {
  const pary = r() < 0.5 ? 1 : 2
  const pole: Pole[] = []
  for (let i = 0; i < pary; i++) {
    const strana = i === 0 ? (r() < 0.5 ? -1 : 1) : -Math.sign(pole[0].poloha[0])
    const x = strana * (240 + r() * 230), z = 60 + r() * 200
    r() // dřív losovala hladinu; asteroidy jsou jen ve střední
    const h = 0 as Hladina
    const polomer = Math.round(85 + r() * 45)
    pole.push({ id: `a${i * 2 + 1}`, poloha: [x, h * VYSKA_HLADINY, z], polomer }, { id: `a${i * 2 + 2}`, poloha: [-x, h * VYSKA_HLADINY, -z], polomer })
  }
  return pole
}
function sekce(nasobek: number): Sekce[] {
  const s = (id: string, druh: Sekce['druh'], jmeno: string, poloha: Vec3, trup: number): Sekce => ({ id, druh, jmeno, poloha, trup: Math.round(trup * nasobek), max: Math.round(trup * nasobek) })
  return [
    s('st-jadro', 'jadro', 'Jádro', [0, 0, 0], 700),
    s('st-baterie1', 'baterie', 'Pravá baterie', [75, 0, 0], 260),
    s('st-baterie2', 'baterie', 'Levá baterie', [-75, 0, 0], 260),
    s('st-dok', 'dok', 'Dok', [0, -60, 0], 320),
    s('st-reaktor', 'reaktor', 'Reaktor', [0, 0, 60], 300),
    s('st-stit', 'stit', 'Štít', [0, 60, 0], 300),
  ]
}

const LIDE = [
  'Anežka Rybová', 'Tobiáš Kalous', 'Ludmila Kostková', 'Radim Hořejš', 'Ester Vondrová', 'Matouš Bříza', 'Klára Jelínková', 'Oldřich Samek', 'Judita Malá', 'Vilém Strnad', 'Dorota Peková', 'Šimon Drobek',
  'Ingrid Solberg', 'Mateo Quispe', 'Amara Okonjo', 'Pavel Zorin', 'Leila Haddad', 'Henrik Aalto', 'Noor Rahimi', 'Tomasz Wilk', 'Yuna Seo', 'Davit Beridze', 'Bianca Moretti', 'Kofi Mensah',
]
/** Rozdá velitele s kousky: stejné sestavy dostanou stejné kousky na stejné svazy, jen lidé jsou jiní. */
export function velitele(hrac: Svaz[], souper: Svaz[], n: Pick<NastaveniBitvy, 'seed' | 'velikost'>) {
  const zamichej = <T>(a: readonly T[], r: Nahoda): T[] => { const b = a.slice(); for (let i = b.length - 1; i > 0; i--) { const j = Math.floor(r() * (i + 1)); [b[i], b[j]] = [b[j], b[i]] } return b }
  const lide = zamichej(LIDE, nahoda(smichej(n.seed, 41)))
  for (const flotila of [hrac, souper]) {
    const r = nahoda(smichej(n.seed, 43)), pouzite = new Set<Kousek>()
    let zbyva = VELITELE.pocet[n.velikost]
    for (const s of zamichej(flotila, r)) {
      const k = zamichej(VELITELE.kousky[s.trida], r).find((x) => !pouzite.has(x))
      if (!k || !zbyva) continue
      zbyva--; pouzite.add(k)
      s.kousek = k; s.zkusenost = 1; s.velitel = lide.pop()!
    }
  }
}

/** Výzbroj pro pestrou flotilu: polovina svazů bere výchozí, ostatní se liší. */
export function vychoziVyzbroj(trida: Trida, poradi: number, r: Nahoda): string {
  const v = VYZBROJ[trida]
  return v[(poradi + (r() < 0.5 ? 0 : 1 + Math.floor(r() * (v.length - 1)))) % v.length].id
}

export function novaBitva(n: NastaveniBitvy): StavBitvy {
  const v = VELIKOSTI[n.velikost]
  const r = nahoda(smichej(n.seed, 7))
  // stejný posun pro obě strany: rozestavení je zrcadlově férové i s náhodou
  const posuny = new Map<string, [number, number]>()
  const posun = (t: Trida, p: number): [number, number] => {
    const k = t + p
    if (!posuny.has(k)) posuny.set(k, [Math.round((r() - 0.5) * 50), Math.round((r() - 0.5) * 40)])
    return posuny.get(k)!
  }
  const pole = asteroidy(r)
  const souper = flotila('souper', v.sestava, n, posun)
  const hrac = flotila('hrac', n.sestava?.length ? n.sestava : v.sestava, n, posun)
  if (VELITELE.zapnuto) velitele(hrac, souper, n)
  return {
    verze: 1, seed: n.seed, velikost: n.velikost, obtiznost: n.obtiznost, misto: n.misto ?? (['zeme', 'jupiter', 'saturn', 'mars'] as const)[Math.abs(n.seed) % 4]!, kolo: 1, maxKol: v.maxKol,
    svazy: [...hrac, ...souper],
    stanice: { poloha: [0, 0, 0], drzi: null, obsazeni: 0, sekce: sekce(v.nasobek) },
    pole, veleni: { hrac: VELENI_ZA_KOLO, souper: VELENI_ZA_KOLO }, konec: null,
  }
}

/** Posilový svaz držitele stanice; objeví se na jeho kraji, dorazí v kole `prilet`. */
export function posilovySvaz(stav: StavBitvy, strana: Strana, prilet: number, dil: number): Svaz {
  const z = strana === 'hrac' ? 1 : -1
  const svoje = stav.svazy.filter((s) => s.strana === strana)
  const kolikate = svoje.filter((s) => s.prilet > 0).length
  const trida = (['krizniky', 'fregaty', 'torpedovci', 'stihaci'] as Trida[])[kolikate % 4]
  let cislo = Math.max(...svoje.map((s) => Number(s.id.slice(1)) || 0), 0) + 1
  while (stav.svazy.some((s) => s.id === `${strana === 'hrac' ? 'h' : 's'}${cislo}`)) cislo++
  return {
    id: `${strana === 'hrac' ? 'h' : 's'}${cislo}`, strana, trida, vlajkova: false,
    jmeno: volneJmeno(strana, 'posily', new Set(svoje.map((s) => s.jmeno))),
    lode: new Array<number>(Math.max(3, Math.round(pocetLodi(trida, stav.velikost) * dil))).fill(1),
    poloha: [z * (kolikate % 2 ? -260 : 260), 0, z * 600], hladina: 0, celo: [0, 0, -z],
    formace: FORMACE_START[trida], moralka: MORALKA.start, stav: 'boj', prilet, urceny: false,
  }
}
export const trupFlotily = (svazy: Svaz[]) => svazy.reduce((a, s) => a + s.lode.length * TRIDY[s.trida].trup, 0)

/** Pevnost: 'jadro', 'stit' nahoře, 'reaktor-1/2' dole, 'baterie-1..4' (+x, −x, +z, −z), 'dok-1/2' vzadu od nepřítele. */
function pevnost(nasobek: number, drzi: Strana): Sekce[] {
  const s = (id: string, druh: Sekce['druh'], jmeno: string, poloha: Vec3, trup: number): Sekce => ({ id, druh, jmeno, poloha, trup: Math.round(trup * nasobek), max: Math.round(trup * nasobek) })
  const vzadu = drzi === 'souper' ? -1 : 1
  return [
    s('jadro', 'jadro', 'Jádro', [0, 0, 0], PEVNOST.jadro),
    s('stit', 'stit', 'Štít', [0, 95, 0], 1300),
    s('reaktor-1', 'reaktor', 'Pravý reaktor', [55, -85, 0], 850), s('reaktor-2', 'reaktor', 'Levý reaktor', [-55, -85, 0], 850),
    s('baterie-1', 'baterie', 'Pravá baterie', [130, 0, 0], 700), s('baterie-2', 'baterie', 'Levá baterie', [-130, 0, 0], 700),
    s('baterie-3', 'baterie', 'Přední baterie', [0, 0, 130], 700), s('baterie-4', 'baterie', 'Zadní baterie', [0, 0, -130], 700),
    s('dok-1', 'dok', 'Pravý dok', [95, 0, 95 * vzadu], 700), s('dok-2', 'dok', 'Levý dok', [-95, 0, 95 * vzadu], 700),
  ]
}
function stanice(rezim: NonNullable<Stanice['rezim']>, drzi: StranaPevnosti, nasobek: number): Stanice {
  const kdo = rezim === 'zadna' ? null : rezim === 'pevnost' ? drzi ?? 'souper' : drzi
  return { poloha: [0, 0, 0], drzi: kdo, obsazeni: kdo === 'hrac' ? 100 : kdo === 'souper' ? -100 : 0, rezim, sekce: rezim === 'zadna' ? [] : rezim === 'pevnost' ? pevnost(nasobek, kdo!) : sekce(nasobek) }
}
/** Svaz ze zadání mise. `kolo` = nejdřívější kolo příletu (0 = je tu od začátku). */
export function svazZeSestavy(z: SestavaSvazu, strana: Strana, obsazena: Set<string>, kolo = 0): Svaz {
  const znak = strana === 'hrac' ? 'h' : 's', mez = (v: number) => Math.max(-BOJISTE, Math.min(BOJISTE, v))
  let id = z.id ?? ''
  if (!id || obsazena.has(id)) { let i = 1; while (obsazena.has(znak + i)) i++; id = znak + i }
  obsazena.add(id)
  const s: Svaz = {
    id, strana, jmeno: z.jmeno, trida: z.trida, vlajkova: !!z.vlajkova, lode: new Array<number>(Math.max(1, Math.round(z.lodi))).fill(1),
    poloha: [mez(z.poloha[0]), z.hladina * VYSKA_HLADINY, mez(z.poloha[1])], hladina: z.hladina, celo: [0, 0, strana === 'hrac' ? -1 : 1],
    formace: z.formace ?? FORMACE_START[z.trida], moralka: z.moralka ?? MORALKA.start, stav: 'boj', prilet: Math.max(z.prilet ?? 0, kolo), urceny: !!(z.znamy || z.vlastni),
  }
  // kdo přilétá během bitvy, míří do středu bojiště, ať přiletí odkudkoli
  if (s.prilet > 0) { const l = Math.hypot(s.poloha[0], s.poloha[2]); if (l > 1) s.celo = [-s.poloha[0] / l, 0, -s.poloha[2] / l] }
  if (z.velitel) s.velitel = z.velitel
  if (z.kousek) s.kousek = z.kousek
  if (z.zkusenost !== undefined) s.zkusenost = z.zkusenost
  if (z.vylepseni?.length) s.vylepseni = z.vylepseni.slice()
  if (z.vyzbroj) s.vyzbroj = z.vyzbroj
  if (z.vlastni) s.vlastni = true
  if (z.zasoba !== undefined && z.zasoba < 1) {
    const omezene = vyzbrojSvazu(s).zbrane.filter((x) => x.zasoba !== undefined)
    if (omezene.length) s.zasoba = Object.fromEntries(omezene.map((x) => [x.zbran, Math.round(x.zasoba! * Math.max(0, z.zasoba!))]))
  }
  return s
}
/** Která velikost bitvy je počtem lodí nejblíž: podle ní se škáluje stanice, pevnost a posily z doků. */
function velikostPodle(lodi: number): Velikost {
  const kolik = (v: Velikost) => VELIKOSTI[v].sestava.reduce((a, t) => a + pocetLodi(t, v), 0) * 2
  return (Object.keys(VELIKOSTI) as Velikost[]).reduce((a, v) => (Math.abs(Math.log(kolik(v) / lodi)) < Math.abs(Math.log(kolik(a) / lodi)) ? v : a))
}

/** Pevnost roste plynule s tím, co hráč opravdu přivedl: oslabená flotila má proti sobě i slabší pevnost. */
const pevnostPodle = (hrac: SestavaSvazu[]) => {
  const n = hrac.reduce((a, s) => a + (s.trida === 'transporty' ? 0 : s.lodi / LODI_VE_SVAZU[s.trida]), 0)
  return Math.max(PEVNOST.nejmin, PEVNOST.naSvaz * Math.min(n, PEVNOST.zlom) + PEVNOST.dal * Math.max(0, n - PEVNOST.zlom))
}

/** Bitva podle zadání mise. Čistá funkce, zadání nemění. */
export function novaMise(z: ZadaniMise): StavBitvy {
  const b = zakladMise(z)
  // sestava ze zadání má přednost před polohami svazů
  for (const strana of ['hrac', 'souper'] as const) {
    const id = z.sestavy?.[strana]
    if (!id) continue
    const mista = new Map(rozestavPodle(b, strana, id).map((m) => [m.svaz, m]))
    for (const s of b.svazy) {
      const m = mista.get(s.id)
      if (!m || s.prilet > 1) continue
      s.poloha = [m.x, m.hladina * VYSKA_HLADINY, m.z]; s.hladina = m.hladina
      if (m.formace) s.formace = m.formace
      if (m.celo) s.celo = [...m.celo] as Vec3
    }
  }
  return b
}
function zakladMise(z: ZadaniMise): StavBitvy {
  const dana = new Set<string>()
  for (const s of [...z.hrac, ...z.souper]) if (s.id) { if (dana.has(s.id)) throw new Error(`mise ${z.id}: dvakrát id ${s.id}`); dana.add(s.id) }
  // svaz bez id nesmí dostat id, které má někdo jiný výslovně zadané
  const svaz = (strana: Strana) => (s: SestavaSvazu) => { if (s.id) dana.delete(s.id); return svazZeSestavy(s, strana, dana) }
  const svazy = [...z.hrac.map(svaz('hrac')), ...z.souper.map(svaz('souper'))]
  if (z.prulet) for (const s of svazy) {
    const v = PRULET.nejmin + (PRULET.unasi - PRULET.nejmin) * Math.max(0, Math.min(1, z.prulet.rychlost))
    s.unasi = [0, s.strana === 'hrac' ? -v : v]
  }
  const velikost = velikostPodle(svazy.reduce((a, s) => a + s.lode.length, 0))
  return {
    verze: 1, seed: z.seed, velikost, obtiznost: z.obtiznost, misto: z.misto, kolo: 1,
    maxKol: z.cile.reduce((a, c) => (c.cil.druh === 'prezit' ? Math.max(a, c.cil.kol) : a), z.prulet ? Math.min(PRULET.kol, z.maxKol) : z.maxKol), svazy,
    stanice: stanice(z.stanice.rezim, z.stanice.drzi, z.stanice.rezim === 'pevnost' ? pevnostPodle(z.hrac) : VELIKOSTI[velikost].nasobek),
    pole: (z.pole ?? []).map((p, i) => ({ id: `a${i + 1}`, poloha: [p.poloha[0], p.hladina * VYSKA_HLADINY, p.poloha[1]], polomer: p.polomer })),
    ...(z.sestavy ? { sestavy: { ...z.sestavy } } : {}), ...(z.nebe ? { nebe: structuredClone(z.nebe) } : {}),
    ...(z.miny?.length ? { miny: z.miny.map((m, i) => ({ id: `m${i + 1}`, strana: m.strana, poloha: [m.poloha[0], m.hladina * VYSKA_HLADINY, m.poloha[1]] as Vec3, polomer: m.polomer, sila: m.sila, odhalene: !!m.odhalene })) } : {}),
    veleni: { hrac: VELENI_ZA_KOLO, souper: VELENI_ZA_KOLO }, konec: null,
    mise: { id: z.id, nazev: z.nazev, zamer: z.zamer, hotove: [], zvraty: structuredClone(z.zvraty), cile: z.cile.map((c) => ({ ...structuredClone(c), stav: 'bezi', postup: 0 })), ...(z.prulet ? { prulet: { ...z.prulet } } : {}), ...(z.prekvapeny ? { prekvapeny: z.prekvapeny } : {}) },
  }
}
