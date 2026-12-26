/**
 * Přelety systémem v tažení: před třemi misemi se útěk letí na mapě.
 * Čisté funkce. Krátká verze ručních systémů: blíž k Majáku, jeden soupeř, nejvýš jedna bitva.
 */
import { smichej } from '../jadro/nahoda'
import type { StavBitvy, ZadaniMise } from '../jadro/typy'
import { cekajiCluny, poberCluny, RUCNI, vytvorSystem, type Sablona, type StavPlavby } from '../system'
import type { StavSystemu, Stret } from '../system/typy'
import type { PlavbaTazeni, Replika, StavTazeni, SvazTazeni } from './typy'

/** po tolika hodinách nás hlavní síly doženou, když přelet neříká jinak */
export const LHUTA = 14
/** Stačí na klidný let i na úkryt. Kdo se dá na útěk, spálí třetinu. */
const PALIVO_PRELETU = 72
/** kdo od pronásledovatele utekl silou motorů, doletí s míň než tímhle */
const NALACNO = 48

interface Prelet {
  /** hodin do příchodu hlavních sil; má vyjít těsně i úkryt, na který se přišlo až při prvním varování */ lhuta?: number
  z: string; start: Sablona['start']; souper: string; soupere: Partial<Sablona['souper'][number]>
  uvod: Replika[]
}
const rec = (kdo: string, text: string): Replika => ({ kdo, text })
/** klíč = id mise, před kterou se letí */
export const PRELETY: Record<string, Prelet> = {
  majak: {
    lhuta: 16, z: 'saturn', start: { poloha: [-10.6, 0.8, -0.8], rychlost: [2.4, 0.1, -0.8] },
    souper: 's-ragna', soupere: { jmeno: 'Předsunutý svaz', poloha: [-17.4, 1, 6.8], rychlost: [2, -0.1, -1.6], dil: 0.6 },
    uvod: [
      rec('varga', 'Od rampy k Majáku Saturn je to osm hodin letu. Za námi už startuje jejich předsunutý svaz.'),
      rec('reyes', 'Když zatočíme za Saturn, chvíli o nás nebudou vědět. Palivo, co spálíme teď, nám pak bude chybět.'),
    ],
  },
  kanon: {
    z: 'jupiter', start: { poloha: [-7, 5, -8], rychlost: [2.4, -0.6, 0.9] },
    souper: 's-ragna', soupere: { jmeno: 'Závora', poloha: [-17, 1, -6.5], rychlost: [2.4, -0.5, -0.1], dil: 0.6 },
    uvod: [
      rec('varga', 'Od Io k Vnitřnímu Majáku je to osm hodin. Hlídka od jejich závory nás už zahlédla a jde za námi.'),
      rec('reyes', 'Jupiter je dost velký, aby nás schoval celé. Nebo je předběhneme. Jen se nesmíme rozmýšlet dlouho.'),
    ],
  },
  smena: {
    lhuta: 16, z: 'mars', start: { poloha: [-9, 0.8, 0], rychlost: [2.4, -0.1, -0.7] },
    souper: 's-ragna', soupere: { jmeno: 'Stíhací svaz', poloha: [-15.8, 1, 7.6], rychlost: [2, -0.1, -1.6], dil: 0.6 },
    uvod: [
      rec('varga', 'Za Majákem Mars je Země. Od pásu kamení nám ale nadbíhá jejich rychlý svaz.'),
      rec('reyes', 'Doženou nás, jen když jim to dovolíme. Mars je malý, ale na schování stačí. Musíme zatočit včas.'),
    ],
  },
}

const sablonaId = (mise: string) => `tazeni-${mise}`
// zkrácené systémy se hlásí mezi ruční, aby je pravidla našla i po načtení uložené hry
for (const [mise, p] of Object.entries(PRELETY)) {
  const m = structuredClone(RUCNI[p.z])
  m.id = sablonaId(mise); m.lhuta = p.lhuta ?? LHUTA; m.miny = []; m.start = p.start
  m.souper = m.souper.filter((u) => u.id === p.souper).map((u) => ({ ...u, velitel: undefined, vlajkova: false, tise: true, povaha: 'ragna' as const, ukol: 'lovi' as const, ...p.soupere }))
  RUCNI[m.id] = m
}

const R = vytvorSystem()
export { R as SYSTEM }

/** Čeká před touhle misí přelet, který ještě neproběhl? */
export const cekaPrelet = (s: StavTazeni, mise: string): boolean => Object.hasOwn(PRELETY, mise) && !s.priznaky[`_plavba-${mise}`]

export function zacniPrelet(s: StavTazeni, mise: string): StavTazeni {
  const system = R.novy({ seed: smichej(s.seed, mise.length * 7919 + s.historie.length), obtiznost: s.obtiznost, sablona: sablonaId(mise), flotila: s.flotila, palivo: PALIVO_PRELETU, naboje: 90 })
  ;(system as StavPlavby).vnitrek.honic = { id: PRELETY[mise].souper, od: 1 }
  return { ...s, plavba: { mise, system } }
}

/** Konec přeletu: značka, ať se neopakuje, a co si mise ponese. */
function zapis(s: StavTazeni, mise: string, dopad: Omit<PlavbaTazeni, 'mise' | 'system'>, moralka: number, flotila = s.flotila): StavTazeni {
  return { ...s, flotila, moralka: s.moralka + moralka, priznaky: { ...s.priznaky, [`_plavba-${mise}`]: true }, plavba: { mise, system: null, ...dopad } }
}

export interface Vysledek { stav: StavTazeni; repliky: Replika[] }

/** „Štáb to proplaví“: průměrný výsledek bez bitvy. */
export function stabProplavi(s: StavTazeni, mise: string): Vysledek {
  let ztraty = 0
  const flotila = s.flotila.map((x) => {
    const n = x.trida === 'transporty' ? 0 : Math.min(x.lodi - 1, Math.round(x.lodi * 0.04))
    ztraty += n
    return n > 0 ? { ...x, lodi: x.lodi - n } : x
  })
  return {
    stav: zapis(s, mise, { zasoba: 0.85 }, 0, flotila),
    repliky: [rec('varga', `Prošli jsme. Ztracené lodě: ${ztraty}. Nábojů máme o něco míň.`)],
  }
}

/** Po hodině na mapě: null = letí se dál. */
export function konecPreletu(s: StavTazeni): Vysledek | null {
  const p = s.plavba, m = p?.system
  if (!p || !m || m.stret) return null
  const prosli = m.konec?.vysledek === 'prosli'
  if (!prosli && !m.konec && m.hodina < m.lhuta) return null
  const nasi = m.uskupeni.filter((u) => u.strana === 'hrac')
  const u = nasi.find((x) => x.svazy.some((y) => y.vlajkova)) ?? nasi[0] ?? (m as { vnitrek?: { prosle?: typeof nasi } }).vnitrek?.prosle?.[0]
  const naboje = u?.naboje ?? 80, palivo = u?.palivo ?? 0
  const zasoba = naboje < 80 ? Math.max(0.5, +(naboje / 80).toFixed(2)) : 1
  const repliky: Replika[] = []
  let moralka = 0
  const dopad: Omit<PlavbaTazeni, 'mise' | 'system'> = {}
  if (!prosli) {
    moralka = -6
    dopad.zasoba = Math.max(0.5, +(zasoba * 0.85).toFixed(2))
    repliky.push(rec('varga', 'Hlavní síly dorazily dřív než my. K Majáku jsme se prostříleli. Lidi melou z posledního a zásobníky jsou poloprázdné.'))
  } else {
    if (zasoba < 1) dopad.zasoba = zasoba
    // setřást je se vyplatí víc než je předběhnout: kdo o nás neví, ten nás nečeká
    if ((m as StavPlavby).vnitrek.honic?.vzdal) {
      dopad.prekvapeny = true
      repliky.push(rec('varga', `${p.mise === 'majak' ? 'Jsme u Majáku' : 'Jsme za Majákem'} a oni nás pořád hledají u té planety. První rána bude naše.`))
    } else repliky.push(rec('varga', p.mise === 'majak' ? 'Jsme u Majáku, o chvíli dřív než oni. Teď ale všichni vědí, kam letíme.' : 'Průchod je za námi, o chvíli dřív než oni. Teď ale všichni vědí, kudy letíme.'))
  }
  if (palivo < NALACNO && !dopad.prekvapeny) { moralka -= 4; repliky.push(rec('haas', 'Tahle honička spolykala třetinu nádrží. Na další let zbude míň, než bych jí přál.')) }
  return { stav: zapis(s, p.mise, dopad, moralka), repliky }
}

/** Jediná bitva přeletu: ztráty zapíše do flotily a přelet tím končí. */
export function bitvaPreletu(s: StavTazeni, bitva: StavBitvy): Vysledek | null {
  const p = s.plavba, m = p?.system, st = m?.stret
  if (!p || !m || !st || !bitva.konec || bitva.mise?.id !== R.zadaniStretu(m, st).id) return null
  const pred = m.uskupeni.find((u) => u.id === st.hrac)!
  const boj = R.vysledekStretu(m, st, bitva)
  // přelet bitvou končí, na čluny je tedy čas vždycky
  const cluny = boj.konec ? 0 : cekajiCluny(boj, st.hrac), po = poberCluny(boj, st.hrac, true)
  const zbylo = new Map(po.uskupeni.filter((u) => u.strana === 'hrac').flatMap((u) => u.svazy).map((x) => [x.id, x]))
  const bylo = new Set(pred.svazy.map((x) => x.id))
  let ztraty = 0
  const flotila: SvazTazeni[] = []
  for (const t of s.flotila) {
    if (!bylo.has(t.id)) { flotila.push(t); continue }
    const x = zbylo.get(t.id), padlo = pred.svazy.find((y) => y.id === t.id)!.lodi - (x?.lodi ?? 0)
    ztraty += padlo
    const lodi = t.lodi - padlo
    if (lodi > 0 || t.vlajkova) flotila.push({ ...t, lodi: Math.max(1, lodi), ...(x && { velitel: x.velitel, zkusenost: x.zkusenost, praxe: x.praxe }) })
  }
  const padli = (po as { vnitrek?: { padli?: string[] } }).vnitrek?.padli ?? []
  const priznaky = { ...s.priznaky }
  for (const kdo of padli) priznaky[`padl_${kdo}`] = true
  const vyhra = bitva.konec.vitez === 'hrac', prohra = bitva.konec.vitez === 'souper'
  const naboje = po.uskupeni.find((u) => u.id === st.hrac)?.naboje ?? 50
  const zasoba = naboje < 80 ? Math.max(0.5, +(naboje / 80).toFixed(2)) : undefined
  return {
    stav: zapis({ ...s, priznaky }, p.mise, zasoba ? { zasoba } : {}, vyhra ? 3 : prohra ? -5 : 0, flotila),
    repliky: [
      rec('varga', vyhra ? 'Odrazili jsme je. Cesta k Majáku je volná.' : prohra ? 'Utrhli jsme se jim a prošli. Nic hezkého na tom nebylo.' : 'Rozešli jsme se a k Majáku jsme byli dřív.'),
      ...(cluny ? [rec('haas', `Čluny jsme posbírali. Zpátky ve službě: ${cluny}.`)] : []),
      rec('reyes', `Ztracené lodě: ${ztraty}. ${zasoba ? 'Zásobníky se do příštího boje nedoplní.' : 'Nábojů máme dost.'}`),
    ],
  }
}

/** Co si mise z přeletu nese: náboje, případně první ránu. */
export function dopadNaMisi(s: StavTazeni, mise: string, z: ZadaniMise): ZadaniMise {
  const p = s.plavba
  if (!p || p.mise !== mise || p.system) return z
  return {
    ...z,
    ...(p.zasoba != null && { hrac: z.hrac.map((x) => ({ ...x, zasoba: +Math.min(x.zasoba ?? 1, p.zasoba!).toFixed(2) })) }),
    ...(p.prekvapeny && !z.prekvapeny && !z.prulet && { prekvapeny: 'souper' as const }),
  }
}

export const nabidnutyStret = (s: StavTazeni): Stret | null => s.plavba?.system?.stret ?? null
export const mapaPreletu = (s: StavTazeni): StavSystemu | null => s.plavba?.system ?? null
