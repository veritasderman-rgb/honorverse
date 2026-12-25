/** Shrnutí kola a konec bitvy. */
import { cesky, denniZadani } from '../hra/denni'
import type { Hra } from '../hra/hra'
import type { StavBitvy } from '../jadro/typy'
import { okamziky } from './kolo'
import { shrnuti, souhrnBitvy, zajimavosti } from './pomoc'
import { Body, Kopirovat, NoveMedaile, Prubeh } from './zaznamy'
import { DUVODY_SOUBOJE, KonecSouboje, Vety } from './souboj'
import { hlaseni, nacti } from './zaznamy.uloziste'

export function Shrnuti({ hra }: { hra: Hra }) {
  const z = hra.stav.zaznam
  const konecMise = !!hra.stav.tazeni && !!hra.stav.bitva?.konec
  return (
    <section class="shrnuti lista" aria-label="Shrnutí kola">
      <h2>{konecMise ? 'Bitva skončila' : `Kolo ${z?.kolo}`}</h2>
      <ul>{z && shrnuti(z).map(r => <li class={r.druh}>{r.text}</li>)}</ul>
      <div class="dvojice">
        <button class="tl" onClick={() => { void hra.akce.znovuPrehrat() }}>Přehrát znovu</button>
        <button class="zlate velke" data-dal autoFocus onClick={() => hra.akce.dalsiKolo()}>{konecMise ? 'Hlášení' : 'Další kolo'}</button>
      </div>
    </section>
  )
}

const DUVODY = {
  vlajkova: { hrac: 'Jejich vlajková loď padla.', souper: 'Padla naše vlajková loď.', nikdo: 'Padly obě vlajkové lodě.' },
  rozprasen: { hrac: 'Jejich flotila se rozprchla.', souper: 'Naše flotila se rozprchla.', nikdo: 'Obě flotily se rozprchly.' },
  cas: { hrac: 'Čas vypršel a na body vedeme.', souper: 'Čas vypršel a na body vedou oni.', nikdo: 'Čas vypršel, body jsou vyrovnané.' },
  cile: { hrac: 'Úkol je splněný.', souper: 'Úkol se nepodařil.', nikdo: 'Úkol zůstal nedokončený.' },
  vzdal: { hrac: 'Soupeř to vzdal.', souper: 'Bitva skončila vzdáním.', nikdo: 'Bitva skončila bez vítěze.' },
}

function Graf({ sily }: { sily: { hrac: number; souper: number }[] }) {
  const max = Math.max(1, ...sily.flatMap(s => [s.hrac, s.souper]))
  const x = (i: number) => 6 + (i / Math.max(1, sily.length - 1)) * 308
  const y = (v: number) => 74 - (v / max) * 66
  const cara = (k: 'hrac' | 'souper') => sily.map((s, i) => `${i ? 'L' : 'M'}${x(i).toFixed(1)} ${y(s[k]).toFixed(1)}`).join('')
  return (
    <figure class="graf">
      <svg viewBox="0 0 320 80" role="img" aria-label={`Počet lodí po kolech. Na konci naše ${sily.at(-1)!.hrac}, jejich ${sily.at(-1)!.souper}.`}>
        {sily.map((_, i) => <line class="osa" x1={x(i)} x2={x(i)} y1="6" y2="76" />)}
        <path class="souper" d={cara('souper')} />
        <path class="hrac" d={cara('hrac')} />
        <circle class="hrac" cx={x(sily.length - 1)} cy={y(sily.at(-1)!.hrac)} r="3" />
        <circle class="souper" cx={x(sily.length - 1)} cy={y(sily.at(-1)!.souper)} r="3" />
      </svg>
      <figcaption>Lodě po kolech: <b class="nasi">naše</b> a <b class="jejich">jejich</b></figcaption>
    </figure>
  )
}

export function Konec({ hra }: { hra: Hra }) {
  const b = hra.stav.bitva as StavBitvy
  const k = b.konec
  const s = souhrnBitvy(b, hra.stav.historie)
  const x = zajimavosti(b, hra.stav.historie)
  // proč to tak dopadlo: nejtěžší chvíle rozhodujícího kola i s důvodem
  const kolo = Number(/^Kolo (\d+)/.exec(s.okamzik ?? '')?.[1])
  const z = hra.stav.historie.find(h => h.kolo === kolo), jejich = k?.vitez === 'souper'
  const proc = z ? okamziky(z).filter(o => o.druh === (jejich ? 'jejich' : 'nasi')).sort((p, q) => q.vaha - p.vaha)[0] : undefined
  const vitez = k?.vitez ?? 'nikdo'
  const denni = hra.stav.denni, souboj = hra.stav.dalka.souboj, v = souboj?.vysledek
  const zapsano = denni && hlaseni.vysledek?.oficialni ? nacti().denni[denni.datum] : undefined
  const odveta = () => { hra.akce.nastavit({ seed: (Math.random() * 2 ** 31) | 0 }); void hra.akce.zacit() }
  return (
    <div class="zaves konec">
      <section class="okno" aria-label="Konec bitvy">
        {denni && <p class="nadpisek">Denní bitva {cesky(denni.datum)}, {denniZadani(denni.datum).pravidlo.nazev}. {hlaseni.vysledek?.oficialni ? 'Započtený pokus.' : 'Trénink.'}</p>}
        <h2 class={'vysledek ' + (vitez === 'hrac' ? 'vyhra' : vitez === 'souper' ? 'prohra' : '')}>
          {vitez === 'hrac' ? 'Vítězství' : vitez === 'souper' ? 'Porážka' : 'Nerozhodně'}
        </h2>
        {souboj && <p class="nadpisek">Souboj na dálku, {souboj.souper}</p>}
        {souboj && <Vety hra={hra} d={souboj} />}
        {k && <p>{(v && DUVODY_SOUBOJE[v.duvod]?.[v.vitez]) || DUVODY[k.duvod][vitez]}</p>}
        {k && <Body hra={hra} />}
        {zapsano && <Prubeh p={zapsano.prubeh} />}
        <NoveMedaile ids={hlaseni.medaile} />
        {k && (
          <div class="ztraty">
            <div class="nasi"><b>{k.ztraty.hrac}</b><span>naše ztráty z {k.celkem.hrac}</span></div>
            <div class="jejich"><b>{k.ztraty.souper}</b><span>jejich ztráty z {k.celkem.souper}</span></div>
          </div>
        )}
        {s.okamzik && <p><span class="popisek">Rozhodující okamžik.</span> {s.okamzik}{proc && !s.okamzik.includes('vlajková') && ` ${proc.text}`}{proc?.proc && ` ${proc.proc}`}</p>}
        <dl class="cisla">
          <div><dt>Nejdelší série kol s převahou</dt><dd>{x.serie}</dd></div>
          {x.kousek && <div><dt>Nejlepší kousek</dt><dd>{x.kousek}</dd></div>}
        </dl>
        {x.oceneni.length > 0 && (
          <ul class="oceneni">
            {x.oceneni.map(o => <li><b>{o.nazev}</b><span>{o.svaz}: {o.text}</span></li>)}
          </ul>
        )}
        {s.sily.length > 1 && <Graf sily={s.sily} />}
        {souboj ? <KonecSouboje hra={hra} /> : <div class="dvojice tlacitka">
          <button class="tl" onClick={() => hra.akce.doMenu()}>Do menu</button>
          {denni ? (
            <>
              {zapsano && <Kopirovat datum={denni.datum} v={zapsano} />}
              <button class="zlate velke" data-dal onClick={() => { void hra.akce.denni(denni.datum) }}>Trénovat znovu</button>
            </>
          ) : (
            <>
              <button class="tl" data-popis="Stejná bitva ještě jednou: stejná místa, stejní velitelé." onClick={() => { void hra.akce.zacit() }}>Znovu tutéž</button>
              <button class="zlate velke" data-dal data-popis="Stejné nastavení, nové rozestavení a velitelé." onClick={odveta}>Odveta</button>
            </>
          )}
        </div>}
      </section>
    </div>
  )
}
