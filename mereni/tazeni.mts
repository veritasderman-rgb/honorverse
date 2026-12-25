/**
 * Vyvážení tažení: štáb odehraje příběh proti soupeři a před každou misí se ze stejného stavu zkusí i jiné způsoby hraní.
 *   npx esbuild mereni/tazeni.mts --bundle --platform=node --format=esm --outfile=/tmp/tazeni.mjs && node /tmp/tazeni.mjs [běhů=12] [mise=vse|zvoneni,majak] [kdo=stab,hromada,stat] [--obtiznost=stredni] [--od=1] [--kola] [--volby] [--stav=1|0.55]
 * --prelet=0.85,0.96,0: před misemi 2, 7 a 10 je let systémem: zásoba, zbylé lodě, morálka (výchozí je průměr štábu; nejhorší 0.5,0.9,-10)
 * --stav=1: do každé mise jde plná flotila, 0.55 = oslabená (jinak podle toho, jak tažení šlo)
 * kdo: stab = poradit(), dobry = pečlivější štáb, hromada = všichni na nejbližšího, utek = všichni couvají ke kraji, stat = nikdo se nehne, beh = kdo má kam letět, letí naplno
 */
import { novaMise, provedKolo, vBoji, vychoziRozkaz, zkontrolujZadani } from '../src/jadro'
import { TRIDY, VYLEPSENI } from '../src/jadro/data'
import { orizniKam } from '../src/jadro/geometrie'
import { nahoda } from '../src/jadro/nahoda'
import type { Obtiznost, Rozkaz, StavBitvy, Svaz, Zamer, ZaznamKola } from '../src/jadro/typy'
import { PRIBEH } from '../src/pribeh'
import { naplanuj, poradit, promysli, zamery } from '../src/souper'
import { VAHA_CILE } from '../src/souper/cile'
import { hodnota, vytvorTazeni } from '../src/tazeni'
import type { Rozhodnuti, StavTazeni } from '../src/tazeni/typy'
import { kolik, pct } from './bitva'

const arg = process.argv.slice(2), vol = (j: string, d: string) => arg.find((x) => x.startsWith(`--${j}=`))?.split('=')[1] ?? d
const poz = arg.filter((x) => !x.startsWith('--'))
const N = Number(poz[0]) || 12, chci = !poz[1] || poz[1] === 'vse' ? null : poz[1].split(','), kdo = (poz[2] ?? 'stab,hromada,stat').split(',')
const obtiznost = vol('obtiznost', 'stredni') as Obtiznost, OD = Number(vol('od', '1')), STAV = Number(vol('stav', '0')), KOLA = arg.includes('--kola'), VOLBY = arg.includes('--volby')
const r = vytvorTazeni(PRIBEH)

const JINAK = JSON.parse(vol('vahy', '{}')) as Partial<typeof VAHA_CILE>
const PRELET = vol('prelet', '0.85,0.96,0').split(',').map(Number)
type Hrac = (b: StavBitvy, videt?: Zamer[]) => Rozkaz[]
const moji = (b: StavBitvy) => b.svazy.filter((x) => x.strana === 'hrac' && vBoji(x, b.kolo))
const vz = (a: Svaz, b: Svaz) => Math.hypot(a.poloha[0] - b.poloha[0], a.poloha[1] - b.poloha[1], a.poloha[2] - b.poloha[2])
/** Nudné strategie: kdyby některá vyhrávala všude, je hra rozbitá. */
const HRACI: Record<string, Hrac> = {
  stab: (b, videt) => poradit(b, [], videt),
  dobry: (b) => promysli(b, 'hrac', { obtiznost: 'tezka', usili: { pokusu: 160 } }),
  /** pro A/B: štáb s jinými vahami cílů */
  jinak: (b) => { const v = { ...VAHA_CILE }; Object.assign(VAHA_CILE, JINAK); try { return poradit(b, []) } finally { Object.assign(VAHA_CILE, v) } },
  stat: (b) => moji(b).map((x) => vychoziRozkaz(b, x.id)),
  hromada(b) {
    const m = moji(b), cizi = b.svazy.filter((x) => x.strana === 'souper' && vBoji(x, b.kolo)), v = m.find((x) => x.vlajkova) ?? m[0]
    const c = v && cizi.slice().sort((p, q) => vz(v, p) - vz(v, q))[0]
    return m.map((s) => {
      const z = vychoziRozkaz(b, s.id)
      if (!c || s.trida === 'transporty') return cesta(b, s) ?? z
      const d = vz(s, c), k = Math.max(0, d - TRIDY[s.trida].dosah * 0.55) / (d || 1)
      return { ...z, postoj: 'utok', cil: c.id, kam: orizniKam(s, { x: s.poloha[0] + (c.poloha[0] - s.poloha[0]) * k, z: s.poloha[2] + (c.poloha[2] - s.poloha[2]) * k, hladina: s.hladina }, z.formace, null) }
    })
  },
  /** všichni couvají do rohu u vlastního kraje */
  utek: (b) => moji(b).map((s) => cesta(b, s) ?? { ...vychoziRozkaz(b, s.id), postoj: 'ustup', kam: orizniKam(s, { x: s.poloha[0], z: 720, hladina: s.hladina }, s.formace, null) }),
  beh: (b) => moji(b).map((s) => cesta(b, s) ?? vychoziRozkaz(b, s.id)),
}
function cesta(b: StavBitvy, s: Svaz): Rozkaz | null {
  for (const c of b.mise?.cile ?? []) if (c.cil.druh === 'dovest' && c.stav !== 'nesplnen' && c.cil.svazy.includes(s.id)) {
    const k = c.cil.kam
    return { ...vychoziRozkaz(b, s.id), formace: 'kuzel', zasah: s.trida === 'transporty' ? 'plnyTah' : null, kam: orizniKam(s, { x: k.x, z: k.z, hladina: k.hladina }, 'kuzel', s.trida === 'transporty' ? 'plnyTah' : null) }
  }
  return null
}
function vypisKolo(z: ZaznamKola) {
  const radka = (s: Svaz) => {
    const q = z.rozkazy.find((x) => x.svaz === s.id), kde = s.odletel ? 'DOMA' : s.stav === 'boj' ? s.poloha.map(Math.round).join(',') : s.stav
    const co = q ? `${q.formace.slice(0, 2)}/${q.postoj.slice(0, 2)}${q.zasah ? '+' + q.zasah : ''}${q.kousek ? '!' : ''}${q.cil ? '>' + q.cil : ''}` : ''
    return `${s.id}[${s.lode.filter((l) => l > 0).length}/${s.lode.length} m${Math.round(s.moralka)} ${kde} ${co}]`
  }
  for (const st of ['hrac', 'souper']) console.log(`k${z.kolo} ${st.slice(0, 1)}: ${z.po.svazy.filter((s) => s.strana === st && s.prilet <= z.kolo).map(radka).join(' ')}`)
  console.log(`   ${z.po.mise!.cile.map((c) => `${c.id}:${c.stav}:${c.postup.toFixed(2)}`).join(' ')} ${z.po.stanice.sekce.filter((x) => x.trup < x.max).map((x) => `${x.id} ${Math.round(100 * x.trup / x.max)}%`).join(' ')}${z.po.konec ? ' KONEC ' + z.po.konec.vitez + ' ' + z.po.konec.duvod : ''}`)
}
interface Vysl { vyhra: boolean; kol: number; duvod: string; ztrat: number; trupu: number; zniceno: number; cile: Record<string, boolean>; kousky: { kdo: string; kolo: number }[]; ms: number; volba: string; flotila: number; lodi: number; /** ztráty obou stran v % přítomných lodí po kolech */ spad: number[] }
function hraj(b: StavBitvy, h: Hrac, volba: string, flotila: number): { v: Vysl; b: StavBitvy } {
  let ms = 0
  const spad: number[] = []
  const kousky: Vysl['kousky'] = [], lodi = b.svazy.reduce((a, x) => a + x.lode.length, 0)
  while (!b.konec) {
    const t = performance.now(), p = naplanuj(b, 'souper'); ms = Math.max(ms, performance.now() - t)
    const m = h(b, zamery(b, p)), z = provedKolo(b, [...m, ...p])
    for (const u of z.udalosti) if (u.typ === 'kousek') kousky.push({ kdo: b.svazy.find((s) => s.id === u.svaz)!.strana[0] + ':' + u.kousek, kolo: z.kolo })
    if (KOLA) vypisKolo(z)
    let mrtvych = 0, zivych = 0
    for (const x of b.svazy) if (z.bilance[x.id]) { mrtvych += z.bilance[x.id].ztratil; zivych += x.lode.length }
    spad.push(100 * mrtvych / (zivych || 1))
    b = z.po
  }
  let ztrat = 0, trupu = 0, celkem = 0, zn = 0, znC = 0
  for (const s of b.svazy) {
    const t = TRIDY[s.trida].trup, mrtvych = s.lode.filter((l) => l <= 0).length
    if (s.strana === 'hrac') { ztrat += mrtvych; trupu += mrtvych * t; celkem += s.lode.length * t } else if (s.prilet <= b.kolo) { zn += (s.stav === 'boj' ? mrtvych : s.lode.length) * t; znC += s.lode.length * t }
  }
  return { b, v: { vyhra: b.konec!.vitez === 'hrac', kol: b.kolo, duvod: b.konec!.duvod, ztrat, trupu: trupu / celkem, zniceno: zn / (znC || 1), cile: Object.fromEntries(b.mise!.cile.map((c) => [(c.hlavni ? '*' : '') + c.id, c.stav === 'splnen'])), kousky, ms, volba, flotila, lodi, spad } }
}

const vysledky = new Map<string, Map<string, Vysl[]>>()
for (let i = 0; i < N; i++) {
  const seed = OD * 1000 + i * 17, rnd = nahoda(seed)
  let s: StavTazeni = r.nove({ obtiznost, osloveni: 'Admirálko', seed }), prohry = 0
  const zvol = (x: Rozhodnuti | undefined) => { const v = r.volby(s, x); if (!v.length) return ''; const y = v[Math.floor(rnd() * v.length)]; s = r.rozhodni(s, x!, y.id); return y.id }
  for (let m = r.mise(s); m; m = r.mise(s)) {
    const volba = zvol(m.pred)
    // loděnice: napůl opravy, napůl vylepšení, podle hráče
    const nakup = () => { for (const x of [...s.flotila].sort((a, b) => a.lodi / a.maxLodi - b.lodi / b.maxLodi)) for (let n = x.maxLodi - x.lodi; n > 0; n--) { const t = r.oprav(s, x.id, n); if (t) { s = t; break } } }
    if (i % 3 === 0) for (const x of s.flotila) { const v = Object.keys(VYLEPSENI)[Math.floor(rnd() * 5)]; s = r.vylepsi(s, x.id, v) ?? s }
    nakup()
    if (STAV) s = { ...s, flotila: s.flotila.map((x) => ({ ...x, lodi: Math.max(2, Math.round(x.maxLodi * STAV)) })) }
    // vlajková jede vždycky, zbytek podle počtu lodí, občas náhodně
    const vybrane = [...s.flotila].map((x) => ({ x, v: (x.vlajkova ? 9 : 0) + x.lodi / x.maxLodi + rnd() * (i % 2 ? 1 : 0.1) })).sort((a, b) => b.v - a.v).slice(0, m.mist).map((y) => y.x.id)
    const let_ = ['majak', 'kanon', 'smena'].includes(m.id)
    if (let_) s = { ...s, moralka: s.moralka + PRELET[2], flotila: s.flotila.map((x) => ({ ...x, lodi: Math.max(1, Math.round(x.lodi * PRELET[1])) })) }
    const z0 = r.zadani(s, vybrane), z = let_ ? { ...z0, hrac: z0.hrac.map((x) => ({ ...x, zasoba: PRELET[0] })) } : z0, chyby = zkontrolujZadani(z)
    if (chyby.length) console.log('CHYBA ZADÁNÍ', chyby)
    const zajima = !chci || chci.includes(m.id)
    let hlavni: StavBitvy | null = null
    if (KOLA && zajima) console.log(`=== ${m.id} volba ${volba}`)
    for (const k of zajima ? [...new Set(['stab', ...kdo])] : ['stab']) {
      const { v, b } = hraj(novaMise(z), HRACI[k], volba, hodnota(s.flotila) / hodnota(PRIBEH.pocatecni))
      if (k === 'stab') hlavni = b
      if (!vysledky.has(m.id)) vysledky.set(m.id, new Map())
      const q = vysledky.get(m.id)!
      if (zajima) q.set(k, [...(q.get(k) ?? []), v])
    }
    const { stav, zprava } = r.uzavri(s, hlavni!, vybrane, hlavni!.kolo)
    s = stav
    if (zprava.vyhra || m.prohraPokracuje) { prohry = 0; zvol(m.po) } else if (++prohry >= 3) break
    if (chci && chci.every((x) => (PRIBEH.mise.find((y) => y.id === x)?.cislo ?? 0) < (r.mise(s)?.cislo ?? 99))) break
  }
}
const prumer = (a: number[]) => a.reduce((x, y) => x + y, 0) / Math.max(1, a.length)
console.log(`| Mise | Kdo hraje | Bitev | Flotila před | Lodí | Výhry | Kola | Ztráty (trup) | Zničil | Cíle | Prohrál | Ztráty na kolo 1.–6. (%) |\n|---|---|---|---|---|---|---|---|---|---|---|---|`)
for (const m of PRIBEH.mise) for (const [k, v] of vysledky.get(m.id) ?? []) {
  const skupiny: [string, Vysl[]][] = VOLBY ? [...new Set(v.map((x) => x.volba))].map((x) => [`${k} ${x}`, v.filter((y) => y.volba === x)]) : [[k, v]]
  for (const [j, a] of skupiny) {
    const cile = [...new Set(a.flatMap((x) => Object.keys(x.cile)))].map((c) => { const s = a.filter((x) => c in x.cile); return `${c} ${pct(s.filter((x) => x.cile[c]).length, s.length)}` }).join(', ')
    const pro: Record<string, number> = {}; for (const x of a) if (!x.vyhra) pro[x.duvod] = (pro[x.duvod] ?? 0) + 1
    console.log(`| ${m.cislo} ${m.nazev} | ${j} | ${a.length} | ${Math.round(100 * prumer(a.map((x) => x.flotila)))} % | ${Math.round(prumer(a.map((x) => x.lodi)))} | ${pct(a.filter((x) => x.vyhra).length, a.length)} | ${kolik({ kol: a.map((x) => x.kol) })} | ${Math.round(100 * prumer(a.map((x) => x.trupu)))} % | ${Math.round(100 * prumer(a.map((x) => x.zniceno)))} % | ${cile} | ${JSON.stringify(pro)} | ${[0, 1, 2, 3, 4, 5].map((k) => a.filter((x) => x.spad.length > k).map((x) => x.spad[k])).filter((x) => x.length).map((x) => prumer(x).toFixed(1)).join(' / ')} |`)
  }
}
const ks = [...vysledky.values()].flatMap((x) => [...(x.get('stab') ?? [])].flatMap((y) => y.kousky)), podle: Record<string, number[]> = {}
for (const x of ks) (podle[x.kdo] ??= []).push(x.kolo)
console.log('\nkousky (strana: kolikrát, průměrné kolo): ' + Object.entries(podle).map(([k, v]) => `${k} ${v.length}× k${prumer(v).toFixed(1)}`).join(', '))
console.log('nejdelší plán soupeře: ' + Math.max(...[...vysledky.values()].flatMap((x) => [...x.values()].flat().map((y) => y.ms))).toFixed(0) + ' ms')
