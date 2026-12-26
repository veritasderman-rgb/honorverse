/** Zkušební stránka scény: ?rezim=menu|hra&velikost=armagedon&seed=1&film=1&kvalita=2&kolo=2. Bez &rucne=1 běží sama. */
import { vytvorScenu } from '../src/scena'
import { novaBitva, novaMise, odhad, provedKolo, vychoziRozkaz } from '../src/jadro'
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
/** ?mise=doprovod | pevnost | kousky | zvraty: bitva upravená tak, aby v kole nastaly události misí. */
function uprav(st: StavBitvy, m: string) {
  const S = (id: string) => st.svazy.find((s) => s.id === id)!
  const KOUSKY = ['prulet', 'zed', 'salva', 'navnada', 'oprava', 'ruseni', 'lov', 'slib'] as const
  st.svazy.filter((s) => s.strana === 'hrac').forEach((s, k) => { s.velitel = 'v' + k; s.kousek = KOUSKY[k % 8] })
  if (m === 'doprovod' || q.has('transporty')) {
    st.stanice = { ...st.stanice, sekce: [], rezim: 'zadna' }
    const t = S('h1'), p = [[-260, 0, -60], [-190, 0, -20], [-330, 0, 40]] as const
    p.forEach((x, k) => st.svazy.push({ ...structuredClone(t), id: 'h' + (30 + k), jmeno: 'Archa ' + k, trida: 'transporty', vlajkova: false, lode: new Array(9).fill(1), poloha: [x[0], x[1], x[2] + 60], formace: 'rozptyl', velitel: undefined, kousek: undefined }))
    st.mise = { id: 'm2', nazev: 'Zhasnutý Maják', zvraty: [], hotove: [], zamer: 'lov', cile: [{ id: 'c1', text: 'Doveď transporty', hlavni: true, stav: 'bezi', postup: 0, cil: { druh: 'dovest', svazy: ['h30', 'h31', 'h32'], kam: { x: -300, z: -260, hladina: 0, polomer: 110 }, lodi: 14 } }] }
  }
  if (m === 'pevnost') {
    const P = 75, max = 300, k = (id: string, druh: any, jmeno: string, poloha: any, trup = max) => ({ id, druh, jmeno, poloha, trup, max })
    st.stanice = { poloha: [0, 0, 0], drzi: 'souper', obsazeni: -100, rezim: 'pevnost', sekce: [k('jadro', 'jadro', 'Jádro', [0, 0, 0], 180), k('stit', 'stit', 'Štít', [0, 60, 0], 200), k('reaktor-1', 'reaktor', 'Přední reaktor', [0, -45, 50]), k('reaktor-2', 'reaktor', 'Zadní reaktor', [0, -45, -50], 90), k('baterie-1', 'baterie', 'Pravá baterie', [P, 0, 0], 40), k('baterie-2', 'baterie', 'Levá baterie', [-P, 0, 0]), k('baterie-3', 'baterie', 'Přední baterie', [0, 0, P], 0), k('baterie-4', 'baterie', 'Zadní baterie', [0, 0, -P]), k('dok-1', 'dok', 'Dok 1', [70, 10, 30]), k('dok-2', 'dok', 'Dok 2', [-70, 10, 30], 120)] }
    st.mise = { id: 'm7', nazev: 'Nad kaňonem', zvraty: [], hotove: [], zamer: 'obrana', cile: [{ id: 'c1', text: 'Zničte štít a jádro', hlavni: true, stav: 'bezi', postup: 0, cil: { druh: 'sekce', sekce: ['stit', 'jadro'] } }] }
  }
}
function upravZaznam(z: any, m: string) {
  const u = z.udalosti, ziva = z.pred.svazy.filter((s: any) => s.stav === 'boj' && s.prilet <= z.kolo)
  if (m === 'doprovod') ['h30', 'h31', 'h32'].forEach((id, k) => u.push({ typ: 'odlet', t: 4 + k * 4, svaz: id }))
  if (m === 'pevnost') { for (let t = 0.5; t < 15; t += 0.5) { const h = ziva.filter((s: any) => s.strana === 'hrac' && s.trida !== 'stihaci'), s = h[(t * 7 | 0) % h.length]; u.push({ typ: 'palba', t, od: s.id, na: t < 6 ? 'stit' : 'jadro', zbran: 'paprsek', pocet: 10, zasah: 0.8, smer: 'celo', let: 0, sestreleno: 0 }) } u.push({ typ: 'sekce', t: 6, sekce: 'stit' }, { typ: 'sekce', t: 14, sekce: 'jadro' }); for (const s of z.po.stanice.sekce) if (s.id === 'stit' || s.id === 'jadro') s.trup = 0 }
  if (m === 'kousky') { const jen = q.get('jen'); ziva.filter((s: any) => s.strana === 'hrac').forEach((s: any, k: number) => { if (!jen || s.kousek === jen) u.push({ typ: 'kousek', t: jen ? 0.6 : 0.5 + k * 0.1, svaz: s.id, kousek: s.kousek }) }) }
  if (m === 'zvraty') { const a = z.po.svazy.find((s: any) => s.strana === 'souper' && s.stav === 'boj' && !s.vlajkova); a.strana = 'hrac'; const b = structuredClone(z.po.svazy.find((s: any) => s.id === 'h2')); b.id = 'h40'; b.jmeno = 'Dobrovolníci'; b.lode.fill(1); b.poloha = [120, 0, 420]; b.celo = [0, 0, -1]; b.prilet = z.kolo + 1; b.stav = 'boj'; if (q.get('jen') !== 'prebeh') z.po.svazy.push(b); else z.po.svazy = z.po.svazy; if (q.get('jen') === 'posily') a.strana = 'souper' }
  u.sort((a: any, b: any) => a.t - b.t)
}
async function start() {
  const mise = q.get('mise') ?? ''
  if (q.has('zaber')) { sc.zaber(q.get('zaber'), undefined, q.get('misto') ?? 'zeme'); await new Promise((r) => setTimeout(r, +(q.get('cekej') ?? 4000))); return }
  if (q.get('rezim') === 'menu') { sc.menu(true); await new Promise((r) => setTimeout(r, +(q.get('cekej') ?? 6000))); return }
  let st: StavBitvy
  if (q.has('zadani')) {
    // skutečná mise tažení: ?zadani=1…12
    const [{ vytvorTazeni }, { PRIBEH }] = await Promise.all([import('../src/tazeni'), import('../src/pribeh')]), r = vytvorTazeni(PRIBEH)
    let t = r.nove({ obtiznost: 'stredni', osloveni: 'Admirále', seed: +(q.get('seed') ?? 1) })
    const N = +q.get('zadani')! - 1, zn = Object.keys(t.priznaky).find((k) => k.endsWith(PRIBEH.mise[0].id)); t = { ...t, dalsi: N, priznaky: { ...Object.fromEntries(Object.entries(t.priznaky).filter(([k]) => k !== zn)), ...(zn ? { [zn.replace(PRIBEH.mise[0].id, PRIBEH.mise[N].id)]: true } : {}) } }
    st = novaMise(r.zadani(t, t.flotila.map((x) => x.id))); (window as any).mise = st.mise
  } else st = novaBitva({ velikost: (q.get('velikost') ?? 'bitva') as Velikost, obtiznost: 'stredni', seed: +(q.get('seed') ?? 1), misto: (q.get('misto') ?? undefined) as any })
  if (mise) uprav(st, mise)
  for (let k = 1; k < +(q.get('kolo') ?? 1); k++) st = provedKolo(st, await rozkazy(st)).po
  await sc.zalozit(st)
  await new Promise((r) => setTimeout(r, +(q.get('cekej') ?? 1500)))
  const z = provedKolo(st, await rozkazy(st))
  if (mise) upravZaznam(z, mise)
  Object.assign(window, { z, st })
  sc.ukazat(st); sc.kamera.prehled()
  if (q.has('plan')) {
    const m: any = await import('../src/souper'), r = m.poradit(st, []), rozkazyH = Object.fromEntries(r.map((x: any) => [x.svaz, x])), zam = m.zamery(st, m.naplanuj(st, 'souper'))
    Object.assign(window, { planuj: (vybrany: string | null, rezim = 'pohyb') => sc.plan({ stav: st, vybrany, rozkazy: rozkazyH, zamery: zam, odhady: odhad(st, Object.values(rozkazyH) as any, zam), rezim }) })
    ;(window as any).planuj(q.get('plan') || null, q.get('rezimp') ?? 'pohyb'); return
  }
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
