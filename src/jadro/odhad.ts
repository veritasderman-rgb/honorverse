/** Živý odhad kola: tatáž simulace s tím, co hráč ví. */
import { FORMACE, HLADINY_DATA, TRIDY } from './data'
import { orizniKam } from './geometrie'
import { SMERY, spocti, vBoji, vychoziRozkaz } from './kolo'
import { coVidi } from './videni'
import { zbrane } from './vyzbroj'
import type { Odhad, Rozkaz, StavBitvy, Svaz, Zamer } from './typy'

/** Domněnka o utajeném svazu: letí k nejbližšímu na slušnou vzdálenost a pálí na něj. */
export function domnenka(stav: StavBitvy, s: Svaz): Rozkaz {
  const r = vychoziRozkaz(stav, s.id)
  let n: Svaz | null = null, nd = 1e9
  for (const c of stav.svazy) if (c.strana !== s.strana && vBoji(c, stav.kolo)) {
    const d = Math.hypot(c.poloha[0] - s.poloha[0], c.poloha[1] - s.poloha[1], c.poloha[2] - s.poloha[2])
    if (d < nd) { nd = d; n = c }
  }
  if (!n) return r
  const chci = TRIDY[s.trida].dosah * 0.65
  if (nd > chci) {
    const k = (nd - chci) / nd
    r.kam = orizniKam(s, { x: s.poloha[0] + (n.poloha[0] - s.poloha[0]) * k, z: s.poloha[2] + (n.poloha[2] - s.poloha[2]) * k, hladina: s.hladina }, s.formace, null)
  }
  r.postoj = 'utok'
  return r
}

export function odhad(skutecny: StavBitvy, rozkazyHrace: Rozkaz[], zamery: Zamer[]): Record<string, Odhad> {
  // odhad neprozradí nic, co hráč neví: kontakty mají zástupnou třídu a skryté miny tu nejsou
  const stav = coVidi(skutecny, 'hrac')
  const podle = new Map(zamery.map((z) => [z.svaz, z]))
  const vse = rozkazyHrace.slice(), tajne = new Set<string>()
  for (const s of stav.svazy) if (s.strana === 'souper' && vBoji(s, stav.kolo)) {
    const z = podle.get(s.id)
    if (z?.znamy && z.rozkaz) { vse.push(z.rozkaz); if (s.urceny === false) tajne.add(s.id) }
    else { tajne.add(s.id); vse.push(domnenka(stav, s)) }
  }
  const v = spocti(stav, vse, { zaznam: false, odhad: true })
  const N = v.pocet, ven: Record<string, Odhad> = {}
  /** Dostřelí `a` na `b` bezpečně? Na kraji dostřelu stačí drobný úhyb a nepadne nic; koho neznáme záměr, ten může uhnout úplně. */
  const dostrel = v.po.svazy.map((s) => zbrane(s).reduce((a, z) => (z.zasoba === 0 ? a : Math.max(a, z.dosah)), 0)), nezname = new Set([...tajne].filter((id) => !(podle.get(id)?.znamy && podle.get(id)?.rozkaz)))
  const jiste = (a: number, b: number) => {
    const p = v.po.svazy[a], q = v.po.svazy[b], d = Math.hypot(p.poloha[0] - q.poloha[0], p.poloha[1] - q.poloha[1], p.poloha[2] - q.poloha[2]), n = [p, q].find((s) => nezname.has(s.id))
    return d + (n ? TRIDY[n.trida].let * 0.6 : 0) <= dostrel[a] * HLADINY_DATA[q.hladina].naMe * 0.85
  }
  stav.svazy.forEach((s, i) => {
    if (s.strana !== 'hrac' || !vBoji(s, stav.kolo)) return
    const po = v.po.svazy[i], formace = FORMACE[po.formace]
    let hz = 0, hrozba: Odhad['hrozba'] = null, zz = 0, zasahnu: Odhad['zasahnu'] = null, dostal = 0, zTajnych = 0, dal = 0, dalTajnym = 0, jisteDostal = 0, jisteDal = 0
    for (let j = 0; j < N; j++) {
      const id = v.ids[j], predTim = [dostal, dal]
      for (let k = 0; k < 5; k++) {
        const d = v.matice[(i * N + j) * 5 + k], r = v.matice[(j * N + i) * 5 + k]
        dostal += d; dal += r
        if (tajne.has(id)) { zTajnych += d; dalTajnym += r }
        if (d > hz && formace.dostava[SMERY[k]] >= 1.15) { hz = d; hrozba = { smer: SMERY[k], od: id } }
        if (r > zz) { zz = r; zasahnu = { smer: SMERY[k], na: id } }
      }
      if (dostal > predTim[0] && jiste(j, i)) jisteDostal += dostal - predTim[0]
      if (dal > predTim[1] && jiste(i, j)) jisteDal += dal - predTim[1]
    }
    if (hz < s.lode.length * 0.01) hrozba = null
    // míří na sekci stanice: znicim je ubraný trup sekcí, zasahnu.na id sekce
    const cil = cilSekce(v.rozkazy, s.id, stav), sekce = v.sekcim[i] > 0 && (cil || v.znicil[i] === 0) ? cil ?? nejvicUbrana(stav, v.po) : null
    if (sekce) zasahnu = { smer: 'celo', na: sekce }
    const zivych = s.lode.reduce((a, l) => a + (l > 0 ? 1 : 0), 0)
    ven[s.id] = {
      svaz: s.id, ztratim: rozmezi(v.ztratil[i], dostal ? zTajnych / dostal : tajne.size ? 1 : 0, zivych, dostal ? jisteDostal / dostal : 1), znicim: sekce ? [Math.floor(v.sekcim[i] * 0.88), Math.ceil(v.sekcim[i] * 1.12)] : rozmezi(v.znicil[i], dal ? dalTajnym / dal : 0, 1e6, dal ? jisteDal / dal : 1),
      moralkaPo: Math.round(po.moralka), hrozba, zasahnu, vDosahu: v.palil[i] > 0,
    }
  })
  return ven
}
const cilSekce = (rozkazy: Rozkaz[], svaz: string, stav: StavBitvy) => { const c = rozkazy.find((r) => r.svaz === svaz)?.cil; return c && stav.stanice.sekce.some((x) => x.id === c) ? c : null }
/** Bez zadaného cíle: sekce, která za kolo ztratila nejvíc. */
const nejvicUbrana = (pred: StavBitvy, po: StavBitvy) => pred.stanice.sekce.map((x, i) => ({ id: x.id, v: x.trup - po.stanice.sekce[i].trup })).sort((a, b) => b.v - a.v)[0].id
/** ±18 % a loď navíc; čím víc jde o utajené svazy, tím širší (až ±50 %). Dolní mez slibuje jen díl ran, který nestojí na kraji dostřelu ani na dohadu. */
function rozmezi(n: number, tajne: number, max: number, jiste = 1): [number, number] {
  if (n === 0) return [0, tajne > 0.5 ? 1 : 0]
  const w = n * (0.18 + 0.32 * tajne) + 0.8 + tajne
  return [Math.max(0, Math.floor((n - w) * Math.min(1, jiste))), Math.min(max, Math.ceil(n + w + 0.7))]
}
