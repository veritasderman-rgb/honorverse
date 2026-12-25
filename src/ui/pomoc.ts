/** Čeština, počty a výpočty, které UI potřebuje. */
import { KOUSKY, KROK, LODI_VE_SVAZU, TRIDY, VELIKOSTI, ZASAHY } from '../jadro/data'
import type { Odhad, Smer, StavBitvy, Strana, Svaz, Trida, Udalost, Velikost, ZaznamKola } from '../jadro/typy'

export function sklonuj(n: number, jedna: string, dve: string, pet: string): string {
  const a = Math.abs(n)
  return `${n.toLocaleString('cs-CZ')} ${a === 1 ? jedna : a >= 2 && a <= 4 ? dve : pet}`
}
export const lodi = (n: number) => sklonuj(n, 'loď', 'lodě', 'lodí')
export const znicenych = (n: number) => sklonuj(n, 'zničená loď', 'zničené lodě', 'zničených lodí')

export const zivych = (s: Svaz) => s.lode.reduce((a, t) => a + (t > 0 ? 1 : 0), 0)

export function lodiSestavy(sestava: Trida[], velikost: Velikost): number {
  const k = VELIKOSTI[velikost].nasobek
  return sestava.reduce((a, t) => a + Math.round(LODI_VE_SVAZU[t] * k), 0)
}

export const rozmezi = ([a, b]: [number, number]) => {
  const x = Math.round(a), y = Math.round(b)
  return x === y ? `${x}` : `${x}–${y}`
}
export const stred = ([a, b]: [number, number]) => Math.round((a + b) / 2)

/** Slovní varování na kartě; čelo není slabina. */
export const ODKRYTY: Record<Smer, string | null> = {
  celo: null, bok: 'odkrytý bok', zad: 'odkrytá záda', shora: 'odkrytý shora', zdola: 'odkrytý zdola',
}
export const SMER: Record<Smer, string> = { celo: 'zepředu', bok: 'z boku', zad: 'zezadu', shora: 'shora', zdola: 'zdola' }

export const jmeno = (b: StavBitvy, id: string) =>
  b.svazy.find(s => s.id === id)?.jmeno ?? b.stanice.sekce.find(s => s.id === id)?.jmeno ?? id

/** Věta odhadu. Jména svazů zůstávají v 1. pádě (za slovem „svaz“). */
export function vetaOdhadu(b: StavBitvy, o: Odhad | undefined, plnyTah: boolean): { text: string; pozor: string } {
  if (!o) return { text: 'Odhad se počítá.', pozor: '' }
  const ztr = Math.round(o.ztratim[1]) === 0 ? 'neztratíš nic' : `ztratíš ${rozmezi(o.ztratim)}`
  let text: string
  const naSekci = o.zasahnu ? b.stanice.sekce.find(s => s.id === o.zasahnu!.na) : undefined
  if (!plnyTah && o.vDosahu && naSekci) {
    const h0 = o.hrozba
    return {
      text: `Pálíš na ${naSekci.jmeno}. Ubereš ${rozmezi(o.znicim)} z trupu ${Math.ceil(naSekci.trup)}, ${ztr}.`,
      pozor: h0 && h0.smer !== 'celo' ? `Pozor, ${SMER[h0.smer]} tě zasáhne svaz ${jmeno(b, h0.od)}.` : '',
    }
  }
  if (plnyTah) text = `Plný tah: nepálíš a ${ztr}.`
  else if (!o.vDosahu || !o.zasahnu) text = `Nikoho nedostřelíš, ${ztr}.`
  else {
    const cil = `svaz ${jmeno(b, o.zasahnu.na)}`
    text = `Trefíš ${cil} ${SMER[o.zasahnu.smer]}. Zničíš ${rozmezi(o.znicim)}, ${ztr}.`
  }
  const h = o.hrozba
  const pozor = h && h.smer !== 'celo' ? `Pozor, ${SMER[h.smer]} tě zasáhne svaz ${jmeno(b, h.od)}.` : ''
  return { text, pozor }
}

export type Hlaska = { druh: 'nasi' | 'jejich' | 'nic'; text: string; od?: string; na?: string; dulezitost: number }

export function hlaska(b: StavBitvy, u: Udalost): Hlaska | null {
  const strana = (id: string): 'nasi' | 'jejich' => b.svazy.find(s => s.id === id)?.strana === 'souper' ? 'jejich' : 'nasi'
  const spatne = (id: string) => (strana(id) === 'nasi' ? 'jejich' : 'nasi')
  switch (u.typ) {
    case 'podelna':
      return { druh: strana(u.od), text: `zásah ${SMER[u.smer]}`, od: jmeno(b, u.od), na: jmeno(b, u.na), dulezitost: 1 }
    case 'zlom': return { druh: spatne(u.svaz), text: `${jmeno(b, u.svaz)}: morálka došla, svaz utíká`, dulezitost: 3 }
    case 'vlajkova': return { druh: spatne(u.svaz), text: `${jmeno(b, u.svaz)}: vlajková loď je zničená`, dulezitost: 4 }
    case 'stanice': return {
      druh: u.drzi === 'hrac' ? 'nasi' : u.drzi === 'souper' ? 'jejich' : 'nic',
      text: u.drzi === 'hrac' ? 'Stanice je naše' : u.drzi === 'souper' ? 'Stanice je jejich' : 'Stanice nepatří nikomu', dulezitost: 3,
    }
    case 'sekce': return { druh: 'nic', text: `Stanice: sekce ${jmeno(b, u.sekce)} je zničená`, dulezitost: 2 }
    case 'posily': return { druh: strana(u.svaz), text: `Posily: ${jmeno(b, u.svaz)}`, dulezitost: 2 }
    case 'zasah': return { druh: strana(u.svaz), text: `${jmeno(b, u.svaz)}: ${ZASAHY[u.zasah].jmeno.toLowerCase()}`, dulezitost: 2 }
    case 'kousek': return { druh: strana(u.svaz), text: `${jmeno(b, u.svaz)}: ${KOUSKY[u.kousek].jmeno.toLowerCase()}`, dulezitost: 3 }
    case 'odlet': return { druh: strana(u.svaz), text: `${jmeno(b, u.svaz)}: v bezpečí`, dulezitost: 2 }
    default: return null
  }
}

/** Živý stav svazů při přehrávání. */
export function zeZaznamu(z: ZaznamKola, cas: number): Record<string, { zivych: number; moralka: number; stav: Svaz['stav'] }> {
  if (!z.snimky.length) return {}
  const i = Math.max(0, Math.min(z.snimky.length - 1, Math.floor(cas / KROK)))
  const a = z.snimky[i], c = z.snimky[Math.min(z.snimky.length - 1, i + 1)]
  const k = c.t > a.t ? Math.max(0, Math.min(1, (cas - a.t) / (c.t - a.t))) : 0
  const out: Record<string, { zivych: number; moralka: number; stav: Svaz['stav'] }> = {}
  for (const id in a.svazy) {
    const x = a.svazy[id], y = c.svazy[id] ?? x
    out[id] = { zivych: x.zivych, moralka: x.moralka + (y.moralka - x.moralka) * k, stav: x.stav }
  }
  return out
}

export const celkemZivych = (b: StavBitvy, strana: Strana) =>
  b.svazy.filter(s => s.strana === strana && s.prilet <= b.kolo).reduce((a, s) => a + zivych(s), 0)

const RADA: Record<Smer, string> = {
  celo: 'Rozptyl nebo ústup sníží ztráty.',
  bok: 'Z boku stěna nevydrží, zkus kouli.',
  zad: 'Kryj mu záda nebo ho otoč na nepřítele.',
  shora: 'Změň hladinu nebo ho stáhni do koule.',
  zdola: 'Změň hladinu nebo ho stáhni do koule.',
}

/** 3–5 řádků po kole z bilance. */
export function shrnuti(z: ZaznamKola): { druh: 'nasi' | 'jejich' | 'nic'; text: string }[] {
  const b = z.po
  const radky: { druh: 'nasi' | 'jejich' | 'nic'; text: string }[] = []
  const bil = (s: Svaz) => z.bilance[s.id]
  const nasi = b.svazy.filter(s => s.strana === 'hrac' && bil(s))
  const jejich = b.svazy.filter(s => s.strana === 'souper' && bil(s))
  const nase = nasi.reduce((a, s) => a + bil(s).ztratil, 0)
  const jejichZ = jejich.reduce((a, s) => a + bil(s).ztratil, 0)
  radky.push({ druh: 'nic', text: `Zničili jsme ${lodi(jejichZ)}, ztratili ${lodi(nase)}.` })
  const hrdina = [...nasi].sort((x, y) => bil(y).znicil - bil(x).znicil)[0]
  if (hrdina && bil(hrdina).znicil > 0) radky.push({ druh: 'nasi', text: `Nejlíp bojoval svaz ${hrdina.jmeno}: ${znicenych(bil(hrdina).znicil)}.` })
  const obet = [...nasi].sort((x, y) => bil(y).ztratil - bil(x).ztratil)[0]
  if (obet && bil(obet).ztratil > 0) {
    const smery = Object.entries(bil(obet).zeSmeru) as [Smer, number][]
    const [smer, kolik] = smery.sort((x, y) => y[1] - x[1])[0] ?? ['celo', 0]
    radky.push({ druh: 'jejich', text: `Nejvíc trpěl svaz ${obet.jmeno}: −${lodi(bil(obet).ztratil)}${kolik > 0 ? `, hlavně ${SMER[smer]}` : ''}.` })
    if (kolik > 0 && obet.stav === 'boj') radky.push({ druh: 'nic', text: RADA[smer] })
  }
  const zlomeni = z.udalosti.filter(u => u.typ === 'zlom').map(u => jmeno(b, (u as { svaz: string }).svaz))
  if (zlomeni.length && radky.length < 5) radky.push({ druh: 'nic', text: `Zlomené svazy: ${zlomeni.join(', ')}.` })
  const st = [...z.udalosti].reverse().find(u => u.typ === 'stanice')
  if (st && radky.length < 5) radky.push(hlaska(b, st) as { druh: 'nasi'; text: string })
  return radky
}

/** Přehled celé bitvy pro konec. */
export function souhrnBitvy(b: StavBitvy, historie: ZaznamKola[]) {
  const sily = historie.length
    ? [historie[0].pred, ...historie.map(z => z.po)].map(s => ({ hrac: celkemZivych(s, 'hrac'), souper: celkemZivych(s, 'souper') }))
    : [{ hrac: celkemZivych(b, 'hrac'), souper: celkemZivych(b, 'souper') }]
  const znicil: Record<string, number> = {}
  for (const z of historie) for (const id in z.bilance) znicil[id] = (znicil[id] ?? 0) + z.bilance[id].znicil
  const nej = b.svazy.filter(s => s.strana === 'hrac').sort((x, y) => (znicil[y.id] ?? 0) - (znicil[x.id] ?? 0))[0]
  // rozhodující kolo: největší převaha v kole ve prospěch vítěze
  const znak = b.konec?.vitez === 'souper' ? -1 : 1
  let okamzik = '', max = -Infinity
  for (const z of historie) {
    let my = 0, oni = 0
    for (const s of z.po.svazy) {
      const n = z.bilance[s.id]?.ztratil ?? 0
      if (s.strana === 'hrac') my += n; else oni += n
    }
    const v = znak * (oni - my)
    if (v > max) {
      max = v
      const vl = z.udalosti.find(u => u.typ === 'vlajkova') as { svaz: string } | undefined
      okamzik = vl ? `Kolo ${z.kolo}: padla vlajková loď svazu ${jmeno(z.po, vl.svaz)}.`
        : `Kolo ${z.kolo}: oni přišli o ${lodi(oni)}, my o ${lodi(my)}.`
    }
  }
  return { sily, nej, nejZnicil: nej ? znicil[nej.id] ?? 0 : 0, okamzik }
}

export const jmenoTridy = (t: Trida) => TRIDY[t].jmeno

/** Čísla a tři ocenění na konec rychlé bitvy. */
export function zajimavosti(b: StavBitvy, historie: ZaznamKola[]) {
  let serie = 0, nejSerie = 0
  let kousek: { text: string; n: number } | null = null
  const svazy = new Map<string, { znicil: number; ztratil: number; slabiny: number }>()
  const s = (id: string) => svazy.get(id) ?? svazy.set(id, { znicil: 0, ztratil: 0, slabiny: 0 }).get(id)!
  const nas = (id: string) => b.svazy.find(x => x.id === id)?.strana === 'hrac'
  for (const z of historie) {
    let my = 0, oni = 0
    for (const id in z.bilance) {
      const v = z.bilance[id]
      if (nas(id)) { my += v.ztratil; s(id).znicil += v.znicil; s(id).ztratil += v.ztratil } else oni += v.ztratil
    }
    serie = oni > my ? serie + 1 : 0
    nejSerie = Math.max(nejSerie, serie)
    for (const u of z.udalosti) {
      if (u.typ === 'podelna' && nas(u.od)) s(u.od).slabiny++
      if (u.typ === 'kousek' && nas(u.svaz)) {
        const n = z.bilance[u.svaz]?.znicil ?? 0
        if (!kousek || n > kousek.n) kousek = { n, text: `${KOUSKY[u.kousek].jmeno}, ${jmeno(b, u.svaz)}, ${z.kolo}. kolo` }
      }
    }
  }
  const moje = b.svazy.filter(x => x.strana === 'hrac' && svazy.has(x.id)).map(x => ({ x, ...s(x.id) }))
  const nej = (f: (v: (typeof moje)[number]) => number, vyber = moje) => [...vyber].sort((p, q) => f(q) - f(p))[0]
  const oceneni: { nazev: string; svaz: string; text: string }[] = []
  const ruka = nej(v => v.znicil)
  if (ruka?.znicil) oceneni.push({ nazev: 'Nejtěžší ruka', svaz: ruka.x.jmeno, text: znicenych(ruka.znicil) })
  const zada = nej(v => v.slabiny)
  if (zada?.slabiny) oceneni.push({ nazev: 'Zadní vchod', svaz: zada.x.jmeno, text: `zásahy do slabé strany: ${zada.slabiny}` })
  const hromosvod = nej(v => v.ztratil, moje.filter(v => zivych(v.x) > 0))
  if (hromosvod?.ztratil) oceneni.push({ nazev: 'Hromosvod', svaz: hromosvod.x.jmeno, text: `ztráty ${lodi(hromosvod.ztratil)} a pořád v boji` })
  const suchy = moje.find(v => !v.ztratil && zivych(v.x) > 0)
  if (suchy) oceneni.push({ nazev: 'Nulový výkaz', svaz: suchy.x.jmeno, text: 'ani jedna ztráta' })
  return { serie: nejSerie, kousek: kousek?.text ?? null, oceneni: oceneni.slice(0, 3) }
}
