/** Horní proužek a spodní lišta při plánování a přehrávání. */
import { useEffect, useRef, useState } from 'preact/hooks'
import type { Hra } from '../hra/hra'
import { DELKA_KOLA, FORMACE, JMENA_HLADIN, POSTOJE, TRIDY, VELENI_ZA_KOLO, ZASAHY, HLADINY } from '../jadro/data'
import type { Formace, Postoj, StavBitvy, Svaz, Zasah } from '../jadro/typy'
import { Cil, Film, Hladina, IkonaFormace, IkonaPostoje, IkonaTridy, IkonaZasahu, Nabidka, Preskocit, Sipka, Stab, Velitelska, Zpet } from './ikony'
import { hlaska, jmeno, lodi, ODKRYTY, stred, vetaOdhadu, zeZaznamu, zivych, type Hlaska } from './pomoc'
import { NastaveniZvuku, Okno } from './zaklad'

type Zive = ReturnType<typeof zeZaznamu> | null

export function Pruh({ hra, zive }: { hra: Hra; zive: Zive }) {
  const s = hra.stav, b = s.bitva!
  const [menu, setMenu] = useState(false)
  const sila = (str: 'hrac' | 'souper') => b.svazy.filter(x => x.strana === str && x.prilet <= b.kolo)
    .reduce((a, x) => a + (zive?.[x.id] ? zive[x.id].zivych : zivych(x)), 0)
  const my = sila('hrac'), oni = sila('souper')
  const drzi = s.faze === 'prehravani' ? b.stanice.drzi : s.zaznam?.po.stanice.drzi ?? b.stanice.drzi
  const body = s.faze === 'planovani' ? s.veleniZbyva : b.veleni.hrac
  return (
    <header class="pruh">
      <span class="kolo">Kolo <b>{b.kolo}</b>/{b.maxKol}</span>
      <div class="pomer" data-popis={`Naše lodě: ${my}. Jejich lodě: ${oni}.`}>
        <b class="nasi">{my}</b>
        <div class="drazka"><i style={{ width: `${my + oni ? (my / (my + oni)) * 100 : 50}%` }} /></div>
        <b class="jejich">{oni}</b>
      </div>
      <span class="veleni" data-popis="Body velení na zásahy v tomto kole." aria-label={`Body velení: ${body}`}>
        {Array.from({ length: Math.max(VELENI_ZA_KOLO, body) }, (_, i) => <i class={i < body ? 'plny' : ''}>◆</i>)}
      </span>
      <span class={'stanice ' + (drzi === 'hrac' ? 'nasi' : drzi === 'souper' ? 'jejich' : '')}
        data-popis="Kdo drží stanici, má její palbu, opravy a posily.">
        <i>●</i><span>Stanice: {drzi === 'hrac' ? 'naše' : drzi === 'souper' ? 'jejich' : 'nikoho'}</span>
      </span>
      <button class="tl ikonove" aria-label="Nabídka" onClick={() => setMenu(true)}><Nabidka /></button>
      {menu && (
        <Okno nazev="Nabídka" zavrit={() => setMenu(false)}>
          <div class="volby ctyri" role="group" aria-label="Kamera">
            {([['prehled', 'Přehled'], ['zboku', 'Zboku'], ['shora', 'Shora'], ['svaz', 'Na svaz']] as const).map(([k, j]) =>
              <button class="volba" onClick={() => { hra.akce.kamera(k); setMenu(false) }}>{j}</button>)}
          </div>
          <NastaveniZvuku hra={hra} />
          <div class="dvojice">
            <button class="tl" onClick={() => { setMenu(false); hra.akce.napoveda(0) }}>Průvodce</button>
            <button class="tl" onClick={() => { setMenu(false); hra.akce.vzdat() }}>Vzdát bitvu</button>
            <button class="tl" onClick={() => { setMenu(false); hra.akce.doMenu() }}>Do menu</button>
          </div>
        </Okno>
      )}
    </header>
  )
}

function Karta({ hra, sv, poradi, zive }: { hra: Hra; sv: Svaz; poradi: number; zive: Zive }) {
  const s = hra.stav, b = s.bitva!
  const z = zive?.[sv.id]
  const zijici = z ? z.zivych : zivych(sv)
  const moralka = z ? z.moralka : sv.moralka
  const stav = z ? z.stav : sv.stav
  const celkem = sv.lode.length
  const ceka = sv.prilet > b.kolo
  const planuji = !zive && stav === 'boj' && !ceka
  const r = planuji ? s.rozkazy[sv.id] : undefined
  const o = planuji ? s.odhady[sv.id] : undefined
  const ztrata = o ? Math.min(zijici, stred(o.ztratim)) : 0
  const varovani = o?.hrozba ? ODKRYTY[o.hrozba.smer] : null
  const hl = r?.kam?.hladina ?? sv.hladina
  return (
    <button class={`karta${s.vybrany === sv.id ? ' vybrana' : ''}${s.najety === sv.id ? ' najeta' : ''}${zijici === 0 || stav === 'pryc' ? ' mimo' : ''}`}
      aria-pressed={s.vybrany === sv.id} data-popis={`${TRIDY[sv.trida].jmeno}. ${TRIDY[sv.trida].popis}${sv.vlajkova ? ' Nese admirála.' : ''}`}
      aria-label={`${poradi}. ${sv.jmeno}, ${TRIDY[sv.trida].jmeno}, ${lodi(zijici)}`}
      onClick={() => hra.akce.vybrat(s.vybrany === sv.id && !zive ? null : sv.id)}>
      <span class="k-hlava">
        <IkonaTridy t={sv.trida} /><b>{sv.jmeno}</b>{sv.vlajkova && <Velitelska />}
      </span>
      <span class="k-pocet">
        <strong>{zijici}</strong>
        {o && <span class="k-odhad"><em class="jejich">−{stred(o.ztratim)}</em><em class="nasi">+{stred(o.znicim)}</em></span>}
      </span>
      <span class="k-trup"><i style={{ width: `${(zijici / celkem) * 100}%` }} />
        {ztrata > 0 && <u style={{ left: `${((zijici - ztrata) / celkem) * 100}%`, width: `${(ztrata / celkem) * 100}%` }} />}
      </span>
      <span class={'k-moralka' + (moralka < 35 ? ' nizka' : '')}><i style={{ width: `${Math.max(0, moralka)}%` }} /></span>
      <span class={'k-pata' + (varovani ? ' ma-varovani' : '')}>
        {ceka ? <em>přiletí v kole {sv.prilet}</em>
          : stav === 'utek' ? <em class="jejich">utíká</em>
          : stav === 'pryc' || zijici === 0 ? <em>mimo boj</em>
          : <>
            <span class="k-hl" aria-label={JMENA_HLADIN[hl]}><Hladina h={hl} /></span>
            {r && <span class={'k-rozkaz' + (r.kam || r.cil || r.zasah ? ' zadany' : '')}>
              <IkonaFormace f={r.formace} /><IkonaPostoje x={r.postoj} />{r.zasah && <IkonaZasahu z={r.zasah} />}
            </span>}
            {varovani && <em class="varovani">{varovani}</em>}
          </>}
      </span>
    </button>
  )
}

export function Karty({ hra, zive }: { hra: Hra; zive: Zive }) {
  const s = hra.stav, b = s.bitva!
  const moje = b.svazy.filter(x => x.strana === 'hrac')
  const ref = useRef<HTMLDivElement>(null)
  useEffect(() => { ref.current?.querySelector('.vybrana')?.scrollIntoView({ block: 'nearest', inline: 'nearest' }) }, [s.vybrany])
  return (
    <div class="karty" data-pr="karty" ref={ref}>
      {moje.map((sv, i) => <Karta hra={hra} sv={sv} poradi={i + 1} zive={zive} />)}
    </div>
  )
}

/** Řádek rozkazů vybraného svazu s větou odhadu. */
export function Rozkazy({ hra }: { hra: Hra }) {
  const s = hra.stav, b = s.bitva!
  const sv = b.svazy.find(x => x.id === s.vybrany)
  const [volby, setVolby] = useState<'cil' | 'kryt' | 'zasah' | null>(null)
  useEffect(() => { setVolby(null) }, [s.vybrany])
  useEffect(() => { if (s.rezim === 'pohyb') setVolby(v => (v === 'zasah' ? v : null)) }, [s.rezim])
  if (!sv) return null
  if (sv.strana === 'souper') return (
    <div class="rozkazy"><p class="veta"><b class="jejich">{sv.jmeno}</b> · {TRIDY[sv.trida].jmeno.toLowerCase()}, {lodi(zivych(sv))}, {FORMACE[sv.formace].jmeno.toLowerCase()}, {JMENA_HLADIN[sv.hladina].toLowerCase()}</p></div>
  )
  const r = s.rozkazy[sv.id]
  if (sv.stav !== 'boj' || sv.prilet > b.kolo || !r) return (
    <div class="rozkazy"><p class="veta">{sv.prilet > b.kolo ? `Svaz ${sv.jmeno} přiletí v kole ${sv.prilet}.` : sv.stav === 'utek' ? `Svaz ${sv.jmeno} utíká a neposlouchá.` : `Svaz ${sv.jmeno} je mimo boj.`}</p></div>
  )
  const id = sv.id
  const hl = r.kam?.hladina ?? sv.hladina
  const veta = vetaOdhadu(b, s.odhady[id], r.zasah === 'plnyTah')
  const zavri = () => { setVolby(null); hra.akce.rezim('pohyb') }
  const otevri = (v: 'cil' | 'kryt') => { if (volby === v) zavri(); else { setVolby(v); hra.akce.rezim(v) } }
  const muze = (z: Zasah) => r.zasah === z || ZASAHY[z].cena <= s.veleniZbyva + (r.zasah ? ZASAHY[r.zasah].cena : 0)
  const zasahy = (Object.keys(ZASAHY) as Zasah[]).map(z => (
    <button class="prik zasah" aria-pressed={r.zasah === z} aria-disabled={!muze(z)}
      data-popis={`${ZASAHY[z].jmeno} (${ZASAHY[z].cena} ◆). ${ZASAHY[z].popis}`} aria-label={ZASAHY[z].jmeno}
      onClick={() => { if (muze(z)) { hra.akce.zasah(id, r.zasah === z ? null : z); if (volby === 'zasah') setVolby(null) } }}>
      <IkonaZasahu z={z} /><small>{'◆'.repeat(ZASAHY[z].cena)}</small>
      <span class="jm">{ZASAHY[z].jmeno}</span>
    </button>
  ))
  const nepratele = b.svazy.filter(x => x.strana === 'souper' && x.stav !== 'pryc' && x.prilet <= b.kolo && zivych(x) > 0)
  const sekce = b.stanice.drzi === 'hrac' ? [] : b.stanice.sekce.filter(x => x.trup > 0)
  return (
    <div class="rozkazy">
      <p class="veta" data-pr="odhad" aria-live="polite">{veta.text}{veta.pozor && <span class="pozor"> {veta.pozor}</span>}</p>
      <div class="rady">
        <div class="skupina formace" data-pr="formace" role="group" aria-label="Formace">
          {(Object.keys(FORMACE) as Formace[]).map(f => (
            <button class="prik" aria-pressed={r.formace === f} data-popis={`${FORMACE[f].jmeno}. ${FORMACE[f].popis}`} onClick={() => hra.akce.formace(id, f)}>
              <IkonaFormace f={f} /><small>{FORMACE[f].jmeno}</small>
            </button>
          ))}
        </div>
        <div class="skupina hladiny" data-pr="hladina" role="group" aria-label="Hladina">
          {[...HLADINY].reverse().map(h => (
            <button class="prik" aria-pressed={hl === h} onClick={() => hra.akce.hladina(id, h)}
              data-popis={h === 0 ? 'Střední hladina.' : `${JMENA_HLADIN[h]}. Na svaz v jiné hladině míříš do slabé strany.`}>
              <Hladina h={h} /><small>{JMENA_HLADIN[h]}</small>
            </button>
          ))}
        </div>
        <div class="zlom" />
        <div class="skupina postoje" role="group" aria-label="Postoj">
          {(Object.keys(POSTOJE) as Postoj[]).map(p => (
            <button class="prik" aria-pressed={r.postoj === p} data-popis={`${POSTOJE[p].jmeno}. ${POSTOJE[p].popis}`}
              onClick={() => { hra.akce.postoj(id, p); if (p === 'kryt') { setVolby('kryt'); hra.akce.rezim('kryt') } else zavri() }}>
              <IkonaPostoje x={p} /><small>{POSTOJE[p].jmeno}</small>
            </button>
          ))}
        </div>
        <button class={'prik cil' + (r.cil || (r.postoj === 'kryt' && r.kryje) ? ' zadany' : '')} aria-expanded={volby === 'cil' || volby === 'kryt'}
          data-popis={r.postoj === 'kryt' ? 'Koho svaz kryje.' : 'Na koho svaz pálí. Bez volby si vybere sám.'}
          onClick={() => otevri(r.postoj === 'kryt' ? 'kryt' : 'cil')}>
          {r.postoj === 'kryt' ? <IkonaPostoje x="kryt" /> : <Cil />}
          <small>{r.postoj === 'kryt' ? (r.kryje ? jmeno(b, r.kryje) : 'Koho krýt') : (r.cil ? jmeno(b, r.cil) : 'Cíl: sám')}</small>
        </button>
        <div class="skupina zasahy" role="group" aria-label="Zásahy velení">{zasahy}</div>
        <button class={'prik zasah-sbaleny' + (r.zasah ? ' zadany' : '')} aria-expanded={volby === 'zasah'}
          onClick={() => setVolby(volby === 'zasah' ? null : 'zasah')}>
          {r.zasah ? <IkonaZasahu z={r.zasah} /> : <span class="kosoctverec">◆</span>}<small>Zásah</small>
        </button>
      </div>
      {volby === 'zasah' && <div class="nabidka zasahy-nabidka">{zasahy}</div>}
      {volby === 'cil' && (
        <div class="nabidka">
          <span>Ťukni na nepřítele ve scéně, nebo vyber:</span>
          <button class="tl" aria-pressed={!r.cil} onClick={() => { hra.akce.cil(id, null); zavri() }}>Vybere sám</button>
          {nepratele.map(x => <button class="tl" aria-pressed={r.cil === x.id} onClick={() => { hra.akce.cil(id, x.id); zavri() }}><IkonaTridy t={x.trida} />{x.jmeno}</button>)}
          {sekce.map(x => <button class="tl" aria-pressed={r.cil === x.id} onClick={() => { hra.akce.cil(id, x.id); zavri() }}>Stanice: {x.jmeno}</button>)}
        </div>
      )}
      {volby === 'kryt' && (
        <div class="nabidka">
          <span>Koho má krýt?</span>
          {b.svazy.filter(x => x.strana === 'hrac' && x.id !== id && x.stav === 'boj' && x.prilet <= b.kolo).map(x =>
            <button class="tl" aria-pressed={r.kryje === x.id} onClick={() => { hra.akce.kryt(id, x.id); zavri() }}><IkonaTridy t={x.trida} />{x.jmeno}</button>)}
        </div>
      )}
    </div>
  )
}

export function Akce({ hra }: { hra: Hra }) {
  return (
    <div class="akce">
      <button class="zlate provest" data-pr="provest" aria-keyshortcuts="Space"
        onClick={() => { if (hra.stav.napoveda !== null) hra.akce.napoveda(null); void hra.akce.provest() }}>Provést kolo</button>
      <button class="tl poradit" data-pr="poradit" data-popis="Štáb zadá rozkazy svazům, které ještě žádný nemají." onClick={() => hra.akce.poradit()}><Stab /><span>Poradit štábem</span></button>
      <button class="tl vratit" data-popis="Vrátí poslední změnu rozkazu (Z)." aria-label="Vrátit" onClick={() => hra.akce.zpet()}><Zpet /><span>Vrátit</span></button>
    </div>
  )
}

export function Prehravac({ hra }: { hra: Hra }) {
  const s = hra.stav
  const delka = s.zaznam?.delka ?? DELKA_KOLA
  return (
    <div class="prehravac">
      <div class="cas" role="progressbar" aria-label="Čas kola" aria-valuemin={0} aria-valuemax={delka} aria-valuenow={Math.round(s.cas)}>
        <div class="drazka">
          <i style={{ width: `${Math.min(100, (s.cas / delka) * 100)}%` }} />
          {s.zaznam?.udalosti.filter(u => u.typ === 'zlom' || u.typ === 'vlajkova' || u.typ === 'stanice').map(u => <u style={{ left: `${(u.t / delka) * 100}%` }} />)}
        </div>
        <b>{Math.floor(s.cas)} s</b>
      </div>
      <div class="ovladace">
        {[1, 2, 4].map(r => <button class="tl" aria-pressed={s.rychlost === r} aria-label={`Rychlost ${r}×`} onClick={() => hra.akce.rychlost(r)}>{r}×</button>)}
        <button class="tl" aria-pressed={s.film} aria-keyshortcuts="F" data-popis="Filmová kamera sama sleduje boj (F)." onClick={() => hra.akce.film(!s.film)}><Film /><span>Film</span></button>
        <button class="tl" aria-keyshortcuts="Space" onClick={() => hra.akce.preskocit()}><Preskocit /><span>Přeskočit</span></button>
      </div>
    </div>
  )
}

/** Čerstvé události uprostřed nahoře, nejvýš tři. */
export function Hlasky({ hra }: { hra: Hra }) {
  const s = hra.stav, b = s.zaznam?.po ?? s.bitva!
  const videno = useRef(new Map<number, { od: number; h: Hlaska | null }>())
  const [, tik] = useState(0)
  const ted = performance.now()
  for (const x of s.hlasky) if (!videno.current.has(x.klic)) videno.current.set(x.klic, { od: ted, h: hlaska(b, x.udalost) })
  useEffect(() => { const t = setInterval(() => tik(n => n + 1), 500); return () => clearInterval(t) }, [])
  const zive = [...videno.current.values()].filter(x => x.h && ted - x.od < 3200)
  // stejnou hlášku neopakovat; důležité mají přednost
  const uniq = [...new Map(zive.map(x => [x.h!.text + x.h!.od + x.h!.na, x])).values()]
  const vyber = uniq.sort((a, c) => c.h!.dulezitost - a.h!.dulezitost || c.od - a.od).slice(0, 3)
  return (
    <div class="hlasky" aria-live="polite">
      {vyber.map(({ h }) => (
        <div class={'hlaska ' + h!.druh} key={h!.text + h!.od + h!.na}>
          {h!.od ? <><b>{h!.od}</b><Sipka /><b>{h!.na}</b><span>{h!.text}</span></> : <b>{h!.text}</b>}
        </div>
      ))}
    </div>
  )
}
