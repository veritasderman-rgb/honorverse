/** Shrnutí kola a konec bitvy. */
import type { Hra } from '../hra/hra'
import type { StavBitvy } from '../jadro/typy'
import { IkonaTridy } from './ikony'
import { jmenoTridy, lodi, shrnuti, souhrnBitvy, znicenych } from './pomoc'

export function Shrnuti({ hra }: { hra: Hra }) {
  const z = hra.stav.zaznam
  return (
    <section class="shrnuti lista" aria-label="Shrnutí kola">
      <h2>Kolo {z?.kolo}</h2>
      <ul>{z && shrnuti(z).map(r => <li class={r.druh}>{r.text}</li>)}</ul>
      <div class="dvojice">
        <button class="tl" onClick={() => { void hra.akce.znovuPrehrat() }}>Přehrát znovu</button>
        <button class="zlate velke" autoFocus onClick={() => hra.akce.dalsiKolo()}>Další kolo</button>
      </div>
    </section>
  )
}

const DUVODY = {
  vlajkova: { hrac: 'Jejich vlajková loď padla.', souper: 'Padla naše vlajková loď.', nikdo: 'Padly obě vlajkové lodě.' },
  rozprasen: { hrac: 'Jejich flotila se rozprchla.', souper: 'Naše flotila se rozprchla.', nikdo: 'Obě flotily se rozprchly.' },
  cas: { hrac: 'Čas vypršel a na body vedeme.', souper: 'Čas vypršel a na body vedou oni.', nikdo: 'Čas vypršel, body jsou vyrovnané.' },
  cile: { hrac: 'Úkol je splněný.', souper: 'Úkol se nepodařil.', nikdo: 'Úkol zůstal nedokončený.' },
  vzdal: { hrac: 'Soupeř to vzdal.', souper: 'Bitvu jsi vzdal.', nikdo: 'Bitva skončila bez vítěze.' },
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
  const vitez = k?.vitez ?? 'nikdo'
  return (
    <div class="zaves konec">
      <section class="okno" aria-label="Konec bitvy">
        <h2 class={'vysledek ' + (vitez === 'hrac' ? 'vyhra' : vitez === 'souper' ? 'prohra' : '')}>
          {vitez === 'hrac' ? 'Vítězství' : vitez === 'souper' ? 'Porážka' : 'Nerozhodně'}
        </h2>
        {k && <p>{DUVODY[k.duvod][vitez]}</p>}
        {k && (
          <div class="ztraty">
            <div class="nasi"><b>{k.ztraty.hrac}</b><span>naše ztráty z {k.celkem.hrac}</span></div>
            <div class="jejich"><b>{k.ztraty.souper}</b><span>jejich ztráty z {k.celkem.souper}</span></div>
          </div>
        )}
        {s.nej && s.nejZnicil > 0 && (
          <p class="nej"><IkonaTridy t={s.nej.trida} />Nejlepší svaz: <b>{s.nej.jmeno}</b> ({jmenoTridy(s.nej.trida).toLowerCase()}), {znicenych(s.nejZnicil)}.</p>
        )}
        {s.okamzik && <p><span class="popisek">Rozhodující okamžik.</span> {s.okamzik}</p>}
        {s.sily.length > 1 && <Graf sily={s.sily} />}
        <div class="dvojice">
          <button class="tl" onClick={() => hra.akce.doMenu()}>Do menu</button>
          <button class="zlate velke" onClick={() => { void hra.akce.zacit() }}>Hrát znovu</button>
        </div>
      </section>
    </div>
  )
}
