/** Volba výzbroje svazu: tři možnosti, co získám a ztratím, a dostřely vedle sebe. Použije rozestavení i porada před misí. */
import { useState } from 'preact/hooks'
import { TRIDY, VYZBROJ, ZBRANE } from '../jadro/data'
import type { Trida } from '../jadro/typy'
import { dostrelZbrane, vyzbrojSvazu } from '../jadro/vyzbroj'
import { Prirucka } from './prirucka'
import './rozestaveni.css'

/** Tlačítko s příručkou „Lodě a zbraně“: okno si otevře a zavře samo. */
export function TlacitkoPrirucky({ na }: { na?: string }) {
  const [otevreno, setOtevreno] = useState(false)
  return (
    <>
      <button type="button" class="tl" onClick={() => setOtevreno(true)}>Lodě a zbraně</button>
      {otevreno && <Prirucka zavrit={() => setOtevreno(false)} na={na} />}
    </>
  )
}

export function VyberVyzbroje({ trida, vybrana, onZmena }: { trida: Trida; vybrana?: string; onZmena: (id: string) => void }) {
  const moznosti = VYZBROJ[trida], zvolena = vyzbrojSvazu({ trida, vyzbroj: vybrana }).id
  // společné měřítko, ať jdou pruhy porovnat
  const nejdal = Math.max(1, ...moznosti.flatMap((v) => v.zbrane.map((z) => dostrelZbrane(trida, z.zbran, z.dosah, 0))))
  if (moznosti.length < 2) return <p class="tlum">{moznosti[0].popis}</p>
  const ma = (zbran: 'torpedo' | 'miny') => moznosti.some((v) => v.zbrane.some((z) => z.zbran === zbran))
  return (
    <div class="vyzbroje" role="radiogroup" aria-label={`Výzbroj: ${TRIDY[trida].jmeno}`}>
      {moznosti.map((v) => (
        <button type="button" role="radio" class="vyzbroj" aria-checked={v.id === zvolena} onClick={() => onZmena(v.id)}>
          <b>{v.jmeno}</b>
          <span>{v.popis}</span>
          {v.zbrane.map((z) => {
            const d = z.zbran === 'miny' ? 0 : Math.round(dostrelZbrane(trida, z.zbran, z.dosah, 0))
            return (
              <small class="dostrel">
                <em>{ZBRANE[z.zbran].jmeno}{z.zasoba !== undefined && ` ${z.zasoba}×`}</em>
                <i><u style={{ width: `${(d / nejdal) * 100}%` }} /></i>
                <span>{d || 'pole'}</span>
              </small>
            )
          })}
        </button>
      ))}
      {(ma('torpedo') || ma('miny')) && (
        <p class="pravidla">{ma('torpedo') && 'Torpéda: jedna salva za kolo, u držené stanice se dobíjejí. '}{ma('miny') && 'Miny ožijí až příští kolo.'}</p>
      )}
    </div>
  )
}
