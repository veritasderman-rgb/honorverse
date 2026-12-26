/** Plavba systémem: co je nad mapou. Nahoře čas a hlášení, dole uskupení s rozkazem, vedle karta toho, na co hráč klikl. */
import { useEffect, useReducer, useState } from 'preact/hooks'
import { TRIDY } from '../jadro/data'
import { SESTAVY } from '../jadro/sestavy'
import { hodiny } from '../scena/system/texty'
import { NABOJE, PALIVO, RYCHLOST } from '../system/cisla'
import { cekajiCluny, vychody, type Vychodisko } from '../system'
import type { Kontakt, PredpovedPlavby, RozkazPlavby, StavSystemu, Uskupeni } from '../system/typy'
import { IkonaTridy, Preskocit, Velitelska, Zpet } from './ikony'
import { sklonuj } from './pomoc'
import { VyberSestavy } from './sestavy'
import './system.css'
import { zbude } from './system.draha'
import type { OvladacSystemu } from './system.ovladac'
import { cenaCesty, cislo, delka, druhTelesa, KOL, pozde, najdiTeleso, pocetLodi, popisStretu, rozkazText, sila, stari, vetaSetkani, vetaTelesa, vSvetelnychMinutach, vyhled, vzdal, zaHodin } from './system.texty'
import { Okno } from './zaklad'

export { vytvorOvladacSystemu, type OvladacSystemu } from './system.ovladac'
const TEMPA: [string, number][] = [['Úsporně', 2.5], ['Běžně', RYCHLOST.let], ['Naplno', RYCHLOST.max]]
const naseUskupeni = (s: StavSystemu) => s.uskupeni.filter(u => u.strana === 'hrac')
const cas = (h: number) => `${String(Math.floor(h) % 24).padStart(2, '0')}:${String(Math.floor((h % 1) * 60 / 5) * 5).padStart(2, '0')}`

/** Tři věci, které musí být vidět pořád: kudy ven, kdo nás honí a kolik zbývá času. */
function Prehled({ o, zbyva }: { o: OvladacSystemu; zbyva: number }) {
  const d0 = o.stav.hlavni.dostihnou, s = o.stav, st = s.system!, u = st.uskupeni.find(x => x.id === s.vybrane), v = vychody(st).map(t => ({ t, d: u ? vzdal(u.poloha, t.poloha) : 0 })).sort((a, b) => a.d - b.d), k = s.kontakty, videt = k.filter(x => !x.ztraceny).length
  const dalsi = (id: string | null, z: string[]) => z[(z.indexOf(id ?? '') + 1) % z.length]
  return (
    <span class="sy-prehled">
      {v.length > 0 && <button class={v.every(x => s.pozde[x.t.id]) ? 'pozde' : ''} onClick={() => o.akce.ukaz(dalsi(s.teleso, v.map(x => x.t.id)))} data-popis="Ukázat Maják, kterým se letí ven.">
        <small>{v.length > 1 ? `${sklonuj(v.length, 'východ', 'východy', 'východů')}, nejblíž` : 'Východ'}</small><b>{v[0].t.jmeno}{s.prilety[v[0].t.id] != null && `, ${zaHodin(s.prilety[v[0].t.id]!)}`}</b></button>}
      <button class={k.length ? 'jejich' : ''} disabled={!k.length} onClick={() => o.akce.ukaz(dalsi(s.kontakt, k.map(x => x.id)))} data-popis="Ukázat, koho vidíme.">
        <small>Soupeř</small><b>{videt ? `vidíme ${sklonuj(videt, 'uskupení', 'uskupení', 'uskupení')}` : k.length ? 'ztratil se nám' : 'zatím nevidíme'}</b></button>
      <span class={'sy-lhuta' + (zbyva < 4 ? ' jejich' : '')} data-popis="Pak se za námi otevře průchod a přiletí to, čemu se silou neubráníme.">
        <small>{zbyva > 0 ? 'Hlavní síly' : 'Hlavní síly letí za námi'}</small><b>{zbyva > 0 ? zaHodin(zbyva) : s.faze !== 'plan' ? 'jsou v systému' : d0 === null ? 'nedostihnou nás' : d0 < 0.3 ? 'mají nás na dostřel' : `dostihnou nás asi ${zaHodin(d0)}`}</b></span>
    </span>
  )
}

/** Zásoba: co je, a šrafovaně kolik z toho sebere rozkaz. */
/** Číslo je, co v nádržích opravdu je; šrafa ukazuje, kolik z toho spolkne dnešní rozkaz. */
function Zasoba({ popis, je, max, ubude = 0, roste = false }: { popis: string; je: number; max: number; ubude?: number; /** samo přibývá */ roste?: boolean }) {
  const p = (x: number) => `${Math.max(0, Math.min(100, (x / max) * 100))}%`
  return (
    <span class={'zasoba' + (je < max * 0.2 ? ' malo' : '')}>
      <em>{popis}</em>
      <span class="drazka"><i style={{ width: p(je - ubude) }} />{ubude > 0.5 && <u style={{ left: p(je - ubude), width: p(ubude) }} />}</span>
      <b>{roste && <i class="plus">+</i>}{Math.round(je)}</b>
    </span>
  )
}

/** Bez motorů sběrače nabírají palivo ze slunečního větru, ale jen do rezervy. */
const sbira = (u: Uskupeni) => (!u.rozkaz || u.rozkaz.typ === 'tise') && u.palivo < PALIVO.sberaceDo
function KartaUskupeni({ o, u }: { o: OvladacSystemu; u: Uskupeni }) {
  const s = o.stav, p = s.predpovedi[u.id], tridy = [...new Set(u.svazy.map(x => x.trida))]
  return (
    <button class={'uskupeni' + (u.rozkaz ? ' zadano' : '')} aria-pressed={u.id === s.vybrane} onClick={() => (u.id === s.vybrane ? o.akce.na(u.id) : o.akce.vybrat(u.id))}
      aria-label={`${u.jmeno}, ${sklonuj(pocetLodi(u), 'loď', 'lodě', 'lodí')}. ${rozkazText(u, s.system!)}`}>
      <span class="us-hlava"><b>{u.jmeno}</b>{u.svazy.some(x => x.vlajkova) && <Velitelska />}<strong>{pocetLodi(u)}</strong></span>
      <span class="us-tridy">{tridy.map(t => <IkonaTridy t={t} />)}</span>
      <Zasoba popis="Palivo" je={u.palivo} max={u.maxPalivo} ubude={Math.max(0, p?.palivo ?? 0)} roste={sbira(u)} />
      <Zasoba popis="Náboje" je={u.naboje} max={u.maxNaboje} />
      <span class="us-rozkaz">{rozkazText(u, s.system!)}</span>
    </button>
  )
}

function Rozkaz({ o }: { o: OvladacSystemu }) {
  const [okno, setOkno] = useState<'sestava' | 'rozdelit' | null>(null)
  const s = o.stav, u = s.system!.uskupeni.find(x => x.id === s.vybrane)
  if (!u) return null
  const p = s.predpovedi[u.id], r = u.rozkaz, prvni = s.uvidi.filter(x => x.uvidi).sort((a, b) => a.zaHodin - b.zaHodin)[0], tempo = r?.typ === 'let' ? r.rychlost ?? RYCHLOST.let : 0
  const cluny = cekajiCluny(s.system!, u.id)
  const manevr = r && r.typ !== 'tise', cil = r ? null : vychody(s.system!).filter(t => t.drzi !== 'souper').sort((a, b) => vzdal(u.poloha, a.poloha) - vzdal(u.poloha, b.poloha))[0] ?? null
  const pozdeCil = cil ? s.pozde[cil.id] ?? '' : '', pozdeR = r && p ? pozde(p.prilet, s.hlavni, r.typ) : ''
  return (
    <div class="sy-rozkaz">
      <p class="veta">
        <b>{rozkazText(u, s.system!)}{p?.prilet != null && r?.typ !== 'stret' ? `, přílet ${zaHodin(p.prilet)}` : ''}.</b>{' '}
        {cluny > 0 && <span class="nasi">Posádky ve člunech: {cluny}. Vylovíme je, když hodinu nezapneme motory.</span>}
        {s.honi && !s.rozhodnuti && <span class="pozor">Dostihnou nás {zaHodin(s.honi.hodin)}. </span>}
        {s.miny && <span class="pozor">Cestou přes miny, čekej ztrátu {s.miny.ztraty[0]} až {sklonuj(s.miny.ztraty[1], 'loď', 'lodě', 'lodí')}. </span>}
        {s.dojde !== null && r && <span class="pozor">Palivo klesne na {s.dojde}. </span>}
        {pozdeR && <span class="pozor">{pozdeR[0].toUpperCase() + pozdeR.slice(1)}. </span>}
        {sbira(u) && !r && <span class="tlum">Bez motorů sběrače doplní palivo do {PALIVO.sberaceDo}. </span>}
        {r?.typ === 'let' && p && p.prilet == null && <span class="pozor">Na zabrzdění nezbude palivo. </span>}
        {!r && s.system!.hodina === 0 && 'Proleť východem dřív, než nás dostihnou. Vyber na mapě, kam letět. '}
        {manevr && prvni ? <span class="uvidi">Že jsme zatočili, uvidí {zaHodin(prvni.zaHodin)}.</span> : manevr && s.uvidi.length > 0 ? <span class="nasi">Odsud nás při tom nikdo neuvidí.</span> : null}
      </p>
      <div class="rada-tl">
        {cil && <button class={'k-vychodu' + (pozdeCil ? ' pozde' : '')} onClick={() => o.akce.rozkaz({ typ: 'majak', teleso: cil.id })}><span>Zamířit k východu{pozdeCil && <small>{pozdeCil}</small>}</span></button>}
        {r?.typ === 'let' && (
          <span class="skupina" role="group" aria-label="Rychlost letu">
            {TEMPA.map(([j, v]) => <button aria-pressed={Math.abs(tempo - v) < 0.6} onClick={() => o.akce.tempo(v)}>{j}</button>)}
          </span>
        )}
        <span class="skupina" role="group" aria-label="Výška cíle nad rovinou soustavy">
          <button aria-label="Níž" onClick={() => o.akce.vyska(-1)}>−</button>
          <span class="udaj" data-popis="Výška cíle ve světelných minutách. Na mapě ji změníš tažením za kroužek nad cílem.">Výška {cislo(r?.typ === 'let' ? r.kam[1] : u.poloha[1])}</span>
          <button aria-label="Výš" onClick={() => o.akce.vyska(1)}>+</button>
        </span>
        <button aria-pressed={r?.typ === 'tise'} onClick={() => o.akce.rozkaz(r?.typ === 'tise' ? null : { typ: 'tise' })} data-popis="Vypnout motory. Letíme dál stejným směrem a uvidí nás jen zblízka.">Tiše</button>
        <button aria-pressed={r?.typ === 'miny'} aria-disabled={u.naboje < NABOJE.miny} onClick={() => { if (u.naboje >= NABOJE.miny) o.akce.rozkaz(r?.typ === 'miny' ? null : { typ: 'miny' }) }} data-popis={`Zabrzdit a položit pole min. Stojí ${NABOJE.miny} nábojů.`}>Miny</button>
        <button onClick={() => setOkno('sestava')} data-popis="Jak uskupení letí a jak vstoupí do boje.">Sestava <b class="nasi">{SESTAVY[u.sestava]?.jmeno ?? 'vlastní'}</b></button>
        {u.svazy.length > 1 && naseUskupeni(s.system!).length < 4 && <button onClick={() => setOkno('rozdelit')}>Rozdělit</button>}
        {s.spojit.map(id => <button onClick={() => o.akce.spoj(id)}>Spojit: {s.system!.uskupeni.find(x => x.id === id)?.jmeno}</button>)}
        {s.honi && !s.rozhodnuti && <button class="pozde" onClick={() => o.akce.rozhodnuti(true)}>Jak jim utéct</button>}
        {r && <button onClick={() => o.akce.rozkaz(null)}>Zrušit rozkaz</button>}
        {s.zpet > 0 && <button class="ikonove" aria-label="Vrátit poslední změnu" onClick={() => o.akce.zpet()}><Zpet /></button>}
      </div>
      {okno === 'sestava' && <Okno nazev={`${u.jmeno}: v jaké sestavě letí`} zavrit={() => setOkno(null)}><VyberSestavy vybrana={u.sestava} svazy={u.svazy} onVyber={id => { o.akce.sestava(id); setOkno(null) }} /></Okno>}
      {okno === 'rozdelit' && <Rozdeleni o={o} u={u} zavrit={() => setOkno(null)} />}
    </div>
  )
}

function Rozdeleni({ o, u, zavrit }: { o: OvladacSystemu; u: Uskupeni; zavrit: () => void }) {
  const [jde, setJde] = useState<string[]>([])
  const n = u.svazy.filter(x => jde.includes(x.id)).reduce((a, x) => a + x.lodi, 0), vse = jde.length === u.svazy.length
  return (
    <Okno nazev="Kdo poletí zvlášť" zavrit={zavrit}>
      <ul class="sy-svazy">
        {u.svazy.map(x => {
          const je = jde.includes(x.id)
          return (
            <li><button class="svaz" aria-pressed={je} onClick={() => setJde(je ? jde.filter(y => y !== x.id) : [...jde, x.id])}>
              <i class="fajfka" aria-hidden="true" /><IkonaTridy t={x.trida} /><span class="sv-popis"><b>{x.jmeno}{x.vlajkova && <Velitelska />}</b><small>{TRIDY[x.trida].jmeno}</small></span><strong>{x.lodi}</strong>
            </button></li>
          )
        })}
      </ul>
      <p class="tlum">{vse ? 'Aspoň jeden svaz musí zůstat.' : 'Palivo a náboje si každý bere s sebou. Spojit se dají, když se zase sejdou.'}</p>
      <button class="zlate velke" disabled={!jde.length || vse} onClick={() => { if (o.akce.rozdel(jde)) zavrit() }}>{jde.length ? `Oddělit ${sklonuj(n, 'loď', 'lodě', 'lodí')}` : 'Vyber svazy'}</button>
    </Okno>
  )
}

const CO: Partial<Record<RozkazPlavby['typ'], string>> = { vyhnout: 'Vyhnout se jim', majak: 'Projít Majákem', doplnit: 'Doplnit zásoby', zakryt: 'Do zákrytu' }
const cena = (p: PredpovedPlavby) => (p.palivo > 0.5 ? `palivo −${Math.round(p.palivo)}` : 'bez paliva')
/** Cena rozkazu; červeně, když po něm zbude jen pár kapek. */
function Cena({ p, u }: { p: PredpovedPlavby; u?: Uskupeni }) { const z = u ? zbude(u, p) : null; return <span class={z !== null ? 'pozor' : ''}>{cena(p)}{z !== null && `, zbude ${z}`}</span> }
function Nabidky({ o, hlavni }: { o: OvladacSystemu; hlavni?: RozkazPlavby['typ'] }) {
  const u = o.stav.system!.uskupeni.find(x => x.id === o.stav.vybrane), plati = (r: RozkazPlavby) => JSON.stringify(u?.rozkaz) === JSON.stringify(r)
  return (
    <div class="sy-nabidka">
      {o.stav.nabidka.filter(n => n.rozkaz.typ !== 'stret').map(({ rozkaz: r, predpoved: p, hodin, pozde }) => (
        <button class={(r.typ === hlavni && !plati(r) && !pozde ? 'zlate' : '') + (pozde ? ' pozde' : '')} aria-pressed={plati(r)} onClick={() => o.akce.rozkaz(plati(r) ? null : r)}>
          <b>{CO[r.typ]}</b><small>{hodin != null && `${zaHodin(hodin)}, `}<Cena p={p} u={u} />{pozde && <em>{pozde}</em>}</small>
        </button>
      ))}
    </div>
  )
}
/** Dvě cesty k témuž soupeři: proletět kolem, nebo srovnat rychlost a bojovat. Obě jsou zároveň nakreslené na mapě. */
function Strety({ o, k }: { o: OvladacSystemu; k: Kontakt }) {
  const u = o.stav.system!.uskupeni.find(x => x.id === o.stav.vybrane)
  return (
    <div class="sy-strety">
      {o.stav.nabidka.filter(n => n.rozkaz.typ === 'stret').map(({ rozkaz: r, predpoved: p, hodin, vynese }) => {
        const prulet = r.typ === 'stret' && !!r.prulet, plati = JSON.stringify(u?.rozkaz) === JSON.stringify(r), v = vetaSetkani(p, k)
        return (
          <button aria-pressed={plati} disabled={hodin === null} onClick={() => o.akce.rozkaz(plati ? null : r)}>
            <b>{prulet ? 'Průlet' : 'Souboj'}</b>
            {hodin === null ? <span>nedohoníme je</span> : <>
              <strong>{zaHodin(hodin)}</strong>
              <span>{prulet ? `${KOL.prulet} kola a letíme dál` : 'do rozhodnutí'}</span>
              <small>{v?.odkud}, <Cena p={p} u={u} /></small>
              {vynese && <small class={vynese.includes('od východu') ? 'pozor' : ''}>{vynese}</small>}
            </>}
          </button>
        )
      })}
    </div>
  )
}

function Karta({ o }: { o: OvladacSystemu }) {
  const s = o.stav, st = s.system!, k = s.kontakt ? s.kontakty.find(x => x.id === s.kontakt) : undefined, t = s.teleso ? najdiTeleso(st, s.teleso) : undefined, u = st.uskupeni.find(x => x.id === s.vybrane)
  if (!k && !t) return null
  const plan = s.faze === 'plan', zavri = <button class="ikonove" aria-label="Zavřít" onClick={() => o.akce.zavritKartu()}>×</button>
  if (k) {
    const vidi = s.uvidi.find(x => x.id === k.id), r = delka(k.rychlost)
    return (
      <aside class="sy-karta jejich-k" data-prekazka>
        <header><h2>{sila(k)}</h2>{zavri}</header>
        <p class="sy-stari"><span dangerouslySetInnerHTML={{ __html: hodiny(k.stari) }} />{k.ztraceny ? 'Naposled viděni' : 'Vidíme je, kde byli'} {stari(k.stari)}{r > 0.3 ? `, ${cislo(r)} světelné minuty za hodinu` : ', stáli na místě'}.</p>
        {k.nejistota > 0.6 && <p class="tlum">Teď mohou být kdekoli v červeném prostoru, nejvýš {vSvetelnychMinutach(k.nejistota)} od odhadu.</p>}
        {u && plan && vidi && <p class="tlum">{vidi.uvidi ? `Náš manévr uvidí ${zaHodin(vidi.zaHodin)}.` : 'Na tuhle dálku nás nevidí.'}</p>}
        {plan && <Strety o={o} k={k} />}
        {plan && <Nabidky o={o} />}
      </aside>
    )
  }
  const z = t!.zasoby, d = u ? vzdal(u.poloha, t!.poloha) : 0
  return (
    <aside class="sy-karta" data-prekazka>
      <header><h2>{t!.jmeno}</h2>{zavri}</header>
      <p class="tlum">{druhTelesa(t!)}, {vSvetelnychMinutach(d)} od nás.</p>
      <p>{vetaTelesa(t!)}</p>
      {z && Object.values(z).some(x => (x ?? 0) >= 1) && <dl class="sy-zasoby">{([['palivo', 'Palivo'], ['naboje', 'Náboje'], ['ocel', 'Ocel']] as const).filter(([j]) => (z[j] ?? 0) >= 1).map(([j, n]) => <div><dt>{n}</dt><dd>{Math.round(z[j]!)}</dd></div>)}</dl>}
      {plan && <Nabidky o={o} hlavni={t!.druh === 'majak' ? 'majak' : 'doplnit'} />}
    </aside>
  )
}

const CESTA_VEN = { pridat: 'Přidat', schovat: 'Schovat se', bit: 'Bít se' }
/** Pronásledování: tři cesty ven, u každé cena a jestli podle předpovědi vyjde. Potom, když nás ztratí, návrat na kurz. */
function Rozhodnuti({ o }: { o: OvladacSystemu }) {
  const s = o.stav, st = s.system!, r = s.rozhodnuti, u = st.uskupeni.find(x => x.id === s.vybrane); if (!r) return null
  const jm = (id?: string) => (id ? najdiTeleso(st, id)?.jmeno ?? '' : '')
  const zbyva = st.lhuta - st.hodina, zbyde = (v: Vychodisko) => (u ? zbude(u, v.celkem ? { ...v.predpoved, palivo: v.celkem.palivo } : v.predpoved) : null)
  if (r.typ === 'volno') return (
    <aside class="sy-karta" data-prekazka>
      <header><h2>Ztratili nás</h2></header>
      {r.pozde ? <p class="pozor">Otáčejí to, ale schovávání stálo moc času. K Majáku {r.pozde}.</p> : <p>Otáčejí to a k Majáku je volno.</p>}
      <div class="sy-nabidka">
        <button class="zlate" data-dal onClick={() => o.akce.rozkaz({ typ: 'majak', teleso: r.teleso })}><b>{jm(r.teleso)}</b><small>{r.predpoved.prilet != null && `${zaHodin(r.predpoved.prilet)}, `}<Cena p={r.predpoved} u={u} /></small></button>
        <button onClick={() => o.akce.rozhodnuti(false)}><b>Zůstat, kde jsme</b></button>
      </div>
    </aside>
  )
  return (
    <aside class="sy-karta jejich-k" data-prekazka>
      <header><h2>{s.honi ? `Dostihnou nás ${zaHodin(s.honi.hodin)}` : 'Dohánějí nás'}</h2></header>
      <p>S dnešním kurzem k Majáku nedoletíme. Co s tím?</p>
      <div class="sy-cesty">
        {r.volby.map(v => (
          <button onClick={() => o.akce.rozkaz(v.rozkaz)}>
            <b>{CESTA_VEN[v.id]}{v.id === 'schovat' && <> za {jm(v.teleso).replace(/^Země$/, 'Zemi')}</>}</b>
            <span>{v.id === 'pridat' ? `Naplno k Majáku${v.predpoved.prilet != null ? `, přílet ${zaHodin(v.predpoved.prilet)}` : ''}.` : v.id === 'schovat' ? `Zatočit za planetu a zmizet jim z očí${v.celkem ? `, k Majáku pak doletíme ${zaHodin(v.celkem.hodin)}` : ''}.` : `Letět jim naproti${v.predpoved.setkani ? `, potkáme se ${zaHodin(v.predpoved.setkani.hodin)}` : ''}.`}</span>
            <small><span class={zbyde(v) !== null ? 'pozor' : ''}>{cenaCesty(v)}{zbyde(v) !== null && `, zbude ${zbyde(v)}`}</span>. <span class={vyhled(v, zbyva).dobre ? v.id === 'bit' ? '' : 'nasi' : 'pozor'}>{vyhled(v, zbyva).text}</span></small>
          </button>
        ))}
      </div>
      <button class="tl" onClick={() => o.akce.rozhodnuti(false)}>Držet kurz</button>
    </aside>
  )
}

function KartaStretu({ o }: { o: OvladacSystemu }) {
  const s = o.stav.system!, st = s.stret!, p = popisStretu(s, st), u = s.uskupeni.find(x => x.id === st.hrac), k = s.kontakty.hrac.find(x => x.id === st.souper)
  return (
    <section class="sy-stret" role="dialog" aria-label={p.nadpis} data-spodek>
      <div>
        <h2>{p.nadpis}</h2>
        <p class="sy-kdo"><b class="nasi">{u?.jmeno} {u ? pocetLodi(u) : ''}</b><b class="jejich">Soupeř {k?.lodi ? (k.lodi[0] === k.lodi[1] ? k.lodi[0] : `${k.lodi[0]} až ${k.lodi[1]}`) : 'neznámé síly'}</b></p>
      </div>
      <ul>{p.vety.map(v => <li>{v}</li>)}</ul>
      <div class="dvojice">
        {o.stav.smiUhnout && <button class="velke" onClick={() => o.akce.uhnout()} data-popis="Uhnout z kurzu a minout je. Jde to jen u průletu a stojí to palivo.">Uhnout</button>}
        <button class="zlate velke" data-dal onClick={() => o.akce.doBoje()}>Na poradu</button>
      </div>
    </section>
  )
}

function Hlaseni({ o }: { o: OvladacSystemu }) {
  const h = o.stav.hlaseni
  return <div class="sy-hlaseni" role="log" aria-live="polite">{h.slice(o.stav.faze === 'plan' ? -3 : -2).map(x => <p key={x.klic} class={x.druh}>{x.kdo && <b>{x.kdo}</b>} {x.text}</p>)}</div>
}

/** Šipky a WASD posouvají mapu; klávesa podle místa, ne podle písmene, ať sedí i na české klávesnici. */
const POSUN: Record<string, [number, number]> = { ArrowLeft: [90, 0], KeyA: [90, 0], ArrowRight: [-90, 0], KeyD: [-90, 0], ArrowUp: [0, 90], KeyW: [0, 90], ArrowDown: [0, -90], KeyS: [0, -90] }

export function System({ o }: { o: OvladacSystemu }) {
  const [, obnov] = useReducer((n: number) => n + 1, 0)
  useEffect(() => { const q = o.odber(() => obnov(0)); obnov(0); return q }, [o])
  useEffect(() => {
    const k = (e: KeyboardEvent) => {
      if (e.ctrlKey || e.metaKey || e.altKey || document.querySelector('.vk .okno[role="dialog"]') || /^(INPUT|TEXTAREA|SELECT)$/.test((e.target as HTMLElement)?.tagName ?? '')) return
      const s = o.stav, nasi = s.system ? naseUskupeni(s.system) : []
      if (e.code === 'Space') { e.preventDefault(); if (e.repeat) return; if (s.faze === 'plan') { if (!s.rozhodnuti) o.akce.hodina() } else if (s.faze === 'pauza') o.akce.pokracovat(); else if (s.faze === 'prehravani') o.akce.preskocit(); else if (s.faze === 'stret') o.akce.doBoje() }
      else if (e.key === 'Escape') { if (s.rozhodnuti) o.akce.rozhodnuti(false); else if (s.kontakt || s.teleso) o.akce.zavritKartu() }
      else if (/^[1-4]$/.test(e.key) && nasi[+e.key - 1]) o.akce.vybrat(nasi[+e.key - 1].id)
      else if (/^[zy]$/i.test(e.key)) o.akce.zpet()
      else if (/^c$/i.test(e.key)) o.akce.cely()
      else if (POSUN[e.code]) { e.preventDefault(); o.akce.posun(...POSUN[e.code]) }
      else return
      e.stopPropagation()
    }
    window.addEventListener('keydown', k, true); return () => window.removeEventListener('keydown', k, true)
  }, [o])
  const s = o.stav, st = s.system
  if (s.faze === 'zavreno' || !st) return null
  if (s.faze === 'nahravani') return <div class="sy-nahravani"><h1>{st.jmeno}</h1><span class="drazka"><i style={{ width: `${s.nahrano * 100}%` }} /></span></div>
  const zbyva = st.lhuta - st.hodina - s.cas, hraje = s.faze === 'prehravani' || s.faze === 'pauza'
  return (
    <>
      <header class="pruh sy-pruh">
        <b class="sy-jmeno">{st.jmeno}</b>
        <span class="sy-cas"><b>{cas(6 + st.hodina + s.cas)}</b> {Math.floor(st.hodina + s.cas) + 1}. hodina</span>
        <Prehled o={o} zbyva={zbyva} />
        <small class="sy-ovladani">Tažení posouvá, pravé tlačítko otáčí, kolečko přibližuje</small>
        <button class="ikonove" onClick={() => o.akce.cely()} data-popis="Ukázat celou soustavu.">Celá mapa</button>
        <button class="ikonove" onClick={() => o.akce.menu()}>Menu</button>
      </header>
      <Hlaseni o={o} />
      {s.faze === 'plan' && s.rozhodnuti ? <Rozhodnuti o={o} /> : <Karta o={o} />}
      {s.faze === 'stret' && st.stret ? <KartaStretu o={o} /> : (
        <footer data-spodek class={'lista sy-lista' + (s.faze === 'plan' && naseUskupeni(st).length < 3 ? ' vedle' : '')}>
          {s.faze === 'plan' && <Rozkaz o={o} />}
          <div class="sy-spodek">
            <div class="sy-karty">{naseUskupeni(st).map(u => <KartaUskupeni o={o} u={u} />)}</div>
            {hraje ? (
              <div class="sy-prehravac">
                <span class="drazka"><i style={{ width: `${s.cas * 100}%` }} /></span>
                <span class="skupina" role="group" aria-label="Rychlost přehrávání">{[1, 2, 4].map(r => <button aria-pressed={s.rychlost === r} onClick={() => o.akce.rychlost(r)}>{r}×</button>)}</span>
                {s.faze === 'pauza' ? <button class="zlate" onClick={() => o.akce.pokracovat()}>Pokračovat</button> : <button onClick={() => o.akce.preskocit()}><Preskocit />{s.dokud ? 'Zastavit' : 'Přeskočit'}</button>}
              </div>
            ) : (
              <div class="sy-letet">
                <button class="zlate velke" onClick={() => o.akce.hodina()} data-popis="Obě strany letí naráz. Zastaví se, když se něco objeví.">Letět hodinu</button>
                <button onClick={() => o.akce.dokud()} data-popis="Hodina za hodinou. Zastaví nový kontakt, střet, změna kurzu soupeře, dolet a docházející palivo.">Letět, dokud se něco nestane</button>
              </div>
            )}
          </div>
        </footer>
      )}
    </>
  )
}
