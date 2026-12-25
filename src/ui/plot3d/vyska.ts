/**
 * 3D mapa bitvy — výška v rozkazech a popiscích. ČISTÝ modul.
 * Rovinná bitva musí posílat přesně stejné rozkazy jako dřív: nulová výška se
 * do rozkazu nikdy nezapisuje (vec3).
 */
import { SHIP_CLASSES } from '../../data/defs'
import { G, HRANA_UHEL, ROOF_HALF_ANGLE, TURN_RATE } from '../../sim/constants'
import { presHranu, roofBlocks } from '../../sim/defense'
import { predictPath } from '../../sim/physics'
import type { Order, ShipState, SimState, Vec2 } from '../../sim/types'
import { angleDiff, angleOf, dist, fromAngle, fromDir, hypot2, norm, scale, sub, vec3, zOf } from '../../sim/vec'
import { fmtDec, t } from '../i18n'

/** odchylka, která se ještě počítá za let v rovině (km) */
export const V_ROVINE = 1000
/**
 * Převýšení rychlého náletu (km) podle vodorovné vzdálenosti: pod tímhle úhlem
 * už klín odvaleného cíle nekryje, pevný milion by z dálky vyšel moc plochý.
 */
const NALET_UHEL = 28 * Math.PI / 180
const NALET_MIN = 1_000_000
const NALET_MAX = 4_000_000
export const naletKm = (od: Vec2, cil: Vec2): number =>
  zaokrouhli(Math.min(NALET_MAX, Math.max(NALET_MIN, Math.tan(NALET_UHEL) * hypot2(cil.x - od.x, cil.y - od.y))))
/** nejvyšší výška kurzu zadaná tažením v mapě (km) */
export const VYSKA_MAX = 5_000_000
/** totéž pro posuvník: na telefonu má jen pár desítek pixelů */
const POSUVNIK_MAX = 3_000_000

export const mimoRovinu = (p: Vec2): boolean => Math.abs(zOf(p)) >= V_ROVINE

/** výška do rozkazu: na desítky tisíc km, drobnost kolem roviny je rovina */
export const zaokrouhli = (z: number): number => Math.round(z / 10_000) * 10_000 || 0

/** „▲ 1,2 M km“, krátce „▲1,2M“; šipka místo znaménka */
export function fmtVyska(z: number, kratce = false): string {
  const a = Math.abs(z)
  if (a < V_ROVINE) return '0 km'
  const sipka = z > 0 ? '▲' : '▼'
  if (kratce) return a >= 95_000 ? `${sipka}${fmtDec(a / 1e6, 1)}M` : `${sipka}${Math.round(a / 1e3)}k`
  return a >= 1e6 ? `${sipka} ${fmtDec(a / 1e6, 1)} M km` : `${sipka} ${Math.round(a / 1e3)} ${t('unit.kkm')}`
}

/** mise, ve kterých hráč teprve začíná: výška se v nich nenabízí, dokud nepřijde sama */
const BEZ_VYSKY = new Set(['mission00', 'mission01', 'mission02', 'mission03'])

/** je v bitvě něco mimo rovinu, o čem hráč ví? */
export function vyskaVeHre(s: SimState): boolean {
  return s.ships.some(x => x.side === 'player' && !x.destroyed
    && (mimoRovinu(x.pos) || (x.nav?.kind === 'intercept' && !!x.nav.dz)
      || (x.nav?.kind === 'course' && mimoRovinu(x.nav.dest))))
    || s.contacts.player.some(c => mimoRovinu(c.pos))
}

export const nabizetVysku = (s: SimState): boolean => !BEZ_VYSKY.has(s.scenarioId) || vyskaVeHre(s)

/** úhel, pod kterým je `p` vidět z lodi nad rovinou (rad, + = nad ní) */
export const prevyseni = (od: Vec2, p: Vec2): number =>
  Math.atan2(zOf(p) - zOf(od), hypot2(p.x - od.x, p.y - od.y))

/** kdo komu kryje klínem: cíl před naší palbou, my před jeho, nebo oba */
export function doKlinu(s: SimState, own: ShipState, cil: ShipState): 'cil' | 'my' | null {
  return roofBlocks(s, cil, own.pos) ? 'cil' : roofBlocks(s, own, cil.pos) ? 'my' : null
}
/** kleště: jdeme cíli přes hranu štítu, nebo jde on nám? */
export function kleste(s: SimState, own: ShipState, cil: ShipState): 'my' | 'cil' | null {
  return presHranu(s, cil, own.pos) ? 'my' : presHranu(s, own, cil.pos) ? 'cil' : null
}

// ---------- rozkazy ----------

export type RozkazVysky = 'dzShora' | 'dzZdola' | 'dzSrovnat' | 'dzRovina'
/** značky tlačítek na telefonu */
export const ZNAK_VYSKY: Record<RozkazVysky, string> = { dzShora: '⤓', dzZdola: '⤒', dzSrovnat: '≡', dzRovina: '▱' }
export const jeRozkazVysky = (a: string): a is RozkazVysky =>
  a === 'dzShora' || a === 'dzZdola' || a === 'dzSrovnat' || a === 'dzRovina'

/**
 * Sklon tahu při rovnání: první úsek k výšce, druhý proti ní. Brzdí se zvolna;
 * na prudkou opravu těsně před bodem autopilot nestačí, bod mine a otočí se.
 */
const ROZJEZD = 0.3
const BRZDENI = 0.2

function zrychleni(s: ShipState): number {
  if (!s.wedgeOn) return 0
  const imp = (s.subsystems.impellerFwd + s.subsystems.impellerAft) / 2
  return (SHIP_CLASSES[s.classId]?.maxAccelG ?? 0) * G * Math.max(0, s.throttle) * imp
}

/**
 * Trasa, která loď dovede do výšky `z` a nechá ji v ní letět dál. Jediný bod by
 * nestačil: loď jím proletí i se svislou rychlostí a rovinu přestřelí. Proto
 * první půlku zrychluje k výšce, druhou proti ní.
 */
export function doVysky(s: ShipState, z: number, cil?: Vec2): Order[] {
  const nav = s.nav
  const dal: Vec2[] = nav?.kind === 'course'
    ? [nav.dest, ...(nav.then ?? [])].map(p => vec3(p.x, p.y, z))
    : cil ? [vec3(cil.x, cil.y, z)] : []
  const k = dal[0]
  const smer = k && hypot2(k.x - s.pos.x, k.y - s.pos.y) > 100_000
    ? norm({ x: k.x - s.pos.x, y: k.y - s.pos.y })
    : hypot2(s.vel.x, s.vel.y) > 50 ? norm({ x: s.vel.x, y: s.vel.y }) : fromAngle(s.heading)
  // než se příď otočí, loď jen letí setrvačností
  const otocka = Math.abs(angleDiff(angleOf(smer), s.heading)) / TURN_RATE + 3
  const kde = (vod: number, zz: number): Vec2 => vec3(s.pos.x + smer.x * vod, s.pos.y + smer.y * vod, zz)

  const v = zOf(s.vel), d = z - zOf(s.pos) - v * otocka
  const a = zrychleni(s)
  const body: Vec2[] = []
  if (a > 0 && (Math.abs(d) >= V_ROVINE || Math.abs(v) > 1)) {
    const A1 = a * Math.sin(ROZJEZD), A2 = a * Math.sin(BRZDENI)
    const q = d - v * Math.abs(v) / (2 * A2) >= 0 ? 1 : -1
    // svislá rychlost v místě, kde se rozjezd mění v brzdění
    const w = Math.sqrt(Math.max(0, (q * d + v * v / (2 * A1)) * 2 / (1 / A1 + 1 / A2)))
    const t1 = Math.max(0, (w - q * v) / A1), t2 = w / A2
    const x1 = a * Math.cos(ROZJEZD), x2 = a * Math.cos(BRZDENI)
    const poloha = (t: number, vod: number, zz: number): Vec2 =>
      vec3(s.pos.x + s.vel.x * (t + otocka) + smer.x * vod, s.pos.y + s.vel.y * (t + otocka) + smer.y * vod, zz)
    const vod1 = x1 * t1 * t1 / 2
    if (t1 > 20) body.push(poloha(t1, vod1, z - q * w * w / (2 * A2)))
    body.push(poloha(t1 + t2, vod1 + x1 * t1 * t2 + x2 * t2 * t2 / 2, z))
  } else if (d !== 0) body.push(kde(Math.abs(d) * 3, z))
  if (dal.length === 0) {
    const p = body[body.length - 1] ?? s.pos
    dal.push(vec3(p.x + smer.x * 2e7, p.y + smer.y * 2e7, z))
  }
  const klid = nav?.kind === 'course' && nav.arriveAtRest
  return [...body, ...dal].map((dest, i): Order => ({
    kind: 'setCourse', shipId: s.id, dest, arriveAtRest: klid, ...(i > 0 ? { append: true } : {}),
  }))
}

/** letí loď ve výšce `z` a nemíří z ní pryč? */
function drziVysku(s: ShipState, z: number): boolean {
  const n = s.nav
  const vedle = (p: Vec2): boolean => Math.abs(zOf(p) - z) >= V_ROVINE
  return !vedle(s.pos) && Math.abs(zOf(s.vel)) <= 1
    && !(n?.kind === 'intercept' && n.dz) && !(n?.kind === 'course' && [n.dest, ...(n.then ?? [])].some(vedle))
}

/** je se odkud do roviny vracet? */
export const jdeDoRoviny = (s: ShipState): boolean => !s.destroyed && !drziVysku(s, 0)

/** rychlý rozkaz k výšce pro jednu loď; prázdné pole = není co udělat */
export function rozkazyVysky(co: RozkazVysky, s: ShipState, cilId: number | null, cil: Vec2 | null): Order[] {
  if (co === 'dzRovina') return drziVysku(s, 0) ? [] : doVysky(s, 0, cil ?? undefined)
  if (cilId == null || !cil) return []
  if (co === 'dzSrovnat') {
    const z = zaokrouhli(zOf(cil))
    return drziVysku(s, z) ? [] : doVysky(s, z, cil)
  }
  const dz = naletKm(s.pos, cil)
  return [{ kind: 'intercept', shipId: s.id, targetId: cilId, dz: co === 'dzShora' ? dz : -dz }]
}

/** jak daleko dopředu se odhaduje nálet (s) */
const ODHAD_S = 7200
/**
 * Za jak dlouho loď převýšení nad cílem nabere (s), null = do dvou hodin ne.
 * Ptá se téhož autopilota, jakého má simulace; cíl letí dál rovně.
 */
export function dobaNaletu(state: SimState, s: ShipState, cil: ShipState, dz: number): number | null {
  const KROK = 12
  // stačí úhel, ze kterého se jde přes hranu štítu; výška sama s přiblížením klesá
  const naUhlu = (p: Vec2, t: number): boolean => {
    const q = { x: cil.pos.x + cil.vel.x * t, y: cil.pos.y + cil.vel.y * t }
    const nad = (zOf(p) - zOf(cil.pos) - zOf(cil.vel) * t) * Math.sign(dz)
    return nad > 0 && Math.atan2(nad, hypot2(p.x - q.x, p.y - q.y)) >= HRANA_UHEL * 1.2
  }
  if (naUhlu(s.pos, 0)) return 0
  const lod: ShipState = { ...s, nav: { kind: 'intercept', targetId: cil.id, dz } }
  const i = predictPath({ ...state, ships: [lod, cil] }, lod, ODHAD_S, KROK).findIndex((p, n) => naUhlu(p, (n + 1) * KROK))
  return i < 0 ? null : (i + 1) * KROK
}

// ---------- kužely klínu ----------

/** osa a dva směry na ni kolmé */
export interface Osy { osa: Vec2; a: Vec2; b: Vec2 }
/** kolmice na palubu (vršek klínu), příď a levobok */
export function osyPaluby(heading: number, pitch: number, osa?: Vec2): Osy {
  const a = fromDir(heading, pitch)
  if (!osa) return { osa: fromDir(heading, pitch + Math.PI / 2), a, b: fromAngle(heading + Math.PI / 2) }
  // nakloněná loď: třetí osa je kolmá na příď i na vršek klínu
  return { osa, a, b: norm({ x: zOf(a) * osa.y - a.y * zOf(osa), y: a.x * zOf(osa) - zOf(a) * osa.x, z: a.y * osa.x - a.x * osa.y }) }
}
/** osa přídě: hrdlo je kužel kolem ní */
export function osyPride(heading: number, pitch: number): Osy {
  const p = osyPaluby(heading, pitch)
  return { osa: p.a, a: p.b, b: p.osa }
}

/** obvod podstavy kužele s vrcholem ve `stred` (km); záporná délka = opačná strana */
export function obvodKuzele(stred: Vec2, o: Osy, pulUhel: number, delka: number, dilku = 40): Vec2[] {
  const r = Math.sin(pulUhel) * delka, v = Math.cos(pulUhel) * delka
  return Array.from({ length: dilku }, (_, i) => {
    const u = i / dilku * Math.PI * 2, c = Math.cos(u) * r, d = Math.sin(u) * r
    return {
      x: stred.x + o.osa.x * v + o.a.x * c + o.b.x * d,
      y: stred.y + o.osa.y * v + o.a.y * c + o.b.y * d,
      z: zOf(stred) + zOf(o.osa) * v + zOf(o.a) * c + zOf(o.b) * d,
    }
  })
}

/** konvexní obal bodů na obrazovce (obrys promítnutého kužele) */
export function obal(body: readonly { x: number; y: number }[]): { x: number; y: number }[] {
  const s = [...body].sort((p, q) => p.x - q.x || p.y - q.y)
  type B = { x: number; y: number }
  const pul = (z: readonly B[]): B[] => {
    const o: B[] = []
    for (const p of z) {
      while (o.length > 1) {
        const a = o[o.length - 2], b = o[o.length - 1]
        if ((b.x - a.x) * (p.y - a.y) - (b.y - a.y) * (p.x - a.x) > 0) break
        o.pop()
      }
      o.push(p)
    }
    return o.slice(0, -1)
  }
  return s.length < 3 ? s : [...pul(s), ...pul(s.reverse())]
}

/** poloha posuvníku −100…100 → výška; kolem nuly jemně, na krajích hrubě */
export const zPosuvniku = (v: number): number =>
  zaokrouhli(Math.sign(v) * (Math.min(100, Math.abs(v)) / 100) ** 1.7 * POSUVNIK_MAX)
export const naPosuvnik = (z: number): number =>
  Math.round(Math.sign(z) * Math.min(1, Math.abs(z) / POSUVNIK_MAX) ** (1 / 1.7) * 100)

/** vzdálenost v prostoru a přibližovací rychlost (+ = vzdaluje se) */
export function pohybCile(own: ShipState, p: Vec2, vel: Vec2): { d: number; vr: number } {
  const d = dist(p, own.pos)
  const u = d > 0 ? scale(sub(p, own.pos), 1 / d) : { x: 1, y: 0 }
  const v = sub(vel, own.vel)
  return { d, vr: v.x * u.x + v.y * u.y + zOf(v) * zOf(u) }
}
