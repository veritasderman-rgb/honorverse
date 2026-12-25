import { useState } from 'preact/hooks'
import type { Hra } from '../hra/hra'
import { MISTA, TRIDY, VELIKOSTI } from '../jadro/data'
import type { Misto, Obtiznost, Trida, Velikost } from '../jadro/typy'
import { IkonaTridy, Zvuk } from './ikony'
import { lodi, lodiSestavy } from './pomoc'
import { NastaveniZvuku, Okno } from './zaklad'
import { KROKY } from './pruvodce'
import { PRIBEH, rizeni } from './data'
import type { StavTazeni } from '../tazeni/typy'

const OBTIZNOSTI: [Obtiznost, string, string][] = [
  ['lehka', 'Lehká', 'Soupeř chybuje a své plány neskrývá.'],
  ['stredni', 'Střední', 'Soupeř velí rozumně. Část plánů neuvidíš.'],
  ['tezka', 'Těžká', 'Soupeř velí tvrdě a většinu plánů skrývá.'],
]
const RADA: Trida[] = ['bitevni', 'krizniky', 'fregaty', 'torpedovci', 'stihaci']

export function Menu({ hra }: { hra: Hra }) {
  const n = hra.stav.nastaveni
  const [okno, setOkno] = useState<'sestava' | 'jak' | 'zvuk' | 'nove' | null>(null)
  const u = hra.stav.ulozene
  const [volba, setVolba] = useState<{ obtiznost: Obtiznost; osloveni: StavTazeni['osloveni'] }>({ obtiznost: u?.obtiznost ?? 'stredni', osloveni: u?.osloveni ?? 'Admirále' })
  const mise = u ? rizeni.mise(u) : null
  const vychozi = VELIKOSTI[n.velikost].sestava
  const sestava = n.sestava?.length === vychozi.length ? n.sestava : vychozi
  const dalsi = (i: number) => {
    const s = [...sestava]
    s[i] = RADA[(RADA.indexOf(s[i]) + 1) % RADA.length]
    hra.akce.nastavit({ sestava: s })
  }
  return (
    <div class="menu">
      <h1 class="nazev">Velkoadmirál</h1>
      <div class="deska">
        <section class="m-tazeni" aria-label="Tažení">
          <h2>{PRIBEH.nazev ?? 'Dlouhý návrat'}</h2>
          <p>{u ? (mise ? `Mise ${mise.cislo}: ${mise.nazev}` : 'Cesta je dokončená.') : 'Tažení: dvanáct misí od Saturnu domů.'}</p>
          {u ? (
            <div class="dvojice">
              <button class="tl" onClick={() => setOkno('nove')}>Nové tažení</button>
              <button class="zlate velke" data-dal onClick={() => hra.akce.pokracovat()}>Pokračovat</button>
            </div>
          ) : <button class="zlate velke" data-dal onClick={() => setOkno('nove')}>Začít tažení</button>}
        </section>
        <section class="m-bitva" aria-label="Rychlá bitva">
          <h2>Rychlá bitva</h2>
          <div class="volby velikosti" role="group" aria-label="Velikost bitvy">
            {(Object.keys(VELIKOSTI) as Velikost[]).map(v => (
              <button class="volba" aria-pressed={n.velikost === v} data-popis={`${VELIKOSTI[v].popis}. ${lodi(lodiSestavy(VELIKOSTI[v].sestava, v))} na stranu.`}
                onClick={() => hra.akce.nastavit({ velikost: v, sestava: undefined })}>
                <b>{VELIKOSTI[v].jmeno}</b>
                <small>{lodi(lodiSestavy(VELIKOSTI[v].sestava, v))}</small>
              </button>
            ))}
          </div>
          <div class="volby" role="group" aria-label="Obtížnost">
            {OBTIZNOSTI.map(([o, j, popis]) => (
              <button class="volba" aria-pressed={n.obtiznost === o} data-popis={popis} onClick={() => hra.akce.nastavit({ obtiznost: o })}>{j}</button>
            ))}
          </div>
          <div class="volby mista" role="group" aria-label="Místo bitvy">
            {(Object.keys(MISTA) as Misto[]).map(m => (
              <button class="volba" aria-pressed={n.misto === m} data-popis={MISTA[m].popis} onClick={() => hra.akce.nastavit({ misto: m })}>{MISTA[m].jmeno}</button>
            ))}
          </div>
          <div class="m-spustit">
            <button class="tl siroke" onClick={() => setOkno('sestava')}>
              <span>Sestava</span>
              <span class="ikonky">{sestava.map(t => <IkonaTridy t={t} />)}</span>
            </button>
            <button class="tl bojuj" onClick={() => { void hra.akce.zacit() }}>Do boje</button>
          </div>
        </section>
        <div class="dvojice m-pata">
          <button class="tl" onClick={() => setOkno('jak')}>Jak se hraje</button>
          <button class="tl" onClick={() => setOkno('zvuk')}><Zvuk ticho={hra.stav.zvuk.ticho} />Zvuk</button>
        </div>
      </div>

      {okno === 'nove' && (
        <Okno nazev="Nové tažení" zavrit={() => setOkno(null)}>
          <p>Flotila si nese ztráty z mise do mise.</p>
          <h3>Jak ti mají říkat</h3>
          <div class="volby" role="group" aria-label="Oslovení">
            {(['Admirále', 'Admirálko'] as const).map(o => <button class="volba" aria-pressed={volba.osloveni === o} onClick={() => setVolba({ ...volba, osloveni: o })}>{o}</button>)}
          </div>
          <h3>Obtížnost</h3>
          <div class="volby" role="group" aria-label="Obtížnost tažení">
            {OBTIZNOSTI.map(([o, j]) => <button class="volba" aria-pressed={volba.obtiznost === o} onClick={() => setVolba({ ...volba, obtiznost: o })}>{j}</button>)}
          </div>
          <p class="tlum">{OBTIZNOSTI.find(x => x[0] === volba.obtiznost)![2]}</p>
          {u && <p class="jejich">Uložené tažení se přepíše.</p>}
          <button class="zlate velke" onClick={() => hra.akce.noveTazeni(volba)}>Vyplout</button>
        </Okno>
      )}
      {okno === 'sestava' && (
        <Okno nazev="Sestava flotily" zavrit={() => setOkno(null)}>
          <p>Klepnutím na svaz změníš jeho třídu. Máš {lodi(lodiSestavy(sestava, n.velikost))}.</p>
          <div class="sloty">
            {sestava.map((t, i) => (
              <button class="slot" onClick={() => dalsi(i)} data-popis={TRIDY[t].popis}>
                <IkonaTridy t={t} /><b>{TRIDY[t].jmeno}</b>
                <small>{lodi(lodiSestavy([t], n.velikost))}</small>
              </button>
            ))}
          </div>
          <div class="dvojice">
            <button class="tl" onClick={() => hra.akce.nastavit({ sestava: undefined })}>Výchozí sestava</button>
            <button class="zlate" onClick={() => setOkno(null)}>Hotovo</button>
          </div>
        </Okno>
      )}
      {okno === 'jak' && (
        <Okno nazev="Jak se hraje" zavrit={() => setOkno(null)}>
          <p>Velíš celým svazům. Obě strany plánují naráz a pak se přehraje dvacet sekund boje.</p>
          <ol class="kroky">{KROKY.map(k => <li>{k.text}</li>)}</ol>
          <p>Vyhraješ, když padne nepřátelská vlajková loď nebo jim zbude méně než čtvrtina flotily a zbytek se rozprchne. Totéž platí pro tebe.</p>
          <button class="zlate" onClick={() => { hra.akce.napoveda(0); void hra.akce.zacit() }}>Zahrát s průvodcem</button>
          <p class="zdroje"><small>Mapy planet: Solar System Scope (INOVE), CC BY 4.0, podle dat NASA. Mraky, reliéf Marsu a hvězdy: NASA. Povrchy: ambientCG a Poly Haven, CC0. Písma Fira Sans a Anton, OFL.</small></p>
        </Okno>
      )}
      {okno === 'zvuk' && <Okno nazev="Zvuk" zavrit={() => setOkno(null)}><NastaveniZvuku hra={hra} /></Okno>}
    </div>
  )
}

export function Nahravani({ podil }: { podil: number }) {
  return (
    <div class="nahravani" role="progressbar" aria-valuemin={0} aria-valuemax={100} aria-valuenow={Math.round(podil * 100)}>
      <span>Flotila se řadí</span>
      <div class="drazka"><i style={{ width: `${podil * 100}%` }} /></div>
      <b>{Math.round(podil * 100)} %</b>
    </div>
  )
}
