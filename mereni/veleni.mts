/**
 * Důkaz velení záměrem (docs/VELENI.md). Spuštění:
 *   npx esbuild mereni/veleni.mts --bundle --platform=node --format=esm --outfile=/tmp/veleni.mjs && nice node /tmp/veleni.mjs [části] [počet bitev] [první seed]
 * části: bot, tempo, obejit, kryt, cas (výchozí všechny). Bot hraje za hráče proti střední; stejné bitvy hraje i štáb (`STAB`).
 */
import { TRIDY, VELIKOSTI, VYSKA_HLADINY, VYZBROJ } from '../src/jadro/data'
import { coVidi, novaBitva, pocetLodi, provedKolo, rozestav, vychoziRozkaz } from '../src/jadro'
import type { Formace, Hladina, StavBitvy, Strana, Svaz, Trida, Velikost } from '../src/jadro/typy'
import { STAB, volbaRozestaveni } from '../src/souper'
import { cena, vzdal } from '../src/souper/sila'
import { cile, domnenky, najezd, prehled } from '../src/souper/taktika'
import { dosah } from '../src/souper/zbrane'
import { VAHY_MISTA, doplnKridla, navrhniNavic, navrhniZamysly, prelozit, rozdelKridla, stredKridla, type Kridlo, type Zamysl, type Zamysly } from '../src/veleni'
import { bitva, pct, rozkazy, type Velitel } from './bitva'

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
  const kdo: [string, () => Velitel][] = [['štáb', () => ({ ...STAB })], ['záměry a zásah', () => bot({ navic: true })], ['jen záměry', () => bot({ navic: false, pokusu: Number(process.env.POKUSU) || undefined })], ['štáb bez zásahů a kousků', () => ({ usili: { ...STAB.usili, zasahy: false }, kousky: false })]]
  if (process.env.KDO) kdo.splice(0, kdo.length, ...process.env.KDO.split(',').map((i) => kdo[Number(i)]))
  const V: Velikost[] = ['sarvatka', 'bitva', 'velkobitva'], kus = Math.ceil(N / 3), v = V.map(() => kdo.map(() => 0))
  // všichni hrají tytéž bitvy ze zrcadlového rozestavení; průběh po seedech jde na stderr
  for (let i = 0; i < kus; i++) {
    V.forEach((velikost, a) => kdo.forEach(([, f], b) => { const k = bitva({ velikost, obtiznost: 'stredni', seed: OD + i }, f(), { obtiznost: 'stredni' }, { zrcadlo: true }).konec!.vitez; v[a][b] += k === 'hrac' ? 1 : k === 'nikdo' ? 0.5 : 0 }))
    console.error(`${i + 1}/${kus}: ${kdo.map(([j], b) => `${j} ${pct(v.reduce((x, y) => x + y[b], 0), 3 * (i + 1))}`).join(', ')}`)
  }
  console.log(`\n## Výhry proti střední, stejné bitvy (seedy od ${OD})\n\n| Bitva | n | ${kdo.map((k) => k[0]).join(' | ')} |\n|---|---|${kdo.map(() => '---|').join('')}`)
  V.forEach((x, a) => console.log(`| ${VELIKOSTI[x].jmeno} | ${kus} | ${v[a].map((y) => pct(y, kus)).join(' | ')} |`))
  console.log(`| **Celkem** | ${3 * kus} | ${kdo.map((_, b) => pct(v.reduce((x, y) => x + y[b], 0), 3 * kus)).join(' | ')} |`)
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
if (je('tempo')) {
  const nejbl = (s: StavBitvy, k: Kridlo) => { const c = stredKridla(s, k); return c && s.svazy.filter((x) => x.strana === 'souper' && x.stav === 'boj' && x.prilet <= s.kolo).sort((a, b) => Math.hypot(a.poloha[0] - c.x, a.poloha[2] - c.z) - Math.hypot(b.poloha[0] - c.x, b.poloha[2] - c.z))[0]?.id }
  /** hráč, který v 1. kole klepne a pak už jen nechá záměry běžet; `stanice` = linie jde první dvě kola ke stanici */
  const clovek = (stanice: boolean): Velitel => {
    let k: Kridlo[] = [], z: Zamysly = {}
    return (s) => {
      if (s.kolo === 1) { k = rozdelKridla(s, 'hrac'); z = {} }
      k = doplnKridla(s, 'hrac', k)
      for (const q of k) {
        const drzi = q.id === 'linie' && stanice && s.kolo <= 2, cil = nejbl(s, q)
        if (q.id === 'clona') z.clona = { typ: 'kryt', koho: 'linie' }
        else if (drzi) z[q.id] = { typ: 'drzet', kam: { x: 0, z: 0, hladina: 0 } }
        else if (cil && z[q.id]?.typ !== 'uder') z[q.id] = { typ: 'uder', cil }
      }
      return prelozit(s, 'hrac', k, z)
    }
  }
  /** každý svaz sám a naplno na svůj nejlepší cíl, jak by to hráč naklikal bez štábu */
  const rucne: Velitel = (s0, strana) => {
    const s = coVidi(s0, strana), p = prehled(s, strana, 'utocny', domnenky(s, strana))
    return p.moji.map((x) => { const c = cile(p, x)[0]; if (!c) return vychoziRozkaz(s, x.id); const r = najezd(p, x, c, 0, dosah(x) * 0.6, x.hladina), blizko = r.kam && vzdal({ poloha: [r.kam.x, r.kam.hladina * VYSKA_HLADINY, r.kam.z] }, c) < dosah(x); return blizko ? r : najezd(p, x, c, 0, dosah(x) * 0.6, x.hladina, { formace: 'kuzel' }) })
  }
  const kdo: [string, () => Velitel][] = [['štáb', () => ({ ...STAB })], ['ručně naplno', () => rucne], ['křídla: Udeřit od 1. kola', () => clovek(false)], ['křídla: ke stanici, od 3. Udeřit', () => clovek(true)], ['křídla: návrh štábu', () => bot({ navic: false })]]
  const kus = Math.ceil(N / 4)
  console.log(`\n## Kdy začne boj (soupeř střední, ${kus} bitev na buňku, seedy od ${OD})\n\nKolo, ve kterém obě strany dohromady ztratily 5 % trupu (medián, v závorce nejpozdější), a jaký díl síly Linie ve 3. / 4. kole pálil.\n\n| Velí | ${(['sarvatka', 'bitva', 'velkobitva', 'armagedon'] as Velikost[]).map((v) => VELIKOSTI[v].jmeno).join(' | ')} |\n|---|---|---|---|---|`)
  for (const [jmeno, f] of kdo) {
    const bunky = (['sarvatka', 'bitva', 'velkobitva', 'armagedon'] as Velikost[]).map((velikost) => {
      const kola: number[] = [], pali = [0, 0], sila = [0, 0]
      for (let i = 0; i < kus; i++) {
        let s = novaBitva({ velikost, obtiznost: 'stredni', seed: OD + i }), kolo5 = 9
        for (const strana of ['hrac', 'souper'] as Strana[]) { const v = volbaRozestaveni(s, strana); s = { ...rozestav(s, v.presuny), sestavy: { ...s.sestavy, [strana]: v.sestava } } }
        const v = f(), trup = (q: StavBitvy) => q.svazy.filter((x) => !x.prilet).reduce((a, x) => a + x.lode.reduce((b, l) => b + l, 0) * TRIDY[x.trida].trup, 0), start = trup(s)
        while (!s.konec && s.kolo <= 8) {
          const z = provedKolo(s, [...rozkazy(s, 'hrac', v), ...rozkazy(s, 'souper', { obtiznost: 'stredni' })]), j = s.kolo - 3
          if (j === 0 || j === 1) for (const x of s.svazy) if (x.strana === 'hrac' && x.stav === 'boj' && (x.trida === 'bitevni' || x.trida === 'krizniky')) { const c = x.lode.filter((l) => l > 0).length * cena(x); sila[j] += c; if (z.udalosti.some((u) => u.typ === 'palba' && u.od === x.id)) pali[j] += c }
          if (kolo5 === 9 && trup(z.po) < start * 0.95) kolo5 = s.kolo
          s = z.po
        }
        kola.push(kolo5)
      }
      kola.sort((a, b) => a - b)
      return `${kola[kola.length >> 1]} (${kola[kola.length - 1]}) ${pct(pali[0], sila[0])} / ${pct(pali[1], sila[1])}`
    })
    console.log(`| ${jmeno} | ${bunky.join(' | ')} |`)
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
