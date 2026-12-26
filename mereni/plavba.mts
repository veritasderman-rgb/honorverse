/**
 * Měření plavby: čtyři jednoduší hráči proti soupeři z src/system/souper.ts, na skutečných pravidlech plavby.
 *   npx esbuild mereni/plavba.mts --bundle --platform=node --format=esm --outfile=/tmp/plavba.mjs && nice node /tmp/plavba.mjs [běhů=20] [kdo=primy,vyhybavy,bojovny,chytry] [systemy=vse|saturn,gen:pas] [--obtiznost=stredni] [--od=1] [--stopa] [--kratce] [--bitvy] [--sila=1.2]
 * Hráči vidí jen své kontakty, stejně jako soupeř. Bitvy odhaduje rychlaBitva() podle skutečného jádra, s --bitvy je hraje jádro samo. --sila přebije sílu soupeře v cisla.ts, --tlak=0.55 zeslabí generované systémy jako Průlom.
 * Prošel = vlajková loď je za Majákem a s ní aspoň třetina síly flotily.
 */
import type { Obtiznost } from '../src/jadro/typy'
import { odhadPolohy, PALIVO, pocetLodi, RUCNI, SOUPER, TYPY, vychody, vytvorSystem, zrychleni, type StavPlavby } from '../src/system'
import { sila } from '../src/system/flotily'
import { casLetu, premyslej } from '../src/system/souper'
import type { RozkazPlavby, StavSystemu, Teleso, Uskupeni } from '../src/system/typy'
import { delka, minus, odUsecky, plus, skal, vzdal } from '../src/system/vektor'
import { rychlaBitva, skutecnaBitva, vychoziFlotila, ztraceno } from './system-stret'

const arg = process.argv.slice(2), poz = arg.filter((x) => !x.startsWith('--')), vol = (j: string, d: string) => arg.find((x) => x.startsWith(`--${j}=`))?.split('=')[1] ?? d
const N = Number(poz[0]) || 20, KDO = (poz[1] ?? 'primy,vyhybavy,bojovny,chytry').split(','), VSE = [...Object.keys(RUCNI), ...Object.keys(TYPY).map((t) => `gen:${t}`)]
const TLAK = vol('tlak', '')
const SYSTEMY = (!poz[2] || poz[2] === 'vse' ? VSE : poz[2].split(',')).map((x) => (TLAK && x.startsWith('gen:') ? `${x}:domu,domu:${TLAK}` : x)), OBT = vol('obtiznost', 'stredni') as Obtiznost, OD = Number(vol('od', '1')), STOPA = arg.includes('--stopa')
const SKUTECNE = arg.includes('--bitvy')
if (vol('sila', '')) SOUPER[OBT].sila = Number(vol('sila', '1'))
const R = vytvorSystem()
interface Mereni { strety: number; prulety: number; miny: number }
function srazka(s: StavSystemu, mer: Mereni): StavSystemu {
  const st = s.stret!, z = R.zadaniStretu(s, st), b = (SKUTECNE ? skutecnaBitva : rychlaBitva)(z)
  if (st.druh === 'prulet') mer.prulety++
  else mer.strety++
  if (STOPA) console.log(`   ${st.druh} ${st.hrac} s ${st.souper} (${st.uhel}${st.prekvapeny ? ', překvapený ' + st.prekvapeny : ''}, ${st.rychlost}) ztráty ${Math.round(ztraceno(b, 'hrac') * 100)} % : ${Math.round(ztraceno(b, 'souper') * 100)} %`)
  return R.vysledekStretu(s, st, b)
}

// ---------------------------------------------------------------- hráči; vidí jen kontakty své strany
type Rozkazy = Record<string, RozkazPlavby | null>
type Hrac = (s: StavSystemu, pamet: { cil?: string; nejbl?: string; zatocil?: boolean }) => Rozkazy
const moje = (s: StavSystemu) => s.uskupeni.filter((u) => u.strana === 'hrac')
const nejblizsi = (s: StavSystemu, u: Uskupeni) => s.kontakty.hrac.filter((k) => k.stari < 3).map((k) => ({ k, p: odhadPolohy(k), d: vzdal(odhadPolohy(k), u.poloha) })).sort((a, b) => a.d - b.d)[0]
const kBrane = (s: StavSystemu, u: Uskupeni) => vychody(s).sort((a, b) => vzdal(a.poloha, u.poloha) - vzdal(b.poloha, u.poloha))[0]
const dopln = (s: StavSystemu, u: Uskupeni, mene: number): RozkazPlavby | null => {
  const t = s.telesa.filter((x) => (x.zasoby?.palivo ?? 0) > 5 && x.drzi !== 'souper').sort((a, b) => vzdal(a.poloha, u.poloha) - vzdal(b.poloha, u.poloha))[0]
  return t && (u.palivo < Math.max(mene, PALIVO.zaRychlost * delka(u.rychlost) + 4) || (u.palivo < 45 && u.rozkaz?.typ === 'doplnit')) ? { typ: 'doplnit', teleso: t.id } : null
}
/** K Majáku tempem, na které stačí palivo i s brzděním; u zavřeného stojí, aby ho nahodil. */
const kMajaku = (s: StavSystemu, u: Uskupeni, g: Teleso): RozkazPlavby => {
  const d = vzdal(u.poloha, g.poloha), v = delka(u.rychlost), muze = Math.max(0.8, (u.palivo / PALIVO.zaRychlost + v) / 2)
  if (d > 1 && muze < 4) return { typ: 'let', kam: g.poloha, rychlost: Math.min(4, muze) }
  return { typ: 'majak', teleso: g.id }
}
const HRACI: Record<string, Hrac> = {
  primy: (s) => Object.fromEntries(moje(s).map((u) => [u.id, dopln(s, u, 5) ?? kMajaku(s, u, kBrane(s, u))])),
  vyhybavy: (s) => Object.fromEntries(moje(s).map((u) => { const n = nejblizsi(s, u); return [u.id, n && n.d < 4 && u.palivo > 22 && vzdal(u.poloha, kBrane(s, u).poloha) > 9 ? { typ: 'vyhnout', koho: n.k.id } : dopln(s, u, 14) ?? kMajaku(s, u, kBrane(s, u))] })),
  bojovny: (s) => Object.fromEntries(moje(s).map((u) => { const n = nejblizsi(s, u); return [u.id, n && s.hodina < 12 && n.d < 14 && u.palivo > PALIVO.zaRychlost * delka(u.rychlost) + 22 && u.naboje >= 20 ? { typ: 'stret', cil: n.k.id } : dopln(s, u, 20) ?? kMajaku(s, u, kBrane(s, u))] })),
  /** Pošle stíhače napřed k bližšímu Majáku jako světlo, hlavní síly zatočí jinam, mlčí a letí tam, kde podle kontaktů nikdo nestihne být. */
  chytry: (s, m) => {
    const vse = vychody(s), ven: Rozkazy = {}
    m.nejbl ??= kBrane(s, moje(s)[0]).id
    const kont = s.kontakty.hrac.filter((k) => k.stari < 8).map((k) => ({ k, p: odhadPolohy(k), v: k.rychlost, lodi: k.lodi ? (k.lodi[0] + k.lodi[1]) / 2 : 60 }))
    for (const u of moje(s)) {
      if (!u.svazy.some((x) => x.vlajkova)) {
        // světlo svítí, dokud to jde, a před hlídaným Majákem zatočí za ostatními
        const g = vse.find((x) => x.id === m.nejbl)!
        if (vzdal(u.poloha, g.poloha) < 11 && (g.drzi === 'souper' || s.kontakty.hrac.some((k) => vzdal(odhadPolohy(k), g.poloha) < 3))) m.zatocil = true
        const kam = m.zatocil && m.cil ? vse.find((x) => x.id === m.cil)! : g
        ven[u.id] = dopln(s, u, 6) ?? kMajaku(s, u, kam); continue
      }
      const nas = pocetLodi(u), a = zrychleni(u)
      /** hodiny cesty a k nim nebezpečí: kdo na ní stihne být dřív */
      const cena = (g: Teleso) => {
        let c = casLetu(u, a, g.poloha, 4) + (g.drzi === 'souper' ? 2.5 : 0) + (m.cil && m.cil !== g.id ? (vzdal(u.poloha, g.poloha) > 14 ? 1.5 : 5) : 0) + (s.hodina < 3 && g.id === m.nejbl && vse.length > 1 ? 2 : 0)
        for (const x of kont) {
          let hrozi = 0
          for (let i = 1; i <= 8 && !hrozi; i++) { const b = plus(u.poloha, minus(g.poloha, u.poloha), i / 8); if (casLetu({ poloha: x.p, rychlost: x.v }, 1.6, b, 4.5) < casLetu(u, a, b, 4) + 0.3) hrozi = 1 - 0.4 * Math.min(1, x.k.stari / 6) }
          c += hrozi * 5 * Math.min(1.5, x.lodi / nas) + (vzdal(x.p, g.poloha) < 3 ? 5 * Math.min(1.5, x.lodi / nas) : 0)
        }
        return c
      }
      // falešný kurz: k bližšímu Majáku, a hned po tom, co ho podle světla uviděli, zatočí
      const klame = arg.includes('--klam') && vse.length > 1 && s.hodina < 6 && !kont.some((x) => vzdal(x.p, u.poloha) < 9)
      const g = klame ? vse.find((x) => x.id === m.nejbl)! : [...vse].sort((x, y) => cena(x) - cena(y))[0], n = nejblizsi(s, u), d = vzdal(u.poloha, g.poloha)
      m.cil = g.id
      const v = delka(u.rychlost), brzda = v * v / (1.6 * a) + v + 1, naDraze = v > 2 && odUsecky(g.poloha, u.poloha, plus(u.poloha, u.rychlost, 1 + d / v)).d < 1
      const priblizuje = n && skal(minus(n.p, u.poloha), minus(n.k.rychlost, u.rychlost)) < 0, silny = n && (n.k.lodi ? n.k.lodi[1] : 60) > 0.9 * nas, sam = n && kont.filter((x) => vzdal(x.p, n.p) < 6).length === 1
      // osamělého slabšího lovce srovná, silnějšímu uhne, jinak drží dráhu a mlčí
      if (n && n.d < 4 && priblizuje && d > 9 && silny && u.palivo > PALIVO.zaRychlost * v + 24) ven[u.id] = { typ: 'vyhnout', koho: n.k.id }
      // u zavřeného Majáku nejdřív vyžene, kdo mu ho nedovolí nahodit
      else if (n && n.d < 2.1 && d < 2 && g.drzi === 'souper' && !silny && u.palivo > 20 && !u.rozhazene) ven[u.id] = { typ: 'stret', cil: n.k.id }
      else if (n && n.d < 2.5 && sam && !silny && u.palivo > PALIVO.zaRychlost * v + 28 && !u.rozhazene) ven[u.id] = { typ: 'stret', cil: n.k.id }
      else ven[u.id] = (d > 12 && dopln(s, u, 26)) || (d > 5 && u.palivo < PALIVO.zaRychlost * v + 2 && dopln(s, u, 99)) || (naDraze && d > brzda ? { typ: 'tise' } : kMajaku(s, u, g))
    }
    return ven
  },
}

// ---------------------------------------------------------------- běh
const pct = (x: number) => `${Math.round(100 * x)} %`.padStart(6), casy: number[] = []
interface Vysledek { konec: 'prosel' | 'zniceny' | 'odriznuty'; hod: number; zbylo: number; mer: Mereni }
function plavba(kdo: string, sys: string, seed: number): Vysledek {
  let s = R.novy({ seed, obtiznost: OBT, sablona: sys, flotila: vychoziFlotila() })
  const m = {}, mer: Mereni = { strety: 0, prulety: 0, miny: 0 }, start = sila(moje(s)[0].svazy)
  if (kdo === 'chytry' && !arg.includes('--klam') && vychody(s).length > 1) s = R.rozdel(s, 'h1', [(moje(s)[0].svazy.find((x) => x.trida === 'stihaci') ?? moje(s)[0].svazy[1]).id]) ?? s
  while (!s.konec) {
    for (const [id, r] of Object.entries(HRACI[kdo](s, m))) s = R.rozkaz(s, id, r)
    // lepší ze dvou: stroj sdílí víc lidí a jednou za čas nás odstaví
    let ms = Infinity
    for (let i = 0; i < 2; i++) { const t0 = performance.now(); premyslej(s, 'souper', (s as StavPlavby).vnitrek.mysl); ms = Math.min(ms, performance.now() - t0) }
    casy.push(ms)
    const z = R.hodina(s)
    s = z.po
    mer.miny += z.udalosti.filter((x) => x.typ === 'miny' && x.uskupeni[0] === 'h').length
    if (STOPA) {
      const u = moje(s), v = (s as StavPlavby).vnitrek.mysl, p = v.pamet
      console.log(`${s.hodina} h`, u.map((x) => `${x.id} ${x.poloha.map((q) => q.toFixed(1))} v ${delka(x.rychlost).toFixed(1)} pal ${x.palivo.toFixed(0)} lodí ${pocetLodi(x)} ${JSON.stringify(x.rozkaz)}`).join(' | '), '\n   umysl', JSON.stringify(v.umysl), 'triky', JSON.stringify(p?.triky), 'zavřeno', s.telesa.filter((x) => x.druh === 'majak' && x.drzi === 'souper').map((x) => x.id).join())
      for (const x of s.uskupeni) if (x.strana === 'souper') console.log(`   ${x.id.padEnd(10)} ${v.poslani[x.id]?.povaha.padEnd(6)} ${p?.role[x.id]?.role.padEnd(9)} ${p?.role[x.id]?.misto ?? ''} ${x.poloha.map((q) => q.toFixed(1))} v ${delka(x.rychlost).toFixed(1)} pal ${x.palivo.toFixed(0)} lodí ${pocetLodi(x)} ${JSON.stringify(x.rozkaz)}`)
    }
    while (s.stret && !s.konec) s = srazka(s, mer)
  }
  const prosle = (s as StavPlavby).vnitrek.prosle ?? [], zbylo = prosle.reduce((a, u) => a + sila(u.svazy), 0) / start, ok = prosle.some((u) => u.svazy.some((x) => x.vlajkova))
  return { konec: ok && zbylo > 1 / 3 ? 'prosel' : s.konec.vysledek === 'odrizli' ? 'odriznuty' : 'zniceny', hod: s.hodina, zbylo, mer }
}
function radek(j: string, v: Vysledek[]) {
  const pr = (f: (x: Vysledek) => number, z = v) => z.reduce((a, x) => a + f(x), 0) / Math.max(1, z.length), dil = (k: Vysledek['konec']) => pct(pr((x) => Number(x.konec === k)))
  console.log(`  ${j.padEnd(15)} prošel ${dil('prosel')}  zničený ${dil('zniceny')}  odříznutý ${dil('odriznuty')}  hodin ${pr((x) => x.hod).toFixed(1).padStart(4)}  bitev ${pr((x) => x.mer.strety).toFixed(2)}  průletů ${pr((x) => x.mer.prulety).toFixed(2)}  min ${pr((x) => x.mer.miny).toFixed(2)}  zbylo ${pct(pr((x) => x.zbylo, v.filter((x) => x.konec === 'prosel')))}`)
}
console.log(`obtížnost ${OBT}, ${N} plaveb na systém`)
for (const kdo of KDO) {
  console.log(kdo)
  const vse: Vysledek[] = []
  for (const sys of SYSTEMY) {
    const v = Array.from({ length: N }, (_, i) => plavba(kdo, sys, OD + i * 101))
    if (SYSTEMY.length > 1 && !arg.includes('--kratce')) radek(sys, v)
    vse.push(...v)
  }
  radek('CELKEM', vse)
}
casy.sort((a, b) => a - b)
console.log(`výpočet tahu soupeře: medián ${casy[casy.length >> 1].toFixed(2)} ms, 99 % ${casy[Math.floor(casy.length * 0.99)].toFixed(2)} ms, nejvíc ${casy[casy.length - 1].toFixed(2)} ms`)
