/** Založení bitvy: rozestavení, jména, stanice, asteroidy. */
import { LODI_VE_SVAZU, MORALKA, TRIDY, VELENI_ZA_KOLO, VELIKOSTI, VYSKA_HLADINY } from './data'
import { nahoda, smichej, type Nahoda } from './nahoda'
import type { Formace, Hladina, NastaveniBitvy, Pole, Sekce, StavBitvy, Strana, Svaz, Trida, Vec3, Velikost } from './typy'

const JMENA: Record<Strana, Record<Trida | 'posily', string[]>> = {
  hrac: {
    bitevni: ['Hradba', 'Bašta', 'Opuka'], krizniky: ['Kovárna', 'Závora', 'Kladivo', 'Pluh'], fregaty: ['Ježci', 'Hlídači', 'Pastýři'],
    torpedovci: ['Krtci', 'Sršni', 'Rybáři'], stihaci: ['Jestřábi', 'Rorýsi', 'Vlaštovky'], transporty: ['Karavana', 'Archa'],
    posily: ['Záloha', 'Druhá směna', 'Dobrovolníci', 'Veteráni', 'Poslední hlídka', 'Učni'],
  },
  souper: {
    bitevni: ['Kolos', 'Monolit', 'Žernov'], krizniky: ['Kleště', 'Sekera', 'Svěrák', 'Kyvadlo'], fregaty: ['Trny', 'Šupiny', 'Ostny'],
    torpedovci: ['Zmije', 'Štíři', 'Úhoři'], stihaci: ['Kavky', 'Netopýři', 'Luňáci'], transporty: ['Náklad', 'Splátka'],
    posily: ['Odveta', 'Úrok', 'Penále', 'Dluh', 'Exekuce', 'Dražba'],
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

/** Místa v sestavě hráče: x, hladina, z. Soupeř je má otočená o 180°. */
const MISTA: Record<Trida, [number, Hladina, number][]> = {
  krizniky: [[-150, 0, 330], [150, 0, 330], [0, 1, 360], [0, -1, 360]],
  bitevni: [[0, 0, 470], [-200, 0, 490]],
  fregaty: [[0, 0, 330], [210, 0, 480], [-330, 0, 400]],
  torpedovci: [[190, -1, 420], [-190, -1, 420], [0, 1, 500]],
  transporty: [[0, 0, 560], [120, 0, 580]],
  stihaci: [[-400, 1, 330], [400, 0, 330], [400, 1, 420], [-400, -1, 420]],
}
/** O kolik blíž začínají flotily, aby se v 1. kole už bojovalo (naměřeno, viz docs/DUKAZ.md). */
const BLIZ: Record<Velikost, number> = { sarvatka: 135, bitva: 90, velkobitva: 55, armagedon: 95 }
const FORMACE_START: Record<Trida, Formace> = { krizniky: 'stena', bitevni: 'stena', fregaty: 'koule', torpedovci: 'rozptyl', stihaci: 'kuzel', transporty: 'rozptyl' }

function flotila(strana: Strana, sestava: Trida[], n: NastaveniBitvy, posun: (trida: Trida, poradi: number) => [number, number]): Svaz[] {
  const z = strana === 'hrac' ? 1 : -1
  const jmena = new Set<string>()
  const poradi: Partial<Record<Trida, number>> = {}
  const vlajka = ['bitevni', 'krizniky', 'fregaty', 'torpedovci', 'stihaci'].map((t) => sestava.indexOf(t as Trida)).find((i) => i >= 0)
  return sestava.map((trida, i) => {
    const p = poradi[trida] ?? 0
    poradi[trida] = p + 1
    const mista = MISTA[trida]
    // křižníková vlajková začíná ve druhé řadě, aby malá bitva neskončila hned
    const [mx, hladina, mz] = i === vlajka && trida === 'krizniky' ? [-60, 0 as Hladina, 440] : mista[p % mista.length]
    const [ox, oz] = posun(trida, p)
    const navic = Math.floor(p / mista.length) * 90
    const jmeno = volneJmeno(strana, trida, jmena)
    jmena.add(jmeno)
    return {
      id: `${strana === 'hrac' ? 'h' : 's'}${i + 1}`, strana, jmeno, trida, vlajkova: i === vlajka,
      lode: new Array<number>(pocetLodi(trida, n.velikost)).fill(1),
      poloha: [z * (mx + ox + navic), hladina * VYSKA_HLADINY, z * Math.min(700, mz - BLIZ[n.velikost] + oz + navic * 0.5)] as Vec3,
      hladina, celo: [0, 0, -z] as Vec3, formace: FORMACE_START[trida], moralka: MORALKA.start, stav: 'boj' as const, prilet: 0,
    }
  })
}
function asteroidy(r: Nahoda): Pole[] {
  const pary = r() < 0.5 ? 1 : 2
  const pole: Pole[] = []
  for (let i = 0; i < pary; i++) {
    const strana = i === 0 ? (r() < 0.5 ? -1 : 1) : -Math.sign(pole[0].poloha[0])
    const x = strana * (240 + r() * 230), z = 60 + r() * 200
    const h = (Math.floor(r() * 3) - 1) as Hladina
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
  const cislo = Math.max(...svoje.map((s) => Number(s.id.slice(1)) || 0), 0) + 1
  return {
    id: `${strana === 'hrac' ? 'h' : 's'}${cislo}`, strana, trida, vlajkova: false,
    jmeno: volneJmeno(strana, 'posily', new Set(svoje.map((s) => s.jmeno))),
    lode: new Array<number>(Math.max(3, Math.round(pocetLodi(trida, stav.velikost) * dil))).fill(1),
    poloha: [z * (kolikate % 2 ? -260 : 260), 0, z * 600], hladina: 0, celo: [0, 0, -z],
    formace: FORMACE_START[trida], moralka: MORALKA.start, stav: 'boj', prilet,
  }
}
export const trupFlotily = (svazy: Svaz[]) => svazy.reduce((a, s) => a + s.lode.length * TRIDY[s.trida].trup, 0)
