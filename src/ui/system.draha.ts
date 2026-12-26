/** Celá cesta uskupení až k cíli a co z ní plyne: kde se začne brzdit, kam nás odnese setrvačnost. Čisté funkce. */
import type { Vec3 } from '../jadro/typy'
import { KROKU, MINY, PALIVO } from '../system/cisla'
import type { Predpoved } from '../system'
import type { PredpovedPlavby, RizeniSystemu, RozkazPlavby, StavSystemu, Uskupeni } from '../system/typy'

const DALKA = (a: Vec3, b: Vec3) => Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2])
const rychlostV = (b: Vec3[], i: number): Vec3 => { const j = Math.max(1, Math.min(b.length - 1, i)); return b.length < 2 ? [0, 0, 0] : b[j].map((x, k) => (x - b[j - 1][k]) * KROKU) as Vec3 }

/** body po 1/24 hodiny, první je teď, poslední je cíl; hodin = přílet, null = nedoletí nebo nezabrzdí */
export interface Cesta { body: Vec3[]; hodin: number | null }
/** Předpověď končí po třech hodinách. Zbytek se dopočítá po kouscích stejnými pravidly: posune se naše uskupení, palivo i kontakty. */
export function celaCesta(rizeni: Pick<RizeniSystemu, 'predpoved'>, st: StavSystemu, u: Uskupeni, r: RozkazPlavby | null, p: PredpovedPlavby): Cesta {
  const cil = (q: PredpovedPlavby) => (r?.typ === 'stret' ? q.setkani?.hodin ?? null : q.prilet), body = [...p.draha]
  let q = p, w = u, s = st, hodin = 0, c = cil(q)
  if (!r || r.typ === 'tise' || r.typ === 'miny' || r.typ === 'vyhnout' || r.typ === 'zakryt') return { body, hodin: null }
  for (let i = 0; i < 9 && q.draha.length > 1 && (c === null ? i < 3 : c > (q.draha.length - 1) / KROKU); i++) {
    const n = q.draha.length - 1, h = n / KROKU
    let dv = 0; for (let j = 1, a: Vec3 = w.rychlost; j <= n; j++) { const b = rychlostV(q.draha, j); dv += DALKA(a, b); a = b }
    w = { ...w, poloha: q.draha[n], rychlost: rychlostV(q.draha, n), rozhazene: 0, palivo: Math.max(0, w.palivo - dv * PALIVO.zaRychlost) }
    s = { ...s, uskupeni: s.uskupeni.map(x => (x.id === u.id ? w : x)), kontakty: { ...s.kontakty, [u.strana]: s.kontakty[u.strana].map(k => ({ ...k, videno: k.videno.map((x, j) => x + k.rychlost[j] * h) as Vec3 })) } }
    hodin += h; q = rizeni.predpoved(s, u.id, r); c = cil(q); body.push(...q.draha.slice(1))
  }
  if (c === null) return { body, hodin: null }
  return { body: body.slice(0, Math.max(2, Math.ceil((hodin + c) * KROKU) + 1)), hodin: hodin + c }
}

export interface Rozbor {
  /** odkud se brzdí: index do bodů cesty, null = nebrzdí se */ brzda: number | null
  /** kam nás setrvačnost odnese, než se vrátíme k cíli */ otocka: number | null
}
export function rozborLetu({ body, hodin }: Cesta, kam: Vec3 | null): Rozbor {
  const n = body.length - 1, v = body.map((_, i) => Math.hypot(...rychlostV(body, i))); let brzda: number | null = null, otocka: number | null = null
  if (hodin !== null && n > 3) {
    // odzadu po klesající rychlosti; dva stejné vzorky před cílem nevadí, delší rovný úsek už je setrvačný let
    let j = n; for (let i = n, rovne = 0; i > 1 && rovne < 3; i--) if (v[i - 1] > v[i] + 0.01) { j = i - 1; rovne = 0 } else rovne++
    if (j < n - 1 && v[j] - v[n] > 0.8) brzda = j
  }
  if (kam) {
    let nej = Infinity, max = 0
    body.forEach((b, i) => { const d = DALKA(b, kam); if (d < nej) nej = d; else if (d > nej + 0.6 && d > max) { max = d; otocka = i } })
  }
  return { brzda, otocka }
}
/** Kudy poletíme po setkání: průlet drží směr, souboj letí se soupeřem. */
export const odnese = (c: Cesta, prulet: boolean, soupere: Vec3): Vec3 => (prulet ? rychlostV(c.body, c.body.length - 1) : soupere)

/** Přes která známá cizí pole dráha vede a kolik lodí to bude stát. Stejný výpočet jako v pravidlech, jen s oběma mezemi. */
export function pruchodMinami(st: Pick<StavSystemu, 'miny'>, u: Uskupeni, body: Vec3[]): { pole: string[]; ztraty: [number, number] } | null {
  const pole = new Set<string>(), sily = new Map(st.miny.filter(m => m.strana !== u.strana && m.odhalene).map(m => [m.id, m.sila])), kryti = u.svazy.some(s => s.trida === 'fregaty') ? 0.5 : 1
  const lodi = u.svazy.map(s => ({ min: s.lodi, max: s.lodi, nech: s.vlajkova ? 1 : 0 })), celkem = () => [lodi.reduce((a, x) => a + x.min, 0), lodi.reduce((a, x) => a + x.max, 0)], [bylo] = celkem()
  // pole zraní nejvýš jednou za hodinu
  for (let h = 0; h * KROKU < body.length - 1; h++) for (const m of st.miny) {
    const sila = sily.get(m.id) ?? 0; if (sila < 0.2 || !body.slice(h * KROKU, (h + 1) * KROKU + 1).some(b => DALKA(b, m.poloha) <= m.polomer)) continue
    pole.add(m.id); sily.set(m.id, sila * 0.5); const k = sila * MINY.ztraty * kryti
    for (const x of lodi) { x.min -= Math.min(x.min - x.nech, Math.floor(x.min * k * 1.4 + 1)); x.max -= Math.min(x.max - x.nech, Math.floor(x.max * k * 0.6)) }
  }
  if (!pole.size) return null
  const [nejhur, nejlip] = celkem(); return { pole: [...pole], ztraty: [bylo - nejlip, bylo - nejhur] }
}
/** Slovy, kam nás směr nese vůči nejbližšímu východu. */
export function smerKVychodu(kde: Vec3, smer: Vec3, vychody: Vec3[]): string {
  const l = Math.hypot(...smer); if (l < 0.3 || !vychody.length) return 'zůstaneme na místě'
  const k = Math.max(...vychody.map(v => { const d = v.map((x, i) => x - kde[i]), m = Math.hypot(...d) || 1; return d.reduce((a, x, i) => a + x * smer[i], 0) / m / l }))
  return k > 0.7 ? 'vynese nás k východu' : k < -0.2 ? 'vynese nás od východu' : 'vynese nás stranou'
}
/** Pod kolik paliva se varuje. */
export const REZERVA = 10
/** Kolik paliva zbude po rozkazu, když klesne pod rezervu; null = je to v pořádku nebo motory nehoří. */
export function zbude(u: Uskupeni, p: PredpovedPlavby): number | null {
  if (p.palivo < 0.5) return null
  const z = Math.min(u.palivo - p.palivo, ...((p as Partial<Predpoved>).palivoZa ?? [])); return z < REZERVA ? Math.max(0, Math.round(z)) : null
}
