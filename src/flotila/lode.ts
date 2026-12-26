/**
 * Živá flotila (docs/FLOTILA.md): pár lodí v každém svazu má jméno, kapitána a paměť. Čisté funkce nad JSON, náhoda jen ze seedu.
 *
 * Jmenovitá loď nemá ve svazu pevné sedadlo napořád: svaz se mezi bitvami scvrkává a doplňuje. Během jedné bitvy je `index` stálý,
 * před každou se jmenovité lodě rozsadí podle počtu lodí ve svazu, pokaždé stejně, vlajková vždy na místo 0.
 */
import { nahoda, smichej } from '../jadro/nahoda'
import type { Smer, StavBitvy, Svaz, Trida, ZaznamKola } from '../jadro/typy'
import type { SvazTazeni } from '../tazeni/typy'
import { MAX_NA_SVAZ, MAX_RYSU, PUL, RYSY, SKUTKY, zaklad } from './rysy'
import { JMENA_NASE, KAPITANI, KDE_JIZVA, posledniVeta } from './texty'
import type { Jizva, Lod, ZpravaLodi } from './typy'

/** Průběžné skutky; bez nich (starší zápis) se počítá od nuly. */
interface Skutky { pruletu?: number; nizko?: number; sestreleno?: number; bezJizvy?: number; sester?: number }
export type LodSeSkutky = Lod & { skutky?: Skutky }
export type SvazLodi = Pick<SvazTazeni, 'id' | 'trida' | 'lodi' | 'vlajkova'>
export interface Kde { /** jméno systému nebo mise */ misto: string; seed: number }

const JIZEV = 8
const haz = (s: string) => { let h = 7; for (let i = 0; i < s.length; i++) h = (Math.imul(h, 31) + s.charCodeAt(i)) | 0; return h }
const slouzi = (l: Lod) => l.stav === 'slouzi'
/** Věty, které v téhle výpravě už zazněly. */
const vety = (lode: Lod[]) => lode.flatMap((l) => (l.konec ? [l.konec.veta] : []))
/** Kolik lodí svazu nese jméno. */
export const kolikJmen = (s: Pick<SvazTazeni, 'trida' | 'lodi' | 'vlajkova'>) => Math.min(s.lodi, s.vlajkova ? 4 : s.trida === 'transporty' ? 2 : 3)
export const lodeSvazu = (lode: Lod[], svaz: string): Lod[] => lode.filter((l) => l.svaz === svaz && slouzi(l)).sort((a, b) => a.index - b.index)
/** Zásluhy pro řazení a výběr veterána. */
export const zasluhy = (l: Lod) => l.znicila * 2 + l.bitev + l.jizvy.length + l.rysy.length * 6
export const nejzaslouzilejsi = (lode: Lod[]): Lod | null => lode.filter(slouzi).sort((a, b) => zasluhy(b) - zasluhy(a) || (a.id < b.id ? -1 : 1))[0] ?? null

function noveJmeno(trida: Trida, obsazena: Set<string>, r: () => number): string {
  const z = JMENA_NASE[trida], volna = z.filter((j) => !obsazena.has(j)), jmeno = volna.length ? volna[Math.floor(r() * volna.length)] : `${z[Math.floor(r() * z.length)]} ${2 + Math.floor(r() * 90)}`
  obsazena.add(jmeno)
  return jmeno
}
function novyKapitan(obsazeni: Set<string>, r: () => number): string {
  const volni = KAPITANI.filter((k) => !obsazeni.has(k.jmeno)), z = volni.length ? volni : KAPITANI, jmeno = z[Math.floor(r() * z.length)].jmeno
  obsazeni.add(jmeno)
  return jmeno
}
/** Pojmenuje lodě svazů. `uz` = lodě, jejichž jména a kapitáni jsou zabraní. */
export function zalozLode(svazy: SvazLodi[], seed: number, uz: Lod[] = []): Lod[] {
  const r = nahoda(smichej(seed, 611)), jmena = new Set(uz.map((l) => l.jmeno)), lide = new Set(uz.map((l) => l.kapitan)), lode: Lod[] = []
  for (const s of svazy) {
    const k = kolikJmen(s), od = uz.filter((l) => l.svaz === s.id).length
    for (let j = 0; j < k; j++) lode.push({
      id: `${s.id}#${od + j + 1}`, jmeno: noveJmeno(s.trida, jmena, r), trida: s.trida, svaz: s.id, index: Math.floor((j * s.lodi) / k),
      kapitan: novyKapitan(lide, r), vlajkova: s.vlajkova && j === 0, bitev: 0, znicila: 0, jizvy: [], rysy: [], stav: 'slouzi',
    })
  }
  return lode
}

/** Rozsadí jmenovité lodě do svazu o `n` lodích. Na koho nezbylo místo, je v `navic`. */
function rozsad(lode: Lod[], n: number): { lode: Lod[]; navic: Lod[] } {
  const z = lode.slice().sort((a, b) => Number(b.vlajkova) - Number(a.vlajkova) || a.index - b.index || (a.id < b.id ? -1 : 1)), sedi = z.slice(0, n)
  return { lode: sedi.map((l, j) => { const index = Math.floor((j * n) / sedi.length); return l.index === index ? l : { ...l, index } }), navic: z.slice(n) }
}
/** Lodě tak, jak stojí v téhle bitvě: `index` odpovídá Svaz.lode[]. Pro karty, značky a scénu během boje. */
export function lodeVBitve(lode: Lod[], b: { svazy: Pick<Svaz, 'id' | 'lode'>[] }): Lod[] {
  return b.svazy.flatMap((s) => rozsad(lodeSvazu(lode, s.id), s.lode.length).lode)
}
/**
 * Srovná lodě s tím, kolik jich svazy doopravdy mají. Dokud svazu ubývají bezejmenné, jména zůstanou.
 * Když nezbylo ani na jmenovité, chybějící se neozvaly. Svaz, který odešel sám, si svoje lodě vezme s sebou (`odesle`), jinak zahynul s nimi.
 */
export function srovnejLode(lode: Lod[], svazy: SvazLodi[], kde: Kde, odesle = true): { lode: Lod[]; zpravy: ZpravaLodi[] } {
  const zpravy: ZpravaLodi[] = [], podle = new Map(svazy.map((s) => [s.id, s])), ven: Lod[] = lode.filter((l) => !slouzi(l))
  for (const id of new Set(lode.filter(slouzi).map((l) => l.svaz))) {
    const s = podle.get(id)
    if (!s && odesle) continue
    const { lode: sedi, navic } = rozsad(lodeSvazu(lode, id), s?.lodi ?? 0)
    ven.push(...sedi)
    for (const l of navic) {
      const veta = posledniVeta(['nezvestna'], l, smichej(kde.seed, haz(l.id)), vety(ven))
      ven.push({ ...l, stav: 'padla', konec: { kde: kde.misto, kolo: 0, kdo: null, veta } })
      zpravy.push({ typ: 'padla', lod: l.id, veta })
    }
  }
  return { lode: ven, zpravy }
}
/**
 * Doplní jména, kde po opravě nebo s novým svazem chybějí. Nová loď zdědí jméno padlé sestry ze svazu (každé jen jednou)
 * a s ním polovinu jednoho jejího rysu.
 */
export function doplnLode(lode: Lod[], svazy: SvazLodi[], seed: number): Lod[] {
  let ven = lode
  for (const s of svazy) {
    const ma = lodeSvazu(ven, s.id), chybi = kolikJmen(s) - ma.length
    if (chybi <= 0) continue
    if (!ven.some((l) => l.svaz === s.id)) { ven = [...ven, ...zalozLode([s], smichej(seed, haz(s.id)), ven)]; continue }
    const r = nahoda(smichej(seed, haz(s.id) + ven.length)), jmena = new Set(ven.map((l) => l.jmeno)), lide = new Set(ven.map((l) => l.kapitan)), nove: Lod[] = []
    const od = ven.filter((l) => l.svaz === s.id).length, dedi = ven.filter((l) => l.svaz === s.id && l.stav === 'padla' && !ven.some((x) => x.po === l.id))
    for (let j = 0; j < chybi; j++) {
      const po = dedi.pop(), z = po?.rysy.length ? zaklad(po.rysy[Math.floor(r() * po.rysy.length)]) + PUL : null
      nove.push({
        id: `${s.id}#${od + j + 1}`, jmeno: po?.jmeno ?? noveJmeno(s.trida, jmena, r), trida: s.trida, svaz: s.id, index: s.lodi + j, kapitan: novyKapitan(lide, r),
        vlajkova: false, bitev: 0, znicila: 0, jizvy: [], rysy: z ? [z] : [], stav: 'slouzi', ...(po ? { po: po.id } : {}),
      })
    }
    const vlajka = s.vlajkova && !ma.some((l) => l.vlajkova), sedi = rozsad([...ma, ...nove], s.lodi).lode
    ven = [...ven.filter((l) => !(l.svaz === s.id && slouzi(l))), ...sedi.map((l, j) => (vlajka && j === 0 ? { ...l, vlajkova: true } : l))]
  }
  return ven
}
/** Čluny přivezly zpátky padlé lodě ze seznamu: žijí dál, jen s jizvou navíc. */
export const zachranLode = (lode: Lod[], ids: string[]): Lod[] => lode.map((l) => {
  if (!ids.includes(l.id) || l.stav !== 'padla') return l
  const { konec, ...z } = l
  return { ...z, stav: 'slouzi', jizvy: [...l.jizvy, { smer: 'celo' as Smer, kde: 'celý trup, svařený dohromady', kolo: konec?.kolo ?? 0, kdo: konec?.kdo ?? null }].slice(-JIZEV) }
})

const ziva = (x: number | undefined) => (x ?? 0) > 0
const SMERY: Smer[] = ['celo', 'bok', 'zad', 'shora', 'zdola']
/** Kdo na svaz v tomhle kole do času `nejdyl` nejvíc pálil (id svazu). */
function strelec(z: ZaznamKola, na: string, nejdyl = Infinity): string | null {
  const v: Record<string, number> = {}
  for (const u of z.udalosti) if (u.typ === 'palba' && u.na === na && u.t <= nejdyl) v[u.od] = (v[u.od] ?? 0) + u.pocet * u.zasah
  return Object.entries(v).sort((a, b) => b[1] - a[1])[0]?.[0] ?? null
}

/** Zapíše odehranou bitvu do pamětí lodí: ztráty, jizvy, zásluhy, rysy. Lodě se rozsadí tak, jak v bitvě stály. */
export function poBitve(vstup: Lod[], zaznamy: ZaznamKola[], kde: Kde): { lode: Lod[]; zpravy: ZpravaLodi[] } {
  if (!zaznamy.length) return { lode: vstup, zpravy: [] }
  const prvni = zaznamy[0].pred, konec = zaznamy[zaznamy.length - 1].po, zpravy: ZpravaLodi[] = []
  const svaz = (b: StavBitvy, id: string): Svaz | undefined => b.svazy.find((s) => s.id === id), jmenoSvazu = (id: string | null) => (id && svaz(konec, id)?.jmeno) || null
  const vBitve = lodeVBitve(vstup, { svazy: prvni.svazy.filter((s) => s.strana === 'hrac') }) as LodSeSkutky[], svazy = [...new Set(vBitve.map((l) => l.svaz))]
  const lode = new Map(vBitve.map((l): [string, LodSeSkutky] => [l.id, { ...l, bitev: l.bitev + 1, jizvy: l.jizvy.slice(), rysy: l.rysy.slice(), skutky: { ...l.skutky } }]))
  const podle = (id: string) => [...lode.values()].filter((l) => l.svaz === id), zniceno = new Map<string, number>(), noveJizvy = new Map<string, number>()

  for (const z of zaznamy) {
    const r = nahoda(smichej(kde.seed, 997 + z.kolo))
    for (const id of svazy) {
      const p = svaz(z.pred, id), q = svaz(z.po, id), b = z.bilance[id], jeho = podle(id)
      if (!p || !q) continue
      // zničené lodě připadnou živým lodím svazu; jmenovité mají trojnásobnou váhu, ať je o kom mluvit
      const ziji = jeho.filter((l) => ziva(p.lode[l.index])), vaha = p.lode.filter((x) => x > 0).length + ziji.length * 2
      for (let k = Math.round(b?.znicil ?? 0); k > 0 && vaha > 0; k--) {
        const l = ziji[Math.floor((r() * vaha) / 3)]
        if (l) { l.znicila++; zniceno.set(l.id, (zniceno.get(l.id) ?? 0) + 1) }
      }
      for (const l of jeho) {
        const pred = p.lode[l.index] ?? 0, po = q.lode[l.index] ?? 0
        if (pred - po < 0.3 || po <= 0) continue
        const smer = SMERY.reduce((a, s) => ((b?.zeSmeru[s] ?? 0) > (b?.zeSmeru[a] ?? 0) ? s : a), 'celo' as Smer), mista = KDE_JIZVA[smer]
        const jizva: Jizva = { smer, kde: mista[Math.floor(r() * mista.length)], kolo: z.kolo, kdo: jmenoSvazu(strelec(z, id)) }
        l.jizvy = [...l.jizvy, jizva].slice(-JIZEV)
        noveJizvy.set(l.id, (noveJizvy.get(l.id) ?? 0) + 1)
        zpravy.push({ typ: 'jizva', lod: l.id, jizva })
      }
    }
  }

  // kdo zůstal mrtvý i po opravách v boji
  const konvoj = prvni.svazy.filter((s) => s.strana === 'hrac' && s.trida === 'transporty'), padleSvazu: Record<string, number> = {}
  const mrtve = [...lode.values()].filter((l) => { const s = svaz(konec, l.svaz); return !!s && !ziva(s.lode[l.index]) }).map((l) => {
    let kolo = konec.kolo, smer: Smer | null = null, kdo: string | null = null, t = 0
    for (const z of zaznamy) for (const u of z.udalosti) if (u.typ === 'ztrata' && u.svaz === l.svaz && u.lod === l.index) { kolo = z.kolo; smer = u.smer; kdo = strelec(z, l.svaz, u.t) ?? strelec(z, l.svaz); t = u.t }
    return { l, kolo, smer, kdo, t }
  }).sort((a, b) => a.kolo - b.kolo || a.t - b.t)
  mrtve.forEach(({ l, kolo, smer, kdo }, poradi) => {
    const sama = svaz(konec, l.svaz)!.lode.every((x) => x <= 0) && mrtve.filter((m) => m.l.svaz === l.svaz).at(-1)?.l === l
    const okolnosti: Parameters<typeof posledniVeta>[0] = []
    if (l.vlajkova) okolnosti.push('vlajkova')
    if (sama) okolnosti.push('sama')
    if (smer === 'zad') okolnosti.push('zezadu')
    if (l.bitev > 4) okolnosti.push('veteran')
    if (konvoj.length) okolnosti.push('konvoj')
    if (poradi === 0 && vstup.every(slouzi)) okolnosti.push('prvni')
    const veta = posledniVeta(okolnosti, l, smichej(kde.seed, haz(l.id)), vety([...vstup, ...lode.values()]))
    l.stav = 'padla'; l.konec = { kde: kde.misto, kolo, kdo: jmenoSvazu(kdo), veta }
    padleSvazu[l.svaz] = (padleSvazu[l.svaz] ?? 0) + 1
    zpravy.push({ typ: 'padla', lod: l.id, veta })
  })

  // skutky
  const udalosti = zaznamy.flatMap((z) => z.udalosti), prulet = !!prvni.mise?.prulet, flak = prvni.svazy.filter((s) => s.strana === 'hrac' && s.trida === 'fregaty').map((s) => s.id)
  const sestreleno = udalosti.reduce((a, u) => a + (u.typ === 'palba' && u.zbran === 'torpedo' && svaz(prvni, u.na)?.strana === 'hrac' ? u.sestreleno : 0), 0)
  const konvojCely = konvoj.length > 0 && konvoj.every((s) => svaz(konec, s.id)!.lode.every((x) => x > 0))
  const srazily = new Set(zaznamy.flatMap((z) => z.udalosti.flatMap((u) => (u.typ === 'vlajkova' && svaz(konec, u.svaz)?.strana === 'souper' ? [strelec(z, u.svaz, u.t) ?? ''] : []))))
  for (const id of svazy) {
    const p = svaz(prvni, id)!, q = svaz(konec, id), nazivu = podle(id).filter(slouzi), narok: [LodSeSkutky, string][] = []
    if (!q) continue
    const zbylo = q.lode.filter((x) => x > 0).length, ztratil = p.lode.length - zbylo
    for (const l of nazivu) {
      const k = l.skutky!, jizev = noveJizvy.get(l.id) ?? 0
      k.bezJizvy = jizev ? 0 : (k.bezJizvy ?? 0) + 1
      if (prulet) k.pruletu = jizev ? 0 : (k.pruletu ?? 0) + 1
      if (q.lode[l.index] < SKUTKY.trup) k.nizko = (k.nizko ?? 0) + 1
      if (flak.includes(id)) k.sestreleno = (k.sestreleno ?? 0) + Math.round(sestreleno / flak.length)
      k.sester = (k.sester ?? 0) + (padleSvazu[id] ?? 0)
      // od nejvzácnějšího skutku
      if (zbylo === 1 && p.lode.length >= 4) narok.push([l, 'sama'])
      if (srazily.has(id)) narok.push([l, 'srazilavlajku'])
      if (konvojCely && p.trida !== 'transporty' && ztratil > 0) narok.push([l, 'stitkonvoje'])
      if ((k.nizko ?? 0) >= SKUTKY.pohrbena) narok.push([l, 'pohrbena'])
      if (l.znicila >= SKUTKY.lovkyne) narok.push([l, 'lovkyne'])
      if ((k.pruletu ?? 0) >= SKUTKY.pruletu) narok.push([l, 'proklouzla'])
      if ((k.sestreleno ?? 0) >= SKUTKY.sestreleno) narok.push([l, 'destnik'])
      if (l.jizvy.length >= SKUTKY.jizev) narok.push([l, 'sesivana'])
      if (k.sester >= SKUTKY.sester) narok.push([l, 'sestry'])
      if (k.bezJizvy >= SKUTKY.bezJizvy && p.trida !== 'transporty') narok.push([l, 'nedotknutelna'])
    }
    // za bitvu nejvýš jeden rys na svaz, a jen ten, který svaz ještě nemá: hráč si ho má spojit s jednou lodí
    const ma = new Set(nazivu.flatMap((l) => l.rysy)), smi = narok.filter(([l, x]) => !ma.has(x) && (l.rysy.length < MAX_RYSU || l.rysy.includes(x + PUL)))
    const vzacnost = ['sama', 'srazilavlajku', 'stitkonvoje', 'pohrbena', 'lovkyne', 'proklouzla', 'destnik', 'sesivana', 'sestry', 'nedotknutelna']
    const komu = smi.sort((a, b) => vzacnost.indexOf(a[1]) - vzacnost.indexOf(b[1]) || zasluhy(b[0]) - zasluhy(a[0]) || (a[0].id < b[0].id ? -1 : 1))[0]
    if (komu) { const [l, x] = komu; l.rysy = [...l.rysy.filter((y) => y !== x + PUL), x]; zpravy.push({ typ: 'rys', lod: l.id, rys: x }) }
  }
  for (const [id, n] of zniceno) if (n >= 3) zpravy.push({ typ: 'zasluha', lod: id, znicila: n })
  return { lode: vstup.map((l) => lode.get(l.id) ?? l), zpravy }
}

/** Id účinků rysů svazu pro jádro (jdou do Svaz.vylepseni). Stejný rys dvou lodí se nesčítá, celý má přednost před zděděným. */
export function rysySvazu(lode: Lod[], svaz: string): string[] {
  const ma = lodeSvazu(lode, svaz).sort((a, b) => zasluhy(b) - zasluhy(a)).flatMap((l) => l.rysy).filter((x) => RYSY.includes(zaklad(x))), ven: string[] = []
  for (const x of ma) if (!ven.some((y) => zaklad(y) === zaklad(x))) ven.push(ma.includes(zaklad(x)) ? zaklad(x) : x)
  return ven.slice(0, MAX_NA_SVAZ).map((x) => `rys:${x}`)
}
/** Loď z minulé výpravy převezme místo jedné jmenovité ve svazu stejné třídy. null = nemá kam. */
export function pridejVeterana(lode: Lod[], veteran: Lod): Lod[] | null {
  const kam = lode.filter((l) => slouzi(l) && l.trida === veteran.trida).sort((a, b) => Number(a.vlajkova) - Number(b.vlajkova) || b.index - a.index)[0]
  if (!kam) return null
  const { konec: _k, po: _p, ...v } = veteran
  return lode.map((l) => (l === kam ? { ...v, id: l.id, svaz: l.svaz, index: l.index, vlajkova: l.vlajkova, stav: 'slouzi' } : l.jmeno === veteran.jmeno ? { ...l, jmeno: `${l.jmeno} II` } : l))
}

/** Přečtený zápis: co nedává smysl, vypadne. null = tohle nejsou lodě a mají se založit znovu. */
export function zkontrolujLode(x: unknown): Lod[] | null {
  if (!Array.isArray(x)) return null
  const videne = new Set<string>(), cislo = (v: unknown) => Math.max(0, Math.floor(Number(v) || 0))
  return x.filter((l): l is Lod => !!l && typeof l.id === 'string' && typeof l.jmeno === 'string' && typeof l.svaz === 'string' && Object.hasOwn(JMENA_NASE, l.trida) && !videne.has(l.id) && !!videne.add(l.id)).map((l) => ({
    ...l, index: cislo(l.index), kapitan: String(l.kapitan ?? ''), vlajkova: l.vlajkova === true, bitev: cislo(l.bitev), znicila: cislo(l.znicila),
    jizvy: Array.isArray(l.jizvy) ? l.jizvy.filter((j) => j && SMERY.includes(j.smer)).slice(-JIZEV) : [], rysy: Array.isArray(l.rysy) ? l.rysy.filter((y) => typeof y === 'string' && RYSY.includes(zaklad(y))).slice(0, MAX_RYSU) : [],
    stav: l.stav === 'padla' ? 'padla' : 'slouzi',
  }))
}
