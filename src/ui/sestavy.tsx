/** Výběr sestavy flotily: osm hotových s obrázkem shora a z boku a tři vlastní. */
import { useState } from 'preact/hooks'
import { MIST_VLASTNICH, nactiSestavy } from '../hra/rozestaveni'
import type { Hra } from '../hra/hra'
import { PORADI_SESTAV, SESTAVY, schema, type DataSestavy } from '../jadro/sestavy'
import type { Trida } from '../jadro/typy'
import { Okno } from './zaklad'
import './rozestaveni.css'

type Clen = { id?: string; trida: Trida; vlajkova?: boolean; lode?: number[] }

function Schema({ sestava, svazy }: { sestava: DataSestavy; svazy: readonly Clen[] }) {
  const body = schema(sestava, svazy)
  return (
    <span class="schema" aria-hidden="true">
      <svg viewBox="0 0 100 100">
        {body.map((b) => <circle class={b.vlajkova ? 'vlajka' : ''} cx={5 + b.shora[0] * 90} cy={5 + b.shora[1] * 90} r={Math.max(2.5, b.polomer * 70)} />)}
      </svg>
      <svg viewBox="0 0 50 100">
        {[17, 50, 83].map((y) => <line x1="0" x2="50" y1={y} y2={y} />)}
        {body.map((b) => <circle class={b.vlajkova ? 'vlajka' : ''} cx={5 + b.bok[0] * 40} cy={b.bok[1] * 100} r="3.5" />)}
      </svg>
    </span>
  )
}

const jmena = (ids: readonly string[]) => ids.map((id) => SESTAVY[id as keyof typeof SESTAVY]?.jmeno ?? id).join(', ')

export function VyberSestavy({ vybrana, svazy, onVyber, ulozit }: {
  vybrana?: string; svazy: readonly Clen[]; onVyber: (id: string) => void
  /** uložit dnešní rozestavení na místo 0..2; bez toho se jen vybírá */
  ulozit?: (misto: number) => void
}) {
  const [, obnov] = useState(0)
  const { vlastni } = nactiSestavy()
  const karta = (d: DataSestavy) => (
    <button type="button" class="sestava" aria-pressed={vybrana === d.id} data-popis={d.vlastni ? undefined : `Slabina: ${d.slabina}`} onClick={() => onVyber(d.id)}>
      <b>{d.jmeno}</b>
      <Schema sestava={d} svazy={svazy} />
      <span class="vyhoda">{d.vlastni ? d.kCemu : d.vyhoda}</span>
      {!d.vlastni && <span>{d.kCemu}</span>}
      {/* sklon změřený v bitvách, ne jistota */}
      {!!(d.porazi.length || d.prohrava.length) && <span class="sklon">{[d.porazi.length && `Porazí: ${jmena(d.porazi)}`, d.prohrava.length && `Prohrává s: ${jmena(d.prohrava)}`].filter(Boolean).join(' · ')}</span>}
    </button>
  )
  return (
    <>
      <div class="sestavy">{PORADI_SESTAV.map((id) => karta(SESTAVY[id]))}</div>
      {(ulozit || vlastni.some(Boolean)) && (
        <>
          <h3>Vlastní sestavy</h3>
          <div class="vlastni-sestavy">
            {Array.from({ length: MIST_VLASTNICH }, (_, i) => (
              <div>
                {vlastni[i] ? karta(vlastni[i]!) : <p class="tlum">Místo {i + 1} je volné.</p>}
                {ulozit && <button type="button" class="tl" onClick={() => { ulozit(i); obnov((n) => n + 1) }}>{vlastni[i] ? 'Přepsat' : 'Uložit dnešní'}</button>}
              </div>
            ))}
          </div>
        </>
      )}
    </>
  )
}

/** Do bitvy: přeřazení flotily do sestavy. Platí jako rozkaz na toto kolo, jde vrátit. */
export function TlacitkoSestavy({ hra }: { hra: Hra }) {
  const [otevreno, setOtevreno] = useState(false)
  const stav = hra.stav.bitva
  if (!stav || hra.stav.faze !== 'planovani') return null
  return (
    <>
      <button type="button" class="tl" onClick={() => setOtevreno(true)} data-popis="Přeřadit flotilu do připravené sestavy. Trvá to kolo.">Sestava</button>
      {otevreno && (
        <Okno nazev="Přeřadit do sestavy" zavrit={() => setOtevreno(false)}>
          <VyberSestavy vybrana={stav.sestavy?.hrac} svazy={stav.svazy.filter((s) => s.strana === 'hrac' && s.stav === 'boj' && s.prilet <= stav.kolo)}
            onVyber={(id) => { hra.akce.sestava(id); setOtevreno(false) }} />
        </Okno>
      )}
    </>
  )
}
