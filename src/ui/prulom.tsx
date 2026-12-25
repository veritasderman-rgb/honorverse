/** Průlom mimo mapu: výběr výpravy, příběh, cesta, událost, porada před střetem, hlášení po něm a konec. */
import type { ComponentChildren } from 'preact'
import { useEffect, useRef, useState } from 'preact/hooks'
import { kandidatiVeterana, ODMENY } from '../flotila/postup'
import { postavaKapitana } from '../flotila/texty'
import type { Lod, Postup } from '../flotila/typy'
import { replikyPribehu, sinPrulomu, zasoby, type AkcePlavby, type PlavbaStav } from '../hra/plavba'
import { sestavaPodleId } from '../hra/rozestaveni'
import { HODNOSTI, TRIDY, VYLEPSENI } from '../jadro/data'
import type { Obtiznost } from '../jadro/typy'
import { PREVAHA, prevaha, reakceSlabeho, vytvorSystem } from '../system'
import { CENA_LODI, skore, SYSTEMU, type StavVypravy, type VolbyVypravy } from '../system/pruloma'
import { postavaCesty, repliky, volbyUdalosti, type ZnalostMapy } from '../system/udalosti'
import { udalostVypravy } from '../system/udalosti-lodi'
import { konecVypravy, VYPRAVY, type IdVypravy } from '../system/vypravy'
import { MAX_VYLEPSENI } from '../tazeni'
import type { Replika, SvazTazeni } from '../tazeni/typy'
import { JmenovaneLode, KartaLodiOkno, SinPadlych, ZpravyLodi, type Otevrit } from './flotila'
import { IkonaTridy, Velitelska } from './ikony'
import { ObrazLode } from './karta'
import { Portret } from './lide'
import { podobizna } from './podobizny'
import { lodi, sklonuj } from './pomoc'
import { VyberSestavy } from './sestavy'
import { popisStretu, sila } from './system.texty'
import { Okno } from './zaklad'
import './prulom.css'

interface Vlastnosti { plavba: PlavbaStav; akce: AkcePlavby; otevrit: Otevrit }
const R = vytvorSystem()
const OBTIZNOSTI: [Obtiznost, string][] = [['lehka', 'Lehká'], ['stredni', 'Střední'], ['tezka', 'Těžká']]
const KDO_HONI = { krahe: 'Honí tě Krahe', ragna: 'Honí tě Ragna', rada: 'Honí tě Rada' }
const VYSLEDEK = { doma: 'doma', zniceni: 'zničeni', odrizli: 'odříznuti' }
const ZNAME: Record<ZnalostMapy, string> = { majak: 'kde je příští Maják', hlidky: 'příští hlídky', zasoby: 'kde nabrat zásoby', miny: 'příští miny' }
const JAK_SE_HRAJE: Record<IdVypravy, string> = {
  zadnivoj: 'Bitevní lodě dávají největší rány. Na mapě se vlečou a paliva je málo.',
  konvoj: 'Nejvíc lodí a hejno stíhačů. Tři svazy transportů se neubrání, musíš je krýt.',
  kamna: 'Žádné bitevní lodě, zato zkušený vlajkový svaz a nejvíc oceli. A jeden transport, na kterém záleží.',
}
const SLIBY: [string, string | null, string][] = [
  ['sekyra', 'futraVyrizena', 'Jsme napsaní na futrech u Kvapilů.'],
  ['lekarka', null, 'Slíbili jsme doktorce Říhové loď.'],
]
const hodin = (n: number) => sklonuj(n, 'hodina', 'hodiny', 'hodin')
/** 4. pád: „o 1 hodinu blíž“ */
const hodinu = (n: number) => sklonuj(n, 'hodinu', 'hodiny', 'hodin')
const pocet = (f: { lodi: number }[]) => f.reduce((a, x) => a + x.lodi, 0)
const nazev = (id: string) => VYPRAVY.find(x => x.id === id)?.nazev ?? ''

/** Kdo mluví; `kapitan` je kapitán lodi, o které událost je. */
const mluvciKdo = (kdo: string, lod?: Lod) => (kdo === 'vypravec' ? null : kdo === 'kapitan' && lod ? postavaKapitana(lod) : postavaCesty(kdo))

/** Na široké obrazovce velký portrét vedle textu: kdo v něm mluví první. */
function Mluvci({ r, lod }: { r: Replika[]; lod?: Lod }) {
  const p = r.map(x => mluvciKdo(x.kdo, lod)).find(x => x && (x.portret ?? podobizna(x)))
  return p ? <figure class={'pl-mluvci s-' + p.strana} aria-hidden="true"><Portret p={p} /><figcaption>{p.jmeno}</figcaption></figure> : null
}

function Kostra({ nadpis, menu, pata, cls, mluvi, lod, children }: { nadpis: string; menu: () => void; pata?: ComponentChildren; cls?: string; mluvi?: Replika[]; lod?: Lod; children: ComponentChildren }) {
  const telo = useRef<HTMLDivElement>(null)
  useEffect(() => { telo.current?.scrollTo(0, 0) }, [nadpis, cls])
  return (
    <div class={'obrazovka prulom ' + (cls ?? '')}>
      <header class="ob-hlava"><h1>{nadpis}</h1><button class="tl" data-zpet onClick={menu}>Menu</button></header>
      <div class="pl-telo" ref={telo}>{children}</div>
      {pata && <footer class="ob-pata">{pata}</footer>}
      {mluvi && <Mluvci r={mluvi} lod={lod} />}
    </div>
  )
}

function Scena({ r, lod }: { r: Replika[]; lod?: Lod }) {
  return (
    <ul class="pl-scena">
      {r.map((x) => {
        const p = mluvciKdo(x.kdo, lod)
        return p
          ? <li class={'s-' + p.strana}><Portret p={p} cls="maly" /><p><b>{p.jmeno}</b>{x.text}</p></li>
          : <li class="vypravec"><p>{x.text}</p></li>
      })}
    </ul>
  )
}

function Sin({ padle = [] }: { padle?: Postup['padle'] }) {
  const s = sinPrulomu()
  if (!s.length && !padle.length) return null
  return (
    <section class="pl-sin">
      <h2>Síň slávy</h2>
      {s.length > 0 && <ol>{s.slice(0, 5).map(x => <li><b>{x.body}</b><span>{nazev(x.vyprava)}, {VYSLEDEK[x.vysledek]}</span><small>{new Date(x.datum).toLocaleDateString('cs-CZ')}</small></li>)}</ol>}
      <SinPadlych padle={padle} kolik={5} />
    </section>
  )
}

/** Tlačítko, které napoprvé jen varuje. */
function Dvakrat({ cls, jiste, ano, children }: { cls?: string; jiste: string; ano: () => void; children: ComponentChildren }) {
  const [ptam, setPtam] = useState(false)
  useEffect(() => { if (!ptam) return; const t = setTimeout(() => setPtam(false), 4000); return () => clearTimeout(t) }, [ptam])
  return <button class={(cls ?? '') + (ptam ? ' potvrdit' : '')} onClick={() => (ptam ? ano() : setPtam(true))}>{ptam ? jiste : children}</button>
}

/** Co už jde vzít s sebou a za co se odemkne další. */
function Odemcene({ mam, volby, zmen }: { mam: string[]; volby: VolbyVypravy; zmen: (v: VolbyVypravy) => void }) {
  const volit = ODMENY.filter(o => mam.includes(o.id) && (o.druh === 'flotila' || o.druh === 'velitel'))
  const dalsi = ODMENY.find(o => !mam.includes(o.id))
  const vybrane = volit.filter(o => volby[o.druh as 'flotila' | 'velitel'] === o.id)
  return (
    <section class="pl-odemcene">
      {volit.length > 0 && (
        <div class="volby" role="group" aria-label="Odemčené flotily a velitelé">
          {volit.map(o => {
            const d = o.druh as 'flotila' | 'velitel', on = volby[d] === o.id
            return <button class="volba" aria-pressed={on} data-popis={o.popis} onClick={() => zmen({ ...volby, [d]: on ? undefined : o.id })}>{o.jmeno}</button>
          })}
        </div>
      )}
      {vybrane.map(o => <p>{o.popis}</p>)}
      <p class="tlum">Odemčeno {mam.length} z {ODMENY.length}.{dalsi ? ` Další: ${dalsi.jmeno}. ${dalsi.zaCo}` : ''}</p>
    </section>
  )
}

function Vyber({ plavba, akce, otevrit }: Vlastnosti) {
  const [obtiznost, setObtiznost] = useState<Obtiznost>(plavba.ulozena?.obtiznost ?? 'stredni')
  const u = plavba.ulozena
  const veteran = plavba.postup?.veteran, mam = plavba.postup?.odemceno ?? []
  const [volby, setVolby] = useState<VolbyVypravy>({ veteran: true })
  const vyplout = (id: IdVypravy) => akce.nova(id, obtiznost, { ...volby, veteran: !!veteran && volby.veteran })
  return (
    <Kostra nadpis="Průlom" menu={akce.doMenu} cls="vyber">
      <p class="pl-uvod">Tři hvězdné systémy, jedna flotila a domácí Maják na konci. Co cestou ztratíš, to se nevrátí.</p>
      {u && (
        <button class="zlate velke pl-pokracovat" data-dal onClick={() => akce.pokracovat()}>
          Pokračovat<small>{u.nazev}, {u.system}. systém ze {SYSTEMU}</small>
        </button>
      )}
      {veteran && (
        <div class="pl-veteran">
          <button class="tl" onClick={() => otevrit(veteran.id)}>
            <ObrazLode trida={veteran.trida} />
            <span><b>{veteran.jmeno}</b><small>Veterán, {veteran.kapitan}</small></span>
          </button>
          <button class="volba" aria-pressed={!!volby.veteran} onClick={() => setVolby({ ...volby, veteran: !volby.veteran })}>{volby.veteran ? 'Letí s tebou' : 'Zůstává doma'}</button>
        </div>
      )}
      <div class="volby" role="group" aria-label="Obtížnost">
        {OBTIZNOSTI.map(([o, j]) => <button class="volba" aria-pressed={obtiznost === o} onClick={() => setObtiznost(o)}>{j}</button>)}
      </div>
      {plavba.postup && <Odemcene mam={mam} volby={volby} zmen={setVolby} />}
      <ul class="pl-karty">
        {VYPRAVY.map(v => (
          <li>
            <h2>{v.nazev}</h2>
            <p>{v.popisek}</p>
            <p class="pl-jak">{JAK_SE_HRAJE[v.id]}</p>
            <p class="tlum">{KDO_HONI[v.pronasleduje]}. Cíl: {v.cil}.</p>
            <ul class="pl-flotila">{v.flotila.map(x => <li data-popis={`${x.jmeno}: ${TRIDY[x.trida].popis}`} tabIndex={0}><IkonaTridy t={x.trida} />{x.lodi}</li>)}</ul>
            <p class="tlum">Palivo {v.palivo}, náboje {v.naboje}, ocel {v.ocel}</p>
            {u ? <Dvakrat cls="tl" jiste="Smazat rozehranou a vyplout" ano={() => vyplout(v.id)}>Vyplout</Dvakrat>
              : <button class="zlate" onClick={() => vyplout(v.id)}>Vyplout</button>}
          </li>
        ))}
      </ul>
      <Sin padle={plavba.postup?.padle} />
    </Kostra>
  )
}

function Pribeh({ plavba, akce }: Vlastnosti) {
  const v = plavba.v!, p = VYPRAVY.find(x => x.id === v.vyprava)!
  const uvod = plavba.pribeh === 'uvod', r = replikyPribehu({ v, pribeh: plavba.pribeh })
  return (
    <Kostra nadpis={uvod ? p.nazev : `Po ${v.system - 1}. systému`} menu={akce.doMenu} cls={'pribeh-' + v.system} mluvi={r}
      pata={<><p>{p.duvod}</p><button class="zlate velke" data-dal onClick={() => akce.dal()}>{uvod ? 'Vyplout' : 'Dál'}</button></>}>
      <Scena r={r} />
    </Kostra>
  )
}

/** Co výprava veze. */
function Zasoby({ v, uskupeni }: { v: StavVypravy; uskupeni?: string | null }) {
  const z = zasoby(v, uskupeni)
  return (
    <dl class="stavy pl-stavy">
      <div><dt>Lodě</dt><dd>{z.lode}</dd></div>
      <div class={z.palivo < 25 ? 'malo' : ''}><dt>Palivo</dt><dd>{z.palivo}</dd></div>
      <div class={z.naboje < 25 ? 'malo' : ''}><dt>Náboje</dt><dd>{z.naboje}</dd></div>
      <div class={v.moralka < 40 ? 'malo' : ''}><dt>Morálka</dt><dd>{Math.round(v.moralka)}</dd></div>
      <div><dt>Ocel</dt><dd>{v.ocel}</dd></div>
    </dl>
  )
}
function Dluhy({ v }: { v: StavVypravy }) {
  const r = SLIBY.filter(([a, b]) => v.priznaky[a] && !(b && v.priznaky[b])).map(x => x[2])
  if (v.zdrzeni > 0) r.push(`Zdrželi jsme se. Hlavní síly budou o ${hodinu(v.zdrzeni)} blíž.`)
  if (v.zdrzeni < 0) r.push(`Získali jsme ${hodinu(-v.zdrzeni)} náskoku.`)
  if (v.mapa.length) r.push(`Víme: ${v.mapa.map(x => ZNAME[x]).join(', ')}.`)
  return r.length ? <ul class="pl-dluhy">{r.map(x => <li>{x}</li>)}</ul> : null
}

function Radek({ x }: { x: SvazTazeni }) {
  const p = x.velitel ? postavaCesty(x.velitel) : null
  return (
    <>
      <IkonaTridy t={x.trida} />
      <span class="sv-popis">
        <b>{x.jmeno}{x.vlajkova && <Velitelska />}</b>
        <small>{TRIDY[x.trida].jmeno}{p ? `, ${p.jmeno}` : ''}{x.zkusenost ? `, ${HODNOSTI[x.zkusenost].toLowerCase()}` : ''}</small>
        <span class="trup"><i style={{ width: `${(x.lodi / x.maxLodi) * 100}%` }} /></span>
      </span>
      <span class="sv-cislo"><strong>{x.lodi}</strong><small>z {x.maxLodi}</small></span>
    </>
  )
}

/** Mezi systémy se za ocel opravuje a vylepšuje. */
function Dilna({ v, akce, zavrit, lode, otevrit }: { v: StavVypravy; akce: AkcePlavby; zavrit: () => void; lode?: Lod[]; otevrit: Otevrit }) {
  const [kam, setKam] = useState<string | null>(null)
  return (
    <Okno nazev={`Dílna. Ocel ${v.ocel}`} zavrit={zavrit}>
      <ul class="pl-dok">
        {v.flotila.map(x => {
          const chybi = x.maxLodi - x.lodi, cena = CENA_LODI[x.trida], kolik = Math.min(chybi, Math.floor(v.ocel / cena))
          const nabidka = Object.entries(VYLEPSENI).filter(([id, n]) => !x.vylepseni.includes(id) && (!n.tridy || n.tridy.includes(x.trida)))
          return (
            <li>
              <div class="pl-radek"><Radek x={x} /></div>
              <JmenovaneLode lode={lode} svaz={x.id} celkem={x.lodi} otevrit={otevrit} />
              {x.vylepseni.length > 0 && <p class="tlum">{x.vylepseni.map(id => VYLEPSENI[id]?.jmeno ?? id).join(', ')}</p>}
              <div class="pl-tlacitka">
                {chybi > 0 && <button class="tl" aria-disabled={kolik < 1} onClick={() => akce.oprav(x.id, 1)}>+1 loď<small>{cena} oceli</small></button>}
                {kolik > 1 && <button class="tl" onClick={() => akce.oprav(x.id, kolik)}>+{lodi(kolik)}<small>{kolik * cena} oceli</small></button>}
                {x.vylepseni.length < MAX_VYLEPSENI && <button class="tl" aria-expanded={kam === x.id} onClick={() => setKam(kam === x.id ? null : x.id)}>Vylepšit</button>}
              </div>
              {kam === x.id && (
                <ul class="nabidka-vylepseni">
                  {nabidka.map(([id, n]) => (
                    <li><button aria-disabled={n.cena > v.ocel} onClick={() => { if (n.cena <= v.ocel) { akce.vylepsi(x.id, id); setKam(null) } }}>
                      <span><b>{n.jmeno}</b><small>{n.popis}</small></span>
                      <span class="cena"><b>{n.cena}</b><small>oceli</small></span>
                    </button></li>
                  ))}
                </ul>
              )}
            </li>
          )
        })}
      </ul>
    </Okno>
  )
}

function Cesta({ plavba, akce, otevrit }: Vlastnosti) {
  const v = plavba.v!, p = VYPRAVY.find(x => x.id === v.vyprava)!
  const [dilna, setDilna] = useState(false)
  const jedina = v.nabidka.length === 1
  return (
    <Kostra nadpis={`Cesta: ${p.cil}`} menu={akce.doMenu} cls="cesta-pr"
      pata={<><Dvakrat cls="tl" jiste="Opravdu zahodit" ano={() => akce.vzdat()}>Vzdát výpravu</Dvakrat><p /><button class="tl" onClick={() => setDilna(true)}>Dílna a flotila</button></>}>
      <ol class="pl-useky" aria-label="Tři systémy na cestě">
        {Array.from({ length: SYSTEMU }, (_, i) => {
          const u = v.useky[i], tady = i === v.system - 1
          return (
            <li class={u ? 'hotovo' : tady ? 'tady' : 'ceka'} aria-current={tady ? 'step' : undefined}>
              <i>{i + 1}</i>
              <b>{u ? u.jmeno : tady ? (jedina ? v.nabidka[0].jmeno : 'Kudy teď') : 'Zatím nevíme'}</b>
              {u && <small>{hodin(u.hodin)} z {u.lhuta}, ztráty {u.ztraty}</small>}
            </li>
          )
        })}
      </ol>
      <ul class="pl-karty cesty">
        {v.nabidka.map((c, i) => (
          <li>
            <h2>{c.jmeno}</h2>
            <p>{c.popis}</p>
            <p class="tlum">{c.rada}</p>
            <dl class="pl-mira">
              <div><dt>Nebezpečí</dt><dd class="jejich" aria-label={`${c.nebezpeci} ze 3`}>{[1, 2, 3].map(k => <i class={k <= c.nebezpeci ? 'plny' : ''} />)}</dd></div>
              <div><dt>Zásoby</dt><dd class="nasi" aria-label={`${c.zasoby} ze 3`}>{[1, 2, 3].map(k => <i class={k <= c.zasoby ? 'plny' : ''} />)}</dd></div>
            </dl>
            <button class={jedina ? 'zlate velke' : 'zlate'} data-dal={jedina ? true : undefined} data-volba={i + 1} onClick={() => akce.zvol(c.id)}>Letět tudy</button>
          </li>
        ))}
      </ul>
      {v.system > 1 && jedina && <p class="tlum">Sem vede Maják, kterým jsme proletěli.</p>}
      <Zasoby v={v} />
      <Dluhy v={v} />
      {dilna && <Dilna v={v} akce={akce} zavrit={() => setDilna(false)} lode={plavba.lode} otevrit={otevrit} />}
    </Kostra>
  )
}

function Udalost({ plavba, akce }: Vlastnosti) {
  const v = plavba.v!, x = plavba.udalost!, u = udalostVypravy(v, x.id, x.lod), po = x.vysledek
  const lod = x.lod ? plavba.lode?.find(l => l.id === x.lod) : undefined
  // dvojklep na předchozí obrazovce nesmí rovnou rozhodnout
  const od = useRef(performance.now())
  if (!u) return <Kostra nadpis="Cesta" menu={akce.doMenu}><p>Zápis o události je poškozený.</p></Kostra>
  const r = po ? po.repliky : repliky(v, u.text)
  return (
    <Kostra nadpis={u.nazev} menu={akce.doMenu} cls={po ? 'po' : ''} mluvi={r} lod={lod}
      pata={po && <><p /><button class="zlate velke" data-dal onClick={() => akce.dal()}>Dál</button></>}>
      <Scena r={r} lod={lod} />
      {po ? (
        <ul class="pl-stitky">{po.stitky.map(s => <li>{s}</li>)}</ul>
      ) : (
        <div class="pl-volby" role="group" aria-label="Rozhodnutí">
          {volbyUdalosti(v, u).map((o, i) => (
            <button class="r-volba" data-volba={i + 1} aria-disabled={!o.jde} onClick={() => { if (o.jde && performance.now() - od.current > 350) akce.volba(o.id) }}>
              <kbd>{i + 1}</kbd>
              <span><b>{o.text}</b>{(o.proc ?? o.naznak) && <small class={o.jde ? '' : 'jejich'}>{o.proc ?? o.naznak}</small>}</span>
            </button>
          ))}
        </div>
      )}
      <Zasoby v={v} uskupeni={x.uskupeni} />
    </Kostra>
  )
}

function Porada({ plavba, akce, otevrit }: Vlastnosti) {
  const v = plavba.v!, st = plavba.porada!, m = v.stavSystemu!
  const [okno, setOkno] = useState(false)
  const [jdeme, setJdeme] = useState(false)
  const u = m.uskupeni.find(x => x.id === st.hrac)!, c = m.uskupeni.find(x => x.id === st.souper)
  const k = m.kontakty.hrac.find(x => x.id === st.souper), p = popisStretu(m, st), z = R.zadaniStretu(m, st)
  const prekvapeni = st.prekvapeny === 'hrac'
  const sestava = sestavaPodleId(u.sestava)
  const uhnout = !!R.vyhnoutStretu(m, st)
  const slaby = reakceSlabeho(m, st), naStab = prevaha(m, st) >= PREVAHA
  return (
    <Kostra nadpis={p.nadpis} menu={akce.doMenu} cls="porada"
      pata={<>
        <p>{sklonuj(z.maxKol, 'kolo', 'kola', 'kol')}</p>
        {uhnout && <button class="velke" onClick={() => akce.vyhnout()} data-popis="Uhnout z kurzu a minout je. Stojí to palivo.">Vyhnout se</button>}
        {naStab && slaby !== 'vzda' && <button class={slaby === 'prchne' ? 'velke' : 'zlate velke'} disabled={jdeme} onClick={() => { setJdeme(true); void akce.nechatNaStabu() }} data-popis="Převaha je drtivá. Bitvu povede štáb a hned uvidíš výsledek.">Nechat na štábu</button>}
        {!prekvapeni && slaby !== 'vzda' && <button class="velke" disabled={jdeme} onClick={() => { setJdeme(true); akce.boj(true) }} data-popis="Před prvním kolem si svazy postavíš sám.">Rozestavit</button>}
        {slaby !== 'vzda' && <button class={naStab ? 'velke' : 'zlate velke'} {...(naStab ? {} : { 'data-dal': true })} disabled={jdeme} onClick={() => { setJdeme(true); akce.boj() }}>{slaby === 'prchne' ? 'Dohnat je' : 'Do boje'}</button>}
        {(slaby === 'vzda' || slaby === 'prchne') && <button class="zlate velke" data-dal disabled={jdeme} onClick={() => akce.bezBoje()}>{slaby === 'vzda' ? 'Přijmout kapitulaci' : 'Nechat je běžet'}</button>}
      </>}>
      <p class="pl-proti"><b class="nasi">{u.jmeno}, {lodi(pocet(u.svazy))}</b> proti <b class="jejich">{c ? `uskupení ${c.jmeno}` : 'neznámému uskupení'}{k ? `, ${sila(k).toLowerCase()}` : ''}</b></p>
      {slaby === 'vzda' && <p class="pl-korist"><b>Vzdávají se.</b> Motory mají vypnuté a na všech vlnách posílají totéž: nestřílet. Zásoby nám nechají.</p>}
      {slaby === 'prchne' && <p class="pl-korist"><b>Berou nohy na ramena.</b> Když je necháme, chvíli od nich bude klid. Kořist z toho ale žádná není.</p>}
      <ul class="pl-proc">{p.vety.map(x => <li>{x}</li>)}</ul>
      {(u.naboje < 20 || u.rozhazene > 0) && <ul class="pl-dluhy">
        {u.naboje < 20 && <li class="jejich">Náboje docházejí, posádky to vědí.</li>}
        {u.rozhazene > 0 && <li class="jejich">Ještě jsme se po minulém střetu nesrovnali.</li>}
      </ul>}
      <ul class="pl-nasi">{u.svazy.map(x => <li><div class="pl-radek"><Radek x={x} /></div><JmenovaneLode lode={plavba.lode} svaz={x.id} celkem={x.lodi} otevrit={otevrit} /></li>)}</ul>
      <div class="pl-sestava">
        <p>Náboje <b>{Math.round(u.naboje)}</b>. {prekvapeni ? 'Na rozestavení není čas, letíme, jak jsme letěli.' : <>Sestava <b>{sestava?.jmeno ?? 'výchozí'}</b>{sestava && !sestava.vlastni ? `: ${sestava.vyhoda}` : ''}</>}</p>
        <button class="tl" aria-disabled={prekvapeni} onClick={() => { if (!prekvapeni) setOkno(true) }}>Změnit sestavu</button>
      </div>
      {okno && <Okno nazev="Sestava do boje" zavrit={() => setOkno(false)}><VyberSestavy vybrana={u.sestava} svazy={u.svazy} onVyber={id => { akce.sestava(id); setOkno(false) }} /></Okno>}
    </Kostra>
  )
}

function Hlaseni({ plavba, akce, otevrit }: Vlastnosti) {
  const h = plavba.hlaseni!, v = plavba.v!
  const zachranit = (h.zachranitelne ?? []).map(id => plavba.lode?.find(x => x.id === id)?.jmeno).filter(Boolean).join(', ')
  const ko = h.korist
  const ztraty = h.svazy.reduce((a, x) => a + x.pred - x.po, 0), c = h.cluny
  const nadpis = h.bezBoje === 'vzda' ? 'Vzdali se' : h.bezBoje ? 'Utekli' : h.prulet ? 'Proletěli jsme' : h.vitez === 'hrac' ? 'Vyhráli jsme' : h.vitez === 'souper' ? 'Prohráli jsme' : 'Nerozhodně'
  return (
    <Kostra nadpis={nadpis} menu={akce.doMenu} cls="hlaseni"
      pata={<><p>{h.bezBoje ? 'Bez výstřelu' : <>{sklonuj(h.kol, 'kolo', 'kola', 'kol')}{h.stab && ', velel štáb'}</>}</p><button class="zlate velke" data-dal disabled={!!c && !c.volba} onClick={() => akce.dal()}>Pokračovat</button></>}>
      {h.zpravy && plavba.lode && <ZpravyLodi zpravy={h.zpravy} lode={plavba.lode} otevrit={otevrit} />}
      {c && (
        <section class="pl-cluny">
          <h2>Záchranné čluny</h2>
          {!c.volba ? <>
            <p>Posádky ve člunech volají o pomoc. Potrvá to hodinu a do služby se vrátí {lodi(c.lodi)}.</p>
            {zachranit && <p class="pl-jmena">Mezi nimi: <b>{zachranit}</b></p>}
            <div class="dvojice">
              <button class="tl" data-volba="1" onClick={() => akce.cluny(false)}>Nechat je být</button>
              <button class="zlate" data-volba="2" onClick={() => akce.cluny(true)}>Posbírat</button>
            </div>
          </> : <p>{c.volba === 'posbirali' ? `Posbírali jsme je. Zpátky ve službě: ${lodi(c.lodi)}${zachranit ? `, mezi nimi ${zachranit}` : ''}. Stálo to hodinu.` : 'Letíme dál. Ve flotile se o tom nemluví.'}</p>}
        </section>
      )}
      {ko && <p class="pl-korist"><b>Kořist: {ko.kdo}</b> palivo +{ko.palivo}, náboje +{ko.naboje}, ocel +{ko.ocel}{ko.hodin > 0 ? `, ke lhůtě +${hodin(ko.hodin)}` : ''}</p>}
      <div class="soucty">
        <p><b class="jejich">{ztraty}</b>naše ztráty</p>
        <p><b>{h.znicili}</b>jejich ztráty</p>
        <p><b>{Math.round(h.naboje)}</b>spotřeba nábojů</p>
      </div>
      <table class="ztraty-svazu">
        <thead><tr><th>Svaz</th><th>Před</th><th>Po</th></tr></thead>
        <tbody>{h.svazy.map(x => <tr><th scope="row">{x.jmeno}{x.vlajkova && <Velitelska />}</th><td>{x.pred}</td><td class={x.po < x.pred ? 'jejich' : ''}>{x.po}</td></tr>)}</tbody>
      </table>
      {h.padli.length > 0 && <p class="jejich">Padli: {h.padli.map(k => postavaCesty(k)?.jmeno ?? k).join(', ')}.</p>}
      <Zasoby v={v} uskupeni={plavba.porada?.hrac} />
    </Kostra>
  )
}

function Konec({ plavba, akce, otevrit }: Vlastnosti) {
  const v = plavba.v!, k = konecVypravy(v, v.vysledek === 'doma'), s = skore(v)
  const nove = ODMENY.filter(o => plavba.odemceno?.includes(o.id))
  const veterani = kandidatiVeterana({ ...v, lode: plavba.lode }).slice(0, 4)
  return (
    <Kostra nadpis={k.nazev} menu={akce.doMenu} cls="konec-pr" mluvi={k.text}
      pata={<><button class="tl" onClick={() => akce.vzdat()}>Nová výprava</button><p /><button class="zlate velke" data-dal onClick={() => akce.doMenu()}>Do menu</button></>}>
      <Scena r={k.text} />
      <Scena r={k.epilog.map(e => ({ kdo: e.kdo, text: e.text }))} />
      {nove.length > 0 && (
        <section class="pl-nove">
          <h2>Nově odemčeno</h2>
          <ul>{nove.map(o => <li><b>{o.jmeno}</b><span>{o.popis}</span></li>)}</ul>
        </section>
      )}
      {veterani.length > 0 && (
        <section class="pl-nove">
          <h2>Kdo poletí příště</h2>
          {veterani.map(l => (
            <div class="pl-veteran">
              <button class="tl" onClick={() => otevrit(l.id)}>
                <ObrazLode trida={l.trida} />
                <span><b>{l.jmeno}</b><small>{l.kapitan}, zničila {sklonuj(l.znicila, 'loď', 'lodě', 'lodí')}</small></span>
              </button>
              <button class="volba" aria-pressed={plavba.postup?.veteran?.id === l.id} onClick={() => akce.veteran(l.id)}>{plavba.postup?.veteran?.id === l.id ? 'Vybraná' : 'Vybrat'}</button>
            </div>
          ))}
        </section>
      )}
      <section class="pl-skore">
        <h2>Skóre <b>{s.celkem}</b></h2>
        <dl>{s.radky.map(r => <div><dt>{r.text}</dt><dd>{r.body < 0 ? `−${-r.body}` : `+${r.body}`}</dd></div>)}</dl>
      </section>
      {v.useky.length > 0 && <ol class="pl-dluhy">{v.useky.map(u => <li>{u.jmeno}: {hodin(u.hodin)}, ztráty {u.ztraty}{u.vychod ? '' : ', neprošli jsme'}</li>)}</ol>}
      <Sin padle={plavba.postup?.padle} />
    </Kostra>
  )
}

const OBRAZOVKY = { vyber: Vyber, pribeh: Pribeh, cesta: Cesta, udalost: Udalost, porada: Porada, hlaseni: Hlaseni, konec: Konec }

export function Prulom({ plavba, akce }: { plavba: PlavbaStav; akce: AkcePlavby }) {
  // čísla volí; Enter a Esc obsluhuje společné rozhraní přes data-dal a data-zpet
  useEffect(() => {
    const k = (e: KeyboardEvent) => {
      if (e.ctrlKey || e.metaKey || e.altKey || e.repeat || !/^[1-4]$/.test(e.key) || document.querySelector('.vk .okno[role="dialog"]')) return
      document.querySelector<HTMLElement>(`.vk .prulom [data-volba="${e.key}"]`)?.click()
    }
    window.addEventListener('keydown', k)
    return () => window.removeEventListener('keydown', k)
  }, [])
  const [karta, setKarta] = useState<string | null>(null)
  if (plavba.obrazovka === 'plavba') return null
  const O = OBRAZOVKY[plavba.obrazovka], p = plavba
  const lod = karta ? p.lode?.find(x => x.id === karta) ?? (p.postup?.veteran?.id === karta ? p.postup.veteran : null) : null
  return (
    <>
      <O key={plavba.obrazovka + (plavba.udalost?.id ?? '') + (plavba.pribeh ?? '')} plavba={p} akce={akce} otevrit={setKarta} />
      {lod && <KartaLodiOkno lod={lod} zavrit={() => setKarta(null)} />}
    </>
  )
}
