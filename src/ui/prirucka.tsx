/** Příručka „Lodě a zbraně“. Všechna čísla a texty čte z jádra, tady jsou jen popisky a schémata. */
import type { ComponentChildren } from 'preact'
import { useEffect, useRef, useState } from 'preact/hooks'
import { DOHLED, DOKOLA, FORMACE, HLADINY_DATA, JMENA_SMERU, LODI_VE_SVAZU, MINY, PALBA, RYCHLY_CIL, TRIDY, UCINNOST_ZBRANI, VELIKOSTI, VYZBROJ, ZBRANE } from '../jadro/data'
import { PORADI_SESTAV, SESTAVY, schema } from '../jadro/sestavy'
import type { Formace, Hladina as Patro, Smer, Trida, Zbran } from '../jadro/typy'
import { dostrelZbrane, silneProti, slabeProti, zbrane, type Proti } from '../jadro/vyzbroj'
import { mistaFormace } from '../scena/lode/formace'
import { IK_TRIDY } from '../scena/plan/ikony'
import { postava } from './data'
import { Hladina, IkonaFormace, IkonaTridy } from './ikony'
import { cislo, kamMiri, krat, ObrazLode, OtockaLode, Pravitko, slabeStrany, Vysec } from './karta'
import { sklonuj } from './pomoc'
import { Okno } from './zaklad'
import './karta.css'
import './prirucka.css'

type Oddil = 'lode' | 'zbrane' | 'hladiny' | 'formace' | 'sestavy'
const ODDILY: [Oddil, string][] = [['lode', 'Lodě'], ['zbrane', 'Zbraně'], ['hladiny', 'Hladiny'], ['formace', 'Formace'], ['sestavy', 'Sestavy']]
const TRIDY_RADA: Trida[] = ['bitevni', 'krizniky', 'torpedovci', 'fregaty', 'stihaci', 'transporty']
const klice = <K extends string>(o: Record<K, unknown>) => Object.keys(o) as K[]
const POLOZKY: Record<Oddil, string[]> = { lode: TRIDY_RADA, zbrane: klice(ZBRANE), hladiny: [], formace: klice(FORMACE), sestavy: PORADI_SESTAV }
const procent = (x: number) => `${Math.round(x * 100)} %`

const Ikona = ({ d, x = 0, y = 0, v = 24, cls, otoc = 0 }: { d: string; x?: number; y?: number; v?: number; cls?: string; otoc?: number }) =>
  <path class={cls} d={d} transform={`translate(${x} ${y}) rotate(${otoc}) scale(${v / 24}) translate(-12 -12)`} />
/** Výseč nebo kruh kolem bodu; příď míří nahoru. */
function vysec(cx: number, cy: number, r: number, uhel: number) {
  if (uhel >= 360) return `M${cx - r} ${cy}a${r} ${r} 0 1 1 ${2 * r} 0a${r} ${r} 0 1 1 ${-2 * r} 0Z`
  const a = (uhel / 2) * Math.PI / 180, b = (z: number) => `${(cx + r * Math.sin(z)).toFixed(1)} ${(cy - r * Math.cos(z)).toFixed(1)}`
  return `M${cx} ${cy}L${b(-a)}A${r} ${r} 0 ${uhel > 180 ? 1 : 0} 1 ${b(a)}Z`
}

/* ---- lodě ---- */
function Duel({ trida }: { trida: Trida }) {
  const sloupec = (l: Proti[], porazi: boolean) => (
    <div class={porazi ? 'porazi' : 'prohraje'}>
      <h3>{porazi ? 'Na tyhle stačí' : 'Na tyhle pozor'}</h3>
      {l.length ? l.map(p => (
        <figure key={p.trida} data-popis={porazi ? `Stejně velkému svazu rozdá ${krat(p.pomer)} víc, než od něj dostane.` : `Od stejně velkého svazu dostane ${krat(1 / Math.max(0.01, p.pomer))} víc, než mu rozdá.`}>
          <ObrazLode trida={p.trida} strana="souper" /><figcaption>{TRIDY[p.trida].jmeno}<b>{krat(porazi ? p.pomer : 1 / Math.max(0.01, p.pomer))}</b></figcaption>
        </figure>
      )) : <p class="tlum">{porazi ? 'Nikoho nepřeváží.' : 'Nikdo ji nepřeváží.'}</p>}
    </div>
  )
  return <div class="pk-duel">{sloupec(silneProti({ trida }), true)}{sloupec(slabeProti({ trida }), false)}</div>
}
function Lod({ t }: { t: Trida }) {
  const d = TRIDY[t], nej = (f: (x: Trida) => number) => Math.max(...TRIDY_RADA.map(f)), ozbrojena = VYZBROJ[t][0].zbrane.length > 0
  const miry: [string, (x: Trida) => number, string][] = [
    ['Let za kolo', x => TRIDY[x].let, 'Základní let bez formace a hladiny.'], ['Dohled', x => DOHLED[x], 'Na jakou dálku určí kontakt.'],
    ['Trup jedné lodi', x => TRIDY[x].trup, 'Kolik toho jedna loď vydrží.'], ['Otáčení za vteřinu', x => TRIDY[x].otaceni, 'O kolik stupňů se svaz otočí.'], ['Lodí ve svazu', x => LODI_VE_SVAZU[x], 'V bitvě základní velikosti.'],
  ]
  return (
    <>
      <div class="pk-hrdina">
        <OtockaLode model={d.model.hrac} />
        <div><h2>{d.jmeno}</h2><p>{d.popis}</p>
          <dl class="pk-miry">{miry.map(([j, f, p]) => <div data-popis={p}><dt>{j}</dt><dd><i style={{ width: `${(f(t) / nej(f)) * 100}%` }} /></dd><b>{f(t)}{j.startsWith('Otáčení') && '°'}</b></div>)}</dl>
        </div>
      </div>
      {ozbrojena ? <Duel trida={t} /> : <p class="pk-pravidlo">Bez doprovodu se neubrání nikomu.</p>}
      {ozbrojena && (
        <section><h3>Výzbroj, vybíráš jednu</h3>
          {VYZBROJ[t].map(v => (
            <div class="pk-vyzbroj">
              <p><b>{v.jmeno}</b>{v.popis}</p>
              <Pravitko radky={zbrane({ trida: t, vyzbroj: v.id, hladina: 0 }).map(z => ({ klic: z.zbran, jmeno: ZBRANE[z.zbran].jmeno, hodnota: z.dosah, druh: 'nasi', vedlejsi: !z.hlavni, uhel: z.zbran === 'miny' ? undefined : z.uhel, text: z.zbran === 'miny' ? 'pole' : undefined, navic: z.plno === null ? undefined : `${z.plno}×` }))} />
            </div>
          ))}
        </section>
      )}
      <section><h3>Podoby</h3>
        <div class="pk-podoby">
          <figure><ObrazLode trida={t} strana="hrac" /><figcaption>Naše</figcaption></figure>
          <figure><ObrazLode trida={t} strana="souper" /><figcaption>Jejich</figcaption></figure>
          {t === 'bitevni' && ([['vlajka-hrac', 'haas'], ['vlajka-souper', 'krahe']] as const).map(([m, kdo]) => <figure><ObrazLode model={m} /><figcaption>Velí {postava(kdo).jmeno}</figcaption></figure>)}
        </div>
      </section>
    </>
  )
}

/* ---- zbraně ---- */
function DosahZbrane({ z }: { z: Zbran }) {
  if (z === 'miny') return (
    <svg class="pk-schema" viewBox="0 0 200 200" role="img" aria-label={`Minové pole o poloměru ${MINY.polomer}`}>
      <circle class="pole" cx="100" cy="100" r="78" />
      {Array.from({ length: 34 }, (_, i) => { const r = 74 * Math.sqrt((i + 0.5) / 34), a = i * 2.39996; return <circle class="mina" cx={100 + r * Math.cos(a)} cy={100 + r * Math.sin(a)} r="2.6" /> })}
      <path class="mira" d="M100 100H178" /><text x="139" y="95">{MINY.polomer}</text>
    </svg>
  )
  const p = PALBA[z], klesa = p.nejmin < 1, r = 86, y = p.uhel < 180 ? 150 : 104
  return (
    <svg class="pk-schema" viewBox="0 0 200 200" role="img" aria-label={kamMiri(p.uhel)}>
      <path class="dal" d={vysec(100, y, p.uhel < 180 ? 126 : r, p.uhel)} />
      {klesa && <path class="blizko" d={vysec(100, y, (p.uhel < 180 ? 126 : r) * p.blizko, p.uhel)} />}
      <Ikona d={IK_TRIDY[(TRIDY_RADA.slice(0, 5)).find(t => TRIDY[t].zbran === z) ?? 'krizniky']} x={100} y={y} v={26} cls="lodka" />
      <text x="100" y={y - (p.uhel < 180 ? 126 : r) * (klesa ? (1 + p.blizko) / 2 : 0.6) + 4}>{klesa ? `na kraji ${procent(p.nejmin)}` : 'všude naplno'}</text>
      {klesa && <text x="100" y={y - (p.uhel < 180 ? 126 : r) * p.blizko + (p.uhel < 180 ? 14 : 12)}>naplno</text>}
    </svg>
  )
}
function pravidlo(z: Zbran): string {
  if (z === 'miny') return `Pole ožije příští kolo a kdo v něm začal, má ${sklonuj(MINY.naOdlet, 'vteřinu', 'vteřiny', 'vteřin')} na odlet. Pak každé ${sklonuj(MINY.kazdych, 'vteřinu', 'vteřiny', 'vteřin')} zraní, kdo v něm je, i vlastní.`
  if (z === 'tezke') return `${kamMiri(PALBA.tezke.uhel)} Po svazu, který v kole uletí víc než ${RYCHLY_CIL.let}, projde jen ${procent(RYCHLY_CIL.projde)} ran.`
  if (z === 'torpedo') return 'Jedna salva za kolo. Než doletí, dá se sestřelit. U držené stanice se zásoba doplňuje.'
  if (z === 'paprsek') return `${kamMiri(PALBA.paprsek.uhel)} Paprskové baterie dají do boku a dozadu aspoň ${procent(DOKOLA)} čelní palby.`
  return kamMiri(PALBA[z].uhel)
}
function DetailZbrane({ z }: { z: Zbran }) {
  const u = UCINNOST_ZBRANI[z], max = Math.max(...Object.values(u)), kdo = TRIDY_RADA.flatMap(t => VYZBROJ[t].flatMap(v => v.zbrane.filter(x => x.zbran === z).map(x => ({ t, v, x, d: dostrelZbrane(t, z, x.dosah, 0) })))).sort((a, b) => b.d - a.d)
  return (
    <>
      <div class="pk-hrdina">
        <DosahZbrane z={z} />
        <div><h2>{ZBRANE[z].jmeno}</h2><p>{ZBRANE[z].popis}</p>
          <p class="pk-plus"><b>Nejlepší na</b>{ZBRANE[z].silna}</p><p class="pk-minus"><b>Slabina</b>{ZBRANE[z].slaba}</p>
          <p class="pk-pravidlo">{pravidlo(z)}</p>
        </div>
      </div>
      <section><h3>Jak velkou ránu komu dá</h3>
        <div class="pk-ucinek">
          {TRIDY_RADA.slice().sort((a, b) => u[b] - u[a]).map(t => (
            <figure class={u[t] >= 1.15 ? 'silna' : u[t] <= 0.7 ? 'slaba' : ''}>
              <ObrazLode trida={t} strana="souper" /><span class="pk-sloupec"><i style={{ width: `${(u[t] / max) * 100}%` }} /></span><figcaption>{TRIDY[t].jmeno}<b>{krat(u[t])}</b></figcaption>
            </figure>
          ))}
        </div>
      </section>
      <section><h3>Kdo ji nese</h3>
        <Pravitko radky={kdo.map(({ t, v, x, d }) => ({ klic: t + v.id, trida: t, jmeno: v.jmeno, hodnota: z === 'miny' ? 0 : d, druh: 'nasi' as const, vedlejsi: v.zbrane[0] !== x, text: z === 'miny' ? `${x.zasoba}×` : undefined, popis: `${TRIDY[t].jmeno}, výzbroj ${v.jmeno}. ${v.popis}` }))} />
      </section>
    </>
  )
}

/* ---- hladiny ---- */
function StropDno() {
  const p = mistaFormace('stena', 26, 1), d = FORMACE.stena.dostava
  return (
    <svg class="pk-strop" viewBox="0 0 560 190" role="img" aria-label="Stěna zepředu odolá, shora a zdola ne">
      {[34, 95, 156].map((y, i) => <><line x1="0" x2="560" y1={y} y2={y} /><text class="patro" x="4" y={y - 5}>{HLADINY_DATA[(1 - i) as Patro].jmeno}</text></>)}
      <g transform="translate(400 95)">{Array.from({ length: 26 }, (_, i) => <circle class="cizi" cx={-p[i * 3 + 2] * -4} cy={-p[i * 3 + 1] * 8.4} r="2.6" />)}</g>
      <text class="cizi" x="400" y="186">{FORMACE.stena.jmeno}</text>
      {([['shora', 34, 58], ['celo', 95, 95], ['zdola', 156, 132]] as [Smer, number, number][]).map(([s, y, y2]) => {
        const x2 = s === 'celo' ? 382 : 392, w = 1.5 + d[s] * 3.2, k = Math.atan2(y2 - y, x2 - 150)
        return <><path class="strela" d={`M158 ${y}L${x2 - 8 * Math.cos(k)} ${y2 - 8 * Math.sin(k)}`} style={{ strokeWidth: w }} /><path class="hrot" d="M0 0L-13 -9V9Z" transform={`translate(${x2} ${y2}) rotate(${k * 180 / Math.PI})`} />
          <Ikona d={IK_TRIDY.krizniky} x={136} y={y} v={26} otoc={90} cls="lodka" /><text class="kolik" x="222" y={s === 'celo' ? 88 : s === 'shora' ? 28 : 178}>{JMENA_SMERU[s]} {krat(d[s])}</text></>
      })}
    </svg>
  )
}
function Hladiny() {
  const zaklad = TRIDY.krizniky.dosah
  const r = (n: string, v: number, z: number, lepsi: boolean) => <li class={Math.abs(v - z) < 1 ? '' : lepsi ? 'lep' : 'hor'}><span>{n}</span><i><u style={{ width: `${(v / 700) * 100}%` }} /></i><b>{cislo(v)}</b></li>
  return (
    <>
      <h2>Tři hladiny</h2>
      <p>Bojuje se ve třech patrech nad planetou. Každé dává něco jiného, tady na křižnících.</p>
      <div class="pk-patra">
        {([1, 0, -1] as Patro[]).map(h => {
          const d = HLADINY_DATA[h]
          return (
            <section class={'patro-' + h}>
              <ObrazLode trida="krizniky" strana="hrac" />
              <div><h3><Hladina h={h} />{d.jmeno}<small>{d.kCemu}</small></h3><p>{d.popis} <span class="tlum">{d.slabina}</span></p></div>
              <ul>
                {r('Dostřel', dostrelZbrane('krizniky', 'paprsek', 1, h), zaklad, d.dostrel > 1)}
                {r('Dohled', DOHLED.krizniky * d.rozhled, DOHLED.krizniky, d.rozhled > 1)}
                {r('Let', TRIDY.krizniky.let * d.let, TRIDY.krizniky.let, d.let > 1)}
                {r('Dostřel na tebe', zaklad * d.naMe, zaklad, d.naMe < 1)}
              </ul>
            </section>
          )
        })}
      </div>
      <section><h3>Z jiné hladiny se trefuje strop nebo dno</h3><StropDno /></section>
    </>
  )
}

/* ---- formace ---- */
function SchemaFormace({ f }: { f: Formace }) {
  const d = FORMACE[f], n = 30, p = mistaFormace(f, n, 1)
  let m = 1; for (let i = 0; i < n * 3; i++) if (i % 3) m = Math.max(m, Math.abs(p[i]))
  const k = 34 / m, cx = 180, cy = 118
  // čelo vpravo; modře palba ven, červeně rány dovnitř
  const strany: [Smer, number, number][] = [['celo', 1, 0], ['zad', -1, 0], ['shora', 0, -1], ['zdola', 0, 1]]
  return (
    <svg class="pk-schema pk-formace" viewBox="0 0 360 236" role="img" aria-label={`${d.jmeno} z boku`}>
      {strany.map(([s, x, y]) => {
        const od = 46, pal = 6 + d.palba[s] * 34, w = 3 + d.dostava[s] * 8, a = Math.atan2(y, x) * 180 / Math.PI
        const sl = d.dostava[s] >= 1.2
        return (
          <>
            <g transform={`translate(${cx} ${cy}) rotate(${a})`}>
              <rect class="palba" x={od} y={w - 1} width={Math.min(pal, y ? 58 : 80)} height="7" />
              <path class={'rana' + (sl ? ' bolava' : '')} d={`M${od} ${-6}l14 ${-w}v${w * 0.45}h${y ? 40 : 46}v${w * 1.1}h${y ? -40 : -46}v${w * 0.45}Z`} />
            </g>
            <text class={'kolik' + (sl ? ' bolava' : '')} x={cx + (x ? x * 142 : 24)} y={cy + (y ? y * 96 + 4 : 4)} text-anchor={y ? 'start' : 'middle'}>{krat(d.dostava[s])}</text>
          </>
        )
      })}
      {Array.from({ length: n }, (_, i) => <circle class="lodka" cx={cx - p[i * 3 + 2] * k} cy={cy - p[i * 3 + 1] * k} r="3" />)}
    </svg>
  )
}
function DetailFormace({ f }: { f: Formace }) {
  const d = FORMACE[f], sl = slabeStrany(f), nej = (Object.keys(d.palba) as Smer[]).reduce((a, s) => (d.palba[s] > d.palba[a] ? s : a), 'celo' as Smer), dokola = new Set(Object.values(d.palba)).size === 1
  const zmena = (j: string, v: number, vic: boolean) => <div class={v === 1 ? '' : (v > 1) === vic ? 'lep' : 'hor'}><dt>{j}</dt><b>{krat(v)}</b></div>
  return (
    <>
      <div class="pk-hrdina formace">
        <figure><SchemaFormace f={f} /><figcaption><i class="palba" />kolik palby jde ven <i class="rana" />jak bolí zásah (příď vpravo)</figcaption></figure>
        <div><h2>{d.jmeno}</h2><p>{d.popis}</p>
          <p class="pk-plus"><b>Pálí nejvíc</b>{dokola ? 'na všechny strany stejně' : JMENA_SMERU[nej].replace('zepředu', 'dopředu')}, {krat(d.palba[nej])}.</p>
          <p class="pk-minus"><b>Porazí ji zásah</b>{sl ? `${sl.text}, ${krat(sl.kolik)}.` : 'Žádná strana není slabá. Porazí ji přesila.'}</p>
          <dl class="pk-cisla">{zmena('Let', d.rychlost, true)}{zmena('Sestřelování torpéd', d.odboj, true)}{zmena('Pokles morálky', d.drzi, false)}{zmena('Zásah z boku', d.dostava.bok, false)}</dl>
          {d.prulom > 0 && <p class="pk-pravidlo">Zblízka navíc láme nepříteli morálku.</p>}
        </div>
      </div>
      <section><h3>Vedle ostatních</h3>
        <table class="pk-tab"><thead><tr><th />{(['celo', 'bok', 'zad', 'shora', 'zdola'] as Smer[]).map(s => <th scope="col">{JMENA_SMERU[s]}</th>)}</tr></thead>
          <tbody>{klice(FORMACE).map(x => <tr class={x === f ? 'tady' : ''}><th scope="row"><IkonaFormace f={x} />{FORMACE[x].jmeno}</th>{(['celo', 'bok', 'zad', 'shora', 'zdola'] as Smer[]).map(s => <td class={FORMACE[x].dostava[s] >= 1.2 ? 'hor' : FORMACE[x].dostava[s] < 0.8 ? 'lep' : ''}>{krat(FORMACE[x].dostava[s])}</td>)}</tr>)}</tbody></table>
        <p class="tlum">Kolikrát větší ránu dostane z které strany.</p>
      </section>
    </>
  )
}

/* ---- sestavy ---- */
function DetailSestavy({ id }: { id: string }) {
  const d = SESTAVY[id], b = schema(d, VELIKOSTI.velkobitva.sestava)
  const vr = Math.min(...b.map(x => 30 + x.shora[1] * 250 - x.polomer * 240)) - 40, sp = Math.max(...b.map(x => 30 + x.shora[1] * 250 + x.polomer * 240)) + 14, vyska = Math.max(170, sp - vr), y0 = (vr + sp - vyska) / 2
  const tr = b.map(x => x.trida).filter((t, i, l) => l.indexOf(t) === i)
  return (
    <>
      <h2>{d.jmeno}</h2><p>{d.kCemu}</p>
      <div class="pk-sestava">
        <figure><svg viewBox={`0 ${y0} 300 ${vyska}`} role="img" aria-label="Pohled shora">
          <path class="kurz" d="M150 26V8M143 15l7-8 7 8" transform={`translate(0 ${y0})`} />
          {b.slice().sort((x, y) => x.hladina - y.hladina).map(x => <g class={`s-hl${x.hladina}${x.vlajkova ? ' vlajka' : ''}`} transform={`translate(${20 + x.shora[0] * 260} ${30 + x.shora[1] * 250})`}><circle r={Math.max(15, x.polomer * 240)} /><Ikona d={IK_TRIDY[x.trida]} v={x.vlajkova ? 24 : 19} otoc={x.natoceni} /></g>)}
        </svg><figcaption>Shora, nepřítel je nahoře</figcaption></figure>
        <figure><svg viewBox="0 0 200 228" role="img" aria-label="Pohled z boku">
          {([1, 0, -1] as Patro[]).map(h => <><line x1="0" x2="200" y1={116 - h * 72} y2={116 - h * 72} /><text class="patro" x="2" y={116 - h * 72 - 18}>{HLADINY_DATA[h].jmeno}</text></>)}
          {b.map(x => <g class={`s-hl${x.hladina}${x.vlajkova ? ' vlajka' : ''}`} transform={`translate(${28 + x.bok[0] * 144} ${116 - x.hladina * 72})`}><circle r="13" /><Ikona d={IK_TRIDY[x.trida]} v={16} otoc={-90} /></g>)}
        </svg><figcaption>Z boku, nepřítel je vlevo</figcaption></figure>
      </div>
      <ul class="pk-legenda">{tr.map(t => <li><IkonaTridy t={t} />{TRIDY[t].jmeno}</li>)}<li><i class="vlajka" />vlajková loď</li></ul>
      <p class="pk-plus"><b>Dokud drží pohromadě</b>{d.vyhoda}</p>
      <p class="pk-minus"><b>Co ji porazí</b>{d.slabina}</p>
    </>
  )
}

function jmenoPolozky(o: Oddil, k: string): { jm: string; ik: ComponentChildren } {
  if (o === 'lode') return { jm: TRIDY[k as Trida].jmeno, ik: <IkonaTridy t={k as Trida} /> }
  if (o === 'zbrane') return { jm: ZBRANE[k as Zbran].jmeno, ik: k === 'miny' ? <Vysec uhel={360} /> : <Vysec uhel={PALBA[k as Exclude<Zbran, 'miny'>].uhel} /> }
  if (o === 'formace') return { jm: FORMACE[k as Formace].jmeno, ik: <IkonaFormace f={k as Formace} /> }
  return { jm: SESTAVY[k].jmeno, ik: null }
}
function kam(na?: string): { o: Oddil; k: string } {
  const o = ODDILY.find(([x]) => x === na || POLOZKY[x].includes(na ?? ''))?.[0] ?? 'lode'
  return { o, k: na && POLOZKY[o].includes(na) ? na : POLOZKY[o][0] ?? '' }
}

/** na = oddíl ('lode', 'zbrane', 'hladiny', 'formace', 'sestavy') nebo rovnou id třídy, zbraně, formace či sestavy. */
export function Prirucka({ zavrit, na }: { zavrit: () => void; na?: string }) {
  const [{ o, k }, setMisto] = useState(() => kam(na))
  const detail = useRef<HTMLDivElement>(null), seznam = useRef<HTMLElement>(null)
  useEffect(() => { detail.current?.scrollTo(0, 0); seznam.current?.querySelector('[aria-current="true"]')?.scrollIntoView({ block: 'nearest', inline: 'center' }) }, [o, k])
  const sipky = (e: KeyboardEvent) => {
    const d = e.key === 'ArrowRight' || e.key === 'ArrowDown' ? 1 : e.key === 'ArrowLeft' || e.key === 'ArrowUp' ? -1 : 0
    if (!d || !POLOZKY[o].length || !(e.target as Element).closest('.pk-seznam')) return
    e.preventDefault()
    const l = POLOZKY[o], n = l[(l.indexOf(k) + d + l.length) % l.length]
    setMisto({ o, k: n }); seznam.current?.querySelector<HTMLElement>(`[data-k="${n}"]`)?.focus()
  }
  return (
    <div class="pk-obal" onKeyDown={sipky}>
      <Okno nazev="Lodě a zbraně" zavrit={zavrit}>
        <div class="pk">
          <div class="pk-oddily" role="group" aria-label="Oddíly">{ODDILY.map(([x, j]) => <button aria-pressed={x === o} onClick={() => setMisto({ o: x, k: POLOZKY[x][0] ?? '' })}>{j}</button>)}</div>
          {POLOZKY[o].length > 0 && (
            <nav class="pk-seznam" aria-label={ODDILY.find(x => x[0] === o)![1]} ref={seznam}>
              {POLOZKY[o].map(x => { const { jm, ik } = jmenoPolozky(o, x); return <button data-k={x} aria-current={x === k ? 'true' : undefined} onClick={() => setMisto({ o, k: x })}>{ik}<span>{jm}</span></button> })}
            </nav>
          )}
          <div class={'pk-detail' + (POLOZKY[o].length ? '' : ' siroky')} ref={detail} key={o + k} tabIndex={0} role="region" aria-label="Podrobnosti">
            {o === 'lode' ? <Lod t={k as Trida} /> : o === 'zbrane' ? <DetailZbrane z={k as Zbran} /> : o === 'hladiny' ? <Hladiny /> : o === 'formace' ? <DetailFormace f={k as Formace} /> : <DetailSestavy id={k} />}
          </div>
        </div>
      </Okno>
    </div>
  )
}
