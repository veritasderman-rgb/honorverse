/** Živá flotila v rozhraní: jmenovité lodě, karta lodi, hlášení po bitvě, Síň padlých. Data jen přes props. */
import { rys as najdiRys } from '../flotila/rysy'
import type { Jizva, Lod, Postup, ZpravaLodi } from '../flotila/typy'
import { TRIDY } from '../jadro/data'
import type { Smer } from '../jadro/typy'
import { ObrazLode } from './karta'
import { sklonuj } from './pomoc'
import { Okno } from './zaklad'
import './flotila.css'

export type Otevrit = (id: string) => void
const model = (l: Lod) => (l.vlajkova && l.trida === 'bitevni' ? 'vlajka-hrac' : TRIDY[l.trida].model.hrac)
const bitev = (n: number) => sklonuj(n, 'bitva', 'bitvy', 'bitev')
const lodiNepratel = (n: number) => sklonuj(n, 'loď', 'lodě', 'lodí')

/** Kde na bokorysu (příď vpravo) zásah sedí. */
const MISTA: Record<Smer, [number, number]> = { celo: [172, 40], zad: [30, 40], bok: [100, 42], shora: [100, 27], zdola: [96, 55] }
function Silueta({ jizvy }: { jizvy: Jizva[] }) {
  return (
    <svg class="zf-silueta" viewBox="0 0 200 80" role="img" aria-label={`Bokorys lodi, jizev: ${jizvy.length}`}>
      <path class="trup" d="M12 30H52L66 22H92L98 14H112L116 24H150L190 38L188 44L150 56H118L108 66H86L80 56H40L12 50Z" />
      {jizvy.map((j, i) => {
        const [x, y] = MISTA[j.smer], k = jizvy.slice(0, i).filter((a) => a.smer === j.smer).length
        const px = x + (k % 2 ? 1 : -1) * Math.ceil(k / 2) * 17
        return <g><circle cx={px} cy={y} r="8" /><text x={px} y={y + 3.5}>{i + 1}</text></g>
      })}
    </svg>
  )
}

export function KartaLodiOkno({ lod: l, zavrit }: { lod: Lod; zavrit: () => void }) {
  return (
    <Okno nazev={l.jmeno} zavrit={zavrit}>
      <div class={'zf-karta' + (l.stav === 'padla' ? ' padla' : '')}>
        <ObrazLode model={model(l)} cls="zf-portret" />
        <p class="zf-kdo"><b>{l.kapitan}</b><span>{TRIDY[l.trida].jednotne}{l.vlajkova ? ', vlajková loď' : ''}</span></p>
        <p class="tlum">{bitev(l.bitev)}, zničila {lodiNepratel(l.znicila)}{l.po ? `. Jméno po lodi ${l.po}.` : ''}</p>
        {l.konec && <blockquote>„{l.konec.veta}“<cite>{l.konec.kde}, {l.konec.kolo}. kolo</cite></blockquote>}
        {l.rysy.length > 0 && (
          <ul class="zf-rysy">
            {l.rysy.map((id) => { const r = najdiRys(id); return r && <li><b>{r.jmeno}</b><p>{r.ucinek}</p>{r.stin && <p class="jejich">{r.stin}</p>}</li> })}
          </ul>
        )}
        {l.jizvy.length > 0 && (
          <>
            <Silueta jizvy={l.jizvy} />
            <ol class="zf-jizvy">{l.jizvy.map((j) => <li>{j.kde}, {j.kolo}. kolo{j.kdo ? `. Od: ${j.kdo}` : ''}</li>)}</ol>
          </>
        )}
      </div>
    </Okno>
  )
}

/** Svaz jako jmenovité lodě a zbytek číslem. */
export function JmenovaneLode({ lode, svaz, celkem, otevrit }: { lode: Lod[] | undefined; svaz: string; celkem: number; otevrit: Otevrit }) {
  const zive = (lode ?? []).filter((l) => l.svaz === svaz && l.stav === 'slouzi').slice(0, Math.max(0, celkem))
  if (!zive.length) return null
  const dalsi = celkem - zive.length
  return (
    <ul class="zf-lode">
      {zive.map((l) => (
        <li><button class="tl" onClick={() => otevrit(l.id)} aria-label={`Karta lodi ${l.jmeno}`}>
          {l.jmeno}{l.rysy.length > 0 && <i class="rys" title="má rys" />}{l.jizvy.length > 0 && <i class="jizva" title="má jizvu" />}
        </button></li>
      ))}
      {dalsi > 0 && <li class="zf-dalsi">{dalsi === 1 ? 'a 1 další' : dalsi < 5 ? `a ${dalsi} další` : `a ${dalsi} dalších`}</li>}
    </ul>
  )
}

const PORADI = { padla: 0, rys: 1, jizva: 2, zasluha: 3 }
/** Hlášení po bitvě: nejdřív kdo padl, pak rysy, jizvy a nejlepší střelec. */
export function ZpravyLodi({ zpravy, lode, otevrit }: { zpravy: ZpravaLodi[]; lode: Lod[]; otevrit: Otevrit }) {
  const podle = new Map(lode.map((l) => [l.id, l]))
  const serazene = zpravy.filter((z) => podle.has(z.lod)).sort((a, b) => PORADI[a.typ] - PORADI[b.typ])
  const jizvy = serazene.filter((z) => z.typ === 'jizva'), strelec = serazene.filter((z) => z.typ === 'zasluha').sort((a, b) => b.znicila - a.znicila)[0]
  const ukazat = serazene.filter((z) => (z.typ === 'jizva' ? jizvy.indexOf(z) < 3 : z.typ === 'zasluha' ? z === strelec : true))
  if (!ukazat.length) return <p class="zf-nic">Všechny jmenované lodě jsou v pořádku.</p>
  return (
    <>
      <ul class="zf-zpravy">
        {ukazat.map((z) => {
          const l = podle.get(z.lod)!, r = z.typ === 'rys' ? najdiRys(z.rys) : null
          const vylovena = z.typ === 'padla' && l.stav === 'slouzi'
          return (
            <li class={z.typ}>
              <button onClick={() => otevrit(l.id)}>
                <ObrazLode model={model(l)} cls="zf-mala" />
                <span>
                  <b>{l.jmeno}</b>
                  <small>{z.typ === 'padla' ? `${vylovena ? 'Posádka se vrátila ve člunech' : 'Padla'}. Velení: ${l.kapitan}` : z.typ === 'rys' ? `Nový rys: ${r?.jmeno ?? z.rys}` : z.typ === 'jizva' ? 'Nová jizva' : 'Nejlepší střelec'}</small>
                  <span class="veta">{z.typ === 'padla' ? `„${z.veta}“` : z.typ === 'rys' ? r?.zaCo : z.typ === 'jizva' ? `${z.jizva.kde}, ${z.jizva.kolo}. kolo${z.jizva.kdo ? `. Od: ${z.jizva.kdo}` : ''}` : `Zničila ${lodiNepratel(z.znicila)}.`}</span>
                </span>
              </button>
            </li>
          )
        })}
      </ul>
      {jizvy.length > 3 && <p class="tlum">Další nové jizvy: {jizvy.length - 3}.</p>}
    </>
  )
}

export function SinPadlych({ padle, kolik = 8 }: { padle: Postup['padle']; kolik?: number }) {
  if (!padle.length) return null
  return (
    <section class="zf-padli">
      <h3>Síň padlých <span class="tlum">{padle.length}</span></h3>
      <ul>
        {padle.slice(0, kolik).map((p) => <li><b>{p.jmeno}</b><span>{TRIDY[p.trida].jednotne}, {p.kapitan}</span><q>{p.veta}</q></li>)}
      </ul>
    </section>
  )
}
