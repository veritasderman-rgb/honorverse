/**
 * Důkaz, že na hráči záleží. Spuštění bez instalace navíc:
 *   npx esbuild mereni/dukaz.mts --bundle --platform=node --format=esm --outfile=/tmp/dukaz.mjs && node /tmp/dukaz.mjs [části] [počet] [--zapis]
 * části: velikosti,mensi,rovne,spad,obtiznost,formace,postoje,zasahy,hladiny,tridy,stanice,odhad,vyska,matice,cas,stab,kousky (výchozí všechny)
 * --zapis uloží výstup do docs/DUKAZ-mereni.md
 */
import { writeFileSync } from 'node:fs'
import { FORMACE, KOUSKY, POSTOJE, TRIDY, VELIKOSTI, ZASAHY } from '../src/jadro/data'
import { novaBitva, odhad, provedKolo, vychoziRozkaz } from '../src/jadro'
import type { Formace, Hladina, Postoj, Rozkaz, StavBitvy, Strana, Svaz, Trida, Velikost, Zasah } from '../src/jadro/typy'
import { promysli } from '../src/souper'
import { bitva, kolik, pct, serie, type Velitel } from './bitva'

const [casti0, n0] = process.argv.slice(2).filter((x) => !x.startsWith('--'))
const casti = !casti0 || casti0 === 'vse' ? null : casti0.split(',')
const N = Number(n0) || 100
const ven: string[] = []
const pis = (x: string) => { console.log(x); ven.push(x) }
const V: Velikost[] = ['sarvatka', 'bitva', 'velkobitva', 'armagedon']
const DVE: Velikost[] = ['sarvatka', 'bitva']
const kolikBitev = (v: Velikost) => (v === 'armagedon' ? Math.ceil(N / 3) : N)
const dobre: Velitel = { obtiznost: 'stredni' }
const cast = (j: string, nadpis: string, f: () => void) => { if (casti && !casti.includes(j)) return; const t = performance.now(); pis(`\n## ${nadpis}\n`); f(); console.log(`(${((performance.now() - t) / 1000).toFixed(0)} s)`) }

/** Výhry velitele A proti B, půl bitev z každé strany. */
function duel(n: number, velikosti: Velikost[], A: Velitel, B: Velitel, o: { sestavaA?: Trida[] } = {}, od = 3000) {
  let v = 0
  for (let i = 0; i < n; i++) {
    const vel = velikosti[i % velikosti.length], j = Math.floor(i / velikosti.length), st: Strana = j % 2 ? 'souper' : 'hrac'
    const s = bitva({ velikost: vel, obtiznost: 'stredni', seed: od + (j >> 1) }, st === 'hrac' ? A : B, st === 'hrac' ? B : A, { sestava: o.sestavaA ? { [st]: o.sestavaA } : undefined })
    if (s.konec!.vitez === st) v++; else if (s.konec!.vitez === 'nikdo') v += 0.5
  }
  return pct(v, n)
}

cast('velikosti', 'Rozumné velení proti pasivnímu', () => {
  pis('| Bitva | Výhry | Kola (10 % – medián – 90 %) |\n|---|---|---|')
  for (const v of V) { const s = serie(kolikBitev(v), v, dobre, 'pasivni'); pis(`| ${VELIKOSTI[v].jmeno} | ${pct(s.vyhry, s.n)} | ${kolik(s)} |`) }
})
cast('mensi', 'Flotila o 25 % menší s velením proti pasivní plné', () => {
  pis('| Bitva | Výhry | Kola |\n|---|---|---|')
  for (const v of V) { const s = serie(kolikBitev(v), v, dobre, 'pasivni', { dil: { hrac: 0.75 } }); pis(`| ${VELIKOSTI[v].jmeno} | ${pct(s.vyhry, s.n)} | ${kolik(s)} |`) }
})
cast('rovne', 'Velení proti velení', () => {
  pis('| Bitva | Výhry strany hráče | Kola | Konec 5.–10. kolo | Vlajková | Rozprášení | Čas | Vítěz držel stanici |\n|---|---|---|---|---|---|---|---|')
  for (const v of V) {
    const n = kolikBitev(v), duvody: Record<string, number> = {}, kol: number[] = []
    let vyhry = 0, drzel = 0, drzena = 0
    for (let i = 0; i < n; i++) {
      const b = bitva({ velikost: v, obtiznost: 'stredni', seed: 1 + i }, dobre, dobre), k = b.konec!
      vyhry += k.vitez === 'hrac' ? 1 : k.vitez === 'nikdo' ? 0.5 : 0
      kol.push(b.kolo); duvody[k.duvod] = (duvody[k.duvod] ?? 0) + 1
      if (b.stanice.drzi) { drzena++; if (b.stanice.drzi === k.vitez) drzel++ }
    }
    const d = (x: string) => pct(duvody[x] ?? 0, n)
    pis(`| ${VELIKOSTI[v].jmeno} | ${pct(vyhry, n)} | ${kolik({ kol })} | ${pct(kol.filter((x) => x >= 5 && x <= 10).length, n)} | ${d('vlajkova')} | ${d('rozprasen')} | ${d('cas')} | ${pct(drzel, drzena)} |`)
  }
})
cast('spad', 'Spád: ztráty v % flotily po kolech (velení × velení)', () => {
  pis('Průměr obou stran, jen bitvy, které do kola došly. Cíl: 1. kolo pár %, 2.–5. kolo 8–18 %.\n')
  pis(`| Bitva | ${Array.from({ length: 12 }, (_, i) => `${i + 1}.`).join(' | ')} |\n|---|${'---|'.repeat(12)}`)
  for (const v of V) {
    const z = new Array<number>(13).fill(0), n = new Array<number>(13).fill(0)
    for (let i = 0; i < Math.ceil(kolikBitev(v) / 2); i++) bitva({ velikost: v, obtiznost: 'stredni', seed: 200 + i }, dobre, dobre, { kazdeKolo: (q) => {
      let ztratil = 0, celkem = 0
      for (const s of q.pred.svazy) if (s.prilet === 0) celkem += s.lode.length
      for (const b of Object.values(q.bilance)) ztratil += b.ztratil
      z[q.kolo] += (100 * ztratil) / celkem; n[q.kolo]++
    } })
    pis(`| ${VELIKOSTI[v].jmeno} | ${z.slice(1).map((x, i) => (n[i + 1] ? (x / n[i + 1]).toFixed(1) : '–')).join(' | ')} |`)
  }
})
cast('stanice', 'Kolik vydrží stanice jako výhoda', () => {
  pis('Stanice se náhodně daruje jedné straně, jinak jsou si flotily rovné. Měří čistý vliv stanice, ne to, že ji silnější snáz obsadí.\n\n| Držitel od | Výhry držitele |\n|---|---|')
  for (const od of [1, 4]) {
    let v = 0, m = 0
    for (let i = 0; i < N; i++) {
      const kdo: Strana = i % 2 ? 'hrac' : 'souper', dar = { drzi: kdo, obsazeni: kdo === 'hrac' ? 100 : -100 }
      let s = novaBitva({ velikost: V[(i >> 1) % 3], obtiznost: 'stredni', seed: 5000 + (i >> 1) })
      while (!s.konec) { if (s.kolo === od) s = { ...s, stanice: { ...s.stanice, ...dar } }; s = provedKolo(s, [...promysli(s, 'hrac'), ...promysli(s, 'souper')]).po }
      if (s.kolo < od) continue
      m++; if (s.konec!.vitez === kdo) v++
    }
    pis(`| ${od}. kola | ${pct(v, m)} |`)
  }
})
cast('odhad', 'Odhad proti skutečnosti (záměry známé)', () => {
  let c = 0, t = 0
  for (const v of V) for (let seed = 1; seed <= 5; seed++) {
    let s = novaBitva({ velikost: v, obtiznost: 'stredni', seed })
    while (!s.konec) {
      const h = promysli(s, 'hrac'), p = promysli(s, 'souper'), o = odhad(s, h, p.map((r) => ({ svaz: r.svaz, znamy: true, rozkaz: r }))), z = provedKolo(s, [...h, ...p])
      for (const id in o) { const b = z.bilance[id]; c += 2; t += +(b.ztratil >= o[id].ztratim[0] && b.ztratil <= o[id].ztratim[1]) + +(b.znicil >= o[id].znicim[0] && b.znicil <= o[id].znicim[1]) }
      s = z.po
    }
  }
  pis(`Ztráty a zničené lodě padnou do ukázaného rozmezí v ${pct(t, c)} případů (${c} odhadů).`)
})
cast('obtiznost', 'Obtížnosti a povahy', () => {
  pis('| Souboj | Výhry prvního |\n|---|---|')
  for (const [a, b] of [['stredni', 'lehka'], ['tezka', 'stredni'], ['tezka', 'lehka']] as const) pis(`| ${a} × ${b} | ${duel(N, DVE, { obtiznost: a }, { obtiznost: b })} |`)
  pis(`| lehka × pasivní | ${duel(N, DVE, { obtiznost: 'lehka' }, 'pasivni')} |`)
  for (const [a, b] of [['utocny', 'opatrny'], ['obchvatny', 'opatrny'], ['obchvatny', 'utocny']] as const) pis(`| ${a} × ${b} | ${duel(N, DVE, { povaha: a }, { povaha: b })} |`)
})
cast('stab', 'Průměrný hráč (štáb) proti obtížnostem', () => {
  pis('Štáb hraje za hráče, soupeř na dané obtížnosti, rychlá bitva. Cíl: lehká 85 %, střední 60 %, těžká 35 %.\n\n| Obtížnost | Šarvátka | Bitva | Velkobitva | Průměr | Kola |\n|---|---|---|---|---|---|')
  for (const obtiznost of ['lehka', 'stredni', 'tezka'] as const) {
    const s = (['sarvatka', 'bitva', 'velkobitva'] as Velikost[]).map((v) => serie(N, v, 'stab', { obtiznost }, { obtiznost }, 700)), v = s.map((x) => x.vyhry + x.remizy / 2)
    pis(`| ${obtiznost} | ${v.map((x) => pct(x, N)).join(' | ')} | ${pct(v.reduce((a, b) => a + b), 3 * N)} | ${s.map(kolik).join(', ')} |`)
  }
})
cast('kousky', 'Kousky velitelů', () => {
  pis(`Velitel bez kousků proti veliteli s kousky vyhraje ${duel(N, DVE, { kousky: false }, dobre)} bitev.`)
  const kolo: Record<string, number[]> = {}, n = Math.ceil(N / 3)
  for (let i = 0; i < n; i++) bitva({ velikost: 'bitva', obtiznost: 'stredni', seed: 400 + i }, dobre, dobre, { kazdeKolo: (z) => { for (const u of z.udalosti) if (u.typ === 'kousek') (kolo[u.kousek] ??= []).push(z.kolo) } })
  pis('\n| Kousek | Použití | Průměrné kolo |\n|---|---|---|')
  for (const [k, v] of Object.entries(kolo)) pis(`| ${KOUSKY[k as keyof typeof KOUSKY].jmeno} | ${v.length} | ${(v.reduce((a, b) => a + b) / v.length).toFixed(1)} |`)
})
/** Bez = velitel, který volbu nesmí použít; Jen = používá jen ji. Obojí proti volnému veliteli. */
type Filtr = ((r: Rozkaz, s: Svaz) => Rozkaz) | null
function volba(nadpis: string, seznam: [string, Filtr, Filtr][]) {
  pis(`| ${nadpis} | Výhry bez ní | Výhry jen s ní |\n|---|---|---|`)
  for (const [j, bez, jen] of seznam) pis(`| ${j} | ${bez ? duel(N, DVE, { filtr: bez }, dobre) : '–'} | ${jen ? duel(N, DVE, { filtr: jen }, dobre) : '–'} |`)
}
const nahradaF: Record<Formace, Formace> = { stena: 'rozptyl', kuzel: 'rozptyl', koule: 'rozptyl', rozptyl: 'koule' }
cast('formace', 'Formace', () => volba('Formace', (Object.keys(FORMACE) as Formace[]).map((f) => [FORMACE[f].jmeno, (r) => (r.formace === f ? { ...r, formace: nahradaF[f] } : r), (r) => ({ ...r, formace: f })])))
cast('postoje', 'Postoje', () => volba('Postoj', (Object.keys(POSTOJE) as Postoj[]).map((p) => [POSTOJE[p].jmeno, (r) => (r.postoj === p ? { ...r, postoj: p === 'drzet' ? 'utok' : 'drzet', kryje: null } : r), p === 'kryt' ? null : (r) => ({ ...r, postoj: p, kryje: null })])))
cast('zasahy', 'Zásahy velení', () => volba('Zásah', [
  ...(Object.keys(ZASAHY) as Zasah[]).map((z): [string, Filtr, Filtr] => [ZASAHY[z].jmeno, (r) => (r.zasah === z ? { ...r, zasah: null } : r), (r) => (r.zasah && r.zasah !== z ? { ...r, zasah: null } : r)]),
  ['všechny zásahy', (r) => ({ ...r, zasah: null }), null],
]))
cast('hladiny', 'Hladiny', () => volba('Hladina', [
  ['změna hladiny (svaz zůstane, kde začal)', (r, s) => (r.kam ? { ...r, kam: { ...r.kam, hladina: s.hladina } } : r), null],
  ['jiná než střední', (r, s) => ({ ...r, kam: { x: r.kam?.x ?? s.poloha[0], z: r.kam?.z ?? s.poloha[2], hladina: 0 } }), null],
  ['střední', (r, s) => (r.kam?.hladina === 0 ? { ...r, kam: { ...r.kam, hladina: s.hladina || 1 } } : r), null],
]))
cast('tridy', 'Třídy: co když se jeden svaz nebo celá flotila vymění', () => {
  pis('| Třída | Jeden křižník vyměněn za ni | Celá flotila jen z ní | Bez ní (nahradí křižníky) |\n|---|---|---|---|')
  for (const t of Object.keys(TRIDY) as Trida[]) {
    const zaklad = VELIKOSTI.bitva.sestava, jeden = zaklad.slice()
    jeden[zaklad.lastIndexOf('krizniky')] = t
    const d = (s: Trida[]) => duel(N, ['bitva'], dobre, dobre, { sestavaA: s })
    pis(`| ${TRIDY[t].jmeno} | ${t === 'krizniky' ? '–' : d(jeden)} | ${d(zaklad.map(() => t))} | ${t === 'krizniky' ? '–' : d(zaklad.map((x) => (x === t ? 'krizniky' : x)))} |`)
  }
})
cast('vyska', 'Útok na stěnu podle směru', () => {
  pis('Stejně silné křižníky proti stěně křižníků, jedno kolo z místa; obránce míří na jiný svaz před sebou. Průměr 40 seedů.\n\n| Odkud | Formace útočníka | Zničil | Ztratil | Poměr |\n|---|---|---|---|---|')
  for (const f of ['stena', 'rozptyl'] as Formace[]) for (const [j, x, h, z] of [['zepředu', 0, 0, 280], ['z boku', 280, 0, 0], ['shora', 0, 1, 196], ['zezadu', 0, 0, -280]] as [string, number, Hladina, number][]) {
    const r = souboj(f, 'stena', x, h, z); pis(`| ${j} | ${FORMACE[f].jmeno} | ${r.znicil.toFixed(1)} | ${r.ztratil.toFixed(1)} | ${(r.znicil / Math.max(0.1, r.ztratil)).toFixed(1)} |`)
  }
})
cast('matice', 'Formace proti formaci zepředu', () => {
  const F = Object.keys(FORMACE) as Formace[]
  pis(`Křižníky, jedno kolo: zničil / ztratil, v závorce morálka útočníka a obránce potom. Kužel útočí ze 130, ostatní z 280.\n\n| útočník ↓ | ${F.map((f) => FORMACE[f].jmeno).join(' | ')} |\n|---|${F.map(() => '---').join('|')}|`)
  for (const a of F) pis(`| ${FORMACE[a].jmeno} | ${F.map((b) => { const r = souboj(a, b, 0, 0, a === 'kuzel' ? 130 : 280, false); return `${r.znicil.toFixed(1)}/${r.ztratil.toFixed(1)} (${r.mA.toFixed(0)}:${r.mB.toFixed(0)})` }).join(' | ')} |`)
})
/** Obránce stojí v počátku čelem k +z a míří na návnadu před sebou; útočník stojí na (x, h, z). */
function souboj(fa: Formace, fb: Formace, x: number, h: Hladina, z: number, navnada = true) {
  const v = { znicil: 0, ztratil: 0, mA: 0, mB: 0 }, l = Math.hypot(x, z)
  for (let i = 0; i < 40; i++) {
    const s = novaBitva({ velikost: 'bitva', obtiznost: 'stredni', seed: 9000 + i }), q = (id: string) => s.svazy.find((y) => y.id === id)!
    s.pole = []; s.stanice = { ...s.stanice, poloha: [5000, 0, 0] }
    Object.assign(q('h2'), { poloha: [x, h * 200, z], hladina: h, celo: [-x / l, 0, -z / l], formace: fa })
    Object.assign(q('s2'), { poloha: [0, 0, 0], celo: [0, 0, 1], formace: fb })
    Object.assign(q('h1'), { poloha: [0, 0, 700] }); Object.assign(q('s1'), { poloha: [0, 0, -700] })
    s.svazy = navnada ? [q('h2'), q('s2'), q('h1'), q('s1')] : [q('h2'), q('s2')]
    const rozkazy: Rozkaz[] = [{ ...vychoziRozkaz(s, 'h2'), cil: 's2' }, { ...vychoziRozkaz(s, 's2'), cil: navnada ? 'h1' : 'h2' }]
    if (navnada) rozkazy.push({ ...vychoziRozkaz(s, 'h1'), postoj: 'ustup', kam: { x: 0, z: 700, hladina: 0 } }, { ...vychoziRozkaz(s, 's1'), postoj: 'ustup', kam: { x: 0, z: -700, hladina: 0 } })
    const k = provedKolo(s, rozkazy)
    v.znicil += k.bilance.h2.znicil / 40; v.ztratil += k.bilance.h2.ztratil / 40; v.mA += k.po.svazy[0].moralka / 40; v.mB += k.po.svazy[1].moralka / 40
  }
  return v
}
cast('cas', 'Doba plánování', () => {
  pis('| Bitva | Obtížnost | Průměr | Nejvíc |\n|---|---|---|---|')
  for (const v of V) for (const obtiznost of ['stredni', 'tezka'] as const) {
    let nej = 0, sum = 0, n = 0
    const merit = (s: StavBitvy, st: Strana) => { const t = performance.now(), r = promysli(s, st, { obtiznost }), d = performance.now() - t; nej = Math.max(nej, d); sum += d; n++; return r }
    for (let i = 0; i < 3; i++) bitva({ velikost: v, obtiznost, seed: 70 + i }, merit, 'pasivni')
    pis(`| ${VELIKOSTI[v].jmeno} | ${obtiznost} | ${(sum / n).toFixed(0)} ms | ${nej.toFixed(0)} ms |`)
  }
})
if (process.argv.includes('--zapis')) writeFileSync('docs/DUKAZ-mereni.md', ven.join('\n') + '\n')
