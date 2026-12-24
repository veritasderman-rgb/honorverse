/** Automatičtí hráči pro testy Dobývání Pomezí: nečinný, stavitel bez loďstva a rozumný velitel. */
import { dohraj } from '../src/bitva/rychle'
import type { Styl } from '../src/bitva/souper'
import { silyBitvy, silaLodi, silaPevnosti } from '../src/pomezi/boj'
import { BUDOVY, LODE } from '../src/pomezi/data'
import {
  bilance, konecKola, nepratele, osad, posli, pokracuj, provedBitvu, rozhodniKorist, trasa, uroven, ustupPredBojem, vidi, vlastni,
  volniLide, vyzkoumej, zadejLod, zadejStavbu,
} from '../src/pomezi/pravidla'
import { bezVelitele, stylSoupere, tahovaBitva, vysledekTahove } from '../src/pomezi/tahova'
import type { Budova, StavPomezi } from '../src/pomezi/typy'
import { udalostDle, zvol } from '../src/pomezi/udalosti'

export interface Bot { tah: (s: StavPomezi) => void; ustupuje?: boolean; /** bitvy vede sám a vidí záměry nepřítele; jinak je nechá kapitánům */ veli?: Styl }

function hospodarstvi(s: StavPomezi, valka: boolean): void {
  const m = vlastni(s, 'hrac')
  const b = bilance(s, 'hrac')
  const stav = (co: Budova): boolean => [...m].sort((p, q) =>
    (co === 'dul' ? q.ruda - p.ruda : co === 'rafinerie' ? q.plyn - p.plyn : 0) || uroven(p, co) - uroven(q, co))
    .some(x => zadejStavbu(s, 'hrac', x.id, co) === null)
  if (volniLide(s, 'hrac') < 14) stav('habitat')
  if (b.palivo < 6) stav('rafinerie')
  if (b.ruda < 25 + 2 * s.kolo) stav('dul')
  if (s.kolo > 8 && !m.some(x => uroven(x, 'laborator'))) stav('laborator')
  if (s.kolo > 9 && !m.some(x => uroven(x, 'lodenice') >= 2)) zadejStavbu(s, 'hrac', m[0].id, 'lodenice')
  for (const t of ['rakety', 'obrana', 'tezba', 'pohon'] as const) vyzkoumej(s, 'hrac', t)
  if (!valka) { stav('pevnost'); return }
  for (const x of m) for (const t of ['ca-bastion', 'cl-sokol', 'dd-vichr']) if (zadejLod(s, 'hrac', x.id, t) === null) break
}

function rozumny(s: StavPomezi): void {
  const v = vidi(s, 'hrac')
  const moje = s.lode.filter(l => l.strana === 'hrac')
  for (const l of moje) if (!s.soustavy[l.kde].vlastnik) osad(s, 'hrac', l.kde)
  hospodarstvi(s, true)
  const obr = (i: number): number => s.lode.filter(l => l.kde === i && nepratele(s, 'hrac', l.strana)).reduce((n, l) => n + silaLodi(s, l), 0)
    + (s.soustavy[i].vlastnik && s.soustavy[i].vlastnik !== 'hrac' ? silaPevnosti(uroven(s.soustavy[i], 'pevnost')) : 0)
  const zdrave = moje.filter(l => l.trup > 0.6 && l.zasoby > 0.4)
  const doma = vlastni(s, 'hrac').find(x => uroven(x, 'lodenice'))
  for (const l of moje) if (!zdrave.includes(l) && doma) posli(s, 'hrac', [l.id], doma.id)
  const kupy = [...new Set(zdrave.map(l => l.kde))].map(k => zdrave.filter(l => l.kde === k))
  const sila = (ls: typeof moje): number => ls.reduce((n, l) => n + silaLodi(s, l), 0)
  kupy.sort((a, b) => sila(b) - sila(a))
  const vzato = new Set<number>()
  // napadená soustava má přednost, když na nepřítele stačíme
  const hrozba = vlastni(s, 'hrac').map(x => ({ x, h: s.lode.filter(l => l.cil === x.id && v.has(l.kde) && nepratele(s, 'hrac', l.strana)).reduce((n, l) => n + silaLodi(s, l), 0) }))
    .filter(a => a.h > 0).sort((a, b) => b.h - a.h)[0]
  for (const k of kupy) {
    if (hrozba && sila(zdrave) > hrozba.h && trasa(s, 'hrac', k[0].kde, hrozba.x.id).length <= 1) { posli(s, 'hrac', k.map(l => l.id), hrozba.x.id); continue }
    const c = s.soustavy.filter(x => x.vlastnik !== 'hrac' && v.has(x.id) && !vzato.has(x.id) && sila(k) > 1.25 * obr(x.id))
      .map(x => ({ x, d: trasa(s, 'hrac', k[0].kde, x.id).length })).filter(a => a.d > 0)
      .sort((a, b) => a.d - b.d || b.x.ruda + BUDOVY.length - a.x.ruda)[0]
    if (c) { vzato.add(c.x.id); posli(s, 'hrac', k.map(l => l.id), c.x.id) } else if (k !== kupy[0]) posli(s, 'hrac', k.map(l => l.id), kupy[0][0].kde)
  }
}

export const BOTI: Record<string, Bot> = {
  necinny: { tah: () => { /* jen konec kola */ } },
  stavitel: { tah: s => hospodarstvi(s, false) },
  rozumny: { tah: rozumny, ustupuje: true },
  velitel: { tah: rozumny, ustupuje: true, veli: { um: 1, sum: 0 } },
}

export function odehrajHru(s: StavPomezi, bot: Bot): StavPomezi {
  for (let i = 0; i < 100 && !s.konec; i++) {
    if (s.udalost) {
      const u = udalostDle(s.udalost)!
      zvol(s, u.volby.find(x => x.lze?.(s) ?? true)!.id)
    }
    bot.tah(s)
    konecKola(s)
    for (let j = 0; j < 60 && s.bitva; j++) {
      const sily = silyBitvy(s, s.bitva)
      const ja = s.bitva.utocnik === 'hrac' ? sily.utocnik : sily.obrance
      const oni = s.bitva.utocnik === 'hrac' ? sily.obrance : sily.utocnik
      if (!(bot.ustupuje && ja < 0.6 * oni && ustupPredBojem(s) === null)) {
        const t = bot.veli ? dohraj(tahovaBitva(s, s.bitva), bot.veli, stylSoupere(s, s.bitva), true) : bezVelitele(s, s.bitva)
        provedBitvu(s, vysledekTahove(s, s.bitva, t), !!bot.veli)
      }
      pokracuj(s)
    }
    for (const l of [...s.korist]) if (rozhodniKorist(s, l.id, volniLide(s, 'hrac') > LODE[l.trida].lide + 3 ? 'posadka' : 'srot') !== null) rozhodniKorist(s, l.id, 'srot')
  }
  return s
}
