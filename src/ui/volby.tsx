/** Co hráč rozhodl dřív a co to přineslo. Volba se pozná podle příznaků, které zanechala. */
import type { StavTazeni, Volba } from '../tazeni/typy'
import { osloveni, postava, PRIBEH } from './data'

export interface Minula { mise: string; cislo: number; volba: Volba }
export function minuleVolby(t: StavTazeni): Minula[] {
  const ven: Minula[] = []
  for (const m of PRIBEH.mise ?? []) for (const r of [m.pred, m.po]) {
    if (!r || !t.priznaky[`_rozhodnuto-${r.id}`] || ven.some(x => x.volba && r.volby.includes(x.volba))) continue
    const sedi = r.volby.map(v => ({ v, p: Object.entries(v.nasledek.priznaky ?? {}) })).filter(x => x.p.length && x.p.every(([k, h]) => t.priznaky[k] === h)).sort((a, b) => b.p.length - a.p.length)
    if (sedi[0]) ven.push({ mise: m.nazev, cislo: m.cislo, volba: sedi[0].v })
  }
  return ven
}
function dopady(v: Volba): string[] {
  const n = v.nasledek, ven: string[] = []
  if (n.ocel) ven.push(`ocel ${n.ocel > 0 ? '+' : '−'}${Math.abs(n.ocel)}`)
  if (n.moralka) ven.push(`morálka ${n.moralka > 0 ? '+' : '−'}${Math.abs(n.moralka)}`)
  if (n.svaz) ven.push(`přibyl svaz ${n.svaz.jmeno}`)
  if (n.ztrati) ven.push(`odešel ${postava(n.ztrati).jmeno}`)
  return ven
}
export function Drive({ t }: { t: StavTazeni }) {
  return (
    <ol class="drive">
      {minuleVolby(t).reverse().map(({ mise, cislo, volba }) => {
        const d = dopady(volba)
        return <li><small>{cislo}. {mise}</small><b>{osloveni(volba.text, t)}</b>{(d.length > 0 || volba.naznak) && <span>{d.length > 0 && <em>{d.join(', ')}. </em>}{volba.naznak}</span>}</li>
      })}
    </ol>
  )
}
