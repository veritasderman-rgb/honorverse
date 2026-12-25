/**
 * Důkaz velení záměrem (docs/VELENI.md). Spuštění:
 *   npx esbuild mereni/veleni.mts --bundle --platform=node --format=esm --outfile=/tmp/veleni.mjs && nice node /tmp/veleni.mjs [části] [počet bitev] [první seed]
 * části: bot, obejit, kryt, cas (výchozí všechny). Bot hraje za hráče proti střední; stejné bitvy hraje i štáb (`STAB`).
 */
import { VELIKOSTI, VYSKA_HLADINY, VYZBROJ } from '../src/jadro/data'
import { novaBitva, pocetLodi, provedKolo, vychoziRozkaz } from '../src/jadro'
import type { Formace, Hladina, StavBitvy, Strana, Svaz, Trida, Velikost } from '../src/jadro/typy'
import { STAB } from '../src/souper'
import { VAHY_MISTA, doplnKridla, navrhniNavic, navrhniZamysly, prelozit, rozdelKridla, type Kridlo, type Zamysl, type Zamysly } from '../src/veleni'
import { bitva, pct, type Velitel } from './bitva'

const [casti0 = 'vse', n0, od0] = process.argv.slice(2), casti = casti0 === 'vse' ? null : casti0.split(',')
// ladění: VAHY='{"dostanu":0.3}' přepíše váhy, KDO=2 pustí jen jednoho bota
Object.assign(VAHY_MISTA, JSON.parse(process.env.VAHY ?? '{}'))
const N = Number(n0) || 40, OD = Number(od0) || 7000, je = (x: string) => !casti || casti.includes(x)

/** Bot: křídla si rozdělí na začátku bitvy a pak už volí jen záměry. */
export function bot(o: { navic: boolean; pokusu?: number }): Velitel {
  let kridla: Kridlo[] = [], seed = ''
  return (s: StavBitvy, strana: Strana) => {
    if (seed !== `${s.seed}/${s.velikost}/${strana}` || s.kolo === 1) { kridla = rozdelKridla(s, strana); seed = `${s.seed}/${s.velikost}/${strana}` }
    kridla = doplnKridla(s, strana, kridla)
    const z = navrhniZamysly(s, strana, kridla, o.pokusu)
    return prelozit(s, strana, kridla, z, [], o.navic ? navrhniNavic(s, strana, kridla, z) : {})
  }
}
if (je('bot')) {
  const kdo: [string, () => Velitel][] = [['štáb', () => ({ ...STAB })], ['záměry a zásah', () => bot({ navic: true })], ['jen záměry', () => bot({ navic: false })]]
  if (process.env.KDO) kdo.splice(0, kdo.length, ...process.env.KDO.split(',').map((i) => kdo[Number(i)]))
  console.log(`\n## Výhry proti střední, stejné bitvy (seedy od ${OD})\n\n| Bitva | n | ${kdo.map((k) => k[0]).join(' | ')} |\n|---|---|${kdo.map(() => '---|').join('')}`)
  const celkem = kdo.map(() => 0)
  let n = 0
  for (const velikost of ['sarvatka', 'bitva', 'velkobitva'] as Velikost[]) {
    const kus = Math.ceil(N / 3), v = kdo.map(([, f]) => { let a = 0; for (let i = 0; i < kus; i++) { const k = bitva({ velikost, obtiznost: 'stredni', seed: OD + i }, f(), { obtiznost: 'stredni' }, { zrcadlo: true }).konec!.vitez; a += k === 'hrac' ? 1 : k === 'nikdo' ? 0.5 : 0 } return a })
    v.forEach((x, i) => { celkem[i] += x }); n += kus
    console.log(`| ${VELIKOSTI[velikost].jmeno} | ${kus} | ${v.map((x) => pct(x, kus)).join(' | ')} |`)
  }
  console.log(`| **Celkem** | ${n} | ${celkem.map((x) => pct(x, n)).join(' | ')} |`)
}

interface Kus { id: string; trida: Trida; x: number; z: number; h?: Hladina; formace?: Formace; vyzbroj?: string; dil?: number }
function situace(kusy: Kus[], seed: number): StavBitvy {
  const s = novaBitva({ velikost: 'bitva', obtiznost: 'stredni', seed })
  return { ...s, kolo: 4, pole: [], svazy: kusy.map((k): Svaz => ({
    id: k.id, strana: k.id[0] === 'h' ? 'hrac' : 'souper', jmeno: k.id, trida: k.trida, vlajkova: false, lode: new Array(Math.round(pocetLodi(k.trida, 'bitva') * (k.dil ?? 1))).fill(1), poloha: [k.x, (k.h ?? 0) * VYSKA_HLADINY, k.z], hladina: k.h ?? 0,
    celo: [0, 0, k.id[0] === 'h' ? -1 : 1], formace: k.formace ?? 'stena', moralka: 90, stav: 'boj', prilet: 0, vyzbroj: k.vyzbroj ?? VYZBROJ[k.trida][0].id,
  })) }
}
const zije = (s: StavBitvy, id: string) => s.svazy.find((x) => x.id === id)!.lode.reduce((a, l) => a + l, 0) / s.svazy.find((x) => x.id === id)!.lode.length
/** Odehraje pár kol se stejnými záměry; soupeř má výchozí rozkazy (stojí a střílí), nebo ho vede funkce. */
function sehraj(s: StavBitvy, kridla: Kridlo[], z: Zamysly, kol: number, souper: (s: StavBitvy) => ReturnType<typeof vychoziRozkaz>[]) {
  for (let i = 0; i < kol && !s.konec; i++) s = provedKolo(s, [...prelozit(s, 'hrac', kridla, z), ...souper(s)]).po
  return s
}
const stoji = (s: StavBitvy) => s.svazy.filter((x) => x.strana === 'souper' && x.stav === 'boj').map((x) => vychoziRozkaz(s, x.id))
const los = (i: number, k: number) => { const v = Math.sin(i * 127.1 + k * 311.7) * 43758.5453; return v - Math.floor(v) }

if (je('obejit')) {
  console.log('\n## Obejít proti Udeřit na stěnu (2 kola, soupeř drží Stěnu čelem k linii)\n\n| Útočí | Záměr | Cíl ztratil | Úder ztratil | Rozdíl |\n|---|---|---|---|---|')
  for (const [jmeno, uder, cil] of [['Křižníky', 'krizniky', 'krizniky'], ['Křižníky na bitevní', 'krizniky', 'bitevni'], ['Torpédovci', 'torpedovci', 'krizniky'], ['Torpédovci na bitevní', 'torpedovci', 'bitevni']] as [string, Trida, Trida][])
    for (const z of [{ typ: 'uder', cil: 's1' }, { typ: 'obejit', cil: 's1', odkud: 'shora' }, { typ: 'obejit', cil: 's1', odkud: 'zdola' }] as Zamysl[]) {
      let ma = 0, dal = 0
      for (let i = 0; i < 12; i++) {
        const s0 = situace([{ id: 'h1', trida: 'krizniky', x: 0, z: 330 }, { id: 'h2', trida: uder, x: 180 + 120 * los(i, 1), z: 330 + 80 * los(i, 2) }, { id: 's1', trida: cil, x: 40 * los(i, 3), z: -60 - 60 * los(i, 4) }, { id: 's2', trida: 'krizniky', x: -240, z: -100 }], OD + i)
        const s = sehraj(s0, [{ id: 'linie', jmeno: '', svazy: ['h1'] }, { id: 'uder', jmeno: '', svazy: ['h2'] }], { linie: { typ: 'drzet', kam: null }, uder: z }, 2, stoji)
        dal += 1 - zije(s, 's1'); ma += 1 - zije(s, 'h2')
      }
      console.log(`| ${jmeno} | ${z.typ === 'obejit' ? 'Obejít ' + z.odkud : 'Udeřit'} | ${pct(dal, 12)} | ${pct(ma, 12)} | ${pct(dal - ma, 12)} |`)
    }
}
if (je('kryt')) {
  console.log('\n## Krýt: ztráty kryté linie za 2 kola\n\n| Linie | Útočí | Clona drží opodál | Clona kryje | Úbytek ztrát |\n|---|---|---|---|---|')
  for (const [linie, t1, t2] of [['bitevni', 'torpedovci', 'krizniky'], ['krizniky', 'torpedovci', 'krizniky'], ['bitevni', 'krizniky', 'krizniky']] as Trida[][]) {
    const v = [0, 0], kr: Kridlo[] = [{ id: 'linie', jmeno: '', svazy: ['h1'] }, { id: 'clona', jmeno: '', svazy: ['h2'] }]
    for (let i = 0; i < 12; i++) ([{ typ: 'drzet', kam: null }, { typ: 'kryt', koho: 'linie' }] as Zamysl[]).forEach((z, j) => {
      const s0 = situace([{ id: 'h1', trida: linie as Trida, x: 0, z: 200 }, { id: 'h2', trida: 'fregaty', x: 260 + 40 * los(i, 1), z: 260, formace: 'koule' }, { id: 's1', trida: t1 as Trida, x: -60 + 60 * los(i, 2), z: -90 - 40 * los(i, 3), formace: 'rozptyl', dil: 0.5 }, { id: 's2', trida: t2 as Trida, x: 160, z: -110, dil: 0.5 }], OD + i)
      const s = sehraj(s0, kr, { linie: { typ: 'drzet', kam: null }, clona: z }, 2, (q) => stoji(q).map((r) => ({ ...r, cil: 'h1', postoj: 'utok' })))
      v[j] += 1 - zije(s, 'h1')
    })
    console.log(`| ${linie} | ${t1} + ${t2} | ${pct(v[0], 12)} | ${pct(v[1], 12)} | ${pct(v[0] - v[1], v[0])} |`)
  }
}
if (je('cas')) {
  console.log('\n## Čas jednoho překladu (ms, medián / 95 %) a návrhu záměrů\n\n| Bitva | první v kole | další (tažení) | návrh |\n|---|---|---|---|')
  for (const velikost of ['sarvatka', 'bitva', 'velkobitva', 'armagedon'] as Velikost[]) {
    const prvni: number[] = [], dalsi: number[] = [], navrh: number[] = []
    bitva({ velikost, obtiznost: 'stredni', seed: OD }, (s, strana) => {
      const k = rozdelKridla(s, strana), t0 = performance.now(), z = navrhniZamysly({ ...s }, strana, k); navrh.push(performance.now() - t0)
      for (let i = 0; i < 6; i++) { const s2 = { ...s }, t = performance.now(); prelozit(s2, strana, k, z); const u = performance.now(); prelozit(s2, strana, k, { ...z, linie: { typ: 'drzet', kam: { x: i * 20, z: 200, hladina: 0 } } }); prvni.push(u - t); dalsi.push(performance.now() - u) }
      return prelozit(s, strana, k, z)
    }, { obtiznost: 'lehka' })
    const q = (a: number[], p: number) => a.sort((x, y) => x - y)[Math.floor(p * (a.length - 1))].toFixed(1)
    console.log(`| ${VELIKOSTI[velikost].jmeno} | ${q(prvni, 0.5)} / ${q(prvni, 0.95)} | ${q(dalsi, 0.5)} / ${q(dalsi, 0.95)} | ${q(navrh, 0.5)} / ${q(navrh, 0.95)} |`)
  }
}
