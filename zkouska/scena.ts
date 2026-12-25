/** Zkušební stránka scény: ?rezim=menu|hra&velikost=armagedon&seed=1&film=1&kvalita=2&kolo=2. Bez &rucne=1 běží sama. */
import { vytvorScenu } from '../src/scena'
import { novaBitva, provedKolo, vychoziRozkaz } from '../src/jadro'
import type { Rozkaz, StavBitvy, Velikost } from '../src/jadro/typy'

const q = new URLSearchParams(location.search), i = document.getElementById('i')!
const sc = vytvorScenu(document.getElementById('scena')!) as any
async function rozkazy(st: StavBitvy): Promise<Rozkaz[]> {
  try {
    const m = import.meta.glob('../src/souper/index.ts'), f = m['../src/souper/index.ts']
    if (f) { const s = (await f()) as any; return [...s.naplanuj(st, 'hrac'), ...s.naplanuj(st, 'souper')] }
  } catch (e) { console.warn('souper', e) }
  return st.svazy.filter((s) => s.stav === 'boj' && s.prilet <= st.kolo).map((s) => vychoziRozkaz(st, s.id))
}
async function start() {
  if (q.get('rezim') === 'menu') { sc.menu(true); await new Promise((r) => setTimeout(r, +(q.get('cekej') ?? 6000))); return }
  let st = novaBitva({ velikost: (q.get('velikost') ?? 'bitva') as Velikost, obtiznost: 'stredni', seed: +(q.get('seed') ?? 1) })
  for (let k = 1; k < +(q.get('kolo') ?? 1); k++) st = provedKolo(st, await rozkazy(st)).po
  await sc.zalozit(st)
  await new Promise((r) => setTimeout(r, +(q.get('cekej') ?? 1500)))
  const z = provedKolo(st, await rozkazy(st))
  Object.assign(window, { z, st })
  sc.ukazat(st); sc.kamera.prehled()
  if (!q.has('stuj')) void sc.prehrat(z, { rychlost: +(q.get('rychlost') ?? 1), film: q.has('film') }).then(() => { sc.ukazat(z.po); (window as any).dohrano = true })
}
if (q.has('rucne')) sc.zkouska.zastav()
setInterval(() => { const m = sc.mereni(); i.textContent = `${m.fps} fps · ${m.volani} volání · ${(m.trojuhelniky / 1000) | 0}k tr. · ${m.kvalita}` }, 500)
Object.assign(window, {
  sc,
  /** posune scénu o s sekund bez kreslení a jednou vykreslí */
  posun(s: number, kr = 1 / 30) { const n = Math.round(s / kr); for (let k = 0; k < n; k++) sc.zkouska.snimek(kr, k === n - 1) ; return sc.mereni() },
})
start().then(() => { (window as any).pripraveno = true }, (e) => { console.error(e); i.textContent = String(e) })
