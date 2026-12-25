/** Rozhovor nad 3D scénou: replika po replice, nakonec volby. */
import { useEffect, useRef, useState } from 'preact/hooks'
import type { Hra } from '../hra/hra'
import { PRIBEH, postava, rizeni } from './data'
import { Portret } from './lide'
import { Drive, minuleVolby } from './volby'

const klid = () => matchMedia('(prefers-reduced-motion: reduce)').matches

export function Rozhovor({ hra }: { hra: Hra }) {
  const s = hra.stav
  const roz = s.rozhovor!
  const repliky = roz.repliky
  const [poloha, setPoloha] = useState({ r: roz, i: 0, n: 0 })
  const { i, n } = poloha.r === roz ? poloha : { i: 0, n: 0 }
  const replika = repliky[i]
  const text = replika?.text ?? ''
  const dopsano = klid() || n >= text.length
  const posledni = i >= repliky.length - 1
  const rozhodnuti = roz.volby.length > 0 && posledni && dopsano
  const volbyOd = useRef(0)
  useEffect(() => { if (rozhodnuti) volbyOd.current = performance.now() }, [roz, rozhodnuti])

  useEffect(() => {
    if (dopsano) return
    const t = setInterval(() => setPoloha(p => ({ r: roz, i: p.r === roz ? p.i : 0, n: (p.r === roz ? p.n : 0) + 2 })), 24)
    return () => clearInterval(t)
  }, [roz, i, dopsano])

  const p = !replika || replika.kdo === 'vypravec' ? null : postava(replika.kdo)
  // zvuk psaní: za každý nově ukázaný znak, vypravěč mlčí
  const napsano = useRef(0)
  useEffect(() => {
    if (p && !klid() && n > napsano.current && n <= text.length + 1) for (let k = napsano.current; k < Math.min(n, text.length); k++) hra.akce.psani()
    napsano.current = Math.min(n, text.length)
  }, [n])

  const dal = () => {
    if (!dopsano) { napsano.current = text.length; setPoloha({ r: roz, i, n: text.length }) }
    else if (!posledni) setPoloha({ r: roz, i: i + 1, n: 0 })
    else if (!roz.volby.length) hra.akce.dal()
  }
  const preskocit = () => {
    if (!roz.volby.length) hra.akce.dal()
    else { napsano.current = 1e6; setPoloha({ r: roz, i: repliky.length - 1, n: 1e6 }) }
  }
  const vypravec = !p
  // u volby se hodí vidět, co hráč rozhodl dřív: na široké obrazovce vedle, jinak na tlačítko
  const [drive, setDrive] = useState(false)
  const minule = rozhodnuti && s.tazeni ? minuleVolby(s.tazeni).length : 0
  const mise = s.tazeni && (roz.klic === 'uvod' || roz.klic === 'pred') ? rizeni.mise(s.tazeni) : null
  const nadpis = mise ? `${mise.cislo}. ${mise.nazev}` : roz.klic === 'prolog' ? PRIBEH.nazev ?? 'Dlouhý návrat' : ''

  return (
    <div class={'rozhovor' + (roz.volby.length && posledni ? ' rozhoduje' : '')} onClick={dal}>
      {nadpis && <h2 class="r-nadpis">{nadpis}</h2>}
      <button class="tl r-menu" data-zpet onClick={e => { e.stopPropagation(); hra.akce.doMenu() }}>Menu</button>
      {minule > 0 && (
        <aside class={'r-drive' + (drive ? ' otevrene' : '')} onClick={e => e.stopPropagation()}>
          <button class="tl" aria-expanded={drive} onClick={() => setDrive(!drive)}>Co jsme rozhodli dřív <b>{minule}</b></button>
          <div><h3>Co jsme rozhodli dřív</h3><Drive t={s.tazeni!} /></div>
        </aside>
      )}
      <div class="r-pas">
        <div class="r-scena">
          <div class={'r-replika' + (vypravec ? ' vypravec' : ' s-' + p!.strana)} key={i}>
            {p && <Portret p={p} cls="r-portret" />}
            <div class="r-telo">
              {p && <p class="r-kdo"><b>{p.jmeno}</b><span>{p.funkce}</span></p>}
              <p class="r-text" aria-hidden="true">
                <span>{dopsano ? text : text.slice(0, n)}</span><span class="skryte">{dopsano ? '' : text.slice(n)}</span>
              </p>
              <p class="jen-ctecka" aria-live="polite">{p ? `${p.jmeno}: ` : ''}{text}</p>
            </div>
          </div>
          {rozhodnuti && (
            <div class="r-volby" role="group" aria-label="Rozhodnutí">
              {roz.volby.map((v, k) => (
                <button class="r-volba" data-volba={k + 1} onClick={e => {
                  e.stopPropagation()
                  // dvojklep na poslední replice nesmí rozhodnout
                  if (performance.now() - volbyOd.current > 350) hra.akce.rozhodni(v.id)
                }}>
                  <kbd>{k + 1}</kbd>
                  <span><b>{v.text}</b>{v.naznak && <small>{v.naznak}</small>}</span>
                </button>
              ))}
            </div>
          )}
          <div class="r-pata">
            <span>{repliky.length > 1 ? `${i + 1} z ${repliky.length}` : ''}</span>
            {!rozhodnuti && (
              <>
                <button class="tl" onClick={e => { e.stopPropagation(); preskocit() }}>Přeskočit</button>
                <button class="tl r-dal" data-dal onClick={e => { e.stopPropagation(); dal() }}>Dál</button>
              </>
            )}
          </div>
        </div>
      </div>
    </div>
  )
}
