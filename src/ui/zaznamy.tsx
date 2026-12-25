/** Síň slávy, okno denní bitvy a oznámení medailí. */
import { useEffect, useMemo, useState } from 'preact/hooks'
import { bodyBitvy, cesky, datumPraha, denniBitva, denniZadani, textSdileni } from '../hra/denni'
import type { Hra } from '../hra/hra'
import { MEDAILE, type Medaile } from '../hra/medaile'
import { MISTA, TRIDY, VELIKOSTI } from '../jadro/data'
import type { Obtiznost, Strana, Velikost } from '../jadro/typy'
import { PRIBEH } from './data'
import { IkonaTridy } from './ikony'
import { sklonuj } from './pomoc'
import { hlaseni, nacti, postup, serie, type DenniZaznam, type Zaznamy } from './zaznamy.uloziste'
import './zaznamy.css'

export const cislo = (n: number) => n.toLocaleString('cs-CZ')
export const bodu = (n: number) => sklonuj(n, 'bod', 'body', 'bodů')
export const dniPoSobe = (n: number) => sklonuj(n, 'den', 'dny', 'dní')
export const OBTIZNOST: Record<Obtiznost, string> = { lehka: 'Lehká', stredni: 'Střední', tezka: 'Těžká' }
const medaile = (id: string) => MEDAILE.find((m) => m.id === id)

async function zkopiruj(text: string): Promise<boolean> {
  try { await navigator.clipboard.writeText(text); return true } catch { /* bez oprávnění zkusíme starou cestu */ }
  const t = document.createElement('textarea')
  t.value = text
  t.style.cssText = 'position:fixed;opacity:0'
  document.body.append(t)
  t.select()
  let ok = false
  try { ok = document.execCommand('copy') } catch { /* nejde to */ }
  t.remove()
  return ok
}

/** ■□ po kolech jako čtverečky. */
export const Prubeh = ({ p }: { p: string }) => (
  <div class="prubeh" role="img" aria-label={`Kola: ${[...p].filter((x) => x === '■').length} z ${p.length} pro nás`}>
    {[...p].map((x) => <i class={x === '■' ? 'nase' : ''} />)}
  </div>
)

export function Kopirovat({ datum, v, cls }: { datum: string; v: DenniZaznam; cls?: string }) {
  const [stav, setStav] = useState<'ne' | 'ano' | 'ručně'>('ne')
  const text = textSdileni({ datum, vitez: v.vitez, kol: v.kol, body: v.body, prubeh: v.prubeh, serie: serie(nacti(), datum) })
  return (
    <>
      <button class={cls ?? 'tl'} onClick={() => { void zkopiruj(text).then((ok) => setStav(ok ? 'ano' : 'ručně')) }}>
        {stav === 'ano' ? 'Zkopírováno' : 'Zkopírovat výsledek'}
      </button>
      {stav === 'ručně' && <textarea class="k-rucne" readOnly rows={6} aria-label="Výsledek ke zkopírování" value={text} onFocus={(e) => (e.target as HTMLTextAreaElement).select()} />}
    </>
  )
}

export const stavDne = (v: DenniZaznam | undefined) => (!v ? 'Dnes ještě nehráno' : v.stav === 'hotova' ? `Dnes ${bodu(v.body)}` : 'Dnešní pokus nedohraný')

export function OknoDenni({ hra }: { hra: Hra }) {
  const datum = datumPraha(), d = denniZadani(datum), p = d.pravidlo
  const z = nacti(), v = z.denni[datum], n = serie(z, datum)
  const bitva = useMemo(() => denniBitva(datum), [datum])
  const flotila = (s: Strana) => (
    <div class={'d-strana ' + (s === 'hrac' ? 'nasi' : 'jejich')}>
      <span>{s === 'hrac' ? 'Naše' : 'Jejich'}</span>
      {bitva.svazy.filter((x) => x.strana === s).map((x) => (
        <b data-popis={`${x.prilet > 1 ? `Dorazí ve ${x.prilet}. kole. ` : ''}${TRIDY[x.trida].jmeno}, ${x.lode.length} lodí.`} class={x.prilet > 1 ? 'pozdeji' : ''}>
          <IkonaTridy t={x.trida} /><small>{x.lode.length}</small>
        </b>
      ))}
    </div>
  )
  return (
    <>
      <p class="tlum">{cesky(datum)}, den {d.cislo}. {MISTA[d.misto].jmeno}, {OBTIZNOST[d.obtiznost].toLowerCase()} obtížnost, {bitva.maxKol} kol.</p>
      <div class="d-pravidlo"><h3>{p.nazev}</h3><p>{p.popis}</p></div>
      <div class="d-flotily">{flotila('hrac')}{flotila('souper')}</div>
      {v?.stav === 'hotova' && (
        <div class="d-vysledek">
          <b>{bodu(v.body)}</b>
          <span>{v.vitez === 'hrac' ? 'Vítězství' : v.vitez === 'souper' ? 'Porážka' : 'Nerozhodně'} v {v.kol}. kole</span>
          <Prubeh p={v.prubeh} />
        </div>
      )}
      <p class="tlum">
        {!v ? 'Počítá se první pokus. Spotřebuje se, jakmile odehraješ první kolo.' : v.stav === 'hotova' ? 'Započtený pokus máš za sebou. Trénovat můžeš, jak dlouho chceš.' : 'Započtený pokus zůstal nedohraný. Dnes už jen trénink.'}
        {n > 0 && ` Série: ${dniPoSobe(n)} po sobě.`}
      </p>
      {v?.stav === 'hotova' && <Kopirovat datum={datum} v={v} />}
      <button class="zlate velke" onClick={() => { void hra.akce.denni(datum) }}>{v ? 'Trénink' : 'Hrát o body'}</button>
    </>
  )
}

function Odznak({ m, z }: { m: Medaile; z: Zaznamy }) {
  const kdy = z.medaile[m.id], skryta = m.tajna && !kdy
  const ted = m.cil && m.z ? Math.min(m.cil, postup(z)[m.z]) : null
  return (
    <li class={'medaile' + (kdy ? ' ziskana' : '')}>
      <b>{skryta ? 'Tajná medaile' : m.jmeno}</b>
      <span>{skryta ? 'Ukáže se, až ji získáš.' : m.popis}</span>
      {kdy ? <small>{cesky(kdy)}</small> : ted !== null && <small>{cislo(ted)} z {cislo(m.cil!)}<i style={{ width: `${(ted / m.cil!) * 100}%` }} /></small>}
    </li>
  )
}

export function SinSlavy() {
  const z = nacti(), dnes = datumPraha()
  const ziskano = MEDAILE.filter((m) => z.medaile[m.id]).length
  const velikosti = Object.keys(VELIKOSTI) as Velikost[], obtiznosti = Object.keys(OBTIZNOST) as Obtiznost[]
  const dny = Object.entries(z.denni).filter(([, v]) => v.stav === 'hotova').sort(([a], [b]) => b.localeCompare(a)).slice(0, 7)
  const konce = PRIBEH.konce.filter((k) => z.konce[k.id])
  return (
    <>
      <dl class="souhrn">
        <div><dt>Bitev</dt><dd>{cislo(z.bitvy)}</dd></div>
        <div><dt>Výher</dt><dd>{cislo(z.vyhry)}</dd></div>
        <div><dt>Zničených lodí</dt><dd>{cislo(z.zniceno)}</dd></div>
        <div><dt>Denní série</dt><dd>{serie(z, dnes)}<small>nejdelší {Math.max(z.nejSerie, serie(z, dnes))}</small></dd></div>
      </dl>
      <h3>Nejlepší rychlé bitvy</h3>
      {Object.keys(z.nej).length ? (
        <table class="nej-tab">
          <thead><tr><th />{obtiznosti.map((o) => <th scope="col">{OBTIZNOST[o]}</th>)}</tr></thead>
          <tbody>
            {velikosti.map((v) => (
              <tr><th scope="row">{VELIKOSTI[v].jmeno}</th>{obtiznosti.map((o) => { const x = z.nej[`${v}|${o}`]; return <td data-popis={x ? `${cesky(x.datum)}, ${x.kol}. kolo` : undefined}>{x ? cislo(x.body) : '–'}</td> })}</tr>
            ))}
          </tbody>
        </table>
      ) : <p class="tlum">Zatím nic. První dohraná rychlá bitva sem zapíše body.</p>}
      {dny.length > 0 && (
        <>
          <h3>Poslední denní bitvy</h3>
          <ul class="dny">{dny.map(([d, v]) => <li><span>{cesky(d)}, {denniZadani(d).pravidlo.nazev}</span><Prubeh p={v.prubeh} /><b>{cislo(v.body)}</b></li>)}</ul>
        </>
      )}
      <h3>Medaile <span class="tlum">{ziskano} z {MEDAILE.length}</span></h3>
      <ul class="medaile-sit">{MEDAILE.map((m) => <Odznak m={m} z={z} />)}</ul>
      <h3>Konce tažení <span class="tlum">{konce.length} z {PRIBEH.konce.length}</span></h3>
      {konce.length ? <ul class="konce">{konce.map((k) => <li><b>{k.nazev}</b><span>{cesky(z.konce[k.id]!)}</span></li>)}</ul> : <p class="tlum">Žádný. Cesta domů má dvanáct misí.</p>}
    </>
  )
}

export function NoveMedaile({ ids }: { ids: string[] }) {
  if (!ids.length) return null
  return (
    <ul class="nove-medaile" aria-label="Nové medaile">
      {ids.map((id) => { const m = medaile(id); return m && <li><small>Nová medaile</small><b>{m.jmeno}</b><span>{m.popis}</span></li> })}
    </ul>
  )
}

/** Po misi a po tažení: výsledkovou obrazovku kreslí tažení, medaile se ukážou nad ní. */
export function Oznameni({ hra }: { hra: Hra }) {
  const f = hra.stav.faze
  const [zavreno, setZavreno] = useState('')
  const ids = f === 'zprava' || f === 'epilog' ? hlaseni.medaile : []
  const klic = ids.join()
  useEffect(() => { if (!klic) return; const c = setTimeout(() => setZavreno(klic), 9000); return () => clearTimeout(c) }, [klic])
  if (!klic || zavreno === klic) return null
  return (
    <button class="oznameni" onClick={() => setZavreno(klic)} aria-label="Zavřít oznámení">
      <NoveMedaile ids={ids} />
    </button>
  )
}

/** Body bitvy s rozpisem, odkud se vzaly. */
export function Body({ hra }: { hra: Hra }) {
  const b = hra.stav.bitva!, x = bodyBitvy(b), v = hlaseni.vysledek
  return (
    <div class="body-bitvy">
      <div class="soucet"><b>{cislo(x.celkem)}</b><span>{x.celkem === 1 ? 'bod' : x.celkem >= 2 && x.celkem <= 4 ? 'body' : 'bodů'}{v?.rekord ? ', tvůj nový rekord' : ''}</span></div>
      <ul>{x.radky.map((r) => <li><span>{r.text}</span><b>{r.hodnota}</b></li>)}</ul>
    </div>
  )
}
