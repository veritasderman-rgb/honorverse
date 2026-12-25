/** Obrazovky mezi bitvami: mapa cesty, brífink, loděnice, zpráva po misi, epilog. */
import { useEffect, useRef, useState } from 'preact/hooks'
import type { Hra } from '../hra/hra'
import { HODNOSTI, KOUSKY, MISTA, TRIDY, VYLEPSENI } from '../jadro/data'
import type { Misto } from '../jadro/typy'
import { CENA_LODI, MAX_VYLEPSENI, PRAXE_NA_STUPEN } from '../tazeni'
import type { MisePribehu, StavTazeni, SvazTazeni } from '../tazeni/typy'
import { cileMise, osloveni, postava, PRIBEH, rizeni } from './data'
import { IkonaTridy, Velitelska } from './ikony'
import { Portret, Prymky } from './lide'
import { lodi, sklonuj } from './pomoc'
import { Okno } from './zaklad'

const SVETY: Misto[] = ['saturn', 'jupiter', 'mars', 'zeme']
const svazu = (n: number) => sklonuj(n, 'svaz', 'svazy', 'svazů')
const klid = () => matchMedia('(prefers-reduced-motion: reduce)').matches
/** Z loděnice se vrací tam, odkud se přišlo. */
let zBrifinku = false

/** Mise po číslech; z větví se ukáže ta, kterou hráč hrál nebo bude hrát. */
function cesta(t: StavTazeni, dalsi: MisePribehu | null): MisePribehu[] {
  const mise = PRIBEH.mise ?? []
  return [...new Set(mise.map(m => m.cislo))].sort((a, b) => a - b).map(c => {
    const v = mise.filter(m => m.cislo === c)
    return v.find(m => m === dalsi) ?? v.find(m => t.historie.some(h => h.id === m.id)) ?? v[0]
  })
}

function Stav({ t }: { t: StavTazeni }) {
  const [padli, setPadli] = useState(false)
  const n = t.flotila.reduce((a, x) => a + x.lodi, 0), max = t.flotila.reduce((a, x) => a + x.maxLodi, 0)
  return (
    <>
      <dl class="stavy">
        <div><dt>Lodě</dt><dd>{n}<small> z {max}</small></dd></div>
        <div><dt>Ocel</dt><dd>{t.ocel}</dd></div>
        <div><dt>Morálka</dt><dd class={t.moralka < 0 ? 'jejich' : ''}>{t.moralka > 0 ? '+' : ''}{t.moralka}</dd></div>
        <div><dt>Padlí</dt><dd><button class="odkaz" onClick={() => setPadli(true)} aria-label={`Padlí: ${t.padli.length}. Ukázat jména`}>{t.padli.length}</button></dd></div>
      </dl>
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
          const tady = mise.filter(m => m.kapitola === svet)
          return (
            <li class={`svet ${svet}${dalsi?.kapitola === svet ? ' tady' : ''}`}>
              <h2><i class="planeta" aria-hidden="true" />{MISTA[svet].jmeno}</h2>
              <ol>
                {tady.map(m => {
                  const h = [...t.historie].reverse().find(x => x.id === m.id)
                  const stav = m === dalsi ? 'dalsi' : h ? (h.vyhra ? 'vyhra' : 'prohra') : 'ceka'
                  return (
                    <li class={stav} aria-current={stav === 'dalsi' ? 'step' : undefined}>
                      <i class="bod">{m.cislo}</i>
                      <span>
                        <b>{stav === 'ceka' ? <span class="jen-ctecka">Mise před námi</span> : m.nazev}</b>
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
        <span class="trup"><i style={{ width: `${(x.lodi / x.maxLodi) * 100}%` }} /></span>
      </span>
      <span class="sv-cislo"><strong>{x.lodi}</strong><small>z {x.maxLodi}</small><Prymky n={x.zkusenost} popis={HODNOSTI[x.zkusenost]} /></span>
    </>
  )
}

export function Brifink({ hra }: { hra: Hra }) {
  const s = hra.stav, t = s.tazeni!
  const m = rizeni.mise(t)
  if (!m) return null
  const vybrane = t.flotila.filter(x => s.vybrane.includes(x.id))
  const cile = cileMise(m, t, vybrane.length ? vybrane : t.flotila)
  const vedlejsi = cile.filter(c => !c.hlavni)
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
          <ul class="ukoly">{m.ukol.map(u => <li>{osloveni(u, t)}</li>)}</ul>
          {vedlejsi.length > 0 && <>
            <h2>Navíc za odměnu</h2>
            <ul class="ukoly vedlejsi">{vedlejsi.map(c => <li>{osloveni(c.text, t)}{m.odmena.zaCil?.[c.id]?.ocel ? <em> +{m.odmena.zaCil[c.id].ocel} oceli</em> : null}</li>)}</ul>
          </>}
          <div class="rada">
            <Portret p={postava('varga')} cls="maly" />
            <p><b>{postava('varga').jmeno} radí</b>{osloveni(m.rada, t)}</p>
          </div>
        </section>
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
    </div>
  )
}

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
          return (
            <li class="lod">
              <div class="lod-hlava">
                {v ? <Portret p={v} /> : <span class="portret bez"><IkonaTridy t={x.trida} /></span>}
                <div>
                  <h2><IkonaTridy t={x.trida} />{x.jmeno}{x.vlajkova && <Velitelska />}</h2>
                  <p>{v ? v.jmeno : 'Bez velitele'}</p>
                  <p class="tlum">{HODNOSTI[x.zkusenost]} <Prymky n={x.zkusenost} /></p>
                  {v?.kousek && <p class="kousek-jm" data-popis={KOUSKY[v.kousek].popis} tabIndex={0}>Kousek: {KOUSKY[v.kousek].jmeno}</p>}
                  {praxe && <span class="praxe" role="img" aria-label={`Praxe ${x.praxe} z ${praxe}`} data-popis={`Praxe ${x.praxe} z ${praxe}. Pak budou ${HODNOSTI[x.zkusenost + 1].toLowerCase()}.`} tabIndex={0}><i style={{ width: `${Math.min(100, (x.praxe / praxe) * 100)}%` }} /></span>}
                </div>
              </div>
              <div class="lod-stav">
                <strong>{x.lodi}</strong><span>z {lodi(x.maxLodi)}</span>
                <span class="trup"><i style={{ width: `${(x.lodi / x.maxLodi) * 100}%` }} /></span>
              </div>
              <div class="lod-opravy">
                {chybi === 0 ? <p class="tlum">V plném stavu.</p> : t.ocel < cena ? <p class="nema">Na jednu loď chybí {cena - t.ocel} oceli.</p> : <>
                  <button class="tl" onClick={() => hra.akce.oprav(x.id, 1)}>+1 loď<em>{cena} oceli</em></button>
                  {chybi > 1 && (celkem <= t.ocel
                    ? <button class="tl" onClick={() => hra.akce.oprav(x.id, chybi)}>Naplno<em>{celkem} oceli</em></button>
                    : kolik > 1
                      ? <button class="tl" onClick={() => hra.akce.oprav(x.id, kolik)}>+{lodi(kolik)}<em>{kolik * cena} oceli</em></button>
                      : <button class="tl" aria-disabled="true">Naplno<em>chybí {celkem - t.ocel}</em></button>)}
                </>}
              </div>
              <div class="lod-mista">
                {Array.from({ length: MAX_VYLEPSENI }, (_, i) => {
                  const id = x.vylepseni[i]
                  return id
                    ? <span class="misto plne" data-popis={VYLEPSENI[id]?.popis} tabIndex={0}>{VYLEPSENI[id]?.jmeno ?? id}</span>
                    : <button class="misto" onClick={() => setKam(x.id)}>Volné místo</button>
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
            {Object.entries(VYLEPSENI).filter(([id, v]) => !svaz.vylepseni.includes(id) && (!v.tridy || v.tridy.includes(svaz.trida))).map(([id, v]) => {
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

export function Zprava({ hra }: { hra: Hra }) {
  const s = hra.stav, t = s.tazeni!, z = s.zprava!
  const svaz = (jmeno: string) => t.flotila.find(x => x.jmeno === jmeno)
  const posledni = t.historie.at(-1)
  // prohra, po které se mise hraje znovu: flotila zůstala, jak byla
  const opakuje = !z.vyhra && !!posledni && rizeni.mise(t)?.id === posledni.id
  const ztraty = z.zmeny.reduce((a, x) => a + Math.max(0, x.pred - x.po), 0)
  const padli = t.padli.filter(p => p.mise === posledni?.id && z.ztraceno.includes(p.jmeno))
  return (
    <div class="obrazovka zprava">
      <div class="list">
        <h1 class={'vysledek ' + (z.vyhra ? 'vyhra' : 'prohra')}>{z.vyhra ? 'Úkol splněn' : 'Úkol nesplněn'}</h1>
        <ul class="cile-vysledek">
          {z.cile.map(c => <li class={c.splnen ? 'splnen' : 'nesplnen'}><i aria-hidden="true" /><span>{osloveni(c.text, t)}<small>{c.hlavni ? '' : 'navíc, '}{c.splnen ? 'splněno' : 'nesplněno'}</small></span></li>)}
        </ul>
        {opakuje ? <p>Mise se opakuje, ztráty se nepočítají.</p> : <>
        <div class="soucty">
          <p><b class="jejich">{ztraty}</b>ztracených lodí</p>
          <p><b>+{z.ocel}</b>oceli do skladu</p>
        </div>
        <table class="ztraty-svazu">
          <thead><tr><th>Svaz</th><th>Před</th><th>Po</th></tr></thead>
          <tbody>
            {z.zmeny.map(x => {
              const sv = svaz(x.svaz)
              return (
                <tr>
                  <th scope="row">{x.svaz.replace(/: nováčci$/, '')}{x.po > x.pred && <em class="povyseni">přišli nováčci</em>}{x.povyseni && <em class="povyseni">{sv ? `povýšení: ${HODNOSTI[sv.zkusenost].toLowerCase()}` : 'povýšení'}</em>}</th>
                  <td>{x.pred}</td>
                  <td class={x.po < x.pred ? 'jejich' : x.po > x.pred ? 'nasi' : ''}>{x.po}</td>
                </tr>
              )
            })}
          </tbody>
        </table>
        {z.ztraceno.length > 0 && (
          <section class="kdo-padl">
            <h2>Padli</h2>
            <ul>
              {padli.length
                ? padli.map(p => <li><b>{p.velitel ? postava(p.velitel).jmeno : `Posádky svazu ${p.jmeno}`}</b>{p.velitel ? `, svaz ${p.jmeno}` : ''}</li>)
                : z.ztraceno.map(x => <li><b>Svaz {x}</b></li>)}
            </ul>
          </section>
        )}
        </>}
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
            {t.padli.length > 0 && <p class="tlum">Cestou padli: {t.padli.map(x => x.velitel ? postava(x.velitel).jmeno : `posádky svazu ${x.jmeno}`).join(', ')}.</p>}
            <button class="zlate velke" data-dal onClick={e => { e.stopPropagation(); hra.akce.doMenu() }}>Do menu</button>
          </div>
        ) : <button class="tl dalsi-jmeno" data-dal onClick={e => { e.stopPropagation(); setN(k => k + 1) }}>Dál</button>}
      </div>
    </div>
  )
}
