/**
 * Co smí hráč dostat ze serveru. Vstup je stav už otočený tak, že hráč je 'hrac'; výstup je obyčejný StavBitvy bez jediné věci,
 * kterou hráč neví. UI i scéna nad ním znovu volají coVidi() a dostanou totéž.
 */
import { coVidi, kontakt, znama } from '../jadro/videni'
import type { Miny, Rozkaz, StavBitvy, Svaz, Trida, Udalost, ZaznamKola } from '../jadro/typy'

const TRIDY: Trida[] = ['bitevni', 'krizniky', 'fregaty', 'torpedovci', 'stihaci', 'transporty']
const cislo = (s: Svaz) => Number(s.id.slice(1)) || 0
/** Vlastní svazy podle třídy, cizí jen podle čísla: z pořadí se nesmí dát nic poznat. */
function serad(svazy: Svaz[]): Svaz[] {
  const vaha = (s: Svaz) => (s.strana === 'souper' ? 1e6 : (s.prilet > 0 ? 1e5 : 0) + (s.vlajkova ? 0 : 1e4) + TRIDY.indexOf(s.trida) * 1e3) + cislo(s)
  return svazy.slice().sort((a, b) => vaha(a) - vaha(b))
}
/** Zástupný počet lodí, ze kterého vyjde stejný odhad jako ze skutečného: coVidi() se tak smí použít znovu. */
function zastupce(s: Svaz): number[] {
  const { lodi: [a, b] } = kontakt(s), stred = Math.round((a + b) / 2), sedi = (n: number) => { const k = kontakt({ ...s, lode: new Array<number>(n).fill(1) }).lodi; return k[0] === a && k[1] === b }
  for (let d = 0; d < 40; d++) for (const n of [stred + d, stred - d]) if (n > 0 && sedi(n)) return new Array<number>(n).fill(1)
  return new Array<number>(stred).fill(1)
}

/** `seed` = veřejné číslo pro vzhled. Skutečný seed kola by prozradil náhodu i rozestavení štábu. */
export function pohledStavu(stav: StavBitvy, seed: number): StavBitvy {
  const { kontakty, ...v } = coVidi({ ...stav, svazy: serad(stav.svazy) }, 'hrac'), skutecne = new Map(stav.svazy.map((s) => [s.id, s]))
  // výčet, ne ...v: nové pole ve stavu se tak ven nedostane omylem
  return {
    verze: v.verze, seed, velikost: v.velikost, obtiznost: v.obtiznost, misto: v.misto, kolo: v.kolo, maxKol: v.maxKol, stanice: v.stanice, pole: v.pole, veleni: v.veleni, konec: v.konec,
    svazy: v.svazy.map((s) => (kontakty[s.id] ? { ...s, lode: zastupce(skutecne.get(s.id)!) } : s)),
    ...(v.sestavy?.hrac ? { sestavy: { hrac: v.sestavy.hrac } } : {}), ...(v.miny ? { miny: v.miny } : {}),
  }
}
/** Před prvním kolem o soupeři není nic, ani výchozí místa. */
export const pohledRozestaveni = (stav: StavBitvy, seed: number): StavBitvy => pohledStavu({ ...stav, svazy: stav.svazy.filter((s) => s.strana === 'hrac') }, seed)

const zao = (v: number, m: number) => Math.round(v * m) / m || 0
/** Záznam kola: o cizím svazu se smí vědět to, co je známo na konci kola. Kdo zůstal neurčený, je v něm jen jako kontakt. */
export function pohledZaznamu(z: ZaznamKola, seed: number): ZaznamKola {
  const konec = new Map(z.po.svazy.map((s) => [s.id, s])), tajny = (id: string) => { const s = konec.get(id); return !!s && !znama(s, 'hrac') }
  const cizi = (id: string) => konec.get(id)?.strana === 'souper'
  // pole, které na konci kola hráč nezná; co mezitím zaniklo, to už vidět bylo
  const skryte = new Set((z.po.miny ?? []).filter((m) => m.strana === 'souper' && !m.odhalene).map((m) => m.id))
  const znama_ = (m: Miny) => !skryte.has(m.id)
  // určené během kola: scéna i shrnutí potřebují od začátku skutečné lodě, příznak `urceny` zůstává podle začátku kola
  const pred = pohledStavu(z.pred, seed), puvodni = new Map(z.pred.svazy.map((s) => [s.id, s]))
  pred.svazy = pred.svazy.map((s) => (s.strana === 'souper' && !tajny(s.id) ? puvodni.get(s.id)! : s))
  if (z.pred.miny) pred.miny = z.pred.miny.filter(znama_)
  const lodi = new Map(pred.svazy.map((s) => [s.id, s.lode.length]))

  const udalosti: Udalost[] = []
  for (const u of z.udalosti) {
    if (u.typ === 'miny') { if (skryte.has(u.pole) || (u.co === 'polozeno' && tajny(u.svaz))) continue }
    else if ('svaz' in u && tajny(u.svaz) && (u.typ === 'ztrata' || u.typ === 'zasah' || u.typ === 'kousek')) continue
    const v = { ...u, t: zao(u.t, 1000) }
    if (v.typ === 'palba') { v.zasah = zao(v.zasah, 1000); if (tajny(v.od)) continue; if (tajny(v.na)) v.sestreleno = 0 }
    if (v.typ === 'urcen' && tajny(v.kdo)) v.kdo = ''
    if (v.typ === 'miny' && v.co === 'zniceno' && tajny(v.svaz)) v.svaz = ''
    udalosti.push(v)
  }
  // soupeřův rozkaz k minám se neukáže, dokud jeho pole nikdo nenašel
  const polozil = new Set(z.udalosti.flatMap((u) => (u.typ === 'miny' && u.co === 'polozeno' && skryte.has(u.pole) ? [u.svaz] : [])))
  const rozkazy = z.rozkazy.filter((r) => !tajny(r.svaz)).map((r): Rozkaz => { if (!cizi(r.svaz) || !polozil.has(r.svaz)) return r; const { miny: _, ...x } = r; return x })
  return {
    kolo: z.kolo, delka: z.delka, pred, po: pohledStavu(z.po, seed), rozkazy, udalosti,
    snimky: z.snimky.map((f) => ({
      t: f.t, obsazeni: zao(f.obsazeni, 10),
      svazy: Object.fromEntries(pred.svazy.concat(z.po.svazy).filter((s, i, a) => f.svazy[s.id] && a.findIndex((x) => x.id === s.id) === i).map(({ id }) => {
        const s = f.svazy[id], t = tajny(id)
        return [id, { poloha: [zao(s.poloha[0], 100), zao(s.poloha[1], 100), zao(s.poloha[2], 100)], celo: [zao(s.celo[0], 1e4), zao(s.celo[1], 1e4), zao(s.celo[2], 1e4)], prechod: zao(s.prechod, 100), zivych: t ? lodi.get(id)! : s.zivych, moralka: t ? 90 : zao(s.moralka, 10), stav: s.stav }]
      })),
    })),
    bilance: Object.fromEntries(Object.entries(z.bilance).filter(([id]) => !tajny(id))),
  }
}
