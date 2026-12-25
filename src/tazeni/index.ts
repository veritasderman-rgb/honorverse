/**
 * Řízení tažení. Čisté funkce: stav se nikdy nemění, vrací se nový. Bez DOM, náhoda jen ze seedu.
 *
 * Domluva s příběhem (platí pro příznaky):
 * - číselné příznaky z voleb a odměn se přičítají, ano/ne se nastavují
 * - tažení samo nastavuje `vyhra_<mise>`, `prohra_<mise>`, `padl_<velitel>`, `odesel_<velitel>` (přeběhl), `hotovo_<rozhodnutí>`
 * - `ztracen_<svaz>` = svaz byl zničen celý, i když velitel mohl přežít
 * - postava s `padl_<id>` už nemluví
 * - morálku z voleb (`moralka`) přidává zadani() tady, příběh ji sám nepřičítá
 */
import { MORALKA, TRIDY, VYLEPSENI, VYZBROJ } from '../jadro/data'
import { nahoda, smichej } from '../jadro/nahoda'
import type { SestavaSvazu, StavBitvy, Trida, ZadaniMise } from '../jadro/typy'
import {
  CENA_LODI, MAX_VYLEPSENI, NAHRADA_PRI_PROHRE, NESMRTELNI, OPOZDILCI, POCATECNI_OCEL, POSILA, PRAXE_NA_STUPEN, SMRT_VELITELE, ZBYTEK_VLAJKOVEHO,
} from './ekonomika'
import type {
  IdPostavy, KdyzPriznak, KonecPribehu, MisePribehu, NovySvaz, Pribeh, Priznaky, Replika, RizeniTazeni, Rozhodnuti, StavTazeni, SvazTazeni, Volba, ZpravaPoMisi,
} from './typy'

export * from './ekonomika'

export function splneno(p: Priznaky, k: KdyzPriznak | undefined): boolean {
  if (!k) return true
  if (k.je?.some((x) => !p[x])) return false
  if (k.neni?.some((x) => !!p[x])) return false
  return Object.entries(k.aspon ?? {}).every(([x, v]) => Number(p[x] ?? 0) >= v)
}
export const cenaOpravy = (s: SvazTazeni) => Math.max(0, s.maxLodi - s.lodi) * CENA_LODI[s.trida]
export const hodnota = (f: { trida: Trida; lodi: number }[]) => f.reduce((a, s) => a + s.lodi * CENA_LODI[s.trida], 0)

/** Značka „kam dál“ podle jména mise: uložená hra přežije, když se v příběhu mise přeházejí. */
const ZNACKA = '_dalsi:'
const POSLEDNI_POSILA = '_posila'

function pridejPriznaky(p: Priznaky, n: Priznaky | undefined): Priznaky {
  const v = { ...p }
  for (const [k, x] of Object.entries(n ?? {})) v[k] = typeof x === 'number' ? Number(v[k] ?? 0) + x : x
  return v
}

function novySvaz(n: NovySvaz): SvazTazeni {
  const lodi = Math.max(1, Math.round(n.lodi))
  return { id: n.id, jmeno: n.jmeno, trida: n.trida, lodi, maxLodi: lodi, velitel: n.velitel ?? null, zkusenost: n.zkusenost ?? 0, praxe: 0, vylepseni: [], vlajkova: false }
}
/** Nový svaz do flotily. Stejné id znamená doplnění stávajícího. */
function pridejSvaz(flotila: SvazTazeni[], n: NovySvaz, p: Priznaky): SvazTazeni[] {
  const s = novySvaz(n)
  if (s.velitel && p[`padl_${s.velitel}`]) s.velitel = null
  const stary = flotila.find((x) => x.id === s.id)
  if (stary) return flotila.map((x) => (x === stary ? { ...x, lodi: Math.max(x.lodi, s.lodi), maxLodi: Math.max(x.maxLodi, s.maxLodi) } : x))
  // velitel velí jen jednomu svazu: přejde k novému
  return [...flotila.map((x) => (s.velitel && x.velitel === s.velitel ? { ...x, velitel: null } : x)), s]
}
const PORADI_VLAJKY: Trida[] = ['bitevni', 'krizniky', 'fregaty', 'torpedovci', 'stihaci', 'transporty']
/** Právě jeden svaz nese admirála. */
function sVlajkou(flotila: SvazTazeni[]): SvazTazeni[] {
  if (!flotila.length) return flotila
  const v = flotila.find((s) => s.vlajkova) ?? [...flotila].sort((a, b) => PORADI_VLAJKY.indexOf(a.trida) - PORADI_VLAJKY.indexOf(b.trida) || b.lodi - a.lodi)[0]
  return flotila.map((s) => (s.vlajkova === (s === v) ? s : { ...s, vlajkova: s === v }))
}
/** Padlí velitelé opustí svazy, volní (přežili zkázu svazu) si najdou nový. */
function seradVelitele(flotila: SvazTazeni[], p: Priznaky): { flotila: SvazTazeni[]; priznaky: Priznaky } {
  const f = flotila.map((s) => (s.velitel && p[`padl_${s.velitel}`] ? { ...s, velitel: null } : s))
  const priznaky = { ...p }
  for (const klic of Object.keys(priznaky)) {
    if (!klic.startsWith('volny_') || !priznaky[klic]) continue
    const kdo = klic.slice(6)
    if (priznaky[`padl_${kdo}`] || f.some((s) => s.velitel === kdo)) { priznaky[klic] = false; continue }
    const volny = f.filter((s) => !s.velitel).sort((a, b) => b.lodi - a.lodi)[0]
    if (!volny) continue
    f[f.indexOf(volny)] = { ...volny, velitel: kdo }
    priznaky[klic] = false
  }
  return { flotila: f, priznaky }
}

export function vytvorTazeni(pribeh: Pribeh): RizeniTazeni {
  const mise = pribeh.mise

  /** Od kterého indexu hledat další misi. */
  function zacatek(s: StavTazeni): number {
    const znacka = Object.keys(s.priznaky).find((k) => k.startsWith(ZNACKA) && s.priznaky[k])
    if (!znacka) return Math.max(0, s.dalsi)
    const podle = mise.findIndex((m) => m.id === znacka.slice(ZNACKA.length))
    if (podle >= 0) return podle
    // mise ze značky v příběhu není: pokračuj za poslední odehranou, kterou známe
    for (let i = s.historie.length - 1; i >= 0; i--) {
      const h = s.historie[i], j = mise.findIndex((m) => m.id === h.id)
      if (j >= 0) return h.vyhra || mise[j].prohraPokracuje ? j + 1 : j
    }
    return Math.max(0, Math.min(mise.length, s.dalsi))
  }
  function indexMise(s: StavTazeni): number {
    for (let i = zacatek(s); i < mise.length; i++) {
      const m = mise[i]
      // co už skončilo, znovu nehraj
      if (s.historie.some((h) => h.id === m.id && (h.vyhra || m.prohraPokracuje))) continue
      if (splneno(s.priznaky, m.kdyz)) return i
    }
    return -1
  }
  const aktualni = (s: StavTazeni): MisePribehu | null => mise[indexMise(s)] ?? null

  function seZnackou(p: Priznaky, i: number): Priznaky {
    const v: Priznaky = {}
    for (const [k, x] of Object.entries(p)) if (!k.startsWith(ZNACKA)) v[k] = x
    if (mise[i]) v[ZNACKA + mise[i].id] = true
    return v
  }

  const oslov = (s: StavTazeni, t: string) => t.replace(/\{osloveni\}/g, s.osloveni)
  const repliky = (s: StavTazeni, r: Replika[]): Replika[] =>
    r.filter((x) => splneno(s.priznaky, x.kdyz) && !s.priznaky[`padl_${x.kdo}`]).map((x) => ({ ...x, text: oslov(s, x.text) }))

  function volby(s: StavTazeni, r: Rozhodnuti | undefined): Volba[] {
    if (!r || s.priznaky[`hotovo_${r.id}`] || !splneno(s.priznaky, r.kdyz)) return []
    const plati = r.volby.filter((v) => splneno(s.priznaky, v.kdyz))
    const dostupne = plati.filter((v) => s.ocel + (v.nasledek.ocel ?? 0) >= 0)
    // kdyby si hráč nemohl dovolit nic, ukážou se všechny a sklad skončí na nule
    return (dostupne.length ? dostupne : plati).map((v) => ({ ...v, text: oslov(s, v.text), naznak: v.naznak === null ? null : oslov(s, v.naznak) }))
  }

  const vyberKonec = (s: StavTazeni): KonecPribehu | null => pribeh.konce.find((k) => splneno(s.priznaky, k.kdyz)) ?? pribeh.konce[pribeh.konce.length - 1] ?? null
  /** `konec` ve stavu je jen značka, že mise došly; co se ukáže, počítá vždy konec() z příznaků. */
  function sKoncem(s: StavTazeni): StavTazeni {
    return { ...s, konec: aktualni(s) ? null : vyberKonec(s)?.id ?? null }
  }

  function rozhodni(s: StavTazeni, r: Rozhodnuti, id: string): StavTazeni {
    const v = volby(s, r).find((x) => x.id === id)
    if (!v) return s
    const n = v.nasledek
    let priznaky = pridejPriznaky(s.priznaky, n.priznaky)
    priznaky[`hotovo_${r.id}`] = true
    let flotila = s.flotila
    if (n.ztrati) {
      const co = n.ztrati
      const pryc = flotila.find((x) => x.id === co) ?? flotila.find((x) => x.velitel === co || x.jmeno === co)
      // vlajkový a poslední svaz se ztratit nedají
      if (pryc && !pryc.vlajkova && flotila.length > 1) flotila = flotila.filter((x) => x !== pryc)
    }
    if (n.svaz) flotila = pridejSvaz(flotila, n.svaz, priznaky)
    const u = seradVelitele(flotila, priznaky)
    priznaky = u.priznaky
    return sKoncem({ ...s, flotila: sVlajkou(u.flotila), priznaky, ocel: Math.max(0, s.ocel + (n.ocel ?? 0)), moralka: s.moralka + (n.moralka ?? 0) })
  }

  function zadani(s: StavTazeni, vybrane: string[]): ZadaniMise {
    const m = aktualni(s)
    if (!m) throw new Error('Tažení už nemá další misi.')
    let svazy = [...new Set(vybrane)].map((id) => s.flotila.find((x) => x.id === id)).filter((x): x is SvazTazeni => !!x && x.lodi > 0).slice(0, m.mist)
    if (!svazy.length) svazy = [...s.flotila].sort((a, b) => Number(b.vlajkova) - Number(a.vlajkova)).slice(0, m.mist)
    const z = m.zadani(s, svazy.map((x) => ({ ...x, vylepseni: [...x.vylepseni] })))
    const zbyvaji = new Set(svazy)
    const hrac = z.hrac.map((e): SestavaSvazu => {
      const t = [...zbyvaji].find((x) => x.id === e.id) ?? [...zbyvaji].find((x) => x.jmeno === e.jmeno && x.trida === e.trida)
      const moralka = Math.max(30, Math.min(100, (e.moralka ?? MORALKA.start) + s.moralka))
      if (!t) return { ...e, moralka }
      zbyvaji.delete(t)
      const velitel = t.velitel ?? undefined
      return {
        ...e, id: t.id, jmeno: t.jmeno, trida: t.trida, lodi: Math.max(1, Math.min(e.lodi, t.lodi)), moralka,
        velitel, kousek: velitel ? pribeh.postavy[velitel]?.kousek : undefined, zkusenost: t.zkusenost, vylepseni: [...t.vylepseni], ...(t.vyzbroj && { vyzbroj: t.vyzbroj }),
      }
    })
    if (hrac.length && !hrac.some((e) => e.vlajkova)) {
      const i = hrac.findIndex((e) => svazy.some((x) => x.id === e.id && x.vlajkova))
      const j = i >= 0 ? i : Math.max(0, hrac.findIndex((e) => svazy.some((x) => x.id === e.id)))
      hrac[j] = { ...hrac[j], vlajkova: true }
    }
    return { ...z, obtiznost: s.obtiznost, hrac }
  }

  /** Pojistka proti slepé uličce: slabá flotila dostane nováčky. */
  function posila(flotila: SvazTazeni[], p: Priznaky, poradi: number): { flotila: SvazTazeni[]; priznaky: Priznaky } {
    const plna = hodnota(pribeh.pocatecni), ted = hodnota(flotila)
    const malo = flotila.length < POSILA.svazu
    if (!malo && ted >= plna * POSILA.prah) return { flotila, priznaky: p }
    const nedavno = p[POSLEDNI_POSILA] !== undefined && poradi - Number(p[POSLEDNI_POSILA]) < POSILA.rozestup
    if (nedavno && !malo && ted >= plna * POSILA.nouze) return { flotila, priznaky: p }
    let chybi = plna * POSILA.cil - ted
    const f = flotila.map((s) => ({ ...s }))
    for (const s of [...f].sort((a, b) => a.lodi / a.maxLodi - b.lodi / b.maxLodi)) {
      if (chybi <= 0) break
      const n = Math.min(Math.ceil(chybi / CENA_LODI[s.trida]), Math.max(0, Math.ceil(s.maxLodi * 0.8) - s.lodi))
      if (n <= 0) continue
      // svaz z většiny z nováčků přijde o stupeň zkušeností
      if (n > s.lodi && s.zkusenost > 0) { s.zkusenost = (s.zkusenost - 1) as SvazTazeni['zkusenost']; s.praxe = 0 }
      s.lodi += n
      chybi -= n * CENA_LODI[s.trida]
    }
    const vzory: { jmeno: string; trida: Trida; lodi: number }[] = [
      { jmeno: 'Učni', trida: 'krizniky', lodi: 18 }, { jmeno: 'Dobrovolníci', trida: 'fregaty', lodi: 22 },
      { jmeno: 'Druhá směna', trida: 'torpedovci', lodi: 20 }, { jmeno: 'Brigáda', trida: 'stihaci', lodi: 40 },
    ]
    for (let i = 0; i < vzory.length && (f.length < POSILA.svazu || (chybi > 45 && f.length < 5)); i++) {
      const v = vzory[i]
      if (f.some((s) => s.jmeno === v.jmeno)) continue
      f.push(novySvaz({ ...v, id: `novacci-${poradi}-${i}` }))
      chybi -= v.lodi * CENA_LODI[v.trida]
    }
    return { flotila: f, priznaky: { ...p, [POSLEDNI_POSILA]: poradi } }
  }

  function uzavri(s: StavTazeni, bitva: StavBitvy, vybrane: string[], kol: number): { stav: StavTazeni; zprava: ZpravaPoMisi } {
    const i = indexMise(s), m = mise[i]
    if (!m) return { stav: s, zprava: { vyhra: false, ocel: 0, zmeny: [], ztraceno: [], cile: [] } }
    const vyhra = bitva.konec?.vitez === 'hrac'
    const cile = (bitva.mise?.cile ?? []).map((c) => ({ id: c.id, text: c.text, splnen: c.stav === 'splnen', hlavni: c.hlavni }))
    const vedlejsi = cile.filter((c) => !c.hlavni && c.splnen).map((c) => c.id)
    const nasi = new Set(vybrane)

    // čeho se v bitvě účastnilo a co zničilo
    let nasazeno = 0, zniceno = 0, zniceneLodi = 0
    for (const x of bitva.svazy) {
      const mrtve = x.lode.filter((l) => l <= 0).length
      if (x.strana === 'souper') { zniceneLodi += mrtve; zniceno += mrtve * TRIDY[x.trida].trup }
      else if (x.prilet <= bitva.kolo) nasazeno += x.lode.length * TRIDY[x.trida].trup
    }
    const zaZniceni = Math.round(3 * Math.min(1, zniceno / (nasazeno || 1)))

    const rnd = nahoda(smichej(s.seed, i * 131 + s.historie.length + 17))
    let priznaky: Priznaky = { ...s.priznaky }
    const padli = [...s.padli]
    const zmeny: ZpravaPoMisi['zmeny'] = [], ztraceno: string[] = []
    let ztraty = 0
    let flotila: SvazTazeni[] = []
    for (const t of s.flotila) {
      const b = nasi.has(t.id) ? bitva.svazy.find((x) => x.id === t.id) : undefined
      if (!b || b.prilet > bitva.kolo) { flotila.push(t); continue }
      // přeběhlík odešel i se svým velitelem a nevrací se; nepadl
      if (b.strana !== 'hrac' && !t.vlajkova) {
        ztraty += b.lode.filter((l) => l <= 0).length
        zmeny.push({ svaz: t.jmeno, pred: t.lodi, po: 0, povyseni: false })
        ztraceno.push(t.jmeno)
        if (t.velitel) priznaky[`odesel_${t.velitel}`] = true
        continue
      }
      let zive = b.lode.filter((l) => l > 0).length
      // zlomený, ale nezničený svaz se vrací bez opozdilců
      if (!b.odletel && b.stav !== 'boj') zive -= Math.floor(zive * OPOZDILCI)
      // svaz mohl do mise jen zčásti: ztrácí se jen to, co tam chybí
      const padlo = Math.min(t.lodi, b.lode.length - zive)
      ztraty += padlo
      let lodi = t.lodi - padlo
      // vlajkový svaz z flotily nikdy nezmizí: pár lodí se z bojiště vždy dostane
      if (lodi <= 0 && t.vlajkova) lodi = Math.min(t.maxLodi, Math.max(3, Math.ceil(t.maxLodi * ZBYTEK_VLAJKOVEHO)))
      if (lodi <= 0) {
        zmeny.push({ svaz: t.jmeno, pred: t.lodi, po: 0, povyseni: false })
        ztraceno.push(t.jmeno); priznaky[`ztracen_${t.id}`] = true
        let zemrel: IdPostavy | null = null
        if (t.velitel) {
          const smrtelny = !NESMRTELNI.has(t.velitel) || !!priznaky[`smrtelny_${t.velitel}`]
          if (smrtelny && rnd() < SMRT_VELITELE) { zemrel = t.velitel; priznaky[`padl_${t.velitel}`] = true }
          else priznaky[`volny_${t.velitel}`] = true
        }
        padli.push({ jmeno: t.jmeno, velitel: zemrel, mise: m.id })
        continue
      }
      let { zkusenost, praxe } = t
      let povyseni = false
      if (zkusenost < 3) {
        praxe += 2 + zaZniceni + (vyhra ? 1 : 0) + Math.min(2, vedlejsi.length)
        if (praxe >= PRAXE_NA_STUPEN[zkusenost]) {
          praxe -= PRAXE_NA_STUPEN[zkusenost]
          zkusenost = (zkusenost + 1) as SvazTazeni['zkusenost']
          povyseni = true
          if (zkusenost === 3) praxe = 0
        }
      }
      zmeny.push({ svaz: t.jmeno, pred: t.lodi, po: lodi, povyseni })
      flotila.push({ ...t, lodi, zkusenost, praxe })
    }

    const textyCilu = cile.map(({ text, splnen, hlavni }) => ({ text, splnen, hlavni }))
    const zapis = { id: m.id, vyhra, kol, ztraty, zniceno: zniceneLodi, vedlejsi }
    // prohra, po které příběh nepokračuje: mise se hraje znovu a flotila zůstává, jak byla
    if (!vyhra && !m.prohraPokracuje) {
      return { stav: { ...s, historie: [...s.historie, zapis] }, zprava: { vyhra, ocel: 0, zmeny, ztraceno, cile: textyCilu } }
    }

    let ocel = vyhra ? m.odmena.ocel : Math.round(m.odmena.ocel * NAHRADA_PRI_PROHRE)
    for (const { id, splnen } of cile) {
      if (!splnen) continue
      const c = m.odmena.zaCil?.[id]
      ocel += c?.ocel ?? 0
      priznaky = pridejPriznaky(priznaky, c?.priznaky)
    }
    priznaky[`${vyhra ? 'vyhra' : 'prohra'}_${m.id}`] = true
    if (vyhra) {
      priznaky = pridejPriznaky(priznaky, m.odmena.priznaky)
      if (m.odmena.svaz) flotila = pridejSvaz(flotila, m.odmena.svaz, priznaky)
    }
    const u = seradVelitele(flotila, priznaky)
    priznaky = seZnackou(u.priznaky, i + 1)
    flotila = u.flotila

    const historie = [...s.historie, zapis]
    // nováčci jen před další misí, po poslední už nejsou potřeba
    if (aktualni({ ...s, dalsi: i + 1, priznaky, historie })) {
      const pred = new Map(flotila.map((x) => [x.id, x.lodi]))
      const p = posila(flotila, priznaky, historie.length)
      const v = seradVelitele(p.flotila, p.priznaky)
      flotila = v.flotila
      priznaky = v.priznaky
      for (const x of flotila) {
        const bylo = pred.get(x.id) ?? 0
        if (x.lodi !== bylo) zmeny.push({ svaz: `${x.jmeno}: nováčci`, pred: bylo, po: x.lodi, povyseni: false })
      }
    }

    const stav = sKoncem({ ...s, dalsi: i + 1, flotila: sVlajkou(flotila), padli, ocel: s.ocel + ocel, moralka: 0, priznaky, historie })
    return { stav, zprava: { vyhra, ocel, zmeny, ztraceno, cile: textyCilu } }
  }

  const uprav = (s: StavTazeni, id: string, f: (x: SvazTazeni) => SvazTazeni, cena: number): StavTazeni =>
    ({ ...s, ocel: s.ocel - cena, flotila: s.flotila.map((x) => (x.id === id ? f(x) : x)) })

  return {
    nove({ obtiznost, osloveni, seed }) {
      // první svaz sestavy nese admirála po celé tažení
      const flotila = sVlajkou(pribeh.pocatecni.reduce<SvazTazeni[]>((f, n) => pridejSvaz(f, n, {}), []).map((x, i) => ({ ...x, vlajkova: i === 0 })))
      return { verze: 1, seed, obtiznost, osloveni, dalsi: 0, flotila, padli: [], ocel: POCATECNI_OCEL, moralka: 0, priznaky: seZnackou({}, 0), historie: [], konec: null }
    },
    mise: aktualni,
    repliky,
    volby,
    rozhodni,
    zadani,
    uzavri,
    oprav(s, id, lodi) {
      const x = s.flotila.find((v) => v.id === id)
      if (!x) return null
      const n = Math.min(Math.floor(lodi), x.maxLodi - x.lodi)
      if (!(n > 0)) return null
      const cena = n * CENA_LODI[x.trida]
      return cena > s.ocel ? null : uprav(s, id, (v) => ({ ...v, lodi: v.lodi + n }), cena)
    },
    cenaOpravy,
    vylepsi(s, id, vylepseni) {
      const x = s.flotila.find((v) => v.id === id), v = Object.hasOwn(VYLEPSENI, vylepseni) ? VYLEPSENI[vylepseni] : undefined
      if (!x || !v || x.vylepseni.includes(vylepseni) || x.vylepseni.length >= MAX_VYLEPSENI || (v.tridy && !v.tridy.includes(x.trida)) || v.cena > s.ocel) return null
      return uprav(s, id, (y) => ({ ...y, vylepseni: [...y.vylepseni, vylepseni] }), v.cena)
    },
    vyzbroj(s, id, vyzbroj) {
      const x = s.flotila.find((v) => v.id === id)
      return x && VYZBROJ[x.trida].some((v) => v.id === vyzbroj) ? uprav(s, id, (y) => ({ ...y, vyzbroj }), 0) : null
    },
    konec(s) {
      if (aktualni(s)) return null
      const k = vyberKonec(s)
      if (!k) return null
      return { ...k, text: repliky(s, k.text), epilog: k.epilog.filter((e) => splneno(s.priznaky, e.kdyz)).map((e) => ({ ...e, text: oslov(s, e.text) })) }
    },
  }
}
