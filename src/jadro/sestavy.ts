/**
 * Připravené sestavy celé flotily: kdo kde letí vůči vlajkové lodi, v jaké hladině a formaci.
 * Osy sestavy: +x vpravo, −z dopředu, počátek = vlajková loď. Čisté funkce nad stavem, nic nemění.
 */
import { BOJISTE, LODI_VE_SVAZU, PASMO, TRIDY, VYSKA_HLADINY } from './data'
import { delka, dosahLetu, orizniKam, polomerSvazu } from './geometrie'
import type { Rozestaveni } from './rozestaveni'
import type { Formace, Hladina, Rozkaz, Smer, StavBitvy, Strana, Svaz, Trida, Vec3 } from './typy'

export type RoleSestavy = 'vlajka' | 'celo' | 'kridlo' | 'strop' | 'dno' | 'zaloha' | 'straz'
export const JMENA_ROLI: Record<RoleSestavy, string> = { vlajka: 'Vlajka', celo: 'Čelo', kridlo: 'Křídlo', strop: 'Strop', dno: 'Dno', zaloha: 'Záloha', straz: 'Stráž vlajky' }
export interface MistoSestavy {
  role: RoleSestavy; x: number; z: number; hladina: Hladina
  /** stupně od směru sestavy, + doprava */ otoceni: number
  /** jinak podle třídy */ formace?: Formace
  /** třídy, které sem patří, od nejvhodnější */ pro: Trida[]
}
/** Malá výhoda sestavy. Chybějící násobek = 1. */
export interface BonusSestavy {
  /** rány svazu podle toho, kterou stranu cíle trefí */ rana?: Partial<Record<Smer, number>>
  /** rány, které svaz dostane z daného směru */ dostava?: Partial<Record<Smer, number>>
  /** sestřelování torpéd */ odboj?: number
  /** ztráta morálky */ moralka?: number
}
export interface DataSestavy {
  id: string; jmeno: string
  /** jednou větou, k čemu je */ kCemu: string
  /** co dává, dokud drží pohromadě */ vyhoda: string
  /** jednou větou, co ji poráží */ slabina: string
  /** změřeno v dávkách bitev: které sestavy obvykle porazí a které porazí ji */ porazi: string[]; prohrava: string[]
  /** první místo má vždy vlajková loď, další se plní od začátku */ mista: MistoSestavy[]
  bonus?: BonusSestavy
  /** uložil si ji hráč; výhodu nemá */ vlastni?: true
}

const S: Trida = 'stihaci', F: Trida = 'fregaty', T: Trida = 'torpedovci', K: Trida = 'krizniky', B: Trida = 'bitevni', D: Trida = 'transporty'
const LINIE: Trida[] = [K, B, F], VSE: Trida[] = [B, K, F, T, S, D]
const m = (role: RoleSestavy, x: number, z: number, hladina: Hladina, pro: Trida[], formace?: Formace, otoceni = 0): MistoSestavy => ({ role, x, z, hladina, pro, otoceni, ...(formace ? { formace } : {}) })
/** Dvojice vpravo a vlevo natočená dovnitř; `h` je hladina pravého, `hl` levého. */
const par = (role: RoleSestavy, x: number, z: number, h: Hladina, pro: Trida[], formace?: Formace, dovnitr = 0, hl: Hladina = h) => [m(role, x, z, h, pro, formace, -dovnitr), m(role, -x, z, hl, pro, formace, dovnitr)]
const vlajka = (hladina: Hladina, formace?: Formace) => m('vlajka', 0, 0, hladina, VSE, formace)

export const SESTAVY: Record<string, DataSestavy> = {
  stit: {
    id: 'stit', jmeno: 'Štít', kCemu: 'Těsná hradba kolem vlajkové lodi, které torpéda ublíží nejmíň.',
    vyhoda: 'Sestřelí o 15 % víc torpéd a zepředu dostane o 5 % míň.', slabina: 'Je celá v jedné hladině: Kleště ji berou shora i zdola, Kladivo a Karavana ji přetlačí.',
    porazi: ['klin', 'schodiste'], prohrava: ['karavana', 'kleste', 'kladivo'],
    bonus: { odboj: 1.15, dostava: { celo: 0.95 } },
    mista: [vlajka(0, 'stena'), m('celo', 0, -125, 0, [F, S, K], 'koule'), ...par('straz', 150, -25, 0, LINIE, 'stena'), ...par('celo', 125, -150, 0, [S, F], 'rozptyl'), ...par('zaloha', 130, 80, 0, [T, D, S], 'rozptyl'),
      m('zaloha', 0, 80, 0, [D, F, T], 'koule'), ...par('kridlo', 300, -25, 0, LINIE, 'stena'), ...par('zaloha', 260, 80, 0, [D, T, S], 'rozptyl'), ...par('kridlo', 260, -150, 0, [F, S], 'koule')],
  },
  pulmesic: {
    id: 'pulmesic', jmeno: 'Půlměsíc', kCemu: 'Široký oblouk, který pomalejšího obejme z obou stran.',
    vyhoda: 'Do boku a do zad pálí o 15 % silněji.', slabina: 'Prostředek je tenký a rychlý klín jím projede.',
    porazi: ['zadnivoj'], prohrava: ['klin'],
    bonus: { rana: { bok: 1.15, zad: 1.15 } },
    mista: [vlajka(0, 'stena'), ...par('kridlo', 180, -30, 0, LINIE, 'stena', 15), ...par('kridlo', 430, -145, 0, [S, F, K], 'kuzel', 45), m('celo', 0, -115, 0, [F, S, K], 'rozptyl'), ...par('zaloha', 100, 85, 0, [T, D], 'rozptyl'),
      ...par('kridlo', 310, -85, 0, [K, F, T, S], 'stena', 30), ...par('kridlo', 560, -145, 0, [S, T, F], 'kuzel', 55), ...par('zaloha', 240, 85, 0, [D, T, F], 'rozptyl')],
  },
  schodiste: {
    id: 'schodiste', jmeno: 'Schodiště', kCemu: 'Tři hladiny za sebou. Kdo míří na jednu, dostává shora i zdola od ostatních.',
    vyhoda: 'Morálka klesá o desetinu pomaleji.', slabina: 'Síla je rozdělená na tři patra a těsná hradba ji rozebere jedno po druhém.',
    porazi: ['karavana', 'klin', 'kleste'], prohrava: ['stit'],
    bonus: { moralka: 0.9 },
    mista: [vlajka(1, 'stena'), m('celo', 90, -80, 0, LINIE, 'stena'), m('dno', -90, -150, -1, LINIE, 'stena'), m('straz', 0, -120, 1, [F, S], 'koule'), m('strop', 150, 20, 1, [T, S], 'rozptyl'), m('dno', 90, -150, -1, [S, F, K], 'kuzel'),
      m('celo', -90, -80, 0, [S, T, F], 'kuzel'), m('strop', -150, 20, 1, [T, S, F], 'rozptyl'), m('celo', 240, -80, 0, [K, F, B], 'stena'), m('dno', -240, -140, -1, [K, F, B], 'stena'), m('celo', -230, -80, 0, [F, S, K], 'koule'), m('dno', 230, -140, -1, [F, S, K], 'rozptyl'),
      ...par('zaloha', 100, 70, 0, [D, T, F], 'rozptyl'), m('zaloha', 0, 60, -1, [D, T], 'rozptyl')],
  },
  kladivo: {
    id: 'kladivo', jmeno: 'Kladivo', kCemu: 'Všechno těžké na jednom místě. Prorazí střed dřív, než se křídla stihnou sevřít.',
    vyhoda: 'Do čela pálí o 15 % silněji a morálka klesá o desetinu pomaleji.', slabina: 'Nemá křídla ani rychlost: kdo couvá a střílí shora, drží si ji od těla.',
    porazi: ['karavana', 'stit'], prohrava: ['zadnivoj'],
    bonus: { rana: { celo: 1.15 }, moralka: 0.9 },
    mista: [vlajka(0, 'stena'), ...par('celo', 80, -130, 0, LINIE, 'stena'), m('straz', 145, -5, 0, [F, S], 'koule'), m('zaloha', 0, 95, 0, [T, D, F], 'rozptyl'), m('celo', 0, -110, 1, [S, F, K], 'kuzel'), m('celo', 0, -110, -1, [S, T, K], 'kuzel'),
      m('straz', -145, -5, 0, [F, K, S], 'koule'), ...par('zaloha', 125, 95, 0, [T, D, F], 'rozptyl'), ...par('celo', 220, -110, 0, [K, S, B], 'stena'), ...par('zaloha', 255, 60, 0, [D, T, S], 'rozptyl')],
  },
  kleste: {
    id: 'kleste', jmeno: 'Kleště', kCemu: 'Dvě silná křídla, jedno nahoře, druhé dole. Střed je prázdný a vlajková se drží dole vzadu.',
    vyhoda: 'Shora a zdola pálí o 15 % silněji.', slabina: 'Křídla jsou daleko od sebe. Kdo je taky ve více hladinách, potká je po jednom.',
    porazi: ['stit', 'zadnivoj'], prohrava: ['schodiste'],
    bonus: { rana: { shora: 1.15, zdola: 1.15 } },
    mista: [vlajka(-1, 'stena'), ...par('kridlo', 215, -150, 1, LINIE, 'stena', 15, -1), m('straz', 0, -120, -1, [F, S], 'koule'), ...par('kridlo', 370, -170, 1, [S, F], 'kuzel', 30, -1), ...par('kridlo', 215, 0, 1, [T, S, F], 'rozptyl', 15, -1),
      ...par('kridlo', 380, -30, 1, [K, B, T], 'rozptyl', 25, -1), ...par('zaloha', 115, 60, -1, [D, F, T], 'rozptyl'), ...par('kridlo', 260, -120, 0, [F, S, K], 'rozptyl', 20)],
  },
  klin: {
    id: 'klin', jmeno: 'Rozeklaný klín', kCemu: 'Dva hroty v rychlých kuželech. Proletí kolem nepřítele, než se otočí.',
    vyhoda: 'Z boku a zezadu dostane o 15 % míň, shora a zdola o desetinu.', slabina: 'Na pevné hradbě se rozbije a tři hladiny ho chytí ze všech stran.',
    porazi: ['pulmesic'], prohrava: ['schodiste', 'stit'],
    bonus: { dostava: { bok: 0.85, zad: 0.85, shora: 0.9, zdola: 0.9 } },
    mista: [vlajka(0, 'stena'), ...par('celo', 150, -140, 0, [K, S, F], 'kuzel'), ...par('celo', 150, -130, 1, [S, F, K], 'kuzel', 0, -1), m('straz', 0, -115, 0, [F, S], 'koule'), ...par('kridlo', 160, 10, 0, [T, F, K], 'kuzel'),
      ...par('kridlo', 290, -60, 0, [K, S, F], 'kuzel'), ...par('zaloha', 70, 90, 0, [D, T, F], 'rozptyl'), ...par('kridlo', 300, 60, 0, [B, K, T, S], 'kuzel')],
  },
  karavana: {
    id: 'karavana', jmeno: 'Karavana', kCemu: 'Křehké lodě uvnitř, ozbrojené kolem nich ze všech stran i shora a zdola.',
    vyhoda: 'Morálka klesá o 15 % pomaleji a ze všech stran dostane o desetinu míň.', slabina: 'Kryje všechny strany naráz: soustředěný úder nebo palba ze tří hladin ji proráží.',
    porazi: ['stit'], prohrava: ['schodiste', 'kladivo'],
    bonus: { moralka: 0.85, dostava: { celo: 0.9, bok: 0.9, zad: 0.9, shora: 0.9, zdola: 0.9 } },
    mista: [vlajka(0, 'stena'), ...par('straz', 160, -10, 0, LINIE, 'stena'), m('celo', 0, -115, 0, [F, S], 'koule'), m('zaloha', 0, 115, 0, [D, T], 'rozptyl'), m('strop', 0, 40, 1, [S, F, K], 'rozptyl'), m('dno', 0, 40, -1, [S, F, K], 'rozptyl'),
      ...par('zaloha', 110, 115, 0, [D, T], 'rozptyl'), ...par('celo', 140, -105, 0, [K, B, F], 'stena'), ...par('zaloha', 225, 115, 0, [D, T, F], 'rozptyl'), ...par('strop', 160, 40, 1, [F, S, T], 'koule', 0, -1)],
  },
  zadnivoj: {
    id: 'zadnivoj', jmeno: 'Zadní voj', kCemu: 'Mělká řada nahoře s nejdelším dostřelem. Couvá a střílí, honiče si drží od těla.',
    vyhoda: 'Morálka klesá o 15 % pomaleji.', slabina: 'Je mělká a celá nahoře: obejmou ji křídla z boku i zdola.',
    porazi: ['kladivo'], prohrava: ['kleste', 'pulmesic'],
    bonus: { moralka: 0.85 },
    mista: [vlajka(1, 'stena'), ...par('kridlo', 170, 10, 1, LINIE, 'stena'), m('dno', 0, -125, 0, [F, S], 'koule'), ...par('kridlo', 300, 40, 1, [T, F], 'rozptyl'), ...par('dno', 150, -40, 0, [S, F], 'rozptyl'),
      ...par('kridlo', 330, -80, 1, [K, S, B], 'stena'), m('dno', 0, 40, 0, [D, F, S], 'rozptyl'), ...par('dno', 150, 90, 0, [D, T], 'rozptyl'), ...par('straz', 150, -130, 1, [F, S, K], 'koule')],
  },
}
export const PORADI_SESTAV = Object.keys(SESTAVY)
/** Id hotové sestavy, nebo celá vlastní sestava hráče (jádro si vlastní nepamatuje). */
export type Sestava = string | DataSestavy
export const najdiSestavu = (s: Sestava | null | undefined, vlastni: DataSestavy[] = []): DataSestavy | null => (typeof s === 'string' ? SESTAVY[s] ?? vlastni.find((v) => v.id === s) ?? null : s ?? null)
function povinna(s: Sestava): DataSestavy {
  const d = najdiSestavu(s)
  if (!d) throw new Error(`neznámá sestava ${String(s)}`)
  return d
}

/** Od kdy sestava drží a dává výhodu; do `presne` od svého místa je svaz na místě, od `mimo` už vůbec. */
export const DRZENI = { od: 0.66, presne: 100, mimo: 200 }
const HLOUBKA = PASMO.do - PASMO.od, SIRKA = 2 * PASMO.x
const FORMACE_TRIDY: Record<Trida, Formace> = { krizniky: 'stena', bitevni: 'stena', fregaty: 'koule', torpedovci: 'rozptyl', stihaci: 'kuzel', transporty: 'rozptyl' }

export interface ClenSestavy { id: string; trida: Trida; vlajkova?: boolean; /** původní počet lodí */ lodi: number }
export interface Umisteni { id: string; role: RoleSestavy; x: number; z: number; hladina: Hladina; formace: Formace; otoceni: number; trida: Trida; polomer: number }

/** Koho sestava obklopuje: vlajkový svaz, bez něj nejsilnější svaz linie. */
function stredni(c: ClenSestavy[]): number {
  const v = c.findIndex((s) => s.vlajkova)
  if (v >= 0) return v
  const sila = (s: ClenSestavy) => ({ bitevni: 5, krizniky: 4, fregaty: 3, torpedovci: 2, stihaci: 1, transporty: 0 })[s.trida] * 1000 + s.lodi
  return c.reduce((n, s, i) => (sila(s) > sila(c[n]) ? i : n), 0)
}
/** Rozdělí svazy na místa a sestavu roztáhne tak, aby se nikdo nepřekrýval a celá se vešla do pásma. */
export function obsad(clenove: ClenSestavy[], sestava: Sestava): Umisteni[] {
  if (!clenove.length) return []
  const mista = povinna(sestava).mista.slice(), v = stredni(clenove), n = clenove.length
  // víc svazů než míst: další řady vzadu
  for (let i = 0; mista.length < n + 2; i++) mista.push(m('zaloha', (i % 2 ? -1 : 1) * (70 + 140 * Math.floor(i / 2)), 110, mista[0].hladina === 0 ? 1 : 0, VSE))
  const cena = (i: number, j: number) => { const p = mista[j].pro.indexOf(clenove[i].trida); return (p < 0 ? 40 : p * 3) + j }
  const kam = new Array<number>(n).fill(-1), kdo = new Array<number>(mista.length).fill(-1)
  kam[v] = 0; kdo[0] = v
  const zbyva = clenove.map((_, i) => i).filter((i) => i !== v)
  for (const i of zbyva) { let b = -1; for (let j = 1; j < mista.length; j++) if (kdo[j] < 0 && (b < 0 || cena(i, j) < cena(i, b))) b = j; kam[i] = b; kdo[b] = i }
  for (let kolo = 0, zmena = true; zmena && kolo < 20; kolo++) {
    zmena = false
    for (const i of zbyva) for (let j = 1; j < mista.length; j++) {
      const a = kam[i], q = kdo[j]
      if (j === a) continue
      const d = cena(i, j) - cena(i, a) + (q >= 0 ? cena(q, a) - cena(q, j) : 0)
      if (d < 0) { kam[i] = j; kdo[j] = i; kdo[a] = q; if (q >= 0) kam[q] = a; zmena = true }
    }
  }
  const u = clenove.map((c, i): Umisteni => {
    const x = mista[kam[i]]
    return { id: c.id, role: x.role, x: x.x, z: x.z, hladina: x.hladina, otoceni: x.otoceni, formace: x.formace ?? FORMACE_TRIDY[c.trida], trida: c.trida, polomer: polomerSvazu(c.trida, c.lodi) }
  })
  let k = 1
  for (let a = 0; a < n; a++) for (let b = a + 1; b < n; b++) if (u[a].hladina === u[b].hladina) k = Math.max(k, ((u[a].polomer + u[b].polomer) * 0.88) / (delka(u[a].x - u[b].x, u[a].z - u[b].z) || 1))
  const meze = (o: 'x' | 'z') => u.reduce((r, s) => [Math.min(r[0], s[o]), Math.max(r[1], s[o])], [0, 0])
  k = Math.min(k, 1.7)
  const [z0, z1] = meze('z'), [x0, x1] = meze('x'), kz = Math.min(k, HLOUBKA / Math.max(1, z1 - z0)), kx = Math.min(k, SIRKA / Math.max(1, x1 - x0))
  for (const s of u) { s.x *= kx; s.z *= kz }
  // co se ani tak nevešlo, uhne do stran; vlajková zůstává v počátku
  const dolni = Math.max(z1 * kz, 0) - HLOUBKA, horni = dolni + HLOUBKA
  for (let i = 0; i < 120; i++) {
    let klid = true
    for (let a = 0; a < n; a++) for (let b = a + 1; b < n; b++) {
      const p = u[a], q = u[b], min = (p.polomer + q.polomer) * 0.87
      if (p.hladina !== q.hladina) continue
      let dx = q.x - p.x, dz = q.z - p.z
      if (delka(dx, dz) >= min) continue
      if (Math.abs(dx) < 1) dx = q.x + p.x >= 0 ? 1 : -1
      // v hloubce už není kam: rozejdou se do stran
      if (i > 30) { dx = Math.sign(dx) * Math.max(Math.abs(dx), 20); dz *= 0.4 }
      const l = delka(dx, dz), t = (min - l) / l + 0.02, wa = a === v ? 0 : b === v ? 1 : 0.5
      p.x -= dx * t * wa; q.x += dx * t * (1 - wa)
      p.z = Math.max(dolni, Math.min(horni, p.z - dz * t * wa)); q.z = Math.max(dolni, Math.min(horni, q.z + dz * t * (1 - wa)))
      if (a === v) p.z = 0
      if (b === v) q.z = 0
      klid = false
    }
    if (klid) break
  }
  return u
}

type Smer2 = [number, number]
const vpred = (strana: Strana): Smer2 => [0, strana === 'hrac' ? -1 : 1]
/** Z os sestavy do světa: smer = kam sestava letí. */
const naMisto = (s: Smer2, x: number, z: number): Smer2 => [-s[1] * x - s[0] * z, s[0] * x - s[1] * z]
function celoMista(s: Smer2, otoceni: number): Vec3 {
  const a = (otoceni * Math.PI) / 180, p = naMisto(s, Math.sin(a), -Math.cos(a))
  return [p[0], 0, p[1]]
}
const clen = (s: Svaz): ClenSestavy => ({ id: s.id, trida: s.trida, vlajkova: s.vlajkova, lodi: s.lode.length })
const slouzi = (s: Svaz, stav: StavBitvy, strana: Strana) => s.strana === strana && s.stav === 'boj' && s.prilet <= stav.kolo
function teziste(svazy: Svaz[]): Smer2 | null {
  if (!svazy.length) return null
  return [svazy.reduce((a, s) => a + s.poloha[0], 0) / svazy.length, svazy.reduce((a, s) => a + s.poloha[2], 0) / svazy.length]
}
/** Kam se flotila dívá: k nepříteli (polohy kontaktů jsou vidět vždycky), bez něj kupředu. */
function kNepriteli(stav: StavBitvy, strana: Strana, x: number, z: number): Smer2 {
  const t = teziste(stav.svazy.filter((s) => slouzi(s, stav, strana === 'hrac' ? 'souper' : 'hrac')))
  if (!t) return vpred(strana)
  const dx = t[0] - x, dz = t[1] - z, l = delka(dx, dz)
  return l < 60 ? vpred(strana) : [dx / l, dz / l]
}
/** Směr podle toho, kam je natočený střed flotily. */
function podleCela(s: Svaz, strana: Strana): Smer2 {
  const l = delka(s.celo[0], s.celo[2])
  return l < 0.1 ? vpred(strana) : [s.celo[0] / l, s.celo[2] / l]
}

/**
 * Rozestavení celé flotily; o soupeři nic neví. Ve volné bitvě uprostřed vlastního pásma, v misi tam, kde flotila podle zadání stojí,
 * a tím směrem, kam se dívá její vlajková loď. `kde` to přebije: místo vlajkové lodi a směr sestavy [x, z].
 */
export function rozestavPodle(stav: StavBitvy, strana: Strana, sestava: Sestava, kde?: { x: number; z: number; smer?: [number, number] }): Rozestaveni[] {
  const moji = stav.svazy.filter((s) => slouzi(s, stav, strana)), u = obsad(moji.map(clen), sestava)
  if (!u.length) return []
  let smer = vpred(strana), x: number, z: number
  if (kde || stav.mise) {
    const t = kde ? [kde.x, kde.z] : teziste(moji)!
    x = t[0]; z = t[1]
    smer = kde?.smer ?? podleCela(moji[stredni(moji.map(clen))], strana)
    if (!kde) { const p = naMisto(smer, u.reduce((a, s) => a + s.x, 0) / u.length, u.reduce((a, s) => a + s.z, 0) / u.length); x -= p[0]; z -= p[1] }
    ;[x, z] = doBojiste(u, smer, x, z)
  } else {
    const zs = u.map((s) => s.z), xs = u.map((s) => s.x), znak = strana === 'hrac' ? 1 : -1
    z = znak * ((PASMO.od + PASMO.do) / 2 - (Math.min(...zs) + Math.max(...zs)) / 2)
    x = znak * Math.min(PASMO.x - Math.max(...xs), Math.max(-PASMO.x - Math.min(...xs), 0))
  }
  return u.map((s) => { const p = naMisto(smer, s.x, s.z); return { svaz: s.id, x: Math.round(x + p[0]), z: Math.round(z + p[1]), hladina: s.hladina, formace: s.formace, celo: celoMista(smer, s.otoceni) } })
}
/** Posune střed tak, aby se celá sestava vešla na bojiště. */
function doBojiste(u: Umisteni[], smer: Smer2, x: number, z: number): Smer2 {
  const body = u.map((s) => naMisto(smer, s.x, s.z)), mez = BOJISTE - 20
  const vejdi = (v: number, k: 0 | 1) => { const a = Math.min(...body.map((b) => b[k])), b = Math.max(...body.map((c) => c[k])); return Math.min(mez - b, Math.max(-mez - a, v)) }
  return [vejdi(x, 0), vejdi(z, 1)]
}

export interface CilSestavy { x: number; z: number; /** hladina vlajkové lodi, celá sestava se posune s ní; jinak jak má být */ hladina?: Hladina; /** směr sestavy [x, z]; jinak k nepříteli */ smer?: [number, number] }
/**
 * Rozkazy, kterými flotila drží sestavu a letí s vlajkovou lodí na `kam`. Letí tempem nejpomalejšího; dokud někdo nestojí na svém místě,
 * čeká se na něj (přeřazení). kam = null: srovnat se kolem vlajkové lodi tam, kde je.
 */
export function rozkazySestavy(stav: StavBitvy, strana: Strana, sestava: Sestava, kam: CilSestavy | null): Rozkaz[] {
  const moji = stav.svazy.filter((s) => slouzi(s, stav, strana))
  if (!moji.length) return []
  const u = obsad(moji.map(clen), sestava), v = stredni(moji.map(clen)), stred = moji[v]
  const unos = (s: Svaz) => s.unasi ?? [0, 0], x0 = stred.poloha[0] + unos(stred)[0], z0 = stred.poloha[2] + unos(stred)[1]
  const posun = kam?.hladina === undefined ? 0 : kam.hladina - u[v].hladina
  const smer = kam?.smer ?? kNepriteli(stav, strana, x0, z0), [cx, cz] = doBojiste(u, smer, kam?.x ?? x0, kam?.z ?? z0)
  const mista = u.map((s) => ({ p: naMisto(smer, s.x, s.z), h: Math.max(-1, Math.min(1, s.hladina + posun)) as Hladina, formace: s.formace }))
  /** jak daleko má svaz i na místo j, když střed sestavy bude v (ax, az) */
  const chybi = (i: number, j: number, ax: number, az: number) => delka(ax + mista[j].p[0] - moji[i].poloha[0] - unos(moji[i])[0], az + mista[j].p[1] - moji[i].poloha[2] - unos(moji[i])[1])
  const cena = (i: number, j: number) => (chybi(i, j, x0, z0) + Math.abs(mista[j].h * VYSKA_HLADINY - moji[i].poloha[1])) ** 2
  // stejné třídy si místa vymění, ať se dráhy nekříží
  const kde = moji.map((_, i) => i)
  for (let kolo = 0, zmena = true; zmena && kolo < 12; kolo++) {
    zmena = false
    for (let a = 0; a < moji.length; a++) for (let b = a + 1; b < moji.length; b++) {
      if (a === v || b === v || moji[a].trida !== moji[b].trida) continue
      if (cena(a, kde[b]) + cena(b, kde[a]) < cena(a, kde[a]) + cena(b, kde[b]) - 1) { [kde[a], kde[b]] = [kde[b], kde[a]]; zmena = true }
    }
  }
  const dosah = moji.map((s, i) => dosahLetu(s, mista[kde[i]].formace, null, mista[kde[i]].h) * 0.995)
  let nej = 0, nv = Infinity
  for (let k = 0; k <= 60; k++) {
    const ax = x0 + (cx - x0) * k / 60, az = z0 + (cz - z0) * k / 60
    const c = moji.reduce((a, _, i) => a + Math.max(0, chybi(i, kde[i], ax, az) - dosah[i]), 0)
    if (c <= nv + 0.5) { nv = Math.min(nv, c); nej = k / 60 }
  }
  const ax = x0 + (cx - x0) * nej, az = z0 + (cz - z0) * nej
  return moji.map((s, i): Rozkaz => {
    const q = mista[kde[i]], stoji = q.h === s.hladina && !s.unasi && chybi(i, kde[i], ax, az) < 6
    return { svaz: s.id, kam: stoji ? null : orizniKam(s, { x: ax + q.p[0], z: az + q.p[1], hladina: q.h }, q.formace, null), formace: q.formace, postoj: 'drzet', cil: null, kryje: null, zasah: null }
  })
}

interface Drzeni { podil: number; /** svazy, které jsou na svém místě */ na: string[] }
/** Jak dobře živé svazy sedí na místech obsazených danou sadou členů (padlí se počítají jako prázdná místa). */
function sedi(stav: StavBitvy, strana: Strana, d: DataSestavy, clenove: Svaz[], zivi: Svaz[]): Drzeni {
  const c = clenove.map(clen), v = stredni(c), stred = clenove[v]
  if (!zivi.includes(stred) || c.length < 2) return { podil: 0, na: [] }
  const u = obsad(c, d), posun = stred.hladina - u[v].hladina, zaklad = kNepriteli(stav, strana, stred.poloha[0], stred.poloha[2])
  let nej: Drzeni = { podil: 0, na: [] }
  for (let k = 0; k < 24; k++) {
    // směr k nepříteli, pak o 15° na jednu a druhou stranu dokola; první nejlepší platí
    const a = Math.ceil(k / 2) * (k % 2 ? 1 : -1) * Math.PI / 12, s: Smer2 = [zaklad[0] * Math.cos(a) - zaklad[1] * Math.sin(a), zaklad[1] * Math.cos(a) + zaklad[0] * Math.sin(a)]
    const volna = u.map((q, i) => ({ q, i, p: naMisto(s, q.x, q.z) })).filter((x) => x.i !== v), na: string[] = [stred.id]
    let soucet = 0
    for (const z of zivi) {
      if (z === stred) continue
      let b = -1, bd = DRZENI.mimo
      for (let j = 0; j < volna.length; j++) {
        const w = volna[j]
        if (w.q.trida !== z.trida || Math.max(-1, Math.min(1, w.q.hladina + posun)) !== z.hladina) continue
        const e = delka(stred.poloha[0] + w.p[0] - z.poloha[0], stred.poloha[2] + w.p[1] - z.poloha[2])
        if (e < bd) { bd = e; b = j }
      }
      if (b < 0) continue
      volna.splice(b, 1)
      const w = Math.min(1, (DRZENI.mimo - bd) / (DRZENI.mimo - DRZENI.presne))
      soucet += w
      if (w >= 0.5) na.push(z.id)
    }
    if (soucet / (c.length - 1) > nej.podil + 1e-6) nej = { podil: soucet / (c.length - 1), na }
    if (nej.podil > 0.999) break
  }
  return nej
}
function drzeni(stav: StavBitvy, strana: Strana, d: DataSestavy): Drzeni {
  const zivi = stav.svazy.filter((s) => slouzi(s, stav, strana))
  if (zivi.length < 2) return { podil: 0, na: [] }
  // buď drží původní tvar s mezerami po padlých, nebo se flotila po ztrátách srovnala znovu
  const puvodni = stav.svazy.filter((s) => s.strana === strana && s.prilet === 0 && !s.odletel)
  const a = sedi(stav, strana, d, zivi, zivi)
  if (a.podil > 0.999 || (puvodni.length === zivi.length && puvodni.every((s) => zivi.includes(s)))) return a
  const b = sedi(stav, strana, d, puvodni, zivi)
  return b.podil > a.podil ? b : a
}
/** Jak sestava drží: 1 = všichni na svých místech, 0 = rozpadla se. Bez `sestava` se vezme ta, ve které flotila letí. */
export function drziSestavu(stav: StavBitvy, strana: Strana, sestava: Sestava | null | undefined = stav.sestavy?.[strana]): number {
  const d = najdiSestavu(sestava)
  return d ? Math.round(drzeni(stav, strana, d).podil * 1000) / 1000 : 0
}
/** Komu teď sestava pomáhá: svazy na svých místech, dokud drží aspoň dvě třetiny. Volá se jednou na začátku kola. */
export function bonusySestav(stav: StavBitvy): Map<string, BonusSestavy> {
  const ven = new Map<string, BonusSestavy>()
  for (const strana of ['hrac', 'souper'] as Strana[]) {
    const d = najdiSestavu(stav.sestavy?.[strana])
    if (!d?.bonus) continue
    const x = drzeni(stav, strana, d)
    if (x.podil >= DRZENI.od) for (const id of x.na) ven.set(id, d.bonus)
  }
  return ven
}

/** Uloží dnešní rozestavení flotily jako vlastní sestavu. Jsou to čistá data do JSON; pamatuje si je volající. */
export function ulozVlastni(stav: StavBitvy, strana: Strana, jmeno: string, id = 'vlastni-1'): DataSestavy {
  const moji = stav.svazy.filter((s) => slouzi(s, stav, strana)), stred = moji[moji.length ? stredni(moji.map(clen)) : 0]
  const s = stav.mise && stred ? podleCela(stred, strana) : vpred(strana)
  const doOs = (dx: number, dz: number): Smer2 => [-s[1] * dx + s[0] * dz, -s[0] * dx - s[1] * dz]
  return {
    id, jmeno: jmeno.trim().slice(0, 24) || 'Vlastní sestava', kCemu: 'Tvoje rozestavení.', vyhoda: 'Bez zvláštní výhody.', slabina: 'Záleží na tom, jak sis ji postavil.', porazi: [], prohrava: [], vlastni: true,
    mista: (stred ? [stred, ...moji.filter((q) => q !== stred)] : []).map((q, i): MistoSestavy => {
      const [x, z] = doOs(q.poloha[0] - stred.poloha[0], q.poloha[2] - stred.poloha[2]).map(Math.round), c = doOs(q.celo[0], q.celo[2])
      const role: RoleSestavy = i === 0 ? 'vlajka' : q.hladina > stred.hladina ? 'strop' : q.hladina < stred.hladina ? 'dno' : Math.abs(x) > 220 ? 'kridlo' : z < -60 ? 'celo' : z > 60 ? 'zaloha' : 'straz'
      return { role, x: x || 0, z: z || 0, hladina: q.hladina, otoceni: Math.round((Math.atan2(c[0], -c[1]) * 180) / Math.PI) || 0, formace: q.formace, pro: i === 0 ? VSE.slice() : [q.trida] }
    }),
  }
}
/** Ověří vlastní sestavu načtenou z úložiště; poškozená = null. */
export function overVlastni(d: unknown): DataSestavy | null {
  const x = d as DataSestavy, cislo = (n: unknown) => typeof n === 'number' && Number.isFinite(n) && Math.abs(n) < 5000
  if (!x || typeof x !== 'object' || typeof x.id !== 'string' || x.id in SESTAVY || typeof x.jmeno !== 'string' || !Array.isArray(x.mista) || !x.mista.length || x.mista.length > 40) return null
  const formace = ['stena', 'kuzel', 'koule', 'rozptyl']
  if (!x.mista.every((q) => q && cislo(q.x) && cislo(q.z) && cislo(q.otoceni) && [-1, 0, 1].includes(q.hladina) && q.role in JMENA_ROLI && (q.formace === undefined || formace.includes(q.formace)) && Array.isArray(q.pro) && q.pro.every((t) => t in TRIDY))) return null
  const text = (t: unknown, jinak: string) => (typeof t === 'string' ? t.slice(0, 200) : jinak)
  return { id: x.id, jmeno: x.jmeno.slice(0, 24), kCemu: text(x.kCemu, 'Tvoje rozestavení.'), vyhoda: text(x.vyhoda, 'Bez zvláštní výhody.'), slabina: text(x.slabina, ''), porazi: [], prohrava: [], vlastni: true, mista: x.mista }
}

/** Bod malého obrázku, souřadnice 0..1. */
export interface BodSchematu {
  svaz: string; trida: Trida; role: RoleSestavy; vlajkova: boolean; formace: Formace; hladina: Hladina
  /** shora: x vpravo, y dolů, nahoře je nepřítel */ shora: [number, number]
  /** z boku: x 0 = vpředu, y 0,17 / 0,5 / 0,83 = Nahoře / Střed / Dole */ bok: [number, number]
  /** natočení na obrázku shora ve stupních, 0 = nahoru, + po směru hodin */ natoceni: number
  /** poloměr svazu ve stejném měřítku jako shora */ polomer: number
}
/** Body pro obrázek sestavy. `svazy` = svazy hráče, nebo jen seznam tříd (vlajková je pak nejtěžší). */
export function schema(sestava: Sestava, svazy: readonly (Trida | (Pick<Svaz, 'trida'> & Partial<Pick<Svaz, 'id' | 'vlajkova' | 'lode'>>))[]): BodSchematu[] {
  const c = svazy.map((s, i): ClenSestavy => (typeof s === 'string' ? { id: String(i), trida: s, lodi: LODI_VE_SVAZU[s] } : { id: s.id ?? String(i), trida: s.trida, vlajkova: s.vlajkova, lodi: s.lode?.length ?? LODI_VE_SVAZU[s.trida] }))
  if (!c.length) return []
  const u = obsad(c, sestava), v = stredni(c), okraj = (o: 'x' | 'z') => [Math.min(...u.map((s) => s[o] - s.polomer)), Math.max(...u.map((s) => s[o] + s.polomer))]
  const [x0, x1] = okraj('x'), [z0, z1] = okraj('z'), sx = (x0 + x1) / 2, sz = (z0 + z1) / 2, k = 1 / Math.max(x1 - x0, z1 - z0, 360), kb = 1 / Math.max(z1 - z0, 240)
  return u.map((s, i) => ({ svaz: s.id, trida: s.trida, role: s.role, vlajkova: i === v, formace: s.formace, hladina: s.hladina, shora: [0.5 + (s.x - sx) * k, 0.5 + (s.z - sz) * k], bok: [0.5 + (s.z - sz) * kb, 0.5 - s.hladina * 0.33], natoceni: s.otoceni, polomer: s.polomer * k }))
}
