/** Obrazovky mezi bitvami: mapa cesty, brífink, loděnice, zpráva po misi, epilog. */
import { useEffect, useRef, useState } from 'preact/hooks'
import type { Hra } from '../hra/hra'
import { HODNOSTI, KOUSKY, MISTA, TRIDY, VYLEPSENI, VYZBROJ } from '../jadro/data'
import type { Misto } from '../jadro/typy'
import { CENA_LODI, MAX_VYLEPSENI, PRAXE_NA_STUPEN } from '../tazeni'
import type { MisePribehu, StavTazeni, SvazTazeni } from '../tazeni/typy'
import { cileMise, osloveni, postava, PRIBEH, rizeni, zadaniMise } from './data'
import { IkonaTridy, Velitelska } from './ikony'
import { Portret } from './lide'
import { okamziky } from './kolo'
import { lodi, sklonuj } from './pomoc'
import { Okno } from './zaklad'
import { Drive, minuleVolby } from './volby'
import { VyberVyzbroje } from './vyzbroj'
import { NoveMedaile } from './zaznamy'
import { hlaseni } from './zaznamy.uloziste'
import { vyzbrojSvazu } from '../jadro/vyzbroj'

const SVETY: Misto[] = ['saturn', 'jupiter', 'mars', 'zeme']
const svazu = (n: number) => sklonuj(n, 'svaz', 'svazy', 'svazů')
const klid = () => matchMedia('(prefers-reduced-motion: reduce)').matches
/** Z loděnice se vrací tam, odkud se přišlo. */
let zBrifinku = false

/** Dvanáct míst na cestě, po třech u každého světa. Z větví se ukáže ta, kterou hráč hrál nebo bude hrát. */
function cesta(t: StavTazeni, dalsi: MisePribehu | null) {
  const mise = PRIBEH.mise ?? []
  return Array.from({ length: 12 }, (_, k) => {
    const cislo = k + 1, v = mise.filter(m => m.cislo === cislo)
    const m = v.find(m => m === dalsi) ?? v.find(m => t.historie.some(h => h.id === m.id)) ?? v[0] ?? null
    return { cislo, m, kapitola: m?.kapitola ?? SVETY[Math.floor(k / 3)] }
  })
}

function Stav({ t }: { t: StavTazeni }) {
  const [padli, setPadli] = useState(false)
  const [volby, setVolby] = useState(false)
  const voleb = minuleVolby(t).length
  const n = t.flotila.reduce((a, x) => a + x.lodi, 0), max = t.flotila.reduce((a, x) => a + x.maxLodi, 0)
  return (
    <>
      <dl class="stavy">
        <div><dt>Lodě</dt><dd>{n}<small> z {max}</small></dd></div>
        <div><dt>Ocel</dt><dd>{t.ocel}</dd></div>
        <div><dt>Padlí</dt><dd><button class="odkaz" onClick={() => setPadli(true)} aria-label={`Padlí: ${t.padli.length}. Ukázat jména`}>{t.padli.length}</button></dd></div>
        {voleb > 0 && <div><dt>Rozhodnutí</dt><dd><button class="odkaz" onClick={() => setVolby(true)} aria-label={`Rozhodnutí: ${voleb}. Ukázat, co přinesla`}>{voleb}</button></dd></div>}
      </dl>
      {t.moralka !== 0 && <p class={'moralka-dal ' + (t.moralka < 0 ? 'jejich' : 'nasi')}>Morálka {t.moralka > 0 ? `+${t.moralka}` : `−${-t.moralka}`} pro příští misi</p>}
      {volby && <Okno nazev="Co jsme rozhodli" zavrit={() => setVolby(false)}><Drive t={t} /></Okno>}
      {padli && (
        <Okno nazev="Padlí" zavrit={() => setPadli(false)}>
          {t.padli.length === 0 ? <p>Zatím nikdo.</p> : (
            <ul class="padli-seznam">{t.padli.map(x => (
              <li>
                <b>{x.velitel ? postava(x.velitel).jmeno : `Posádky svazu ${x.jmeno}`}</b>
                <span>{x.velitel ? `svaz ${x.jmeno}, ` : ''}{PRIBEH.mise.find(m => m.id === x.mise)?.nazev ?? ''}</span>
              </li>
            ))}</ul>
          )}
        </Okno>
      )}
    </>
  )
}

export function Mapa({ hra }: { hra: Hra }) {
  const t = hra.stav.tazeni!
  const dalsi = rizeni.mise(t)
  const mise = cesta(t, dalsi)
  const ref = useRef<HTMLOListElement>(null)
  useEffect(() => { ref.current?.querySelector('.dalsi')?.scrollIntoView({ block: 'center' }) }, [])
  return (
    <div class="obrazovka mapa">
      <header class="ob-hlava">
        <h1>{PRIBEH.nazev ?? 'Dlouhý návrat'}</h1>
        <button class="tl" data-zpet onClick={() => hra.akce.doMenu()}>Menu</button>
      </header>
      <ol class="cesta" aria-label="Cesta od Saturnu k Zemi" ref={ref}>
        {SVETY.map(svet => {
          const tady = mise.filter(x => x.kapitola === svet)
          return (
            <li class={`svet ${svet}${dalsi?.kapitola === svet ? ' tady' : ''}`}>
              <h2><i class="planeta" aria-hidden="true" />{MISTA[svet].jmeno}</h2>
              <ol>
                {tady.map(({ cislo, m }) => {
                  const h = m && [...t.historie].reverse().find(x => x.id === m.id)
                  const stav = m && m === dalsi ? 'dalsi' : h ? (h.vyhra ? 'vyhra' : 'prohra') : 'ceka'
                  return (
                    <li class={stav} aria-current={stav === 'dalsi' ? 'step' : undefined}>
                      <i class="bod">{cislo}</i>
                      <span>
                        <b>{stav === 'ceka' || !m ? <span class="jen-ctecka">Mise před námi</span> : m.nazev}</b>
                        {h && stav !== 'dalsi' && <small>{h.vyhra ? 'splněno' : 'nesplněno'}<em>, ztráty {h.ztraty}</em></small>}
                      </span>
                    </li>
                  )
                })}
              </ol>
            </li>
          )
        })}
      </ol>
      <section class="deska-mise">
        <div class="mise-popis">
          <h2>{dalsi?.nazev ?? 'Cesta je za námi'}</h2>
          {dalsi && <p>{osloveni(dalsi.popisek, t)}</p>}
        </div>
        <Stav t={t} />
        <div class="dvojice">
          <button class="tl" onClick={() => { zBrifinku = false; hra.akce.doLodenice() }}>Loděnice</button>
          {dalsi && <button class="zlate velke" data-dal onClick={() => hra.akce.naBrifink()}>Do mise</button>}
        </div>
      </section>
    </div>
  )
}

function RadekSvazu({ x }: { x: SvazTazeni }) {
  const v = x.velitel ? postava(x.velitel) : null
  return (
    <>
      {v ? <Portret p={v} cls="maly" /> : <span class="portret maly bez"><IkonaTridy t={x.trida} /></span>}
      <span class="sv-popis">
        <b>{x.jmeno}{x.vlajkova && <Velitelska />}</b>
        <small>{TRIDY[x.trida].jmeno}{v ? `, ${v.jmeno}` : ''}</small>
        <small class="sv-stupen">{x.vlajkova && <em>Letí vždy</em>}{HODNOSTI[x.zkusenost]}</small>
        <span class="trup"><i style={{ width: `${(x.lodi / x.maxLodi) * 100}%` }} /></span>
      </span>
      <span class="sv-cislo"><strong>{x.lodi}</strong><small>z {x.maxLodi}</small></span>
    </>
  )
}

/** Rozestavení ze zadání: naši dole, soupeř nahoře, stejně jako po startu kamery. */
function Planek({ t, vybrane }: { t: StavTazeni; vybrane: string[] }) {
  const z = zadaniMise(t, vybrane)
  if (!z) return null
  const kam = z.cile.flatMap(c => c.cil.druh === 'dovest' ? [c.cil.kam] : [])
  const vCas = (x: { prilet?: number }) => !x.prilet || x.prilet <= 1
  const nasi = z.hrac.filter(vCas), oni = z.souper.filter(vCas)
  const pevnost = z.stanice.rezim === 'pevnost'
  // výřez podle toho, co na plánku je (souřadnice bojiště jsou ±720)
  const body = [
    ...[...nasi, ...oni].map(x => [x.poloha[0], x.poloha[1], 45]),
    ...(z.pole ?? []).map(a => [a.poloha[0], a.poloha[1], a.polomer]),
    ...kam.map(k => [k.x, k.z, k.polomer]),
    ...(z.stanice.rezim !== 'zadna' ? [[0, 0, 115]] : []),
  ]
  const od = (i: number) => Math.min(...body.map(b => b[i] - b[2])), po = (i: number) => Math.max(...body.map(b => b[i] + b[2]))
  const strana = Math.max(600, po(0) - od(0), po(1) - od(1)) + 80
  const x0 = (od(0) + po(0) - strana) / 2, y0 = (od(1) + po(1) - strana) / 2
  return (
    <figure class="planek">
      <svg viewBox={`${x0} ${y0} ${strana} ${strana}`} role="img" aria-label={`Plánek rozestavení: našich svazů ${nasi.length}, jejich ${oni.length}.`}>
        <rect class="okraj" x={x0} y={y0} width={strana} height={strana} rx="24" />
        {z.pole?.map(a => <circle class="pole" cx={a.poloha[0]} cy={a.poloha[1]} r={a.polomer} />)}
        {kam.map(k => <circle class="kam" cx={k.x} cy={k.z} r={k.polomer} />)}
        {z.stanice.rezim !== 'zadna' && <path class={'st ' + z.stanice.drzi} d={pevnost ? 'M0-110 110 0 0 110-110 0Z' : 'M0-55 55 0 0 55-55 0Z'} />}
        {oni.map(x => <path class="oni" transform={`translate(${x.poloha[0]} ${x.poloha[1]})`} d="M-30-24H30L0 32Z" />)}
        {nasi.map(x => <path class={x.trida === 'transporty' ? 'nasi transport' : 'nasi'} transform={`translate(${x.poloha[0]} ${x.poloha[1]})`} d={x.trida === 'transporty' ? 'M-24-24H24V24H-24Z' : 'M-30 24H30L0-32Z'} />)}
      </svg>
      <figcaption>
        <span class="l-nasi">naši</span><span class="l-oni">soupeř</span>
        {z.pole?.length ? <span class="l-pole">asteroidy</span> : null}
        {kam.length ? <span class="l-kam">sem doletět</span> : null}
        {z.stanice.rezim !== 'zadna' && <span class="l-st">{pevnost ? 'pevnost' : 'stanice'}</span>}
      </figcaption>
    </figure>
  )
}

export function Brifink({ hra }: { hra: Hra }) {
  const s = hra.stav, t = s.tazeni!
  const m = rizeni.mise(t)
  const [zbrojim, setZbrojim] = useState<string | null>(null)
  if (!m) return null
  const zbroj = t.flotila.find(x => x.id === zbrojim)
  const vybrane = t.flotila.filter(x => s.vybrane.includes(x.id))
  const cile = cileMise(m, t, vybrane.length ? vybrane : t.flotila)
  const vedlejsi = cile.filter(c => !c.hlavni), hlavniCile = cile.filter(c => c.hlavni).map(c => c.text)
  const sila = vybrane.reduce((a, x) => a + x.lodi, 0)
  const plno = vybrane.length >= m.mist
  return (
    <div class="obrazovka brifink">
      <header class="ob-hlava">
        <h1>{m.cislo}. {m.nazev}</h1>
        <button class="tl" data-zpet onClick={() => hra.akce.naMapu()}>Na mapu</button>
      </header>
      <div class="ob-telo">
        <section class="zadani">
          <p class="kde">{MISTA[m.misto].jmeno}. {osloveni(m.popisek, t)}</p>
          <h2>Úkol</h2>
          <ul class="ukoly">{(m.ukol.length ? m.ukol : hlavniCile).map(u => <li>{osloveni(u, t)}</li>)}</ul>
          {vedlejsi.length > 0 && <>
            <h2>Navíc za odměnu</h2>
            <ul class="ukoly vedlejsi">{vedlejsi.map(c => <li>{osloveni(c.text, t)}{m.odmena.zaCil?.[c.id]?.ocel ? <em> +{m.odmena.zaCil[c.id].ocel} oceli</em> : null}</li>)}</ul>
          </>}
          <div class="rada">
            <Portret p={postava('varga')} cls="maly" />
            <p><b>{postava('varga').jmeno} radí</b>{osloveni(m.rada, t)}</p>
          </div>
        </section>
        <Planek t={t} vybrane={s.vybrane} />
        <section class="vyber-svazu">
          <h2>Kdo poletí <span>{vybrane.length} z {svazu(m.mist)}</span></h2>
          <ul>
            {t.flotila.map(x => {
              const je = s.vybrane.includes(x.id)
              const nejde = je ? x.vlajkova : plno || x.lodi === 0
              return (
                <li>
                  <button class={'svaz' + (x.vlajkova ? ' povinny' : '')} aria-pressed={je} aria-disabled={nejde}
                    data-popis={x.vlajkova ? 'Vlajkový svaz letí vždy.' : undefined}
                    onClick={() => { if (!nejde) hra.akce.prepniSvaz(x.id) }}>
                    <i class="fajfka" aria-hidden="true" /><RadekSvazu x={x} />
                  </button>
                  {je && VYZBROJ[x.trida].length > 1 && (
                    <button class="vyzbroj-svazu" onClick={() => setZbrojim(x.id)} aria-label={`Výzbroj svazu ${x.jmeno}: ${vyzbrojSvazu(x).jmeno}. Změnit`}>
                      <small>Výzbroj</small><b>{vyzbrojSvazu(x).jmeno}</b>
                    </button>
                  )}
                </li>
              )
            })}
          </ul>
        </section>
      </div>
      <footer class="ob-pata">
        <p><b>{lodi(sila)}</b> {vybrane.length === 0 ? 'Vyber aspoň jeden svaz.' : plno ? 'Mise je plná.' : `Vejde se ještě ${svazu(m.mist - vybrane.length)}.`}</p>
        <button class="tl" onClick={() => { zBrifinku = true; hra.akce.doLodenice() }}>Loděnice</button>
        <button class="zlate velke" data-dal disabled={!vybrane.length} onClick={() => { void hra.akce.zacitMisi() }}>Do boje</button>
      </footer>
      {zbroj && (
        <Okno nazev={`Výzbroj: ${zbroj.jmeno}`} zavrit={() => setZbrojim(null)}>
          <p class="tlum">{TRIDY[zbroj.trida].jmeno}. Přezbrojení nic nestojí a platí, dokud ho nezměníš.</p>
          <VyberVyzbroje trida={zbroj.trida} vybrana={zbroj.vyzbroj} onZmena={id => { hra.akce.vyzbrojMise(zbroj.id, id); setZbrojim(null) }} />
        </Okno>
      )}
    </div>
  )
}

const vylepseniPro = (x: SvazTazeni) => Object.entries(VYLEPSENI).filter(([id, v]) => !x.vylepseni.includes(id) && (!v.tridy || v.tridy.includes(x.trida)))

export function Lodenice({ hra }: { hra: Hra }) {
  const t = hra.stav.tazeni!
  const [kam, setKam] = useState<string | null>(null)
  const svaz = t.flotila.find(x => x.id === kam)
  return (
    <div class="obrazovka lodenice">
      <header class="ob-hlava">
        <h1>Loděnice</h1>
        <p class="zustatek" aria-live="polite">Ocel <b>{t.ocel}</b></p>
        <button class="tl" data-zpet onClick={() => { if (zBrifinku) hra.akce.naBrifink(); else hra.akce.naMapu() }}>{zBrifinku ? 'K misi' : 'Na mapu'}</button>
      </header>
      <ul class="dok">
        {t.flotila.map(x => {
          const v = x.velitel ? postava(x.velitel) : null
          const chybi = x.maxLodi - x.lodi
          const cena = CENA_LODI[x.trida]
          const celkem = rizeni.cenaOpravy(x)
          const kolik = Math.min(chybi, Math.floor(t.ocel / cena))
          const praxe = x.zkusenost < 3 ? PRAXE_NA_STUPEN[x.zkusenost] : null
          const nabidka = vylepseniPro(x).sort((a, b) => a[1].cena - b[1].cena)
          return (
            <li class="lod">
              <div class="lod-hlava">
                {v ? <Portret p={v} /> : <span class="portret bez"><IkonaTridy t={x.trida} /></span>}
                <div>
                  <h2><IkonaTridy t={x.trida} />{x.jmeno}{x.vlajkova && <Velitelska />}</h2>
                  <p>{v ? v.jmeno : 'Bez velitele'}</p>
                  <p class="stupen" aria-label={`${HODNOSTI[x.zkusenost]}, stupeň ${x.zkusenost} ze 3`}>{HODNOSTI[x.zkusenost]} <span aria-hidden="true">{[1, 2, 3].map(i => <i class={i <= x.zkusenost ? 'plny' : ''} />)}</span></p>
                  {v?.kousek && <p class="kousek-jm" data-popis={KOUSKY[v.kousek].popis} tabIndex={0}>Kousek: {KOUSKY[v.kousek].jmeno}</p>}
                  {praxe && <span class="praxe-radek" data-popis={`Praxe z misí. Po naplnění postoupí na stupeň ${HODNOSTI[x.zkusenost + 1]}.`} tabIndex={0}>
                    <span class="praxe" aria-hidden="true"><i style={{ width: `${Math.min(100, (x.praxe / praxe) * 100)}%` }} /></span>
                    <small>praxe {x.praxe} z {praxe}</small>
                  </span>}
                </div>
              </div>
              <div class="lod-stav">
                <strong>{x.lodi}</strong><span>z {lodi(x.maxLodi)}</span>
                <span class="trup"><i style={{ width: `${(x.lodi / x.maxLodi) * 100}%` }} /></span>
              </div>
              {chybi > 0 && <div class="lod-opravy">
                {t.ocel < cena ? <p class="nema">Na jednu loď chybí {cena - t.ocel} oceli.</p> : <>
                  <button class="tl" onClick={() => hra.akce.oprav(x.id, 1)}>+1 loď<em>{cena} oceli</em></button>
                  {chybi > 1 && (celkem <= t.ocel
                    ? <button class="tl" onClick={() => hra.akce.oprav(x.id, chybi)}>Naplno<em>{celkem} oceli</em></button>
                    : kolik > 1
                      ? <button class="tl" onClick={() => hra.akce.oprav(x.id, kolik)}>+{lodi(kolik)}<em>{kolik * cena} oceli</em></button>
                      : <button class="tl" aria-disabled="true">Naplno<em>chybí {celkem - t.ocel}</em></button>)}
                </>}
              </div>}
              <div class="lod-mista">
                {Array.from({ length: MAX_VYLEPSENI }, (_, i) => {
                  const id = x.vylepseni[i]
                  return id
                    ? <span class="misto plne" data-popis={VYLEPSENI[id]?.popis} tabIndex={0}>{VYLEPSENI[id]?.jmeno ?? id}</span>
                    : <button class="misto" onClick={() => setKam(x.id)}>{(() => {
                      const n = nabidka[i - x.vylepseni.length]
                      return n ? <><b>{n[1].jmeno}</b><small>{n[1].cena > t.ocel ? `chybí ${n[1].cena - t.ocel} oceli` : `${n[1].cena} oceli`}</small></> : 'Volné místo'
                    })()}</button>
                })}
              </div>
            </li>
          )
        })}
      </ul>
      {svaz && (
        <Okno nazev={`Vylepšení: ${svaz.jmeno}`} zavrit={() => setKam(null)}>
          <p>Ve skladu {t.ocel} oceli.</p>
          <ul class="nabidka-vylepseni">
            {vylepseniPro(svaz).map(([id, v]) => {
              const chybi = v.cena - t.ocel
              return (
                <li>
                  <button aria-disabled={chybi > 0} onClick={() => { if (chybi <= 0) { hra.akce.vylepsi(svaz.id, id); setKam(null) } }}>
                    <span><b>{v.jmeno}</b><small>{v.popis}</small></span>
                    <span class="cena"><b>{v.cena}</b><small>{chybi > 0 ? `chybí ${chybi}` : 'oceli'}</small></span>
                  </button>
                </li>
              )
            })}
          </ul>
        </Okno>
      )}
    </div>
  )
}

/** Proč mise nevyšla: nejtěžší chvíle celé bitvy, transporty mají přednost, protože na nich úkol stál. */
function procNevysla(hra: Hra) {
  const v = hra.stav.historie.flatMap(k => okamziky(k).filter(o => o.druh === 'jejich').map(o => {
    const transport = k.pred.svazy.find(x => x.id === o.svaz)?.trida === 'transporty'
    return { ...o, kolo: k.kolo, transport, vaha: o.vaha * (transport ? 6 : 1) }
  })).sort((a, b) => b.vaha - a.vaha)[0]
  return v ? <p class="proc-nevysla"><b>{v.kolo}. kolo.</b> {v.text} {v.proc}{v.transport && ' Příště u transportů nech křídlo, které je kryje.'}</p> : null
}

export function Zprava({ hra }: { hra: Hra }) {
  const s = hra.stav, t = s.tazeni!, z = s.zprava!
  const svaz = (jmeno: string) => t.flotila.find(x => x.jmeno === jmeno)
  const posledni = t.historie.at(-1)
  // prohra, po které se mise hraje znovu: flotila zůstala, jak byla
  const opakuje = !z.vyhra && !!posledni && rizeni.mise(t)?.id === posledni.id
  // posila přijde jako zvláštní řádek „Jméno: nováčci“, v tabulce patří k řádku svazu
  const radky = z.zmeny.filter(x => !x.svaz.endsWith(': nováčci')).map(x => ({ ...x, novacci: 0 }))
  for (const n of z.zmeny.filter(x => x.svaz.endsWith(': nováčci'))) {
    const jmeno = n.svaz.replace(/: nováčci$/, ''), r = radky.find(x => x.svaz === jmeno)
    if (r) { r.novacci = n.po - n.pred; r.po += r.novacci }
    else radky.push({ ...n, svaz: jmeno, novacci: n.po - n.pred })
  }
  const padli = t.padli.filter(p => p.mise === posledni?.id && z.ztraceno.includes(p.jmeno))
  // vzbouřený svaz nepadl, jen odletěl: patří jinam než mezi mrtvé
  const odesli = z.ztraceno.filter(x => !padli.some(p => p.jmeno === x))
  const ztraty = z.zmeny.reduce((a, x) => a + (odesli.includes(x.svaz) ? 0 : Math.max(0, x.pred - x.po)), 0)
  return (
    <div class="obrazovka zprava">
      <div class="list">
        <h1 class={'vysledek ' + (z.vyhra ? 'vyhra' : 'prohra')}>{z.vyhra ? 'Úkol splněn' : 'Úkol nesplněn'}</h1>
        <ul class="cile-vysledek">
          {z.cile.map(c => <li class={c.splnen ? 'splnen' : 'nesplnen'}><i aria-hidden="true" /><span>{osloveni(c.text, t)}<small>{c.hlavni ? '' : 'navíc, '}{c.splnen ? 'splněno' : 'nesplněno'}</small></span></li>)}
        </ul>
        {!z.vyhra && procNevysla(hra)}
        {opakuje ? <p>Mise se opakuje, ztráty se nepočítají.</p> : <>
        <div class="soucty">
          <p><b class="jejich">{ztraty}</b>naše ztráty</p>
          <p><b>+{z.ocel}</b>oceli do skladu</p>
        </div>
        <table class="ztraty-svazu">
          <thead><tr><th>Svaz</th><th>Před</th><th>Po</th></tr></thead>
          <tbody>
            {radky.map(x => {
              const sv = svaz(x.svaz)
              return (
                <tr>
                  <th scope="row">{x.svaz}{x.novacci > 0 && <em class="povyseni">doplnili nováčci: {x.novacci}</em>}{x.povyseni && <em class="povyseni">{sv ? `povýšení: ${HODNOSTI[sv.zkusenost].toLowerCase()}` : 'povýšení'}</em>}</th>
                  <td>{x.pred}</td>
                  <td class={x.po < x.pred ? 'jejich' : x.po > x.pred ? 'nasi' : ''}>{x.po}</td>
                </tr>
              )
            })}
          </tbody>
        </table>
        {padli.length > 0 && (
          <section class="kdo-padl">
            <h2>Padli</h2>
            <ul>{padli.map(p => <li><b>{p.velitel ? postava(p.velitel).jmeno : `Posádky svazu ${p.jmeno}`}</b>{p.velitel ? `, svaz ${p.jmeno}` : ''}</li>)}</ul>
          </section>
        )}
        {odesli.length > 0 && (
          <section class="kdo-padl">
            <h2>Odletěli od nás</h2>
            <ul>{odesli.map(x => <li><b>Svaz {x}</b></li>)}</ul>
          </section>
        )}
        </>}
        <NoveMedaile ids={hlaseni.medaile} />
        <div class="dvojice">
          {!z.vyhra && <button class="tl" onClick={() => hra.akce.znovuMisi()}>Zkusit znovu</button>}
          <button class="zlate velke" data-dal onClick={() => hra.akce.dalsiKolo()}>Pokračovat</button>
        </div>
      </div>
    </div>
  )
}

export function Epilog({ hra }: { hra: Hra }) {
  const t = hra.stav.tazeni!
  const konec = rizeni.konec(t)
  const lide = konec?.epilog ?? []
  const [n, setN] = useState(klid() ? 1e3 : 0)
  const hotovo = n >= lide.length
  useEffect(() => { if (hotovo) return; const c = setTimeout(() => setN(k => k + 1), n ? 3400 : 1600); return () => clearTimeout(c) }, [n, hotovo])
  useEffect(() => {
    if (n) document.querySelector(hotovo ? '.vk .konec-cesty' : '.vk .epilog li:last-of-type')?.scrollIntoView({ block: 'nearest', behavior: klid() ? 'auto' : 'smooth' })
  }, [n])
  return (
    <div class="obrazovka epilog" onClick={() => setN(k => k + 1)}>
      <div class="list">
        <h1>{konec?.nazev ?? 'Konec'}</h1>
        <ul>
          {lide.slice(0, n).map(e => {
            const p = postava(e.kdo)
            return <li><Portret p={p} cls="maly" /><p><b>{p.jmeno}</b>{e.text}</p></li>
          })}
        </ul>
        {hotovo ? (
          <div class="konec-cesty">
            <NoveMedaile ids={hlaseni.medaile} />
            {t.padli.length > 0 && <p class="tlum">Cestou padli: {t.padli.map(x => x.velitel ? postava(x.velitel).jmeno : `posádky svazu ${x.jmeno}`).join(', ')}.</p>}
            <button class="zlate velke" data-dal onClick={e => { e.stopPropagation(); hra.akce.doMenu() }}>Do menu</button>
          </div>
        ) : <button class="tl dalsi-jmeno" data-dal onClick={e => { e.stopPropagation(); setN(k => k + 1) }}>Dál</button>}
      </div>
    </div>
  )
}
