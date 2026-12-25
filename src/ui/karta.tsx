/** Karta svazu: co je to za loď, kam dostřelí, na koho stačí a co jí dává hladina. Texty a čísla bere z jádra. */
import { useEffect, useLayoutEffect, useRef, useState } from 'preact/hooks'
import type { Hra } from '../hra/hra'
import { CENA_HLADINY, FORMACE, HLADINY_DATA, HODNOSTI, JMENA_SMERU, KOUSKY, TRIDY, VYSKA_HLADINY, ZBRANE } from '../jadro/data'
import { dosahLetu, urciSmer } from '../jadro/geometrie'
import type { Hladina as Patro, Smer, StavBitvy, Strana, Svaz, Trida, Vec3 } from '../jadro/typy'
import { JMENA_VELIKOSTI, kontakt, znama, type Kontakt, type VidenyStav } from '../jadro/videni'
import { dohled, dostrelNa, silneProti, slabeProti, vyzbrojSvazu, zbrane, type ZbranPlna } from '../jadro/vyzbroj'
import { postava } from './data'
import { Hladina, IkonaFormace, IkonaTridy, Velitelska } from './ikony'
import { Portret, Prymky } from './lide'
import { lodi, zeZaznamu, zivych } from './pomoc'
import { Prirucka } from './lina'
import './karta.css'

const KDE = `${import.meta.env.BASE_URL}img/lode/`
const TRIDY_VSE = Object.keys(TRIDY) as Trida[]
const PATRA: Patro[] = [1, 0, -1]
/** Konec pravítka: stejný na všech kartách, ať jdou porovnat mezi sebou. */
export const PRAVITKO = 700
export const cislo = (x: number) => (Math.round(x / 5) * 5).toLocaleString('cs-CZ')
export const krat = (x: number) => `×${x.toLocaleString('cs-CZ', { maximumFractionDigits: x < 1 ? 2 : 1 })}`

/** Velitelé s vlastní lodí mají na bitevní lodi její podobu. */
export const modelSvazu = (sv: Pick<Svaz, 'trida' | 'strana' | 'velitel'>) =>
  sv.trida === 'bitevni' && sv.velitel === 'haas' ? 'vlajka-hrac' : sv.trida === 'bitevni' && sv.velitel === 'krahe' ? 'vlajka-souper' : TRIDY[sv.trida].model[sv.strana]

/** Statický portrét lodi na průhledném pozadí. */
export function ObrazLode({ trida, strana = 'hrac', model, cls, popis = '' }: { trida?: Trida; strana?: Strana; model?: string; cls?: string; popis?: string }) {
  const m = model ?? TRIDY[trida ?? 'krizniky'].model[strana]
  return <img class={'obraz-lode ' + (cls ?? '')} src={`${KDE}${m}-m.webp`} srcset={`${KDE}${m}-m.webp 320w, ${KDE}${m}.webp 800w`} sizes="280px" width="320" height="200" alt={popis} draggable={false} loading="lazy" decoding="async" />
}

const SNIMKU = 24
/** Portrét, který se po načtení jednou otočí dokola. Tažením se dá otáčet rukou. */
export function OtockaLode({ model, cls }: { model: string; cls?: string }) {
  const [snimek, setSnimek] = useState<number | null>(null)
  const nacteno = useRef(false), tah = useRef<{ x: number; od: number } | null>(null)
  useEffect(() => {
    setSnimek(null); nacteno.current = false; tah.current = null
    let c = 0, zije = true
    const o = new Image()
    o.onload = () => {
      if (!zije) return
      nacteno.current = true
      if (matchMedia('(prefers-reduced-motion: reduce)').matches) return
      let i = 0
      c = window.setInterval(() => { if (tah.current) { clearInterval(c); return } if (++i >= SNIMKU) { clearInterval(c); setSnimek(null) } else setSnimek(i) }, 80)
    }
    o.src = `${KDE}${model}-otocka.webp`
    return () => { zije = false; clearInterval(c) }
  }, [model])
  const i = snimek === null ? 0 : ((snimek % SNIMKU) + SNIMKU) % SNIMKU
  return (
    <div class={'otocka ' + (cls ?? '')} aria-hidden="true"
      onPointerDown={e => { if (!nacteno.current) return; tah.current = { x: e.clientX, od: snimek ?? 0 }; (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId) }}
      onPointerMove={e => { if (tah.current) setSnimek(tah.current.od + Math.round((e.clientX - tah.current.x) / 9)) }}
      onPointerUp={() => { tah.current = null }} onPointerCancel={() => { tah.current = null }}>
      <ObrazLode model={model} cls={i ? 'schovany' : ''} />
      {i > 0 && <span style={{ backgroundImage: `url(${KDE}${model}-otocka.webp)`, backgroundPosition: `${(i % 6) * 20}% ${Math.floor(i / 6) * (100 / 3)}%` }} />}
    </div>
  )
}

/** Malá výseč: kam zbraň míří. Příď je nahoře. */
export function Vysec({ uhel }: { uhel: number }) {
  const a = (Math.min(uhel, 359.9) / 2) * Math.PI / 180, b = (z: number) => `${(8 + 7 * Math.sin(z)).toFixed(2)} ${(8 - 7 * Math.cos(z)).toFixed(2)}`
  return (
    <svg class="vysec" viewBox="0 0 16 16" aria-hidden="true">
      <circle cx="8" cy="8" r="7" />{uhel >= 360 ? <circle class="plna" cx="8" cy="8" r="7" /> : <path class="plna" d={`M8 8L${b(-a)}A7 7 0 ${uhel > 180 ? 1 : 0} 1 ${b(a)}Z`} />}
    </svg>
  )
}
export const kamMiri = (uhel: number) => (uhel >= 360 ? 'Pálí na všechny strany.' : uhel >= 200 ? 'Pálí všude kromě zádi.' : 'Pálí jen dopředu.')

/** Pruhy na společném pravítku 0 až 700. */
export function Pravitko({ radky, znacka }: {
  radky: { klic: string; jmeno: string; trida?: Trida; hodnota: number; druh: 'nasi' | 'jejich' | 'let'; vedlejsi?: boolean; uhel?: number; popis?: string; navic?: string; prazdna?: boolean; text?: string }[]
  znacka?: number | null
}) {
  const x = (v: number) => Math.min(100, (v / PRAVITKO) * 100)
  return (
    <div class="pravitko">
      <div class="osa" aria-hidden="true">{[0, 200, 400, 600].map(v => <i style={{ left: `${x(v)}%` }}>{v}</i>)}</div>
      {radky.map(r => (
        <div class={`pr-radek ${r.druh}${r.vedlejsi ? ' vedlejsi' : ''}${r.prazdna ? ' prazdna' : ''}`} key={r.klic} data-popis={r.popis}>
          <span class="pr-jm">{r.trida && <IkonaTridy t={r.trida} />}{r.uhel ? <Vysec uhel={r.uhel} /> : null}<em>{r.jmeno}</em>{r.navic && <small>{r.navic}</small>}</span>
          <span class="pr-dr">{r.hodnota > 0 && <u style={{ width: `${x(r.hodnota)}%` }} />}</span>
          <b>{r.text ?? cislo(r.hodnota)}</b>
        </div>
      ))}
      {znacka != null && znacka <= PRAVITKO && <div class="pr-znacka" style={{ '--kde': znacka / PRAVITKO }}><i /></div>}
    </div>
  )
}

/** Svaz tak, jak právě vypadá; při přehrávání podle času záznamu. */
function ted(hra: Hra, b: StavBitvy, id: string): Svaz | undefined {
  const s = hra.stav, sv = b.svazy.find(x => x.id === id)
  if (!sv || s.faze !== 'prehravani' || !s.zaznam) return sv
  const z = zeZaznamu(s.zaznam, s.cas)[id], n = s.zaznam.snimky, sn = n[Math.min(n.length - 1, Math.round((s.cas / s.zaznam.delka) * (n.length - 1)))]?.svazy[id]
  if (!z || !sn) return sv
  let ziji = z.zivych
  return { ...sv, moralka: z.moralka, stav: z.stav, poloha: sn.poloha, celo: sn.celo, hladina: (Math.max(-1, Math.min(1, Math.round(sn.poloha[1] / VYSKA_HLADINY))) || 0) as Patro, lode: sv.lode.map(t => (t > 0 && ziji-- > 0 ? t : 0)) }
}
const daleko = (a: Vec3, b: Vec3) => Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2])
const vBitve = (x: Svaz, b: StavBitvy) => x.stav !== 'pryc' && !x.odletel && x.prilet <= b.kolo && zivych(x) > 0
function kontaktSvazu(b: StavBitvy, sv: Svaz): Kontakt { return (b as Partial<VidenyStav>).kontakty?.[sv.id] ?? kontakt(sv) }
/** Neurčenému svazu se jméno neprozradí. */
function jmenoPro(b: StavBitvy, sv: Svaz) {
  return znama(sv, 'hrac') ? sv.jmeno : `Kontakt ${b.svazy.filter(x => x.strana === 'souper').findIndex(x => x.id === sv.id) + 1}`
}

/** Proti komu kartu poměřit: rozkaz nebo vybraný svaz, jinak nejbližší. */
function protejsek(hra: Hra, b: StavBitvy, sv: Svaz): Svaz | null {
  const s = hra.stav, chci = sv.strana === 'hrac' ? s.rozkazy[sv.id]?.cil : s.vybrany
  const mozni = b.svazy.filter(x => x.strana !== sv.strana).map(x => ted(hra, b, x.id)!).filter(x => vBitve(x, b))
  return mozni.find(x => x.id === chci) ?? mozni.sort((x, y) => daleko(x.poloha, sv.poloha) - daleko(y.poloha, sv.poloha))[0] ?? null
}

/** Kterou stranu protějšku svaz zblízka trefí z dané hladiny. */
function trefi(sv: Svaz, cil: Svaz, h: Patro): Smer {
  const dx = sv.poloha[0] - cil.poloha[0], dz = sv.poloha[2] - cil.poloha[2], d = Math.hypot(dx, dz) || 1, k = Math.min(d, 200) / d
  return urciSmer(cil, [cil.poloha[0] + dx * k, h * VYSKA_HLADINY, cil.poloha[2] + dz * k])
}
const KDE_LETI: Record<Patro, string> = { 1: 'nahoře', 0: 've středu', [-1]: 'dole' }
/** Větou: ve které hladině zblízka zasáhne protějšek do slabé strany. */
function VyhodaVysky({ sv, cil, jm }: { sv: Svaz; cil: Svaz; jm: string }) {
  const nas = sv.strana === 'hrac', rana = (h: Patro) => FORMACE[cil.formace].dostava[trefi(sv, cil, h)], tady = rana(sv.hladina), nej = Math.max(...PATRA.map(rana)), min = Math.min(...PATRA.map(rana))
  const kde = PATRA.filter(h => rana(h) > nej * 0.95), komu = <b class={nas ? 'jejich' : 'nasi'}>{jm}</b>, smer = kde.map(h => trefi(sv, cil, h)).filter((x, i, l) => l.indexOf(x) === i).map(x => JMENA_SMERU[x]).join(' nebo ')
  if (nej < min * 1.15) return <p class="ks-vyska">Svaz {komu} zblízka dostane stejnou ránu ze všech hladin.</p>
  if (tady > nej * 0.95) return <p class="ks-vyska">Odsud zblízka {nas ? 'zasáhneš' : 'zasáhne'} svaz {komu} {JMENA_SMERU[trefi(sv, cil, sv.hladina)]}, kam ho to bolí nejvíc.</p>
  const misto = kde.map(h => KDE_LETI[h]).join(' nebo ')
  return <p class="ks-vyska">{misto[0].toUpperCase() + misto.slice(1)} zblízka {nas ? 'zasáhneš' : 'zasáhne'} svaz {komu} {smer}: {nas ? 'dáš' : 'dá'} mu {krat(nej / tady).slice(1)}× větší ránu než odsud.</p>
}
/** Strany, kde formaci nejvíc bolí. */
export function slabeStrany(f: Svaz['formace']): { text: string; kolik: number } | null {
  const d = FORMACE[f].dostava, max = Math.max(...Object.values(d))
  if (max < 1.2) return null
  const s = (Object.keys(d) as Smer[]).filter(x => d[x] >= max * 0.95).map(x => JMENA_SMERU[x])
  return { text: s.length > 1 ? `${s.slice(0, -1).join(', ')} a ${s.at(-1)}` : s[0], kolik: max }
}

function Tridy({ nadpis, cls, tridy, zvyraznit, nic }: { nadpis: string; cls: string; tridy: Trida[]; zvyraznit?: Trida; nic: string }) {
  return (
    <div class={'ks-proti ' + cls}>
      <h3>{nadpis}</h3>
      {tridy.length ? <ul>{tridy.map(t => <li class={t === zvyraznit ? 'ted' : ''}><IkonaTridy t={t} />{TRIDY[t].jmeno}</li>)}</ul> : <p>{nic}</p>}
    </div>
  )
}

/** Tři patra nad sebou: co by svaz v každém získal a ztratil. */
function Patra({ sv, cil, cilZnamy, cilova }: { sv: Svaz; cil: Svaz | null; cilZnamy: boolean; cilova: Patro }) {
  const nas = sv.strana === 'hrac'
  const hodnoty = (h: Patro) => {
    const hlavni = zbrane(sv, h).filter(z => z.dosah > 0)[0], jeho = cil && cilZnamy ? zbrane(cil).filter(z => z.dosah > 0)[0] : undefined
    return {
      dostrel: hlavni ? dostrelNa(hlavni, cil?.hladina ?? 0) : 0, namne: jeho ? dostrelNa(jeho, h) : 0, dohled: dohled(sv, h), let: dosahLetu(sv, sv.formace, null, h),
    }
  }
  const tady = hodnoty(sv.hladina), ma = { dostrel: tady.dostrel > 0, namne: tady.namne > 0 }
  // lepší pro tuhle loď je dobře u naší a špatně u cizí
  const barva = (a: number, b: number, vic = true) => (Math.abs(a - b) < 0.02 * Math.max(1, Math.abs(b)) ? '' : (a > b) === (vic === nas) ? 'lep' : 'hor')
  return (
    <table class="patra">
      <caption class="jen-ctecka">Co dává která hladina</caption>
      <thead>
        <tr>
          <th scope="col">Hladina</th>
          {ma.dostrel && <th scope="col" data-popis="Dostřel hlavní zbraně z této hladiny.">Dostřel</th>}
          {ma.namne && <th scope="col" data-popis={nas ? 'Kam až dostřelí protivník na svaz v této hladině.' : 'Kam až na něj dostřelí náš svaz.'}>{nas ? 'Na tebe' : 'Na něj'}</th>}
          <th scope="col" data-popis="Na jakou dálku svaz určí kontakt.">Dohled</th>
          <th scope="col" data-popis={`Kam v tomto kole doletí. Změna o jednu hladinu stojí ${Math.round(CENA_HLADINY * 100)} % letu.`}>Doletí</th>
        </tr>
      </thead>
      <tbody>
        {PATRA.map(h => {
          const v = hodnoty(h), tu = h === sv.hladina
          return (
            <tr class={(tu ? 'tady' : '') + (cilova === h && !tu ? ' leti' : '')} data-popis={`${HLADINY_DATA[h].jmeno}. ${HLADINY_DATA[h].popis} ${HLADINY_DATA[h].slabina}`}>
              <th scope="row"><Hladina h={h} /><span>{HLADINY_DATA[h].jmeno}</span>{tu && <span class="jen-ctecka"> (je tady)</span>}</th>
              {ma.dostrel && <td class={barva(v.dostrel, tady.dostrel)}>{cislo(v.dostrel)}</td>}
              {ma.namne && <td class={barva(v.namne, tady.namne, false)}>{cislo(v.namne)}</td>}
              <td class={barva(v.dohled, tady.dohled)}>{cislo(v.dohled)}</td>
              <td class={barva(v.let, tady.let)}>{cislo(v.let)}</td>
            </tr>
          )
        })}
      </tbody>
    </table>
  )
}

function Znamy({ hra, b, sv }: { hra: Hra; b: StavBitvy; sv: Svaz }) {
  const r = sv.strana === 'hrac' ? hra.stav.rozkazy[sv.id] : undefined
  const vp = protejsek(hra, b, sv), vpZnamy = !!vp && znama(vp, 'hrac')
  const v = vyzbrojSvazu(sv), nas = sv.strana === 'hrac', ziji = zivych(sv), celkem = sv.lode.length
  const trup = ziji ? sv.lode.reduce((a, t) => a + Math.max(0, t), 0) / ziji : 0
  const mzda = (z: ZbranPlna, od: Svaz, na: Patro) => ({
    klic: od.id + z.zbran, jmeno: ZBRANE[z.zbran].jmeno, hodnota: z.zbran === 'miny' ? 0 : dostrelNa(z, na), druh: od.strana === 'hrac' ? 'nasi' as const : 'jejich' as const,
    vedlejsi: !z.hlavni, uhel: z.zbran === 'miny' ? undefined : z.uhel, prazdna: z.zasoba === 0, text: z.zbran === 'miny' ? 'pole' : undefined,
    navic: z.plno === null ? undefined : z.zasoba === 0 ? 'došlo' : `${z.zasoba}/${z.plno}`,
    popis: `${ZBRANE[z.zbran].jmeno}. ${ZBRANE[z.zbran].popis} ${z.zbran === 'miny' ? '' : kamMiri(z.uhel)} Nejlepší na: ${ZBRANE[z.zbran].silna} Slabina: ${ZBRANE[z.zbran].slaba}`,
  })
  const vzd = vp ? daleko(vp.poloha, sv.poloha) : 0, formace = r?.formace ?? sv.formace, slabe = slabeStrany(formace)
  const silne = silneProti(sv).map(x => x.trida), slabi = slabeProti(sv).map(x => x.trida), bezZbrani = !v.zbrane.length
  const p = sv.velitel ? postava(sv.velitel) : null, zk = sv.zkusenost ?? 0
  return (
    <>
      <div class="ks-uvod">
        <OtockaLode model={modelSvazu(sv)} />
        <p class="ks-trida">{TRIDY[sv.trida].jmeno}{!bezZbrani && <span>{v.jmeno}</span>}</p>
        <p class="ks-popis">{TRIDY[sv.trida].popis}</p>
      </div>
      {!vBitve(sv, b) ? <p class="ks-stavy">{sv.prilet > b.kolo ? `Přiletí v kole ${sv.prilet}.` : 'Svaz je mimo boj.'}</p> : (
        <div class="ks-stavy">
          <div><span><b>{ziji}</b> z {celkem} lodí{trup < 0.95 && <>, trupy {Math.round(trup * 100)} %</>}</span><span class="ks-pruh"><i style={{ width: `${(ziji / celkem) * 100}%` }}><u style={{ width: `${trup * 100}%` }} /></i></span></div>
          <div class={sv.moralka < 35 ? 'nizka' : ''}><span>Morálka <b>{Math.round(sv.moralka)}</b>{sv.stav === 'utek' ? ', utíká' : sv.moralka < 35 ? ', brzy uteče' : ''}</span><span class="ks-pruh"><i style={{ width: `${Math.max(0, sv.moralka)}%` }}><u /></i></span></div>
        </div>
      )}
      {bezZbrani ? <p class="ks-pozor">Bez doprovodu se neubrání nikomu.</p> : (
        <div class="ks-dvoje">
          <Tridy nadpis="Silný proti" cls={nas ? 'lep' : 'hor'} tridy={silne} zvyraznit={vpZnamy ? vp!.trida : undefined} nic="Nikoho nepřeváží." />
          <Tridy nadpis="Slabý proti" cls={nas ? 'hor' : 'lep'} tridy={slabi} zvyraznit={vpZnamy ? vp!.trida : undefined} nic="Nikdo ho nepřeváží." />
        </div>
      )}
      <section class="ks-dostrel">
        <h3>Kam dostřelí</h3>
        {vp && <p class="ks-proti-komu"><i class={vp.strana === 'hrac' ? 'nasi' : 'jejich'}>{vpZnamy && <IkonaTridy t={vp.trida} />}{jmenoPro(b, vp)}</i>, vzdálenost {cislo(vzd)}</p>}
        <Pravitko znacka={vp ? vzd : null} radky={[
          ...zbrane(sv).map(z => mzda(z, sv, vp?.hladina ?? 0)),
          { klic: 'let', jmeno: 'Doletí', hodnota: dosahLetu(sv, formace, r?.zasah ?? null, r?.kam?.hladina ?? sv.hladina), druh: 'let' as const, popis: 'Kam svaz doletí v tomto kole. K dostřelu se přičítá.' },
          ...(vp && vpZnamy ? zbrane(vp).filter(z => z.dosah > 0).map(z => mzda(z, vp, sv.hladina)) : []),
        ]} />
        {vp && !vpZnamy && <p class="tlum">{jmenoPro(b, vp)}: výzbroj neznáme, dokud ho neurčíme.</p>}
      </section>
      <section>
        <h3>{HLADINY_DATA[sv.hladina].jmeno}: {HLADINY_DATA[sv.hladina].kCemu.toLowerCase()}</h3>
        <Patra sv={sv} cil={vp} cilZnamy={vpZnamy} cilova={r?.kam?.hladina ?? sv.hladina} />
        {vp && !bezZbrani && <VyhodaVysky sv={sv} cil={vp} jm={jmenoPro(b, vp)} />}
        <p class="ks-jinde">{PATRA.filter(h => h !== sv.hladina).map(h => `${HLADINY_DATA[h].jmeno}: ${HLADINY_DATA[h].kCemu.toLowerCase()}.`).join(' ')}</p>
        <p class="ks-formace"><IkonaFormace f={formace} /><span><b>{FORMACE[formace].jmeno}</b> {slabe ? <>má slabinu: zásah {slabe.text} bolí {krat(slabe.kolik).slice(1)}× víc.</> : 'nemá slabou stranu.'}</span></p>
      </section>
      {(p || zk > 0) && (
        <div class="ks-velitel">
          {p && <Portret p={p} cls="maly" />}
          <p>
            <b>{p ? p.jmeno : 'Posádky'}</b> <span class="tlum"><Prymky n={zk} popis={HODNOSTI[zk]} /> {HODNOSTI[zk]}</span>
            {sv.kousek && <span class={sv.kousekPouzit ? 'pouzity' : ''}><b>{KOUSKY[sv.kousek].jmeno}{sv.kousekPouzit && ' (už použitý)'}.</b> {KOUSKY[sv.kousek].popis}</span>}
          </p>
        </div>
      )}
    </>
  )
}

function Neznamy({ hra, b, sv }: { hra: Hra; b: StavBitvy; sv: Svaz }) {
  const k = kontaktSvazu(b, sv)
  const muze = TRIDY_VSE.filter(t => kontakt({ ...sv, trida: t }).velikost === k.velikost)
  const nasi = b.svazy.filter(x => x.strana === 'hrac').map(x => ted(hra, b, x.id)!).filter(x => vBitve(x, b) && x.stav === 'boj')
    .map(x => { const d = daleko(x.poloha, sv.poloha), vidi = dohled(x), leti = dosahLetu(x, x.formace, null, x.hladina); return { x, d, vidi, chybi: d - vidi, leti } })
    .sort((p, q) => p.chybi / p.leti - q.chybi / q.leti)
  const n = nasi[0], hl = HLADINY_DATA[sv.hladina], slabe = slabeStrany(sv.formace), proc = (x: number) => Math.round((x - 1) * 100)
  return (
    <>
      <div class="ks-uvod kontakt">
        <svg class="ozvena" viewBox="0 0 100 100" aria-hidden="true">
          <circle cx="50" cy="50" r="46" /><circle cx="50" cy="50" r="28" />
          {[[38, 44], [50, 40], [62, 45], [44, 56], [57, 58], [50, 50]].slice(0, k.velikost === 'maly' ? 6 : k.velikost === 'stredni' ? 4 : 3).map(([x, y]) => <ellipse cx={x} cy={y} rx={{ maly: 2, stredni: 4, velky: 7 }[k.velikost]} ry={{ maly: 1.4, stredni: 2, velky: 2.8 }[k.velikost]} />)}
        </svg>
        <p class="ks-trida">{JMENA_VELIKOSTI[k.velikost]}</p>
        <p class="ks-popis">Asi {k.lodi[0]} až {k.lodi[1]} lodí. Třídu ani výzbroj neznáme.</p>
      </div>
      <section><h3>Co to může být</h3><ul class="ks-muze">{muze.map(t => <li><IkonaTridy t={t} />{TRIDY[t].jmeno}</li>)}</ul></section>
      <section>
        <h3>Jak ho určit</h3>
        {n && <p>{n.chybi <= 0 ? <>Svaz <b>{n.x.jmeno}</b> ho má na dohled a určí ho v příštím kole.</>
          : <>Přiveď k němu někoho na dohled. Nejblíž je svaz <b>{n.x.jmeno}</b>: vidí {cislo(n.vidi)}, chybí {cislo(n.chybi)}{n.chybi <= n.leti ? ' a v tomhle kole tam doletí' : ''}.</>}</p>}
        <p class="tlum">Shora je vidět o {Math.round((HLADINY_DATA[1].rozhled - 1) * 100)} % dál. Kdo vystřelí, prozradí se sám.</p>
      </section>
      <section>
        <h3>{HLADINY_DATA[sv.hladina].jmeno}: {HLADINY_DATA[sv.hladina].kCemu.toLowerCase()}</h3>
        <p>{[hl.dostrel > 1 && `Dostřelí o ${proc(hl.dostrel)} % dál.`, hl.rozhled > 1 && `Vidí o ${proc(hl.rozhled)} % dál.`, hl.let > 1 && `Letí o ${proc(hl.let)} % dál.`, hl.naMe < 1 && `Naše zbraně na něj dostřelí o ${proc(2 - hl.naMe)} % míň.`].filter(Boolean).join(' ')}</p>
        <p class="ks-formace"><IkonaFormace f={sv.formace} /><span><b>{FORMACE[sv.formace].jmeno}</b> {slabe ? <>má slabinu: zásah {slabe.text} bolí {krat(slabe.kolik).slice(1)}× víc.</> : 'nemá slabou stranu.'}</span></p>
      </section>
    </>
  )
}

/** Kde je svaz na obrazovce: od volajícího, jinak podle štítku ve scéně. */
function najdiVeScene(sv: Svaz): { x: number; y: number } | null {
  for (const e of document.querySelectorAll<HTMLElement>('.vp .vp-sv')) {
    if (e.style.visibility === 'hidden' || !(e.textContent?.includes(sv.jmeno) || (sv.strana === 'hrac' && e.classList.contains('vyb')))) continue
    const r = e.getBoundingClientRect()
    return { x: r.left + r.width / 2, y: r.top + r.height / 2 }
  }
  return null
}

/**
 * svaz = id našeho i cizího svazu, null nic nekreslí. zavrit: Esc, křížek a ťuknutí do scény; bez něj zkoumat(null).
 * kde = poloha svazu na obrazovce v CSS px, karta se postaví na druhou stranu.
 */
export function Karta({ hra, svaz, zavrit, kde }: { hra: Hra; svaz: string | null; zavrit?: () => void; kde?: () => { x: number; y: number } | null }) {
  const b = hra.stav.bitva, sv = b && svaz ? ted(hra, b, svaz) : undefined
  const ref = useRef<HTMLElement>(null)
  const [misto, setMisto] = useState({ vpravo: false, nahore: false, spodek: 0 })
  const [prirucka, setPrirucka] = useState(false)
  const zav = zavrit ?? (() => hra.akce.zkoumat(null))
  const nyni = useRef({ zav, kde, sv }); nyni.current = { zav, kde, sv }
  const id = sv?.id

  useLayoutEffect(() => {
    if (!id) return
    ref.current?.scrollTo(0, 0)
    const zmer = (poprve: boolean) => {
      const el = ref.current, { sv, kde } = nyni.current
      if (!el || !sv) return
      const k = (el.offsetParent ?? document.body).getBoundingClientRect(), lista = document.querySelector('.vk [data-spodek]')?.getBoundingClientRect()
      const spodek = lista && lista.top > k.top + k.height * 0.35 ? Math.round(k.bottom - lista.top) : 0
      const p = kde ? kde() : najdiVeScene(sv), r = el.getBoundingClientRect(), uzke = r.width > k.width * 0.8
      setMisto(m => {
        const n = { ...m, spodek }
        if (p) {
          const kryje = p.x > r.left - 24 && p.x < r.right + 24 && p.y > r.top - 24 && p.y < r.bottom + 24
          if (poprve || kryje) { if (uzke) n.nahore = p.y > k.top + k.height * 0.5; else n.vpravo = p.x < k.left + k.width / 2 }
        }
        return n.vpravo === m.vpravo && n.nahore === m.nahore && n.spodek === m.spodek ? m : n
      })
    }
    zmer(true)
    const c = setInterval(() => zmer(false), 400)
    return () => clearInterval(c)
  }, [id])

  useEffect(() => {
    if (!id) return
    let dole: { x: number; y: number; id: string } | null = null, c = 0
    const okno = () => document.querySelector('.vk .okno[role="dialog"]')
    const klavesa = (e: KeyboardEvent) => { if (e.key === 'Escape' && !okno()) { e.stopImmediatePropagation(); e.preventDefault(); nyni.current.zav() } }
    // jen ťuknutí do scény: rozkazy v liště mají kartu měnit, ne zavírat, a tažení patří kameře a svazům
    const pd = (e: PointerEvent) => { const t = e.target as Element; dole = t.closest?.('.vk') ? null : { x: e.clientX, y: e.clientY, id } }
    const pu = (e: PointerEvent) => {
      const d = dole; dole = null
      if (!d || Math.hypot(e.clientX - d.x, e.clientY - d.y) > 8) return
      // scéna mezitím mohla vybrat jiný svaz, pak karta zůstane a ukáže ten
      c = window.setTimeout(() => { if (nyni.current.sv?.id === d.id) nyni.current.zav() }, 60)
    }
    window.addEventListener('keydown', klavesa, true); window.addEventListener('pointerdown', pd, true); window.addEventListener('pointerup', pu, true)
    return () => { clearTimeout(c); window.removeEventListener('keydown', klavesa, true); window.removeEventListener('pointerdown', pd, true); window.removeEventListener('pointerup', pu, true) }
  }, [id])

  if (!b || !sv) return null
  const zname = znama(sv, 'hrac'), jm = jmenoPro(b, sv)
  return (
    <>
      <aside class={`ks${zname ? '' : ' kontakt'} ${sv.strana === 'hrac' ? 'nase' : 'cizi'}${misto.vpravo ? ' vpravo' : ''}${misto.nahore ? ' nahore' : ''}`} style={{ '--spodek': `${misto.spodek}px` }} aria-label={`Karta svazu ${jm}`} data-prekazka ref={ref}>
        <header>
          <span class="ks-znak">{zname ? <IkonaTridy t={sv.trida} /> : '?'}</span>
          <h2>{jm}</h2>{zname && sv.vlajkova && <span class="ks-vlajka" data-popis={sv.strana === 'hrac' ? 'Vlajková loď. Nese admirála.' : 'Vlajková loď. Nese jejich velitele.'}><Velitelska /></span>}
          <button class="tl ks-vic" onClick={() => setPrirucka(true)}>Víc v příručce</button>
          <button class="tl ks-zavrit" aria-label="Zavřít kartu" onClick={zav}><svg class="iko" viewBox="0 0 24 24" aria-hidden="true"><path d="M6 6l12 12M18 6L6 18" stroke="currentColor" stroke-width="2" stroke-linecap="round" /></svg></button>
        </header>
        <div class="ks-telo">
          {zname ? <Znamy hra={hra} b={b} sv={sv} /> : <Neznamy hra={hra} b={b} sv={sv} />}
        </div>
      </aside>
      {prirucka && <Prirucka na={zname ? sv.trida : undefined} zavrit={() => setPrirucka(false)} />}
    </>
  )
}
