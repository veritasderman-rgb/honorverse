/**
 * Mise: po každém odehraném kole vyhodnotí cíle, spustí zvraty a rozhodne o konci.
 *
 * Cíle:
 * - znicit: svaz je zničený nebo zahnaný (utíká). Kdo spořádaně odletěl, unikl a cíl nejde splnit. 'vse' = soupeř je rozprášený.
 * - prezit: splní se koncem kola `kol`; s výčtem svazů (i soupeřových) musí každý z nich mít aspoň jednu loď. Vypršení kol je tu výhra.
 * - udrzet: počítají se kola, na jejichž konci stanici drží hráč; nemusí jít po sobě. Když už jich nezbývá dost, nejde splnit.
 * - obsadit: stanici drží hráč. Pevnost jde obsadit až bez štítu a baterií; bez jádra už není co obsazovat.
 * - sekce: všechny vyjmenované sekce mají nulový trup.
 * - dovest: lodě svazů ze seznamu, které doletěly do kruhu. Nesplní se, když jich ve hře nezbývá dost. Doprovod se rozprášit smí.
 * - ztraty: hlídá se průběžně, splní se na konci. Lodě padlé scénářem se nepočítají.
 *
 * Konec: všechny hlavní splněné = výhra (čeká se, dokud je někdo z 'dovest' na cestě), hlavní nesplnitelný = prohra.
 * Pád hráčovy vlajkové a ztráta 85 % bojových lodí = prohra; při 'dovest' rozprášení nerozhoduje, dokud mají transporty naději.
 * Pád soupeřovy vlajkové jen láme morálku. Rozprášený soupeř bez čekajících posil splní vše kromě sekcí.
 * Vedlejší cíle se dopočítají na konci.
 */
import { BOJISTE, DELKA_KOLA, ROZPRASENI, ROZPRASENI_MISE, TRIDY, VYZBROJ } from './data'
import { novaMise, svazZeSestavy } from './nova'
import type { AkceZvratu, Podminka, Snimek, StavBitvy, StavCile, StavMise, Strana, Svaz, Trida, Udalost, ZadaniMise, Zvrat } from './typy'
import { sectiVysledek } from './vysledek'

export interface OKole { udalosti: Udalost[]; snimky: Snimek[]; ztratil: Float64Array }

const zivych = (s: Svaz) => { let n = 0; for (const l of s.lode) if (l > 0) n++; return n }
const bojuje = (s: Svaz) => s.stav === 'boj' && zivych(s) > 0
const zahnany = (s: Svaz) => !s.odletel && !bojuje(s)

/** Kolik bojového trupu straně zbývá z toho, co dosud nasadila (0..1). Transporty se nepočítají. */
function sila(p: StavBitvy, strana: Strana): number {
  let ted = 0, start = 0
  for (const s of p.svazy) if (s.strana === strana && s.trida !== 'transporty' && s.prilet <= p.kolo) {
    const t = TRIDY[s.trida].trup
    start += s.lode.length * t
    if (s.stav === 'boj' || (s.odletel && strana === 'hrac')) ted += zivych(s) * t
  }
  return start ? ted / start : strana === 'hrac' ? 1 : 0
}
const meniBitvu = (z: Zvrat) => z.akce.some((a) => (a.typ === 'posily' && a.strana === 'souper') || (a.typ === 'prebeh' && a.ke === 'souper') || a.typ === 'zkaza' || a.typ === 'cil')
const cekajici = (m: StavMise) => m.zvraty.filter((z) => !m.hotove.includes(z.id))
const prileti = (p: StavBitvy) => p.svazy.some((s) => s.strana === 'souper' && s.prilet > p.kolo && s.stav === 'boj')
/** Naplánované vlny a obraty podle kola, na které se ještě čeká (bez těch, které bitvu rovnou ukončí). */
const vlny = (p: StavBitvy) => cekajici(p.mise!).flatMap((z) => ('kolo' in z.kdy && meniBitvu(z) && !z.akce.some((a) => a.typ === 'konec') ? [{ z, kolo: z.kdy.kolo }] : []))
/** Soupeř nemá čím bojovat a nic dalšího mu nepřiletí. */
const rozprasen = (p: StavBitvy) => sila(p, 'souper') < ROZPRASENI && !prileti(p) && !vlny(p).length
const ztratyHrace = (p: StavBitvy) => { let n = 0, z = 0; for (const s of p.svazy) if (s.strana === 'hrac') { n += s.lode.length; z += s.lode.length - zivych(s) } return { ztraceno: z, celkem: n } }
const bezJadra = (p: StavBitvy) => p.stanice.rezim === 'zadna' || (p.stanice.rezim === 'pevnost' && p.stanice.sekce.some((s) => s.druh === 'jadro' && s.trup <= 0))

function cil(p: StavBitvy, c: StavCile, klid: boolean) {
  if (c.stav !== 'bezi') return
  const d = c.cil, hotovo = (ano: boolean, postup = 1) => { c.postup = Math.max(0, Math.min(1, postup)); if (ano) { c.stav = 'splnen'; c.postup = 1 } }
  const podle = (id: string) => p.svazy.find((s) => s.id === id)
  if (d.druh === 'znicit') {
    const cizi = p.svazy.filter((s) => s.strana === 'souper'), trup = (s: Svaz, n: number) => n * TRIDY[s.trida].trup
    if (d.svazy === 'vse') {
      const uteklo = cizi.reduce((a, s) => a + (s.odletel ? trup(s, zivych(s)) : 0), 0), celkem = cizi.reduce((a, s) => a + trup(s, s.lode.length), 0)
      if (uteklo > celkem * ROZPRASENI) c.stav = 'nesplnen'
      else hotovo(klid, 1 - sila(p, 'souper'))
      return
    }
    const chci = d.svazy === 'vlajkova' ? cizi.filter((s) => s.vlajkova) : d.svazy.map(podle).filter((s): s is Svaz => !!s)
    const kolik = d.svazy === 'vlajkova' ? 1 : d.svazy.length
    if (chci.some((s) => s.odletel && s.strana === 'souper')) { c.stav = 'nesplnen'; return }
    // přeběhlík už není nepřítel; za rozbité lodě roste postup, plný bod je až za celý svaz
    const v = chci.reduce((a, s) => a + (s.strana === 'hrac' || (s.prilet <= p.kolo && zahnany(s)) ? 1 : 0.9 * (1 - zivych(s) / s.lode.length)), 0)
    hotovo(klid || v >= kolik - 1e-9, v / kolik)
  } else if (d.druh === 'prezit') {
    if (d.svazy?.some((id) => { const s = podle(id); return s && zivych(s) === 0 })) c.stav = 'nesplnen'
    else hotovo(p.kolo >= d.kol || klid, p.kolo / d.kol)
  } else if (d.druh === 'udrzet') {
    const mam = Math.round(c.postup * d.kol)
    hotovo(mam >= d.kol || (klid && !bezJadra(p)), mam / d.kol)
    if (c.stav === 'bezi' && (bezJadra(p) || p.maxKol - p.kolo < d.kol - mam)) c.stav = 'nesplnen'
  } else if (d.druh === 'obsadit') {
    hotovo(p.stanice.drzi === 'hrac' || (klid && p.stanice.rezim !== 'pevnost'), (p.stanice.obsazeni + 100) / 200)
    if (c.stav === 'bezi' && bezJadra(p)) c.stav = 'nesplnen'
  } else if (d.druh === 'sekce') {
    const s = p.stanice.sekce.filter((x) => d.sekce.includes(x.id)), max = s.reduce((a, x) => a + x.max, 0), je = s.reduce((a, x) => a + x.trup, 0)
    hotovo(je <= 0, 1 - je / (max || 1))
  } else if (d.druh === 'dovest') {
    const s = d.svazy.map(podle).filter((x): x is Svaz => !!x && x.strana === 'hrac')
    const doma = s.reduce((a, x) => a + (x.odletel ? zivych(x) : 0), 0), jeste = s.reduce((a, x) => a + (!x.odletel && x.stav === 'boj' ? zivych(x) : 0), 0)
    hotovo(doma >= d.lodi || (klid && doma + jeste >= d.lodi), doma / d.lodi)
    const dorazi = cekajici(p.mise!).some((z) => z.akce.some((a) => a.typ === 'posily' && a.strana === 'hrac' && !!a.svaz.id && d.svazy.includes(a.svaz.id)))
    if (c.stav === 'bezi' && doma + jeste < d.lodi && !dorazi) c.stav = 'nesplnen'
  } else {
    const z = ztratyHrace(p).ztraceno - (p.mise!.zkaza ?? 0)
    if (z > d.nejvys) { c.stav = 'nesplnen'; c.postup = 0 } else c.postup = 1 - z / (d.nejvys + 1)
  }
}

function plati(p: StavBitvy, k: Podminka): boolean {
  if ('kolo' in k) return p.kolo >= k.kolo
  if ('pryc' in k) { const s = p.svazy.find((x) => x.id === k.pryc); return !!s && s.prilet <= p.kolo && zahnany(s) }
  if ('sekce' in k) return p.stanice.sekce.some((s) => s.id === k.sekce && s.trup <= 0)
  if ('cil' in k) return p.mise!.cile.some((c) => c.id === k.cil && c.stav === 'splnen')
  if ('ztratyHrace' in k) { const z = ztratyHrace(p); return z.ztraceno >= (k.ztratyHrace < 1 ? k.ztratyHrace * z.celkem : k.ztratyHrace) }
  return p.stanice.rezim !== 'zadna' && p.stanice.drzi === k.stanice
}

/** Admirál padl nebo přeběhl: velení převezme nejsilnější zbylý svaz. */
function predejVeleni(p: StavBitvy, stary: Svaz, strana: Strana) {
  stary.vlajkova = false
  const poradi: Trida[] = ['bitevni', 'krizniky', 'fregaty', 'torpedovci', 'stihaci']
  const novy = p.svazy.filter((s) => s !== stary && s.strana === strana && bojuje(s) && s.prilet <= p.kolo && s.trida !== 'transporty')
    .sort((a, b) => poradi.indexOf(a.trida) - poradi.indexOf(b.trida) || zivych(b) - zivych(a))[0]
  if (novy && !p.svazy.some((s) => s.strana === strana && s.vlajkova && bojuje(s))) novy.vlajkova = true
}
const posunMoralku = (p: StavBitvy, strana: Strana, o: number) => { for (const s of p.svazy) if (s.strana === strana && s.stav === 'boj') s.moralka = Math.max(5, Math.min(100, s.moralka + o)) }

/** Provede akci. Vrací vítěze, když bitvu ukončuje. Řeči (typ 'rec') patří rozhraní. */
function proved(p: StavBitvy, a: AkceZvratu, k: OKole): Strana | null {
  const m = p.mise!
  if (a.typ === 'posily') {
    const s = svazZeSestavy(a.svaz, a.strana, new Set(p.svazy.map((x) => x.id)), p.kolo + 1)
    p.svazy.push(s)
    k.udalosti.push({ typ: 'posily', t: DELKA_KOLA, svaz: s.id })
  } else if (a.typ === 'moralka') posunMoralku(p, a.strana, a.o)
  else if (a.typ === 'cil') {
    const novy: StavCile = { ...structuredClone(a.cil), stav: 'bezi', postup: 0 }, i = m.cile.findIndex((c) => c.id === novy.id)
    if (i >= 0) m.cile[i] = novy; else m.cile.push(novy)
    if (novy.cil.druh === 'prezit') p.maxKol = Math.max(p.maxKol, novy.cil.kol)
  } else if (a.typ === 'prebeh') {
    const s = p.svazy.find((x) => x.id === a.svaz)
    if (s && s.stav !== 'pryc' && s.strana !== a.ke) {
      if (s.vlajkova) predejVeleni(p, s, s.strana)
      s.strana = a.ke; s.stav = 'boj'; s.moralka = Math.max(60, s.moralka)
    }
  } else if (a.typ === 'zkaza') zkaza(p, a.svaz, a.podil, k)
  else if (a.typ === 'konec') return a.vitez
  return null
}
/** Zkáza se odehraje v posledních vteřinách kola, aby ji scéna přehrála jako součást boje. */
function zkaza(p: StavBitvy, id: string, podil: number, k: OKole) {
  const i = p.svazy.findIndex((x) => x.id === id), s = p.svazy[i]
  if (!s || s.odletel) return
  const zive = s.stav === 'pryc' ? [] : s.lode.flatMap((l, j) => (l > 0 ? [j] : [])).reverse(), n = zive.length // vlajková (index 0) poslední
  const pada = podil >= 1 ? n : Math.min(n, Math.max(1, Math.round(n * podil))), casy: number[] = []
  for (let j = 0; j < pada; j++) {
    const t = DELKA_KOLA - 4 + 3.5 * (j + 1) / pada
    s.lode[zive[j]] = 0; casy.push(t)
    if (s.prilet <= p.kolo) k.udalosti.push({ typ: 'ztrata', t, svaz: id, lod: zive[j], smer: 'celo' })
  }
  if (pada) {
    if (i < k.ztratil.length) k.ztratil[i] += pada
    if (s.strana === 'hrac') p.mise!.zkaza = (p.mise!.zkaza ?? 0) + pada
    for (const q of k.snimky) { const z = q.svazy[id]; if (z) { z.zivych = Math.max(0, z.zivych - casy.filter((t) => t <= q.t).length); if (!z.zivych) z.stav = 'pryc' } }
  }
  if (n === pada) {
    s.stav = 'pryc'
    if (pada && s.vlajkova) k.udalosti.push({ typ: 'vlajkova', t: DELKA_KOLA - 0.5, svaz: id })
  }
  if (!bojuje(s) && s.vlajkova) { predejVeleni(p, s, s.strana); if (pada) posunMoralku(p, s.strana, -10) }
}

/** Uzavře kolo mise: upraví `p` (nový stav, který ještě nikdo nevidí) a vrátí zvraty, které nastaly. */
export function uzavriMisi(p: StavBitvy, k: OKole): Zvrat[] {
  const m = p.mise = structuredClone(p.mise!)
  if (p.konec) return []
  for (const c of m.cile) if (c.stav === 'bezi' && c.cil.druh === 'udrzet' && p.stanice.drzi === 'hrac') c.postup = (Math.round(c.postup * c.cil.kol) + 1) / c.cil.kol
  const nastaly: Zvrat[] = []
  let vitez: Strana | null = null
  // zvrat může splnit cíl a cíl spustit další zvrat, proto dokola, dokud se něco děje
  while (!vitez) {
    const klid = rozprasen(p)
    for (const c of m.cile) cil(p, c, klid)
    const mrtvaVlajka = p.svazy.find((s) => s.strana === 'hrac' && s.vlajkova && zahnany(s))
    // scénářem odsouzený admirál padl dřív, než měl: zvrat nastane hned
    let nyni = cekajici(m).filter((z) => plati(p, z.kdy) || (mrtvaVlajka && z.akce.some((a) => a.typ === 'zkaza' && a.svaz === mrtvaVlajka.id)))
    // soupeř už nemá co postavit: nejbližší naplánovaná vlna přiletí hned, ať se nečeká v prázdnu
    if (!nyni.length && sila(p, 'souper') < ROZPRASENI && !prileti(p)) {
      const v = vlny(p), prvni = Math.min(...v.map((x) => x.kolo))
      nyni = v.filter((x) => x.kolo === prvni).map((x) => x.z)
    }
    if (!nyni.length) break
    for (const z of nyni) {
      m.hotove.push(z.id)
      // kdo už je zničený, nepřeběhne, a nikdo o tom ani nemluví
      const kdo = 'kolo' in z.kdy ? z.akce.flatMap((a) => (a.typ === 'prebeh' ? [p.svazy.find((s) => s.id === a.svaz)] : [])) : []
      if (kdo.length && kdo.every((s) => !s || s.stav === 'pryc')) continue
      nastaly.push(z)
      for (const a of z.akce) vitez = proved(p, a, k) ?? vitez
    }
  }
  rozhodni(p, m, vitez)
  // průlet končí tím, že flotily proletí a zmizí si z dostřelu
  if (m.prulet && p.konec) for (const s of p.svazy) if (bojuje(s) && s.prilet <= p.kolo) { s.stav = 'pryc'; s.odletel = true; k.udalosti.push({ typ: 'odlet', t: DELKA_KOLA, svaz: s.id }) }
  return nastaly
}

function rozhodni(p: StavBitvy, m: StavMise, vitez: Strana | null) {
  const hlavni = m.cile.filter((c) => c.hlavni), posledni = p.kolo >= p.maxKol, klid = rozprasen(p)
  // 'ztraty' se hlídají až do konce, samy bitvu neukončí
  const jineHlavni = hlavni.filter((c) => c.cil.druh !== 'ztraty'), nesplnitelny = hlavni.some((c) => c.stav === 'nesplnen')
  const splneno = !nesplnitelny && (jineHlavni.length ? jineHlavni.every((c) => c.stav === 'splnen') : klid || posledni)
  const vlajkaPadla = p.svazy.some((s) => s.strana === 'hrac' && s.vlajkova && zahnany(s))
  const doprovod = hlavni.some((c) => c.cil.druh === 'dovest'), rozbita = sila(p, 'hrac') < ROZPRASENI_MISE
  const naCeste = !klid && m.cile.some((c) => c.stav !== 'nesplnen' && c.cil.druh === 'dovest' && c.cil.svazy.some((id) => p.svazy.some((s) => s.id === id && s.strana === 'hrac' && bojuje(s))))
  let duvod: 'cile' | 'vlajkova' | 'rozprasen' = 'cile'
  if (!vitez) {
    if (splneno && (!naCeste || vlajkaPadla || posledni)) vitez = 'hrac'
    else if (nesplnitelny) vitez = 'souper'
    else if (vlajkaPadla) { vitez = 'souper'; duvod = 'vlajkova' }
    else if (rozbita && !doprovod) { vitez = 'souper'; duvod = 'rozprasen' }
    else if (posledni) vitez = 'souper'
  }
  if (!vitez) return
  for (const c of m.cile) if (c.stav === 'bezi') {
    const d = c.cil, ano = c.hlavni ? vitez === 'hrac' : d.druh === 'ztraty' || (d.druh === 'prezit' && !!d.svazy)
    c.stav = ano ? 'splnen' : 'nesplnen'
    if (ano) c.postup = 1
  }
  p.konec = { ...sectiVysledek(p), vitez, duvod }
}

/** Kontrola zadání pro testy příběhu: vrací seznam chyb česky, prázdný = v pořádku. */
export function zkontrolujZadani(z: ZadaniMise): string[] {
  const chyby: string[] = [], zle = (x: string) => chyby.push(`${z.id}: ${x}`)
  let b: StavBitvy
  try { b = novaMise(z) } catch (e) { return [String(e)] }
  const akce = z.zvraty.flatMap((v) => v.akce), posily = akce.flatMap((a) => (a.typ === 'posily' ? [a] : [])), cile = [...z.cile, ...akce.flatMap((a) => (a.typ === 'cil' ? [a.cil] : []))]
  const svazy = new Map([...z.hrac, ...z.souper, ...posily.map((a) => a.svaz)].flatMap((s) => (s.id ? [[s.id, s] as const] : [])))
  const sekce = new Set(b.stanice.sekce.map((s) => s.id)), idCilu = new Set(cile.map((c) => c.id))
  const svaz = (id: string, kde: string) => { if (!svazy.has(id)) zle(`${kde}: svaz ${id} neexistuje`) }
  const sek = (id: string, kde: string) => { if (!sekce.has(id)) zle(`${kde}: sekce ${id} neexistuje`) }
  if (!z.hrac.length) zle('hráč nemá svaz')
  if (!z.cile.some((c) => c.hlavni)) zle('chybí hlavní cíl')
  for (const x of z.miny ?? []) if (Math.abs(x.poloha[0]) > BOJISTE || Math.abs(x.poloha[1]) > BOJISTE) zle('miny jsou mimo bojiště')
  for (const [strana, s] of [['hrac', z.hrac], ['souper', z.souper]] as const) if (s.filter((x) => x.vlajkova).length > 1) zle(`${strana}: víc vlajkových`)
  if (new Set(z.zvraty.map((v) => v.id)).size !== z.zvraty.length) zle('dva zvraty se stejným id')
  for (const s of [...z.hrac, ...z.souper, ...posily.map((a) => a.svaz)]) {
    if (Math.abs(s.poloha[0]) > BOJISTE || Math.abs(s.poloha[1]) > BOJISTE) zle(`${s.jmeno} je mimo bojiště`)
    if (!(s.lodi >= 1)) zle(`${s.jmeno} nemá lodě`)
    if (s.vyzbroj && !VYZBROJ[s.trida].some((v) => v.id === s.vyzbroj)) zle(`${s.jmeno}: výzbroj ${s.vyzbroj} pro ${s.trida} neexistuje`)
    if (s.kousek && !s.velitel) zle(`${s.jmeno} má kousek bez velitele`)
  }
  for (const c of cile) {
    const d = c.cil, kde = `cíl ${c.id}`
    if ((d.druh === 'znicit' && Array.isArray(d.svazy)) || d.druh === 'dovest' || (d.druh === 'prezit' && d.svazy)) for (const id of d.svazy as string[]) svaz(id, kde)
    if (d.druh === 'znicit' && d.svazy === 'vlajkova' && ![...z.souper, ...posily.filter((a) => a.strana === 'souper').map((a) => a.svaz)].some((s) => s.vlajkova)) zle(`${kde}: soupeř nemá vlajkovou`)
    if (d.druh === 'sekce') for (const id of d.sekce) sek(id, kde)
    if ((d.druh === 'obsadit' || d.druh === 'udrzet') && z.stanice.rezim === 'zadna') zle(`${kde}: stanice tu není`)
    if (d.druh === 'udrzet' && d.kol > z.maxKol) zle(`${kde}: víc kol, než bitva má`)
    if (d.druh === 'dovest') {
      if (d.svazy.reduce((a, id) => a + (svazy.get(id)?.lodi ?? 0), 0) < d.lodi) zle(`${kde}: tolik lodí ve svazech není`)
      if (Math.abs(d.kam.x) > BOJISTE || Math.abs(d.kam.z) > BOJISTE || d.kam.polomer < 40) zle(`${kde}: kruh je mimo bojiště nebo moc malý`)
    }
  }
  for (const v of z.zvraty) {
    const kde = `zvrat ${v.id}`, d = v.kdy
    if ('pryc' in d) svaz(d.pryc, kde)
    if ('sekce' in d) sek(d.sekce, kde)
    if ('cil' in d && !idCilu.has(d.cil)) zle(`${kde}: cíl ${d.cil} neexistuje`)
    if ('kolo' in d && (d.kolo < 1 || d.kolo > b.maxKol)) zle(`${kde}: kolo ${d.kolo} nenastane`)
    for (const a of v.akce) if (a.typ === 'zkaza' || a.typ === 'prebeh') svaz(a.svaz, kde)
  }
  return chyby
}
