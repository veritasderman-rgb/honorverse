/** Před 1. kolem: svazy v pásmu, výzbroj, sestava a hlášení průzkumu. Do boje jde kdykoli. */
import { useState } from 'preact/hooks'
import type { Hra } from '../hra/hra'
import { coVidi, prekryv, JMENA_VELIKOSTI, type VelikostKontaktu } from '../jadro'
import { HLADINY_DATA, TRIDY } from '../jadro/data'
import type { Hladina, StavBitvy, Svaz } from '../jadro/typy'
import { vyzbrojSvazu } from '../jadro/vyzbroj'
import { denniZadani } from '../hra/denni'
import { ulozDoMista } from '../hra/rozestaveni'
import { IkonaTridy } from './ikony'
import { lodi } from './pomoc'
import { VyberSestavy } from './sestavy'
import { VyberVyzbroje } from './vyzbroj'
import { Okno } from './zaklad'
import { Karta } from './karta'
import './rozestaveni.css'

const VYSKY: Hladina[] = [1, 0, -1]

function Pruzkum({ stav, dalka }: { stav: StavBitvy; dalka: boolean }) {
  const kontakty = Object.values(coVidi(stav, 'hrac').kontakty)
  const podle = (v: VelikostKontaktu) => kontakty.filter((k) => k.velikost === v)
  const od = kontakty.reduce((a, k) => a + k.lodi[0], 0), po = kontakty.reduce((a, k) => a + k.lodi[1], 0)
  return (
    <>
      {kontakty.length > 0 ? (
        <>
          <p>Kontakty: {kontakty.length}. Odhadem {od} až {po} lodí.</p>
          <ul>
            {(['velky', 'stredni', 'maly'] as const).filter((v) => podle(v).length).map((v) => (
              <li><b>{podle(v).length}×</b> {JMENA_VELIKOSTI[v].toLowerCase()}</li>
            ))}
          </ul>
          <p class="tlum">Třídu a výzbroj poznáš, až se přiblíží do dohledu. Nejdál vidí stíhači.</p>
        </>
      ) : <p>{dalka ? 'Soupeř má stejné lodě jako ty. Kde stojí, uvidíš až v 1. kole.' : 'Soupeře vidíme celého.'}</p>}
      <p class="tlum">V 1. kole nikdo nepálí.</p>
    </>
  )
}

export function Rozestaveni({ hra }: { hra: Hra }) {
  const s = hra.stav, stav = s.bitva as StavBitvy
  const [okno, setOkno] = useState<'sestava' | 'karta' | 'menu' | null>(null)
  const nasi = stav.svazy.filter((x) => x.strana === 'hrac' && x.prilet <= 1)
  const v: Svaz | undefined = nasi.find((x) => x.id === s.vybrany)
  const pres = prekryv(stav, 'hrac')[0]
  const jmeno = (id: string) => nasi.find((x) => x.id === id)?.jmeno ?? id
  const pravidlo = s.denni ? denniZadani(s.denni.datum).pravidlo : null
  const siroko = typeof matchMedia !== 'function' || matchMedia('(min-width: 900px) and (min-height: 501px)').matches
  return (
    <>
      <details class="pruzkum" open={siroko}>
        <summary>Hlášení průzkumu</summary>
        {pravidlo && <p class="pravidlo"><b>{pravidlo.nazev}.</b> {pravidlo.popis}</p>}
        <Pruzkum stav={stav} dalka={!!s.dalka.souboj} />
      </details>
      <section data-spodek class="rozestaveni" aria-label="Rozestavení flotily">
        <div class="r-svazy" role="group" aria-label="Svazy">
          {nasi.map((x) => (
            <button type="button" class="r-svaz" aria-pressed={x.id === s.vybrany} onClick={() => hra.akce.vybrat(x.id === s.vybrany ? null : x.id)}
              data-popis={`${TRIDY[x.trida].jmeno}, ${lodi(x.lode.length)}. ${vyzbrojSvazu(x).jmeno}.`}>
              <IkonaTridy t={x.trida} /><b>{x.jmeno}</b><small>{vyzbrojSvazu(x).jmeno}</small>
            </button>
          ))}
        </div>
        {v ? (
          <div class="r-vybrany">
            <p class="r-jmeno"><b>{v.jmeno}</b> {TRIDY[v.trida].jmeno.toLowerCase()}, {lodi(v.lode.length)}{v.vlajkova && ', vlajková loď'}
              <button type="button" class="r-vic" onClick={() => setOkno('karta')}>Co umí?</button></p>
            <div class="volby r-vysky" role="group" aria-label="Hladina">
              {VYSKY.map((h) => (
                <button type="button" class="volba" aria-pressed={v.hladina === h} data-popis={`${HLADINY_DATA[h].popis} ${HLADINY_DATA[h].slabina}`} onClick={() => hra.akce.hladina(v.id, h)}>
                  <b>{HLADINY_DATA[h].jmeno}</b><small>{HLADINY_DATA[h].kCemu}</small>
                </button>
              ))}
            </div>
            <VyberVyzbroje trida={v.trida} vybrana={v.vyzbroj} onZmena={(id) => hra.akce.vyzbroj(v.id, id)} />
          </div>
        ) : (
          <p class="r-rada">Táhni svazy v modrém pásmu. Vyber svaz a nastav mu hladinu a výzbroj.</p>
        )}
        {pres && <p class="r-varovani" role="status">{jmeno(pres[0])} a {jmeno(pres[1])} stojí přes sebe.</p>}
        <div class="r-akce">
          <button type="button" class="tl" data-zpet onClick={() => hra.stav.tazeni || hra.stav.plavba || hra.stav.denni || hra.stav.dalka.souboj ? setOkno('menu') : hra.akce.doMenu()}>Do menu</button>
          <button type="button" class="tl" onClick={() => setOkno('sestava')}>Sestava</button>
          <button type="button" class="tl" onClick={() => hra.akce.stabRozestavi()} data-popis="Štáb rozmístí svazy a rozdá pestrou výzbroj.">Štáb rozestaví</button>
          <button type="button" class="zlate velke" data-dal aria-disabled={s.dalka.pracuje} onClick={() => hra.akce.zacitKola()}>{s.dalka.souboj ? 'Odeslat' : 'Do boje'}</button>
        </div>
      </section>
      {okno === 'karta' && v && <Karta hra={hra} svaz={v.id} zavrit={() => setOkno(null)} />}
      {okno !== 'karta' && s.zkoumany && <Karta hra={hra} svaz={s.zkoumany} />}
      {okno === 'menu' && (
        <Okno nazev="Odejít do menu?" zavrit={() => setOkno(null)}>
          <p>{s.dalka.souboj ? 'Souboj počká v menu, čas ale běží dál. Neodeslané rozestavení se neuloží.' : 'Tahle bitva se zruší. Uloží se až rozestavení, se kterým vyrazíš do boje.'}</p>
          <div class="dvojice">
            <button type="button" class="tl" onClick={() => hra.akce.doMenu()}>Do menu</button>
            <button type="button" class="zlate" onClick={() => setOkno(null)}>Zůstat</button>
          </div>
        </Okno>
      )}
      {okno === 'sestava' && (
        <Okno nazev="Sestava flotily" zavrit={() => setOkno(null)}>
          <VyberSestavy vybrana={stav.sestavy?.hrac} svazy={nasi} onVyber={(id) => { hra.akce.sestava(id); setOkno(null) }}
            ulozit={(misto) => ulozDoMista(stav, misto)} />
        </Okno>
      )}
    </>
  )
}
