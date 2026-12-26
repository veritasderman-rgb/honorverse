/** Horní proužek a spodní lišta při plánování a přehrávání. */
import { useEffect, useRef, useState } from 'preact/hooks'
import type { Hra } from '../hra/hra'
import { DELKA_KOLA, FORMACE, HODNOSTI, JMENA_HLADIN, KOUSKY, POSTOJE, TRIDY, VELENI_ZA_KOLO, ZASAHY, HLADINY, HLADINY_DATA, ZBRANE } from '../jadro/data'
import type { Formace, Hladina as CisloHladiny, Odhad, Postoj, Rozkaz, StavBitvy, Svaz, Zasah } from '../jadro/typy'
import { Cil, Film, Hladina, IkonaMin, IkonaFormace, IkonaPostoje, IkonaTridy, IkonaZasahu, Nabidka, Preskocit, Sipka, Stab, Velitelska, Zpet, TriKridla, Posuvniky, Zamek } from './ikony'
import { HlavaKridla, Kridla, VolbaSmeru } from './kridla'
import { hlaska, jmeno, lodi, ODKRYTY, SMER, stred, vetaOdhadu, zeZaznamu, zivych, type Hlaska } from './pomoc'
import { coKdyby, jineHladiny, kdoTrefi, naSekci, stredOdhadu, type Utocnik } from '../scena/plan/predpoved'
import { NastaveniZvuku, Okno } from './zaklad'
import { osloveni, postava } from './data'
import { videno as ocima } from './videno'
import { Karta as KartaSvazu } from './karta'
import { TlacitkoSestavy } from './sestavy'
import { TlacitkoPrirucky } from './vyzbroj'
import { JMENA_VELIKOSTI, znama } from '../jadro/videni'
import { majiMiny, zbrane } from '../jadro/vyzbroj'
import { Portret, Prymky } from './lide'
import { VSE_OD_ZACATKU } from './pruvodce'

type Zive = ReturnType<typeof zeZaznamu> | null

export function Pruh({ hra, zive }: { hra: Hra; zive: Zive }) {
  const s = hra.stav, b = ocima(s.bitva!)
  const [menu, setMenu] = useState(false)
  const [ovladani, setOvladani] = useState(false)
  const [jisto, setJisto] = useState<'vzdat' | 'menu' | null>(null)
  useEffect(() => { setJisto(null) }, [menu])
  // potvrzení až chvíli po prvním stisku, dvojklik nesmí vzdát bitvu
  const ptamSeOd = useRef(0)
  const potvrd = (co: 'vzdat' | 'menu', f: () => void) => {
    if (jisto !== co) { ptamSeOd.current = performance.now(); setJisto(co) }
    else if (performance.now() - ptamSeOd.current > 400) { setMenu(false); f() }
  }
  const pevnost = b.stanice.rezim === 'pevnost'
  const sila = (str: 'hrac' | 'souper') => b.svazy.filter(x => x.strana === str && x.prilet <= b.kolo)
    .reduce((a, x) => a + (zive?.[x.id] ? zive[x.id].zivych : zivych(x)), 0)
  const my = sila('hrac'), oni = sila('souper')
  const drzi = s.faze === 'prehravani' ? b.stanice.drzi : s.zaznam?.po.stanice.drzi ?? b.stanice.drzi
  // po kole se ukazuje to odehrané, ne už další
  const kolo = s.faze === 'planovani' ? b.kolo : s.zaznam?.kolo ?? b.kolo
  const body = s.faze === 'planovani' ? s.veleniZbyva : b.veleni.hrac
  return (
    <>
    <header class="pruh">
      <span class="kolo">Kolo <b>{kolo}</b>/{b.maxKol}</span>
      <div class="pomer" data-popis={`Naše lodě: ${my}. Jejich lodě: ${oni}.`}>
        <b class="nasi">{my}</b>
        <div class="drazka"><i style={{ width: `${my + oni ? (my / (my + oni)) * 100 : 50}%` }} /></div>
        <b class="jejich">{b.svazy.some(x => !znama(x, 'hrac') && x.prilet <= b.kolo) ? '~' : ''}{oni}</b>
      </div>
      <span class="veleni" data-popis="Body velení na zásahy v tomto kole." aria-label={`Body velení: ${body}`}>
        <span class="v-popis" aria-hidden="true">Velení</span>
        {Array.from({ length: Math.max(VELENI_ZA_KOLO, body) }, (_, i) => <i class={i < body ? 'plny' : ''}>◆</i>)}
      </span>
      {b.stanice.rezim !== 'zadna' && (
        <span class={'stanice ' + (drzi === 'hrac' ? 'nasi' : drzi === 'souper' ? 'jejich' : '')}
          data-popis={pevnost ? 'Pevnost se dobývá po sekcích.' : 'Kdo drží stanici, má její palbu, opravy a posily.'}>
          <i aria-hidden="true" /><span>{pevnost ? 'Pevnost' : 'Stanice'}: {drzi === 'hrac' ? 'naše' : drzi === 'souper' ? 'jejich' : 'nikoho'}</span>
        </span>
      )}
      <button class="tl ikonove" aria-label="Nabídka" onClick={() => setMenu(true)}><Nabidka /></button>
    </header>
    {/* okna patří mimo lištu, jinak je její výška ořízne */}
      {menu && (
        <Okno nazev="Nabídka" zavrit={() => setMenu(false)}>
          <div class="volby ctyri" role="group" aria-label="Kamera">
            {([['prehled', 'Přehled'], ['zboku', 'Zboku'], ['shora', 'Shora'], ['svaz', 'Na svaz']] as const).map(([k, j]) =>
              <button class="volba" onClick={() => { hra.akce.kamera(k); setMenu(false) }}>{j}</button>)}
          </div>
          <NastaveniZvuku hra={hra} />
          <div class="dvojice">
            <button class="tl" onClick={() => { setMenu(false); setOvladani(true) }}>Ovládání</button>
            <TlacitkoPrirucky />
            <button class={'tl' + (jisto === 'vzdat' ? ' potvrdit' : '')} onClick={() => potvrd('vzdat', hra.akce.vzdat)}>{jisto === 'vzdat' ? 'Opravdu vzdát?' : 'Vzdát bitvu'}</button>
            <button class={'tl' + (jisto === 'menu' ? ' potvrdit' : '')} onClick={() => potvrd('menu', hra.akce.doMenu)}>{jisto === 'menu' ? 'Opustit bitvu?' : 'Do menu'}</button>
          </div>
        </Okno>
      )}
      {ovladani && <Ovladani hra={hra} zavrit={() => setOvladani(false)} />}
    </>
  )
}

const GESTA_KRIDEL: [string, string][] = [
  ['Táhni křídlo na nepřítele', 'udeřit, pak přímo, shora nebo zdola'], ['Táhni na prázdné místo', 'přesunout a držet'], ['Táhni na vlastní křídlo', 'krýt ho'], ['Táhni dozadu', 'stáhnout se'],
  ['Ťukni na křídlo', 'vybrat, podruhé otevřít jeho svazy'], ['Táhni mimo lodě', 'posunout pohled'], ['Táhni pravým tlačítkem', 'otočit pohled'],
]
const KLAVESY_KRIDEL: [string, string][] = [['1 až 3', 'vybrat křídlo, podruhé otevřít'], ['Tab', 'další křídlo'], ['E, Q', 'shora, zdola; u přesunu hladina'], ['D, U, K', 'držet, stáhnout, krýt'], ['Esc', 'zrušit tažení nebo výběr'], ['S', 'poradit štábem'], ['Z', 'vrátit změnu'], ['Mezerník', 'provést kolo']]
const GESTA: [string, string][] = [
  ['Táhni svaz', 'kam má letět'], ['Klikni na nepřítele', 'cíl vybraného svazu'], ['Dvojklik na nepřítele', 'přiletět na dostřel a zaútočit'],
  ['Kolečko nad svazem', 'hladina, jinde přiblížení'], ['Pravé tlačítko na vlastní svaz', 'krýt ho'], ['Dvojklik na vlastní svaz', 'kamera k němu'],
  ['Táhni mimo lodě', 'posunout pohled'], ['Táhni pravým tlačítkem', 'otočit pohled'],
]
const GESTA_PRST: [string, string][] = [
  ['Táhni svaz prstem', 'kam má letět'], ['Ťukni na nepřítele', 'cíl vybraného svazu'], ['Dvakrát ťukni na nepřítele', 'přiletět na dostřel a zaútočit'],
  ['Ťukni na zlatou hladinu', 'přesun nahoru nebo dolů'], ['Dva prsty', 'kamera'], ['Podrž tlačítko', 'vysvětlení'],
]
const KLAVESY: [string, string][] = [
  ['1 až 9', 'vybrat svaz'], ['N', 'další svaz bez rozkazu'], ['E, Q', 'hladina nahoru, dolů'], ['A, D, U, K', 'útok, držet, ústup, krýt'], ['R', 'další formace'], ['C', 'vybrat cíl'],
  ['G', 'kousek velitele'], ['S', 'poradit štábem'], ['I', 'karta svazu: co umí'], ['X', 'zrušit rozkaz svazu'], ['Z', 'vrátit změnu'], ['Mezerník', 'provést kolo'],
]
function Ovladani({ hra, zavrit }: { hra: Hra; zavrit: () => void }) {
  const prst = matchMedia('(pointer: coarse)').matches, k = !hra.stav.podrobne
  return (
    <Okno nazev="Ovládání" zavrit={zavrit}>
      <dl class="ovladani">{[...(k ? GESTA_KRIDEL : prst ? GESTA_PRST : GESTA), ...(prst ? [] : k ? KLAVESY_KRIDEL : KLAVESY)].map(([a, b]) => <div><dt>{a}</dt><dd>{b}</dd></div>)}</dl>
      {hra.stav.faze === 'planovani' && <button class="tl" onClick={() => { zavrit(); hra.akce.napoveda(hra.stav.napoveda === null ? VSE_OD_ZACATKU : null) }}>{hra.stav.napoveda === null ? 'Projít výuku' : 'Vypnout výuku'}</button>}
    </Okno>
  )
}

function Karta({ hra, sv, poradi, zive }: { hra: Hra; sv: Svaz; poradi: number; zive: Zive }) {
  const s = hra.stav, b = s.bitva!
  const z = zive?.[sv.id]
  const zijici = z ? z.zivych : zivych(sv)
  const moralka = z ? z.moralka : sv.moralka
  const stav = z ? z.stav : sv.stav
  const celkem = sv.lode.length
  const ceka = sv.prilet > b.kolo
  const planuji = !zive && stav === 'boj' && !ceka
  const r = planuji ? s.rozkazy[sv.id] : undefined
  const o = planuji && (b.mise || b.kolo > 1) ? s.odhady[sv.id] : undefined // v 1. kole volné bitvy nikdo nepálí
  const ztrata = o ? Math.min(zijici, stred(o.ztratim)) : 0
  const varovani = o?.hrozba ? ODKRYTY[o.hrozba.smer] : null
  const hl = r?.kam?.hladina ?? sv.hladina
  return (
    <button class={`karta${s.vybrany === sv.id ? ' vybrana' : ''}${s.najety === sv.id ? ' najeta' : ''}${zijici === 0 || stav === 'pryc' ? ' mimo' : ''}`}
      aria-pressed={s.vybrany === sv.id} data-popis={`${TRIDY[sv.trida].jmeno}. ${TRIDY[sv.trida].popis}${sv.vlajkova ? ' Nese admirála.' : ''}`}
      aria-label={`${poradi}. ${sv.jmeno}, ${TRIDY[sv.trida].jmeno}, ${lodi(zijici)}${sv.velitel ? `, velí ${postava(sv.velitel).jmeno}` : ''}`}
      onClick={() => hra.akce.vybrat(s.vybrany === sv.id && !zive ? null : sv.id)}>
      <span class="k-hlava">
        <IkonaTridy t={sv.trida} /><b>{sv.jmeno}</b>{!s.podrobne && planuji && s.veleni.zamcene.includes(sv.id) && <Zamek />}{sv.vlajkova && <Velitelska />}
      </span>
      <span class="k-pocet">
        <strong>{zijici}</strong>
        <span class="k-vel" data-popis={sv.velitel ? `${postava(sv.velitel).jmeno}. ${HODNOSTI[sv.zkusenost ?? 0]}.` : undefined}>
          {sv.velitel && <Portret p={postava(sv.velitel)} cls="hlava" />}<Prymky n={sv.zkusenost ?? 0} popis={HODNOSTI[sv.zkusenost ?? 0]} />
        </span>
        {o && <span class="k-odhad"><em class="jejich">−{stred(o.ztratim)}</em>{!b.stanice.sekce.some(x => x.id === o.zasahnu?.na) && <em class="nasi">+{stred(o.znicim)}</em>}</span>}
      </span>
      <span class="k-trup"><i style={{ width: `${(zijici / celkem) * 100}%` }} />
        {ztrata > 0 && <u style={{ left: `${((zijici - ztrata) / celkem) * 100}%`, width: `${(ztrata / celkem) * 100}%` }} />}
      </span>
      <span class={'k-moralka' + (moralka < 35 ? ' nizka' : '')}><i style={{ width: `${Math.max(0, moralka)}%` }} /></span>
      <span class={'k-pata' + (varovani ? ' ma-varovani' : '')}>
        {ceka ? <em>přiletí v kole {sv.prilet}</em>
          : stav === 'utek' ? <em class="jejich">utíká</em>
          : stav === 'pryc' || zijici === 0 ? <em>mimo boj</em>
          : <>
            <span class="k-hl" aria-label={JMENA_HLADIN[hl]}><Hladina h={hl} /></span>
            {r && <span class={'k-rozkaz' + (r.kam || r.cil || r.zasah ? ' zadany' : '')}>
              <IkonaFormace f={r.formace} /><IkonaPostoje x={r.postoj} />{r.zasah && <IkonaZasahu z={r.zasah} />}
            </span>}
            {varovani && <em class="varovani">{varovani}</em>}
          </>}
      </span>
    </button>
  )
}

export function Karty({ hra, zive, jen }: { hra: Hra; zive: Zive; /** jen svazy otevřeného křídla */ jen?: string[] }) {
  const s = hra.stav, b = s.bitva!
  const moje = b.svazy.filter(x => x.strana === 'hrac' && !x.odletel)
  const ref = useRef<HTMLDivElement>(null)
  useEffect(() => { ref.current?.querySelector('.vybrana')?.scrollIntoView({ block: 'nearest', inline: 'nearest' }) }, [s.vybrany])
  return (
    <div class="karty" data-pr="karty" ref={ref}>
      {moje.map((sv, i) => (!jen || jen.includes(sv.id)) && <Karta hra={hra} sv={sv} poradi={i + 1} zive={zive} />)}
    </div>
  )
}

/** Co by se stalo v jiné hladině a formaci a kdo svaz trefí. Dopočítává se po kouskách, až se rozkaz chvíli nemění. */
function useVyhled(hra: Hra, id: string | null) {
  const s = hra.stav
  const [v, setV] = useState<{ klic: object; hladiny: Partial<Record<CisloHladiny, Odhad>>; formace: Partial<Record<Formace, Odhad>>; utoci: Utocnik[] } | null>(null)
  useEffect(() => {
    if (!id || !s.bitva || !s.rozkazy[id]) return
    const vstup = { stav: s.bitva, rozkazy: s.rozkazy, zamery: s.zamery, odhady: s.odhady }, r = s.rozkazy[id]
    const ven: NonNullable<typeof v> = { klic: s.odhady, hladiny: {}, formace: {}, utoci: [] }
    const prace = [() => { ven.utoci = kdoTrefi(vstup, id) },
      ...jineHladiny(vstup, id).map(x => () => { ven.hladiny[x.hladina] = coKdyby(vstup, id, x.zmena) ?? undefined }),
      ...(Object.keys(FORMACE) as Formace[]).filter(f => f !== r.formace).map(f => () => { ven.formace[f] = coKdyby(vstup, id, { formace: f }) ?? undefined })]
    let c = 0
    const dal = () => { prace.shift()?.(); if (prace.length) c = window.setTimeout(dal, 8); else setV({ ...ven }) }
    c = window.setTimeout(dal, 160)
    return () => clearTimeout(c)
  }, [s.odhady, id])
  return v && v.klic === s.odhady ? v : null
}
/** Dvojice čísel pod tlačítkem: ztráty a zásahy, barva říká, jestli lepší než teď. */
function Dopad({ b, o, ted, tady }: { b: StavBitvy; o: Odhad | undefined; ted: Odhad | undefined; tady?: boolean }) {
  if (!ted) return null
  const x = tady ? ted : o
  if (!x) return <span class="dopad" aria-hidden="true">&nbsp;</span>
  const z = stredOdhadu(x.ztratim), n = stredOdhadu(x.znicim), z0 = stredOdhadu(ted.ztratim), n0 = stredOdhadu(ted.znicim)
  const sekce = naSekci(b, x), stejne = sekce === naSekci(b, ted) // ◆ = trup pevnosti, s loděmi se neporovnává
  return <span class="dopad" aria-label={`Ztratíš ${z}, ${sekce ? 'z trupu ubereš' : 'zničíš'} ${n}.`}><i class={z < z0 ? 'lep' : z > z0 ? 'hor' : ''}>−{z}</i><i class={!stejne ? '' : n > n0 ? 'lep' : n < n0 ? 'hor' : ''}>{sekce ? '◆' : '+'}{n}</i></span>
}

/** Klávesy plánování: rozkaz vybranému svazu bez myši. */
function useKlavesy(hra: Hra, cilovani: (v: 'cil' | 'kryt') => void) {
  useEffect(() => {
    const f = (e: KeyboardEvent) => {
      if (e.ctrlKey || e.metaKey || e.altKey || e.repeat) return
      if ((e.target as Element).closest?.('input, textarea, select') || document.querySelector('.vk .okno[role="dialog"]')) return
      const s = hra.stav, b = s.bitva, id = s.vybrany, r = id ? s.rozkazy[id] : undefined
      if (s.faze !== 'planovani' || !b) return
      const k = e.code
      if (k === 'KeyN') {
        const moje = b.svazy.filter(x => s.rozkazy[x.id]), od = moje.findIndex(x => x.id === id)
        const rada = [...moje.slice(od + 1), ...moje.slice(0, od + 1)]
        const dalsi = rada.find(x => bezRozkazu(s.rozkazy[x.id])) ?? rada[0]
        if (dalsi) hra.akce.vybrat(dalsi.id)
        return
      }
      if (k === 'KeyS') { hra.akce.poradit(); return }
      if (!id || !r) return
      if (k === 'KeyA') hra.akce.postoj(id, 'utok')
      else if (k === 'KeyD') hra.akce.postoj(id, 'drzet')
      else if (k === 'KeyU') hra.akce.postoj(id, 'ustup')
      else if (k === 'KeyK') cilovani('kryt')
      else if (k === 'KeyC') cilovani('cil')
      else if (k === 'KeyR') { const f = Object.keys(FORMACE) as Formace[]; hra.akce.formace(id, f[(f.indexOf(r.formace) + 1) % f.length]) }
      else if (k === 'KeyG') { const sv = b.svazy.find(x => x.id === id); if (sv?.kousek && !sv.kousekPouzit) hra.akce.kousek(id, !r.kousek) }
      else if (k === 'KeyX' || k === 'Backspace') hra.akce.zrusit(id)
    }
    addEventListener('keydown', f); return () => removeEventListener('keydown', f)
  })
}
const bezRozkazu = (r: Rozkaz | undefined) => !!r && !r.kam && !r.cil && !(r.postoj === 'kryt' && r.kryje)

/** Zbývající salvy nebo nálože jako dílky. */
const Naboje = ({ n, z }: { n: number; z: number }) => <span class="naboje" role="img" aria-label={`${n} z ${z}`}>{Array.from({ length: z }, (_, i) => <i class={i < n ? 'plny' : ''} />)}</span>

const KRATCE: Record<Zasah, string> = { soustredit: 'Terč', rozevrit: 'Úhyb', plnyTah: 'Tah', vzpruha: 'Duch' }

/** Řádek rozkazů vybraného svazu s větou odhadu. */
export function Rozkazy({ hra }: { hra: Hra }) {
  const s = hra.stav, b = ocima(s.bitva!)
  const sv = b.svazy.find(x => x.id === s.vybrany)
  const [volby, setVolby] = useState<'cil' | 'kryt' | 'zasah' | null>(null)
  const [nestaci, setNestaci] = useState(false)
  useEffect(() => { setVolby(null); setNestaci(false) }, [s.vybrany])
  useEffect(() => { if (!nestaci) return; const c = setTimeout(() => setNestaci(false), 2200); return () => clearTimeout(c) }, [nestaci])
  useEffect(() => { if (s.rezim === 'pohyb') setVolby(v => (v === 'zasah' ? v : null)) }, [s.rezim])
  const vyhled = useVyhled(hra, sv?.strana === 'hrac' ? sv.id : null)
  useKlavesy(hra, v => { if (volby === v) { setVolby(null); hra.akce.rezim('pohyb') } else { setVolby(v); hra.akce.rezim(v) } })
  if (!sv) {
    const bez = b.svazy.filter(x => bezRozkazu(s.rozkazy[x.id])).length
    return (
      <div class="rozkazy bez-vyberu"><p class="veta">{bez > 0 ? <>Vezmi svaz a táhni ho. <span class="tlum">Bez rozkazu: {bez}.</span></> : 'Rozkazy mají všichni.'}</p></div>
    )
  }
  if (sv.strana === 'souper') return (
    <div class="rozkazy"><p class="veta"><b class="jejich">{sv.jmeno}</b> · {TRIDY[sv.trida].jmeno.toLowerCase()}, {lodi(zivych(sv))}, {FORMACE[sv.formace].jmeno.toLowerCase()}, {JMENA_HLADIN[sv.hladina].toLowerCase()}</p></div>
  )
  const r = s.rozkazy[sv.id]
  if (sv.stav !== 'boj' || sv.prilet > b.kolo || !r) return (
    <div class="rozkazy"><p class="veta">{sv.prilet > b.kolo ? `Svaz ${sv.jmeno} přiletí v kole ${sv.prilet}.` : sv.stav === 'utek' ? `Svaz ${sv.jmeno} utíká a neposlouchá.` : `Svaz ${sv.jmeno} je mimo boj.`}</p></div>
  )
  const id = sv.id
  const hl = r.kam?.hladina ?? sv.hladina
  const priblizeni = !b.mise && b.kolo === 1
  const ted = priblizeni ? undefined : s.odhady[id]
  const veta = vetaOdhadu(b, ted, r.zasah === 'plnyTah')
  // kdo tenhle tah trefí a kolik to bude stát, nejhorší první
  const utoci = vyhled?.utoci.filter(u => u.lodi >= 0.5).slice(0, 2) ?? []
  const kdo = utoci.length ? <> Trefí tě {utoci.map((u, i) => <>{i > 0 && ', '}<span class={u.smer !== 'celo' ? 'pozor' : ''}>{jmeno(b, u.od)} {SMER[u.smer]} −{Math.max(1, Math.round(u.lodi))}</span></>)}.</> : veta.pozor ? <span class="pozor"> {veta.pozor}</span> : null
  const munice = zbrane(sv).filter(z => z.plno !== null && z.zbran !== 'miny')
  const minySv = zbrane(sv).find(z => z.zbran === 'miny')
  const zavri = () => { setVolby(null); hra.akce.rezim('pohyb') }
  const otevri = (v: 'cil' | 'kryt') => { if (volby === v) zavri(); else { setVolby(v); hra.akce.rezim(v) } }
  const muze = (z: Zasah) => r.zasah === z || ZASAHY[z].cena <= s.veleniZbyva + (r.zasah ? ZASAHY[r.zasah].cena : 0)
  const zasahy = (Object.keys(ZASAHY) as Zasah[]).map(z => (
    <button class="prik zasah" aria-pressed={r.zasah === z} aria-disabled={!muze(z)}
      data-popis={`${ZASAHY[z].jmeno} (${ZASAHY[z].cena} ◆). ${ZASAHY[z].popis}`} aria-label={ZASAHY[z].jmeno}
      onClick={() => { if (muze(z)) { hra.akce.zasah(id, r.zasah === z ? null : z); if (volby === 'zasah') setVolby(null) } else setNestaci(true) }}>
      <IkonaZasahu z={z} /><small>{KRATCE[z]} {'◆'.repeat(ZASAHY[z].cena)}</small>
      <span class="jm">{ZASAHY[z].jmeno} {'◆'.repeat(ZASAHY[z].cena)}</span>
    </button>
  ))
  const nepratele = b.svazy.filter(x => x.strana === 'souper' && x.stav !== 'pryc' && x.prilet <= b.kolo && zivych(x) > 0)
  const sekce = b.stanice.drzi === 'hrac' || b.stanice.rezim === 'zadna' ? [] : b.stanice.sekce.filter(x => x.trup > 0)
  return (
    <div class="rozkazy">
      <p class="veta" data-pr="odhad" aria-live="polite">
        {nestaci ? <span class="pozor">Na tenhle zásah nemáš body velení.</span>
          : priblizeni ? <>V 1. kole se nestřílí. Zaujmi místo a pošli někoho na průzkum.</>
          : r.postoj === 'ustup' && !r.kam ? <span class="pozor">Ústup chrání jen svaz, který letí. Táhni ho pryč.</span>
          : r.kousek && sv.kousek ? <><span class="zlaty">{KOUSKY[sv.kousek].jmeno}: {KOUSKY[sv.kousek].popis}</span> {veta.pozor && <span class="pozor">{veta.pozor}</span>}</>
          : <>{veta.text}{kdo}</>}
      </p>
      <div class="rady">
        <div class="skupina formace" data-pr="formace" role="group" aria-label="Formace">
          {(Object.keys(FORMACE) as Formace[]).map(f => (
            <button class="prik" aria-pressed={r.formace === f} data-popis={`${FORMACE[f].jmeno}. ${FORMACE[f].popis} (R)`} onClick={() => hra.akce.formace(id, f)}>
              <IkonaFormace f={f} /><small>{FORMACE[f].jmeno}</small><Dopad b={b} ted={ted} o={vyhled?.formace[f]} tady={r.formace === f} />
            </button>
          ))}
        </div>
        <div class="skupina hladiny" data-pr="hladina" role="group" aria-label="Hladina">
          {[...HLADINY].reverse().map(h => (
            <button class="prik" aria-pressed={hl === h} onClick={() => { if (r.postoj === 'kryt') hra.akce.postoj(id, 'drzet'); hra.akce.hladina(id, h) }}
              data-popis={`${HLADINY_DATA[h].jmeno}: ${HLADINY_DATA[h].popis} ${HLADINY_DATA[h].slabina} Na svaz v jiné hladině míříš do stropu nebo dna.`}>
              <Hladina h={h} /><small>{JMENA_HLADIN[h]}</small><Dopad b={b} ted={ted} o={vyhled?.hladiny[h]} tady={hl === h} />
            </button>
          ))}
        </div>
        <div class="zlom" />
        <div class="skupina postoje" data-pr="kryt" role="group" aria-label="Postoj">
          {(Object.keys(POSTOJE) as Postoj[]).map(p => (
            <button class="prik" aria-pressed={r.postoj === p} data-popis={`${POSTOJE[p].jmeno}. ${POSTOJE[p].popis} (${{ utok: 'A', drzet: 'D', kryt: 'K', ustup: 'U' }[p]})`}
              onClick={() => { hra.akce.postoj(id, p); if (p === 'kryt') { setVolby('kryt'); hra.akce.rezim('kryt') } else zavri() }}>
              <IkonaPostoje x={p} /><small>{POSTOJE[p].jmeno}</small>
            </button>
          ))}
        </div>
        <button class={'prik cil' + (r.cil || (r.postoj === 'kryt' && r.kryje) ? ' zadany' : '')} aria-expanded={volby === 'cil' || volby === 'kryt'}
          data-popis={r.postoj === 'kryt' ? 'Koho svaz kryje.' : 'Na koho svaz pálí. Bez volby si vybere sám. Stačí kliknout na nepřítele ve scéně (C).'}
          onClick={() => otevri(r.postoj === 'kryt' ? 'kryt' : 'cil')}>
          {r.postoj === 'kryt' ? <IkonaPostoje x="kryt" /> : <Cil />}
          <small>{r.postoj === 'kryt' ? (r.kryje ? jmeno(b, r.kryje) : 'Koho krýt') : (r.cil ? jmeno(b, r.cil) : 'Cíl: sám')}</small>
        </button>
        <div class="skupina zasahy" data-pr="zasah" role="group" aria-label="Zásahy velení">{zasahy}</div>
        <button class={'prik zasah-sbaleny' + (r.zasah ? ' zadany' : '')} aria-expanded={volby === 'zasah'}
          onClick={() => setVolby(volby === 'zasah' ? null : 'zasah')}>
          {r.zasah ? <IkonaZasahu z={r.zasah} /> : <span class="kosoctverec">◆</span>}<small>{r.zasah ? KRATCE[r.zasah] : 'Zásah'}</small>
        </button>
        {minySv && (
          <button class={'prik miny' + (minySv.zasoba ? '' : ' pouzity')} aria-pressed={!!r.miny} aria-disabled={!majiMiny(sv)}
            data-popis="Po doletu položí miny. Ožijí až příští kolo; kdo v poli začal, má 7 vteřin na odlet. Nešetří ani naše svazy."
            onClick={() => { if (majiMiny(sv)) hra.akce.miny(id, !r.miny) }}>
            <IkonaMin /><small>Miny</small><Naboje n={minySv.zasoba ?? 0} z={minySv.plno ?? 0} />
          </button>
        )}
        {munice.map(z => <span class={'munice' + (z.zasoba ? '' : ' dosla')} data-popis={z.zasoba ? `Zbývá salv: ${z.zasoba} z ${z.plno}. Každé kolo palby stojí jednu.` : 'Náboje došly. Svaz pálí jen vedlejší zbraní.'}><small>{ZBRANE[z.zbran].jmeno}</small><Naboje n={z.zasoba ?? 0} z={z.plno ?? 0} /></span>)}
        {sv.kousek && (
          <button class={'prik kousek' + (sv.kousekPouzit ? ' pouzity' : '')} data-pr="kousek" aria-pressed={!!r.kousek} aria-disabled={!!sv.kousekPouzit}
            data-popis={`${KOUSKY[sv.kousek].jmeno}. ${KOUSKY[sv.kousek].popis} Jednou za bitvu, bez bodů velení (G).`}
            aria-label={`Kousek ${KOUSKY[sv.kousek].jmeno}${sv.kousekPouzit ? ', použito' : ''}`}
            onClick={() => { if (!sv.kousekPouzit) hra.akce.kousek(id, !r.kousek) }}>
            {sv.velitel ? <Portret p={postava(sv.velitel)} cls="hlava" /> : <span class="kosoctverec">★</span>}
            <small>{sv.kousekPouzit ? 'Použito' : KOUSKY[sv.kousek].jmeno}</small>
          </button>
        )}
      </div>
      {volby === 'zasah' && <div class="nabidka zasahy-nabidka">{zasahy}</div>}
      {volby === 'cil' && (
        <div class="nabidka">
          <span>Ťukni na nepřítele ve scéně, nebo vyber:</span>
          <button class="tl" aria-pressed={!r.cil} onClick={() => { hra.akce.cil(id, null); zavri() }}>Vybere sám</button>
          {nepratele.map(x => <button class="tl" aria-pressed={r.cil === x.id} onClick={() => { hra.akce.cil(id, x.id); zavri() }}>{znama(x, 'hrac') ? <IkonaTridy t={x.trida} /> : <b class="neznamy">?</b>}{x.jmeno}{x.vlastni && <b class="zlaty"> naši</b>}<em class="tlum">{znama(x, 'hrac') ? zivych(x) : JMENA_VELIKOSTI[b.kontakty[x.id].velikost].toLowerCase()}</em></button>)}
          {sekce.map(x => <button class="tl" aria-pressed={r.cil === x.id} onClick={() => { hra.akce.cil(id, x.id); zavri() }}>{x.jmeno}<em class="tlum">{stavSekce(x)} %</em></button>)}
        </div>
      )}
      {volby === 'kryt' && (
        <div class="nabidka">
          <span>Koho má krýt?</span>
          {b.svazy.filter(x => x.strana === 'hrac' && x.id !== id && x.stav === 'boj' && x.prilet <= b.kolo).map(x =>
            <button class="tl" aria-pressed={r.kryje === x.id} onClick={() => { hra.akce.kryt(id, x.id); zavri() }}><IkonaTridy t={x.trida} />{x.jmeno}</button>)}
        </div>
      )}
    </div>
  )
}

export function Akce({ hra }: { hra: Hra }) {
  const { podrobne, veleni } = hra.stav
  return (
    <div class={'akce' + (podrobne ? ' podrobne' : '')}>
      <button class="zlate provest" data-pr="provest" aria-keyshortcuts="Space"
        onClick={() => { void hra.akce.provest() }}>{hra.stav.dalka.souboj ? 'Odeslat' : 'Provést kolo'}</button>
      <button class="tl poradit" data-pr="poradit" aria-busy={veleni.premysli}
        data-popis={podrobne ? 'Štáb zadá rozkazy svazům, které ještě žádný nemají (S).' : 'Štáb navrhne záměry křídlům, kterým jsi ještě nic nezadal (S).'} onClick={() => hra.akce.poradit()}><Stab /><span>Štáb</span></button>
      {podrobne && <TlacitkoSestavy hra={hra} />}
      <button class="tl podrobne-tl" data-pr="podrobne" aria-label={podrobne ? 'Velet křídlům' : 'Velet svazům podrobně'} data-popis={podrobne ? 'Zpátky ke křídlům: tři rozhodnutí za kolo.' : 'Rozkaz každému svazu zvlášť.'}
        onClick={() => hra.akce.podrobne(!podrobne)}>{podrobne ? <TriKridla /> : <Posuvniky />}<span>{podrobne ? 'Křídla' : 'Podrobně'}</span></button>
      <button class="tl vratit" data-popis="Vrátí poslední změnu rozkazu (Z)." aria-label="Vrátit" onClick={() => hra.akce.zpet()}><Zpet /><span>Vrátit</span></button>
    </div>
  )
}

export function Prehravac({ hra }: { hra: Hra }) {
  const s = hra.stav
  const delka = s.zaznam?.delka ?? DELKA_KOLA
  // kolo bez výstřelu běží dvakrát rychleji (hra/vytvor.ts)
  const zrychleno = !!s.zaznam && !s.zaznam.udalosti.some(u => u.typ === 'palba')
  return (
    <div class="prehravac">
      <div class="cas" role="progressbar" aria-label="Čas kola" aria-valuemin={0} aria-valuemax={delka} aria-valuenow={Math.round(s.cas)}>
        <div class="drazka">
          <i style={{ width: `${Math.min(100, (s.cas / delka) * 100)}%` }} />
          {s.zaznam?.udalosti.filter(u => u.typ === 'zlom' || u.typ === 'vlajkova' || u.typ === 'stanice').map(u => <u style={{ left: `${(u.t / delka) * 100}%` }} />)}
        </div>
        <b>{Math.floor(s.cas)} s</b>
        {zrychleno && <span class="zrychleno" data-popis="V tomhle kole nikdo nestřílí, přehrává se dvakrát rychleji.">zrychleno</span>}
      </div>
      <div class="ovladace">
        {[1, 2, 4].map(r => <button class="tl" aria-pressed={s.rychlost === r} aria-label={`Rychlost ${r}×`} onClick={() => hra.akce.rychlost(r)}>{r}×</button>)}
        <button class="tl" aria-pressed={s.film} aria-keyshortcuts="F" data-popis="Filmová kamera sama sleduje boj (F)." onClick={() => hra.akce.film(!s.film)}><Film /><span>Film</span></button>
        <button class="tl" aria-keyshortcuts="Space" onClick={() => hra.akce.preskocit()}><Preskocit /><span>Přeskočit</span></button>
      </div>
    </div>
  )
}

/** Čerstvé události uprostřed nahoře, nejvýš tři. */
export function Hlasky({ hra }: { hra: Hra }) {
  const s = hra.stav, b = ocima(s.zaznam?.po ?? s.bitva!)
  const videno = useRef(new Map<number, { od: number; h: Hlaska | null }>())
  const [, tik] = useState(0)
  const ted = performance.now()
  for (const x of s.hlasky) if (!videno.current.has(x.klic)) videno.current.set(x.klic, { od: ted, h: hlaska(b, x.udalost) })
  useEffect(() => { const t = setInterval(() => tik(n => n + 1), 500); return () => clearInterval(t) }, [])
  const zive = [...videno.current.values()].filter(x => x.h && ted - x.od < 3200)
  // stejnou hlášku neopakovat; důležité mají přednost
  const uniq = [...new Map(zive.map(x => [x.h!.text + x.h!.od + x.h!.na, x])).values()]
  const vyber = uniq.sort((a, c) => c.h!.dulezitost - a.h!.dulezitost || c.od - a.od).slice(0, 3)
  return (
    <div class="hlasky" aria-live="polite">
      {vyber.map(({ h }) => (
        <div class={'hlaska ' + h!.druh} key={h!.text + h!.od + h!.na}>
          {h!.od ? <><b>{h!.od}</b><Sipka /><b>{h!.na}</b><span>{h!.text}</span></> : <b>{h!.text}</b>}
        </div>
      ))}
    </div>
  )
}

const stavSekce = (x: { trup: number; max: number }) => Math.max(0, Math.ceil((x.trup / x.max) * 100))

/** Cíle mise a stav pevnosti vpravo nahoře. */
export function Cile({ hra }: { hra: Hra }) {
  const s = hra.stav, b = s.bitva!
  const [otevreno, setOtevreno] = useState(() => matchMedia('(min-width: 900px) and (min-height: 501px)').matches)
  const cile = b.mise?.cile ?? []
  // při přehrávání jde stav sekcí s časem záznamu; vypisují se jen ty, na kterých teď záleží
  const z = s.faze === 'prehravani' ? s.zaznam : null, podil = z ? Math.min(1, s.cas / z.delka) : 0
  const vsechny = (b.stanice.rezim === 'pevnost' ? b.stanice.sekce : []).map(x => {
    if (!z) return x
    const pred = z.pred.stanice.sekce.find(y => y.id === x.id)?.trup ?? x.trup, po = z.po.stanice.sekce.find(y => y.id === x.id)?.trup ?? x.trup
    const padla = z.udalosti.some(u => u.typ === 'sekce' && u.sekce === x.id && u.t <= s.cas)
    return { ...x, trup: padla ? 0 : po <= 0 && pred > 0 ? Math.max(1, pred * (1 - podil)) : pred + (po - pred) * podil }
  })
  const bezProudu = vsechny.some(x => x.druh === 'reaktor') && !vsechny.some(x => x.druh === 'reaktor' && x.trup > 0)
  const vCili = new Set(cile.flatMap(c => (c.stav === 'bezi' && c.cil.druh === 'sekce' ? c.cil.sekce : [])))
  const pevnost = vsechny.filter(x => vCili.has(x.id) || x.trup < x.max || x.druh === 'stit' || x.druh === 'jadro')
  if (!cile.length && !pevnost.length) return null
  const hlavni = cile.filter(c => c.hlavni)
  const hotovo = hlavni.filter(c => c.stav === 'splnen').length
  return (
    <aside class={'cile' + (otevreno ? ' otevrene' : '')}>
      <button class="tl cile-hlava" data-prekazka data-pr="cile" aria-expanded={otevreno} onClick={() => setOtevreno(!otevreno)}>
        {cile.length ? <>Cíle <b>{hotovo}/{hlavni.length}</b></> : 'Pevnost'}<i aria-hidden="true" />
      </button>
      {otevreno && (
        <div class="cile-telo" data-prekazka>
          <ul>
            {cile.map(c => (
              <li class={c.stav + (c.hlavni ? '' : ' vedlejsi')}>
                <i aria-hidden="true" />
                <span>{osloveni(c.text, s.tazeni)}
                  {!c.hlavni && <small>navíc</small>}
                  <span class="jen-ctecka">{c.stav === 'splnen' ? ', splněno' : c.stav === 'nesplnen' ? ', nesplněno' : ''}</span>
                  {c.stav === 'bezi' && c.postup > 0 && <span class="postup"><u style={{ width: `${Math.min(100, c.postup * 100)}%` }} /></span>}
                </span>
              </li>
            ))}
          </ul>
          {pevnost.length > 0 && (
            <dl class="sekce">
              {pevnost.map(x => (
                <div class={x.trup > 0 ? '' : 'znicena'}>
                  <dt>{x.jmeno}</dt><dd>{x.trup <= 0 ? 'zničeno' : x.druh === 'stit' && bezProudu ? 'bez proudu' : `${stavSekce(x)} %`}</dd>
                </div>
              ))}
            </dl>
          )}
        </div>
      )}
    </aside>
  )
}

/** Hlasy velitelů vlevo nahoře. Nechytá kliky a sám zmizí. */
export function Vysilacka({ hra }: { hra: Hra }) {
  const s = hra.stav
  const videno = useRef(new Map<number, number>())
  const [, tik] = useState(0)
  const ted = performance.now()
  for (const x of s.vysilacka) if (!videno.current.has(x.klic)) videno.current.set(x.klic, ted + Math.max(4200, x.text.length * 65))
  const zive = s.vysilacka.filter(x => videno.current.get(x.klic)! > ted)
  useEffect(() => { if (!zive.length) return; const c = setTimeout(() => tik(n => n + 1), 500); return () => clearTimeout(c) })
  return (
    <div class="vysilacka" aria-live="polite">
      {zive.slice(-2).map(x => {
        const p = postava(x.kdo)
        return (
          <div class={'hlas ' + (x.strana === 'souper' ? 'jejich' : 'nasi')} data-prekazka key={x.klic}>
            <Portret p={p} cls="hlava" />
            <p><b>{p.jmeno}</b>{osloveni(x.text, s.tazeni)}</p>
          </div>
        )
      })}
    </div>
  )
}

/** Spodní lišta plánování a karta svazu, na který hráč ťukl. Karta se na počítači otevře sama, na telefonu na tlačítko, ať nezakryje rozkazy. */
export function Planovani({ hra }: { hra: Hra }) {
  const s = hra.stav, b = ocima(s.bitva!)
  const [otevrena, setOtevrena] = useState(() => matchMedia('(min-width: 1100px) and (min-height: 620px)').matches)
  const id = s.zkoumany ?? s.vybrany, sv = b.svazy.find(x => x.id === id)
  useEffect(() => {
    const f = (e: KeyboardEvent) => { if (e.code === 'KeyI' && !e.ctrlKey && !e.metaKey && !e.altKey && !e.repeat && !(e.target as Element).closest?.('input, textarea, select')) setOtevrena(o => !o) }
    addEventListener('keydown', f); return () => removeEventListener('keydown', f)
  }, [])
  const kridlo = s.podrobne ? null : s.veleni.kridla.find(k => k.id === s.veleni.vybrane), otevrene = !!kridlo && s.veleni.otevrene, kridla = !s.podrobne && !otevrene && s.veleni.kridla.length > 0
  const zavrit = () => { setOtevrena(false); if (hra.stav.zkoumany) hra.akce.zkoumat(null) }
  return (
    <>
      <footer data-spodek class={'lista planovani' + (s.vybrany ? ' s-vyberem' : '') + (kridla ? ' s-kridly' : '') + (otevrene ? ' s-otevrenym' : '') + (s.podrobne ? ' podrobne' : '')}>
        {sv && !otevrena && (
          <button class={'tl kdo-je ' + (sv.strana === 'hrac' ? 'nasi' : 'jejich')} data-prekazka onClick={() => setOtevrena(true)}>
            {znama(sv, 'hrac') ? <IkonaTridy t={sv.trida} /> : <b class="neznamy">?</b>}
            <span>{sv.jmeno}<small>{znama(sv, 'hrac') ? TRIDY[sv.trida].jmeno : 'Neurčený kontakt'}</small></span><em>Co umí?</em>
          </button>
        )}
        {kridla ? <Kridla hra={hra} /> : <>
          {otevrene && <HlavaKridla hra={hra} />}
          <Rozkazy hra={hra} />
          <Karty hra={hra} zive={null} jen={otevrene ? kridlo!.svazy : undefined} />
        </>}
        <Akce hra={hra} />
      </footer>
      {kridla && <VolbaSmeru hra={hra} />}
      {otevrena && id && <KartaSvazu hra={hra} svaz={id} zavrit={zavrit} />}
    </>
  )
}
