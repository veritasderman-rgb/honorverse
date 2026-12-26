/**
 * Tempo a vyvážení plavby: jednoduší hráči proletí každý systém mnohokrát, střety hraje skutečné jádro (štáb proti soupeři), nebo rychlý odhad.
 *   npx esbuild mereni/system.mts --bundle --platform=node --format=esm --outfile=/tmp/system.mjs && nice node /tmp/system.mjs [běhů=10] [systémy=vse|gen:pas;saturn] [--rychle] [--obtiznost=stredni] [--kdo=primy,lstivy] [--stopa]
 */
import { nahoda } from '../src/jadro/nahoda'
import type { Obtiznost, Vec3, ZaznamKola } from '../src/jadro/typy'
import { cekajiCluny, poberCluny, RUCNI, TYPY, kdyMeUvidi, odhadPolohy, vytvorSystem, vychody } from '../src/system'
import { sila } from '../src/system/flotily'
import { novaVyprava, opravVypravu, poStretu, poSystemu, skore, vratZeClunu, zmenVSystemu, zvolCestu, type StavVypravy } from '../src/system/pruloma'
import { uplatni, volbyUdalosti, vyberUdalost } from '../src/system/udalosti'
import { VYPRAVY } from '../src/system/vypravy'
import type { RozkazPlavby, StavSystemu, Stret, Uskupeni } from '../src/system/typy'
import { vzdal } from '../src/system/vektor'
import type { StavPlavby } from '../src/system/vnitrek'
import { odehraj, rychlaBitva, vychoziFlotila } from './system-stret'

const S = vytvorSystem()
const majaky = (s: StavSystemu, u: Uskupeni) => vychody(s).sort((a, b) => vzdal(a.poloha, u.poloha) - vzdal(b.poloha, u.poloha))
/** Kontakty, o kterých víme něco čerstvého. */
const znami = (s: StavSystemu) => s.kontakty.hrac.filter((k) => k.stari < 3).map((k) => ({ k, p: odhadPolohy(k) }))
const doplnit = (s: StavSystemu, u: Uskupeni, dosah: number): RozkazPlavby | null => {
  const t = s.telesa.filter((x) => (x.zasoby?.palivo ?? 0) > 15 && x.drzi !== 'souper' && vzdal(x.poloha, u.poloha) < dosah).sort((a, b) => vzdal(a.poloha, u.poloha) - vzdal(b.poloha, u.poloha))[0]
  return t ? { typ: 'doplnit', teleso: t.id } : null
}
export interface Pamet { cil?: string; zlom?: boolean; hodin?: number; /** kolik hodin už koho marně honí */ honba?: Record<string, number> }
export type Bot = (s: StavSystemu, u: Uskupeni, p: Pamet) => RozkazPlavby | null
export const BOTI: Record<string, Bot> = {
  /** přímo k nejbližšímu Majáku, ať je tam kdo chce */
  primy: (s, u, p) => ({ typ: 'majak', teleso: (p.cil ??= majaky(s, u)[0].id) }),
  /** drží se dál od všech, vybírá volnější Maják, uhýbá a doplňuje */
  vyhybavy(s, u, p) {
    const z = znami(s)
    const cena = (m: Vec3) => vzdal(m, u.poloha) - z.reduce((a, x) => a + Math.max(0, 12 - vzdal(x.p, m)) * -1.6, 0)
    const plna = (t: { poloha: Vec3; drzi?: unknown }) => cena(t.poloha) + (t.drzi === 'souper' ? 5 : 0), nej = majaky(s, u).sort((a, b) => plna(a) - plna(b))[0], drzim = s.telesa.find((t) => t.id === p.cil)
    // rozmyslí si to, jen když je druhá cesta o dost lepší
    const m = drzim && plna(drzim) - plna(nej) < 9 ? drzim : nej
    p.cil = m.id
    const let_ = { typ: 'majak' as const, teleso: m.id }, hrozi = S.predpoved(s, u.id, let_).setkani
    if (hrozi && hrozi.hodin < 2.5 && vzdal(m.poloha, u.poloha) > 4 && u.palivo > 12 && (p.hodin ?? 0) < 4) { p.hodin = (p.hodin ?? 0) + 1; const k = z.slice().sort((x, y) => vzdal(x.p, hrozi.poloha) - vzdal(y.p, hrozi.poloha))[0]; if (k) return { typ: 'vyhnout', koho: k.k.id } }
    if (u.palivo < 22) return doplnit(s, u, 14) ?? { typ: 'majak', teleso: m.id }
    return let_
  },
  /** nechá se dohonit lovci, na které stačí, rozbije je po jednom a pak projde slabším Majákem (ví, že bližší hlídá silná stráž); silné stráži se nevnucuje */
  bojovny(s, u, p) {
    const nase = sila(u.svazy), blizko = znami(s).filter((x) => !x.k.ztraceny)
      // z dálky je vidět jen počet lodí; na svaz jich připadá kolem 33
      .map((x) => ({ ...x, odhad: x.k.lodi ? (x.k.lodi[0] + x.k.lodi[1]) / 66 : 99, d: vzdal(x.p, u.poloha), stoji: Math.hypot(...x.k.rychlost) < 0.6 }))
    const kdo = blizko.filter((x) => x.odhad < nase * 0.6 && x.d < (x.stoji ? 5 : 9)).sort((a, b) => a.d - b.d)[0]
    // kdo se nenechá dohnat do tří hodin, nestojí za palivo
    const honba = (p.honba ??= {})
    if (kdo && u.palivo > 15 && u.naboje > 15 && s.hodina < s.lhuta - 2 && (honba[kdo.k.id] ?? 0) < 3) { honba[kdo.k.id] = (honba[kdo.k.id] ?? 0) + 1; return { typ: 'stret', cil: kdo.k.id } }
    if (u.palivo < 18 || u.naboje < 20) { const t = doplnit(s, u, 9); if (t) return t }
    const straz = (m: Vec3) => blizko.filter((x) => x.stoji && vzdal(x.p, m) < 3).reduce((a, x) => a + (x.odhad > 50 ? 1.5 : x.odhad), 0)
    const cena = (t: { id: string; poloha: Vec3 }) => vzdal(t.poloha, u.poloha) + straz(t.poloha) * 14 + (t.id === 'majak-1' ? 14 : 0) - (t.id === p.cil ? 8 : 0)
    p.cil = vychody(s).sort((a, b) => cena(a) - cena(b))[0].id
    return { typ: 'majak', teleso: p.cil }
  },
  /** letí k hlídanému Majáku a v půli cesty, hned po tom, co ho uviděli, zatočí k druhému */
  lstivy(s, u, p) {
    const m = vychody(s), a = m[0], b = m[1] ?? m[0]
    const cil = p.zlom ? s.telesa.find((t) => t.id === p.cil)! : null
    if (cil) return u.palivo < 14 && vzdal(cil.poloha, u.poloha) > 10 ? doplnit(s, u, 9) ?? { typ: 'majak', teleso: cil.id } : { typ: 'majak', teleso: cil.id }
    const zbyva = vzdal(u.poloha, a.poloha), lovci = kdyMeUvidi(s, u.id).filter((x) => x.uvidi)
    if (s.hodina < 2 || (zbyva > 17 && lovci.length)) return { typ: 'let', kam: a.poloha, rychlost: 5 }
    // k tomu Majáku, který je od známých lodí dál
    const volno = (x: Vec3) => Math.min(30, ...znami(s).map((q) => vzdal(q.p, x)))
    p.zlom = true; p.cil = volno(b.poloha) >= volno(a.poloha) - 6 ? b.id : a.id
    return { typ: 'majak', teleso: p.cil }
  },
}
export interface Plavba { vysledek: string; hodin: number; stretu: number; druhy: Record<string, number>; ztraty: number; palivo: number; ms: number }
interface Volby { seed: number; obtiznost: Obtiznost; bot: string; rychle: boolean; stopa?: boolean; /** co s mapou udělá výprava po střetu: kořist, čluny, paměť lodí */ poStretu?(pred: StavSystemu, po: StavSystemu, st: Stret, zniceno: number, zaznamy: ZaznamKola[]): StavSystemu }
export const plav = (o: Volby & { sablona: string }): Plavba => dohraj(S.novy({ seed: o.seed, obtiznost: o.obtiznost, sablona: o.sablona, flotila: vychoziFlotila() }), o)
/** Doletí jeden systém od stavu, ve kterém je. */
export function dohraj(s: StavSystemu, o: Volby): Plavba & { stav: StavSystemu; zniceno: number } {
  const p: Pamet = {}, zacatek = sila(s.uskupeni[0].svazy), druhy: Record<string, number> = {}
  let stretu = 0, ms = 0, palivo = 0, zniceno = 0
  while (!s.konec) {
    const u = s.uskupeni.find((x) => x.strana === 'hrac')!
    palivo = u.palivo
    const r = BOTI[o.bot](s, u, p)
    s = S.rozkaz(s, u.id, r)
    const t0 = performance.now(), z = S.hodina(s)
    ms = Math.max(ms, performance.now() - t0)
    s = z.po
    if (o.stopa) console.log(`h${s.hodina} ${u.poloha.map((x) => x.toFixed(0))} v${Math.hypot(...u.rychlost).toFixed(1)} p${u.palivo.toFixed(0)} ${JSON.stringify(r)}\n     ${s.uskupeni.filter((x) => x.strana === 'souper').map((x) => `${x.jmeno}(${sila(x.svazy).toFixed(1)}) ${x.poloha.map((y) => y.toFixed(0))} v${Math.hypot(...x.rychlost).toFixed(1)} p${x.palivo.toFixed(0)} ${x.rozkaz ? x.rozkaz.typ : '-'}`).join(' | ')}\n     ${z.udalosti.filter((e) => e.typ !== 'kontakt' && e.typ !== 'ztracen').map((e) => (e.typ === 'zprava' ? e.text : e.typ === 'stret' ? `${e.stret.druh} ${e.stret.souper} ${e.stret.rychlost} ${e.stret.uhel} ${e.stret.prekvapeny}` : JSON.stringify(e))).join('; ')}`)
    while (s.stret) {
      const st = s.stret, uhnul = o.bot === 'vyhybavy' || o.bot === 'lstivy' ? S.vyhnoutStretu(s, st) : null
      if (uhnul) { druhy.uhnul = (druhy.uhnul ?? 0) + 1; s = uhnul; continue }
      const zad = S.zadaniStretu(s, st)
      stretu++; druhy[st.druh] = (druhy[st.druh] ?? 0) + 1
      const zaznamy = o.rychle ? [] : odehraj(zad), b = o.rychle ? rychlaBitva(zad) : zaznamy.at(-1)!.po, padlo = b.svazy.reduce((a, x) => a + (x.strana === 'souper' ? x.lode.filter((l) => l <= 0).length : 0), 0), pred = s
      zniceno += padlo
      s = S.vysledekStretu(s, st, b)
      if (o.poStretu) s = o.poStretu(pred, s, st, padlo, zaznamy)
    }
  }
  const zbylo = sila([...((s as StavPlavby).vnitrek.prosle ?? []), ...s.uskupeni.filter((x) => x.strana === 'hrac')].flatMap((x) => x.svazy))
  return { vysledek: s.konec.vysledek, hodin: s.hodina, stretu, druhy, ztraty: 1 - zbylo / zacatek, palivo, ms, stav: s, zniceno }
}

/** Celá výprava: tři systémy, mezi nimi události (náhodná volba) a opravy za všechnu ocel. */
export function vyprava(v: (typeof VYPRAVY)[number], o: Volby): StavVypravy {
  let s = novaVyprava(v, o)
  const r = nahoda(o.seed)
  const udalost = () => { const u = vyberUdalost(s, 'cesta', o.seed * 7 + s.system); if (!u) return; const z = volbyUdalosti(s, u).filter((x) => x.jde); if (z.length) s = uplatni(s, u, z[Math.floor(r() * z.length)].id) }
  while (s.faze !== 'konec') {
    if (s.system > 1) { udalost(); for (const x of s.flotila) for (let n = x.maxLodi - x.lodi; n > 0; n--) { const q = opravVypravu(s, x.id, n); if (q) { s = q; break } } }
    s = zvolCestu(s, s.nabidka[Math.floor(r() * s.nabidka.length)].id)
    if (s.faze !== 'system') throw new Error('výprava uvázla')
    const d = dohraj(s.stavSystemu!, { ...o, seed: o.seed + s.system, poStretu(pred, po, st, padlo, zaznamy) {
      s = poStretu({ ...s, stavSystemu: pred }, po, padlo, { zaznamy, stret: st })
      const m = s.stavSystemu!
      if (!m.konec && cekajiCluny(m, st.hrac) >= 3 && m.lhuta - m.hodina > 3) {
        s = zmenVSystemu(s, st.hrac, (x) => ({ ...x, zdrzeni: x.zdrzeni + 1, moralka: Math.min(100, x.moralka + 5) }))
        s = vratZeClunu({ ...s, stavSystemu: poberCluny(s.stavSystemu!, st.hrac, true) })
      }
      return s.stavSystemu!
    } })
    s = poSystemu({ ...s, stavSystemu: d.stav })
  }
  return s
}

if (process.argv[1]?.endsWith('system.mjs')) {
  const arg = process.argv.slice(2), poz = arg.filter((x) => !x.startsWith('--')), vol = (j: string, d: string) => arg.find((x) => x.startsWith(`--${j}=`))?.split('=')[1] ?? d
  const N = Number(poz[0]) || 10, ktere = !poz[1] || poz[1] === 'vse' ? [...Object.keys(TYPY).map((t) => `gen:${t}`), ...Object.keys(RUCNI)] : poz[1].split(';'), kdo = vol('kdo', Object.keys(BOTI).join(',')).split(',')
  const obtiznost = vol('obtiznost', 'stredni') as Obtiznost, rychle = arg.includes('--rychle'), stopa = arg.includes('--stopa')
  const radka = (jmeno: string, v: Plavba[]) => {
    const p = (f: (x: Plavba) => number) => v.reduce((a, x) => a + f(x), 0) / v.length, d: Record<string, number> = {}
    for (const x of v) for (const [k, n] of Object.entries(x.druhy)) d[k] = (d[k] ?? 0) + n / v.length
    console.log(`${jmeno.padEnd(26)} projde ${(p((x) => +(x.vysledek === 'prosli')) * 100).toFixed(0).padStart(3)} %  hodin ${p((x) => x.hodin).toFixed(1).padStart(4)}  střetů ${p((x) => x.stretu).toFixed(1)}  ztráty ${(p((x) => x.ztraty) * 100).toFixed(0).padStart(3)} %  palivo ${p((x) => x.palivo).toFixed(0).padStart(3)}  ${Object.entries(d).map(([k, n]) => `${k} ${n.toFixed(1)}`).join(' ')}  max ${Math.max(...v.map((x) => x.ms)).toFixed(0)} ms`)
  }
  if (arg.includes('--prulom')) {
    for (const v of VYPRAVY.filter((x) => vol('vyprava', x.id).split(',').includes(x.id))) for (const bot of kdo) {
      const z = Array.from({ length: N }, (_, i) => vyprava(v, { seed: 500 + i, obtiznost, bot, rychle })), p = (f: (x: StavVypravy) => number) => z.reduce((a, x) => a + f(x), 0) / N
      const konce: Record<string, number> = {}
      for (const x of z) konce[x.vysledek!] = (konce[x.vysledek!] ?? 0) + 1
      console.log(`${v.id} ${bot}`.padEnd(22), JSON.stringify(konce), `domů ${(p((x) => +(x.vysledek === 'doma')) * 100).toFixed(0)} %  systémů ${p((x) => x.useky.filter((u) => u.vychod).length).toFixed(1)}  tahů ${p((x) => x.useky.reduce((a, u) => a + u.hodin, 0)).toFixed(0)}  střetů ${p((x) => x.stretu).toFixed(1)}  skóre ${p((x) => skore(x).celkem).toFixed(0)}  rozbil ${p((x) => x.porazeno ?? 0).toFixed(1)}  jména ${p((x) => x.lode!.filter((l) => l.stav === 'slouzi').length).toFixed(0)}/${p((x) => x.lode!.length).toFixed(0)}  rysů ${p((x) => x.lode!.reduce((a, l) => a + l.rysy.length, 0)).toFixed(1)}`)
    }
    process.exit(0)
  }
  const vse: Record<string, Plavba[]> = {}
  for (const sablona of ktere) for (const bot of kdo) {
    const v: Plavba[] = []
    for (let i = 0; i < N; i++) v.push(plav({ sablona, seed: 100 + i, obtiznost, bot, rychle, stopa }))
    ;(vse[bot] ??= []).push(...v)
    radka(`${sablona} ${bot}`, v)
  }
  console.log('---')
  for (const bot of kdo) radka(`celkem ${bot}`, vse[bot])
}
