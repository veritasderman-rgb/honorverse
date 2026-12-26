/** Velení záměrem ve scéně: co znamená místo, kam hráč křídlo dotáhl, a jedna velká šipka za každé křídlo. */
import * as T from 'three'
import { BOJISTE, JMENA_HLADIN, VYSKA_HLADINY } from '../../jadro/data'
import type { Hladina, StavBitvy } from '../../jadro/typy'
import type { IdSkupiny } from '../../hra/veleni'
import { JMENA_KRIDEL, type IdKridla, type Zamysl, type ZamyslTransportu, type Zamysly } from '../../veleni'
import { LED, MODRA, ZLATA, type Cary } from './kresba'

const ODKUD = { shora: 'shora', zdola: 'zdola', zboku: 'z boku' } as const
/** Záměr slovy: na kartu, k prstu i do čtečky. */
export function popisZamyslu(z: Zamysl | undefined, jmeno: (id: string) => string): string {
  if (!z) return 'Bez záměru, drží místo'
  if (z.typ === 'uder') return `Udeřit: ${jmeno(z.cil)}`
  if (z.typ === 'obejit') return `Obejít ${ODKUD[z.odkud]}: ${jmeno(z.cil)}`
  if (z.typ === 'kryt') return z.koho === 'transporty' ? 'Krýt transporty' : `Krýt křídlo ${JMENA_KRIDEL[z.koho]}`
  if (z.typ === 'stahnout') return 'Stáhnout se'
  return z.kam ? `Přesun, ${JMENA_HLADIN[String(z.kam.hladina)].toLowerCase()}` : 'Držet místo'
}
/** Co udělají transporty; bez úkolu od hráče se řídí misí. */
export const popisTransportu = (z: ZamyslTransportu | undefined, maPruchod: boolean) =>
  z === 'pockat' ? 'Čekají na místě' : z === 'schovat' ? 'Schovají se v poli asteroidů' : z === 'pruchod' || maPruchod ? 'Letí k průchodu' : 'Drží se za vlajkovou lodí'
const KDO: Record<IdKridla, string> = { linie: 'Linie', uder: 'Úder', clona: 'Clona' }, KOHO: Record<IdKridla, string> = { linie: 'Linii', uder: 'Úder', clona: 'Clonu' }
/** Proč záměr zadat nejde, jednou větou; null = jde. */
export function procNe(id: IdKridla, z: Zamysl, zamysly: Zamysly): string | null {
  if (z.typ !== 'kryt') return null
  const jeho = z.koho === 'transporty' ? undefined : zamysly[z.koho]
  return jeho?.typ === 'kryt' && jeho.koho === id ? `${KDO[z.koho as IdKridla]} už kryje ${KOHO[id]}, navzájem to nejde.` : null
}
/** Puštění na prázdnu: kousek od křídla = drž místo, za sebe k vlastnímu kraji (+z) = stáhnout, jinak přesun. */
export function zamyslNaPrazdnu(c: { x: number; z: number }, k: { x: number; z: number; hladina: Hladina }, hladinaKridla: Hladina): Zamysl {
  const dx = k.x - c.x, dz = k.z - c.z
  if (Math.hypot(dx, dz) < 45) return k.hladina === hladinaKridla ? { typ: 'drzet', kam: null } : { typ: 'drzet', kam: { x: Math.round(c.x), z: Math.round(c.z), hladina: k.hladina } }
  if (dz > 60 && dz > Math.abs(dx) * 0.9) return { typ: 'stahnout' }
  const m = (v: number) => Math.round(Math.max(-BOJISTE, Math.min(BOJISTE, v)))
  return { typ: 'drzet', kam: { x: m(k.x), z: m(k.z), hladina: k.hladina } }
}

/** Co se stalo s cílem nebo krytým křídlem, že záměr neplatí; null = platí. `plati` = čím ho štáb v tomhle kole nahradil. */
export function procNeplati(z: Zamysl | undefined, plati: Zamysl, stav: StavBitvy): string | null {
  if (!z || JSON.stringify(z) === JSON.stringify(plati)) return null
  if (z.typ === 'kryt') return 'Není už koho krýt, vyber nový záměr'
  if (z.typ !== 'uder' && z.typ !== 'obejit') return null
  const c = stav.svazy.find((s) => s.id === z.cil), q = stav.stanice.sekce.find((s) => s.id === z.cil)
  return `${c ? 'Svaz ' + c.jmeno : q ? 'Cíl ' + q.jmeno : 'Cíl'} ${c?.stav === 'utek' ? 'utíká' : c && c.lode.some((l) => l > 0) ? 'je pryč' : c ? 'už nebojuje' : 'už neplatí'}, vyber nový cíl`
}
interface Obdelnik { x0: number; y0: number; x1: number; y1: number }
/** Kam dát nabídku směru: co nejblíž cíli, ale mimo cíl, křídlo a jejich spojnici, a když to jde, i mimo ostatní svazy a štítky. Souřadnice levého horního rohu. */
export function mistoNabidky(w: number, h: number, cil: { x: number; y: number }, od: { x: number; y: number } | undefined, v: Obdelnik, plno: Obdelnik[] = []): { x: number; y: number } {
  let nej = { x: 0, y: 0 }, nejCena = Infinity
  const o = od ?? cil, dl = Math.hypot(o.x - cil.x, o.y - cil.y), n = Math.max(1, Math.ceil(dl / 18))
  for (const dal of [54, 80, 115, 160, 220]) for (let i = 0; i < 16; i++) {
    const u = (i / 16) * Math.PI * 2, sx = Math.sin(u), sy = Math.cos(u)
    const x = Math.max(v.x0, Math.min(v.x1 - w, cil.x + sx * (dal + w / 2) - w / 2)), y = Math.max(v.y0, Math.min(v.y1 - h, cil.y + sy * (dal + h / 2) - h / 2))
    let cena = dal
    // body na spojnici; oba konce mají kolem sebe víc místa
    for (let k = 0; k <= n; k++) {
      const px = cil.x + (o.x - cil.x) * k / n, py = cil.y + (o.y - cil.y) * k / n, r = k === 0 || k === n ? 48 : 22
      const p = r - Math.hypot(px - Math.max(x, Math.min(x + w, px)), py - Math.max(y, Math.min(y + h, py)))
      if (p > 0) cena += 30 + p * 4
    }
    for (const q of plno) if (Math.min(x + w, q.x1) > Math.max(x, q.x0) && Math.min(y + h, q.y1) > Math.max(y, q.y0)) cena += 45
    if (cena < nejCena) { nejCena = cena; nej = { x, y } }
  }
  return nej
}

export interface SipkaKridla {
  id: IdSkupiny
  zamysl: Zamysl | undefined
  /** kolikáté kolo tam křídlo dorazí; 1 = tohle */
  kol: number
  /** střed křídla a jeho svazy, jak jsou právě ve scéně */
  od: T.Vector3
  cleni: T.Vector3[]
  /** kam záměr míří: cíl, kryté křídlo nebo místo; null = zůstává */
  na: T.Vector3 | null
  /** poloměr toho, k čemu šipka vede, ať skončí na kraji */
  okraj: number
  vybrane: boolean
  tlumit: boolean
}
const P = new T.Vector3(), Q = new T.Vector3(), R = new T.Vector3(), Z = new T.Vector3()
/** Tlustá šipka; u obchvatu jde obloukem z té strany, odkud křídlo udeří. */
export function sipka(cary: Cary, s: SipkaKridla): T.Vector3 | null {
  const c = s.vybrane ? ZLATA : s.zamysl?.typ === 'kryt' ? LED : MODRA, sila = s.tlumit ? 0.3 : 1, w = s.vybrane ? 6 : 4.5
  for (const p of s.cleni) if (p.distanceTo(s.od) > 20) cary.usek(s.od.x, s.od.y, s.od.z, p.x, p.y, p.z, c, 0.5 * sila, 1.4, 0.25 * sila, 1.2)
  cary.kruh(s.od.x, s.od.y, s.od.z, 20, c, sila, s.vybrane ? 4 : 3, 28)
  if (!s.na) return null
  Z.copy(s.na)
  const dl = s.od.distanceTo(Z)
  if (dl < 30) return null
  const z = s.zamysl, odkud = z?.typ === 'obejit' ? z.odkud : null
  R.lerpVectors(s.od, Z, odkud ? 0.72 : 0.5)
  if (odkud === 'shora' || odkud === 'zdola') R.y = Z.y + (odkud === 'shora' ? 1.5 : -1.5) * VYSKA_HLADINY
  else if (odkud === 'zboku') { const x = Z.x - s.od.x, y = Z.z - s.od.z; R.x -= y * 0.42; R.z += x * 0.42 } else R.y += dl * 0.07
  // konec na kraji cíle, ve směru posledního úseku
  Q.subVectors(Z, R).normalize(); Z.addScaledVector(Q, -Math.min(s.okraj, dl * 0.4))
  const n = 26, perioda = z?.typ === 'kryt' ? 34 : 0
  P.copy(s.od); let ujeto = 0
  for (let i = 1; i <= n; i++) {
    const t = i / n, a = (1 - t) * (1 - t), b = 2 * t * (1 - t), e = t * t
    Q.set(s.od.x * a + R.x * b + Z.x * e, s.od.y * a + R.y * b + Z.y * e, s.od.z * a + R.z * b + Z.z * e)
    // co se nestihne v tomhle kole, je tečkované
    if (P.distanceTo(s.od) > 22) cary.usek(P.x, P.y, P.z, Q.x, Q.y, Q.z, c, (0.45 + 0.55 * t) * sila, w * (0.6 + 0.4 * t), (0.45 + 0.55 * t) * sila, w * (0.6 + 0.4 * t), t > 1.02 / s.kol ? 26 : perioda, ujeto)
    if (i === n) cary.hrot(P, Q, c, sila, s.vybrane ? 27 : 22)
    ujeto += P.distanceTo(Q); P.copy(Q)
  }
  // místo pro nápis kousek před hrotem
  const t = 0.62, a = (1 - t) * (1 - t), b = 2 * t * (1 - t), e = t * t
  return new T.Vector3(s.od.x * a + R.x * b + Z.x * e, s.od.y * a + R.y * b + Z.y * e, s.od.z * a + R.z * b + Z.z * e)
}
