/**
 * Audit vlivu hráče: každou misi odehrají tři automatičtí kapitáni a srovná se,
 * jak moc se výsledek liší. Malý rozdíl = na rozkazech hráče nezáleží.
 * Spuštění: npx vite-node scripts/audit-vliv.mts [počet seedů] [filtr misí]
 */
import { SCENARIOS } from '../src/data/missions/index.ts'
import { odehraj, type Velitel, type Vysledek } from '../tests/dejstvi4.kapitan.ts'
import { SHIP_CLASSES } from '../src/data/defs.ts'
import { dist } from '../src/sim/vec.ts'

const N = Number(process.argv[2] ?? 6)
const filtr = process.argv[3] ? new RegExp(process.argv[3]) : /./

/** líný: všichni útočí na nejbližšího, nic víc */
const liny = (v: Velitel): void => {
  const m = v.moje()
  v.palba(m.map(s => s.id), 'nearest')
  for (const s of m) { const c = v.cile(s)[0]; if (c) v.stihej(s.id, c.id) }
}
/** taktik: šik, soustředěná palba na nejslabšího v dosahu, plošiny, drží odstup */
const taktik = (v: Velitel): void => {
  const m = v.moje()
  if (!m.length) return
  const ids = m.map(s => s.id)
  v.jednou(`sik${ids.length}`, () => v.sik(ids))
  const vidim = v.cile(m[0]).filter(e => SHIP_CLASSES[e.classId].tubesPerBroadside > 0)
  const cile = vidim.length ? vidim : v.cile(m[0])
  if (!cile.length) return
  const blizko = cile.filter(e => dist(e.pos, m[0].pos) < 7_000_000)
  const cil = (blizko.length ? blizko : cile.slice(0, 1))
    .sort((a, b) => a.hull / SHIP_CLASSES[a.classId].hullPoints - b.hull / SHIP_CLASSES[b.classId].hullPoints || a.hull - b.hull)[0]
  v.palba(ids, cil.id)
  const d = dist(cil.pos, m[0].pos)
  if (d < 5_000_000) for (const s of m) if (s.pods > 0) v.rozkaz({ kind: 'launchPods', shipId: s.id, targetId: cil.id })
  if (d > 4_000_000) v.stihej(ids[0], cil.id)
  else {
    // bokem k cíli: drží vzdálenost, nevlétá pod energetické zbraně
    const a = Math.atan2(m[0].pos.y - cil.pos.y, m[0].pos.x - cil.pos.x) + 0.6
    v.rozkaz({ kind: 'setCourse', shipId: ids[0], arriveAtRest: false,
      dest: { x: cil.pos.x + Math.cos(a) * 4_500_000, y: cil.pos.y + Math.sin(a) * 4_500_000 } })
  }
}
const pct = (r: Vysledek[]): string => `${Math.round(100 * r.filter(x => x.outcome === 'win').length / r.length)} %`
const zt = (r: Vysledek[]): string => (r.reduce((s, x) => s + x.ztraty.length, 0) / r.length).toFixed(1)
for (const id of Object.keys(SCENARIOS).filter(i => filtr.test(i))) {
  const seedy = Array.from({ length: N }, (_, i) => 101 + i * 37)
  const [a, b, c] = [undefined, liny, taktik].map(k => seedy.map(s => odehraj(SCENARIOS[id], s, k, {}, 15_000)))
  console.log(`| ${id} | ${pct(a)} | ${pct(b)} (${zt(b)}) | ${pct(c)} (${zt(c)}) |`)
}
