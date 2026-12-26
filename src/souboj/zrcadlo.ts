/**
 * Pohled druhého hráče: pole otočené o 180° a prohozené strany i id, takže oba hrají jako 'hrac'. Dvojí použití vrátí původní stav.
 * POZOR: kolo se vždy počítá v základním pohledu (vyzývatel = 'hrac') a zrcadlí se až výsledek. provedKolo na zrcadle dá většinou
 * totéž, ale ne vždy: stačí jiné pořadí baterií stanice nebo zaokrouhlení otočeného úhlu a náhoda se losuje jinak (naměřeno od 5. kola).
 * Mise se na dálku nehrají, jejich zadání se nezrcadlí.
 */
import type { Rozestaveni } from '../jadro/rozestaveni'
import type { Rozkaz, Snimek, StavBitvy, Strana, StranaPevnosti, Svaz, Udalost, Vec3, Vysledek, ZaznamKola } from '../jadro/typy'

const DVOJICE = [['st-baterie1', 'st-baterie2'], ['baterie-1', 'baterie-2'], ['baterie-3', 'baterie-4'], ['reaktor-1', 'reaktor-2'], ['dok-1', 'dok-2']]
const PAR: Record<string, string> = Object.fromEntries(DVOJICE.flatMap(([a, b]) => [[a, b], [b, a]]))
/** h1 ↔ s1; díly stanice, které stojí proti sobě, se prohodí, aby pravá baterie byla vpravo i druhému hráči. */
export const zrcadloId = (id: string): string => (/^[hs]\d+$/.test(id) ? (id[0] === 'h' ? 's' : 'h') + id.slice(1) : Object.hasOwn(PAR, id) ? PAR[id] : id)
const id0 = (id: string | null) => id && zrcadloId(id)

export function druha(s: Strana): Strana
export function druha(s: StranaPevnosti): StranaPevnosti
export function druha(s: StranaPevnosti): StranaPevnosti { return s && (s === 'hrac' ? 'souper' : 'hrac') }
const n = (v: number) => 0 - v || 0
const bod = (p: Vec3): Vec3 => [n(p[0]), p[1], n(p[2])]
const obe = <T>(r: Record<Strana, T>): Record<Strana, T> => ({ hrac: r.souper, souper: r.hrac })

function svaz(s: Svaz): Svaz {
  return { ...s, id: zrcadloId(s.id), strana: druha(s.strana), poloha: bod(s.poloha), celo: bod(s.celo), ...(s.unasi ? { unasi: [n(s.unasi[0]), n(s.unasi[1])] as [number, number] } : {}) }
}
const vysledek = (v: Vysledek): Vysledek => ({ ...v, vitez: v.vitez === 'nikdo' ? 'nikdo' : druha(v.vitez), ztraty: obe(v.ztraty), celkem: obe(v.celkem), body: obe(v.body) })

/** Pořadí svazů zůstává, drží se ho náhoda i záznam. */
export function zrcadlo(stav: StavBitvy): StavBitvy {
  const { sestavy, miny, stanice: st } = stav, dil = new Map(st.sekce.map((x) => [x.id, x]))
  return {
    ...stav, svazy: stav.svazy.map(svaz), veleni: obe(stav.veleni), konec: stav.konec && vysledek(stav.konec),
    stanice: { ...st, poloha: bod(st.poloha), drzi: druha(st.drzi), obsazeni: n(st.obsazeni), sekce: st.sekce.map((x) => { const p = dil.get(zrcadloId(x.id)) ?? x; return { ...x, poloha: bod(p.poloha), trup: p.trup, max: p.max } }) },
    pole: stav.pole.map((p) => ({ ...p, poloha: bod(p.poloha) })),
    ...(sestavy ? { sestavy: { ...(sestavy.souper ? { hrac: sestavy.souper } : {}), ...(sestavy.hrac ? { souper: sestavy.hrac } : {}) } } : {}),
    ...(miny ? { miny: miny.map((m) => ({ ...m, strana: druha(m.strana), poloha: bod(m.poloha) })) } : {}),
  }
}
export function zrcadloRozkazu(r: Rozkaz): Rozkaz {
  return { ...r, svaz: zrcadloId(r.svaz), cil: id0(r.cil), kryje: id0(r.kryje), kam: r.kam && { x: n(r.kam.x), z: n(r.kam.z), hladina: r.kam.hladina } }
}
export function zrcadloRozestaveni(p: Rozestaveni): Rozestaveni {
  return { ...p, svaz: zrcadloId(p.svaz), x: n(p.x), z: n(p.z), ...(p.celo ? { celo: bod(p.celo) } : {}) }
}
function udalost(u: Udalost): Udalost {
  const v = { ...u } as Record<string, unknown>
  for (const k of ['od', 'na', 'svaz', 'kdo', 'sekce']) if (typeof v[k] === 'string') v[k] = zrcadloId(v[k])
  if ('poloha' in u) v.poloha = bod(u.poloha)
  if (u.typ === 'stanice') v.drzi = druha(u.drzi)
  return v as Udalost
}
const klice = <T, V>(o: Record<string, T>, f: (x: T) => V): Record<string, V> => Object.fromEntries(Object.entries(o).map(([k, v]) => [zrcadloId(k), f(v)]))
export function zrcadloZaznamu(z: ZaznamKola): ZaznamKola {
  return {
    ...z, pred: zrcadlo(z.pred), po: zrcadlo(z.po), rozkazy: z.rozkazy.map(zrcadloRozkazu), udalosti: z.udalosti.map(udalost), bilance: klice(z.bilance, (b) => b),
    snimky: z.snimky.map((f): Snimek => ({ t: f.t, obsazeni: n(f.obsazeni), svazy: klice(f.svazy, (s) => ({ ...s, poloha: bod(s.poloha), celo: bod(s.celo) })) })),
  }
}
