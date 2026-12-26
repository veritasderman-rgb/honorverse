import { popisPrulomu } from '../hra/prulom-popis'
import { useEffect, useState } from 'preact/hooks'
import type { Hra } from '../hra/hra'
import { MISTA, TRIDY, VELIKOSTI } from '../jadro/data'
import type { Misto, Obtiznost, Trida, Velikost } from '../jadro/typy'
import { IkonaTridy, Zvuk } from './ikony'
import { lodi, lodiSestavy } from './pomoc'
import { NastaveniZvuku, Okno } from './zaklad'
import { Prirucka } from './lina'
import { KROKY } from './pruvodce'
import { OknoSouboj, stavSouboju } from './souboj'
import { PRIBEH, rizeni } from './data'
import type { StavTazeni } from '../tazeni/typy'
import { datumPraha, denniZadani } from '../hra/denni'
import { MEDAILE } from '../hra/medaile'
import { OBTIZNOST, OknoDenni, SinSlavy, dniPoSobe, stavDne } from './zaznamy'
import { nacti as nactiZaznamy, serie } from './zaznamy.uloziste'

const OBTIZNOSTI: [Obtiznost, string, string][] = [
  ['lehka', 'Lehká', 'Soupeř chybuje a své plány neskrývá.'],
  ['stredni', 'Střední', 'Soupeř velí rozumně. Část plánů neuvidíš.'],
  ['tezka', 'Těžká', 'Soupeř velí tvrdě a třetinu plánů skrývá.'],
]
const RADA: Trida[] = ['bitevni', 'krizniky', 'fregaty', 'torpedovci', 'stihaci']

export function Menu({ hra }: { hra: Hra }) {
  const n = hra.stav.nastaveni
  const [okno, setOkno] = useState<'sestava' | 'jak' | 'zvuk' | 'nove' | 'rychla' | 'denni' | 'dalka' | 'sin' | 'lode' | null>(null)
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
  const dnes = datumPraha(), zaznamy = nactiZaznamy()
  const pravidlo = denniZadani(dnes).pravidlo, sada = serie(zaznamy, dnes)
  const medaili = MEDAILE.filter((m) => zaznamy.medaile[m.id]).length
  return (
    <>
      <div class="menu hlavni">
        <h1 class="nazev">Velkoadmirál</h1>
        <nav class="rozc" aria-label="Hlavní nabídka">
          <div class="volba-hl">
            <button class="hl zlate" data-dal data-hl="prulom" onClick={() => hra.akce.prulom()}>
              <b>Průlom</b>
              <span>{popisPrulomu()}</span>
            </button>
          </div>
          <div class="volba-hl">
            <button class="hl" data-hl="tazeni" onClick={() => (u ? hra.akce.pokracovat() : setOkno('nove'))}>
              <b>Tažení</b>
              <span>{u ? (mise ? `Mise ${mise.cislo}: ${mise.nazev}` : 'Cesta je dokončená') : 'Dvanáct misí od Saturnu domů'}</span>
              <em>{u ? 'Pokračovat' : 'Začít'}</em>
            </button>
            {u && <button class="vedle" onClick={() => setOkno('nove')}>Nové tažení</button>}
          </div>
          <div class="volba-hl">
            <button class="hl" data-hl="rychla" onClick={() => setOkno('rychla')}>
              <b>Rychlá bitva</b>
              <span>{VELIKOSTI[n.velikost].jmeno}, {OBTIZNOST[n.obtiznost].toLowerCase()}, {MISTA[n.misto ?? 'zeme'].jmeno}</span>
            </button>
          </div>
          <div class="volba-hl">
            <button class="hl" data-hl="denni" onClick={() => setOkno('denni')}>
              <b>Denní bitva</b>
              <span>{pravidlo.nazev}</span>
              <em>{stavDne(zaznamy.denni[dnes])}{sada > 0 && <small>série {dniPoSobe(sada)}</small>}</em>
            </button>
          </div>
          <div class="volba-hl">
            <button class="hl" data-hl="dalka" onClick={() => setOkno('dalka')}>
              <b>Souboj na dálku</b>
              <span>Dva hráči, stejné flotily</span>
              <em>{stavSouboju(hra.stav.dalka.ulozene)}</em>
            </button>
          </div>
          <div class="volba-hl">
            <button class="hl" data-hl="sin" onClick={() => setOkno('sin')}>
              <b>Síň slávy</b>
              <span>Medaile {medaili} z {MEDAILE.length}</span>
            </button>
          </div>
          <div class="pata">
            <button class="tl" onClick={() => setOkno('jak')}>Jak se hraje</button>
            <button class="tl" onClick={() => setOkno('lode')}>Lodě a zbraně</button>
            <button class="tl" onClick={() => setOkno('zvuk')}><Zvuk ticho={hra.stav.zvuk.ticho} />Zvuk</button>
          </div>
        </nav>
      </div>

      {okno === 'lode' && <Prirucka zavrit={() => setOkno(null)} />}
      {okno === 'denni' && <Okno nazev="Denní bitva" zavrit={() => setOkno(null)}><OknoDenni hra={hra} /></Okno>}
      {okno === 'dalka' && <OknoSouboj hra={hra} zavrit={() => setOkno(null)} />}
      {okno === 'sin' && <div class="sin-obal"><Okno nazev="Síň slávy" zavrit={() => setOkno(null)}><SinSlavy /></Okno></div>}
      {okno === 'rychla' && (
        <Okno nazev="Rychlá bitva" zavrit={() => setOkno(null)}>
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
        </Okno>
      )}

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
        <Okno nazev="Sestava flotily" zavrit={() => setOkno('rychla')}>
          <p>Vyber svaz a změní se jeho třída. Máš {lodi(lodiSestavy(sestava, n.velikost))}.</p>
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
            <button class="zlate" onClick={() => setOkno('rychla')}>Hotovo</button>
          </div>
        </Okno>
      )}
      {okno === 'jak' && (
        <Okno nazev="Jak se hraje" zavrit={() => setOkno(null)}>
          <p>Velíš celým svazům. Obě strany plánují naráz a pak se přehraje dvacet sekund boje.</p>
          <p>Před rychlou a denní bitvou rozestavíš svazy, vybereš jim výzbroj a sestavu. První kolo je přiblížení a nikdo v něm nepálí.</p>
          <ol class="kroky">{KROKY.map(k => <li>{k.text}</li>)}</ol>
          <p>Vyhraješ, když soupeři zničíš vlajkovou loď, nebo když mu zbude méně než čtvrtina flotily: ostatní se rozprchnou. Totéž platí pro tebe. V tažení rozhodují úkoly mise. Prohraješ, když ti vlajková loď padne dřív, než je splníš.</p>
          <button class="zlate" onClick={() => { hra.akce.napoveda(0); void hra.akce.zacit() }}>Zahrát s průvodcem</button>
          <p class="zdroje"><small>Mapy planet: Solar System Scope (INOVE), CC BY 4.0, podle dat NASA. Mraky, reliéf Marsu a hvězdy: NASA. Měsíce: NASA/JPL-Caltech/SSI/LPI, USGS Astrogeology (T. Becker a kol., P. Stooke, tým Cassini ISS), tvar Phobosu Mars Express HRSC (ESA/DLR/FU Berlin). Povrchy: ambientCG a Poly Haven, CC0. Písma Fira Sans a Anton, OFL.</small></p>
        </Okno>
      )}
      {okno === 'zvuk' && <Okno nazev="Zvuk" zavrit={() => setOkno(null)}><NastaveniZvuku hra={hra} /></Okno>}
    </>
  )
}

export function Nahravani({ podil, zpet }: { podil: number; zpet: () => void }) {
  // cesta ven se ukáže, až když nahrávání vázne
  const [dlouho, setDlouho] = useState(false)
  useEffect(() => { setDlouho(false); const c = setTimeout(() => setDlouho(true), 6000); return () => clearTimeout(c) }, [podil])
  return (
    <div class="nahravani">
      <span>{dlouho ? 'Nahrávání vázne. Zkontroluj připojení.' : 'Flotila se řadí'}</span>
      <div class="drazka" role="progressbar" aria-label="Nahrávání" aria-valuemin={0} aria-valuemax={100} aria-valuenow={Math.round(podil * 100)}><i style={{ width: `${podil * 100}%` }} /></div>
      <b>{Math.round(podil * 100)} %</b>
      {dlouho && <button class="tl" onClick={zpet}>Zpět do menu</button>}
    </div>
  )
}
