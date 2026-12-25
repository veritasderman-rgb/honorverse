/** Shrnutí kola: dvě až tři chvíle, které rozhodly, proč, a tlačítko, které je přehraje. */
import type { Hra } from '../hra/hra'
import { FORMACE, KOUSKY, TRIDY, UCINNOST, UCINNOST_ZBRANI, ZBRANE } from '../jadro/data'
import { znama } from '../jadro/videni'
import { hrozby, vyzbrojSvazu } from '../jadro/vyzbroj'
import type { Smer, Svaz, Trida, Udalost, ZaznamKola } from '../jadro/typy'
import { osloveni } from './data'
import { videno } from './videno'
import { IkonaTridy, Sipka } from './ikony'
import { jmeno, lodi, sklonuj, SMER, zivych } from './pomoc'

type U<T extends Udalost['typ']> = Extract<Udalost, { typ: T }>
export interface Okamzik { od: number; do: number; druh: 'nasi' | 'jejich'; text: string; proc: string; vaha: number; svaz: string }
const krat = (n: number) => n.toLocaleString('cs-CZ', { maximumFractionDigits: 1 }) + '×'
const OKNO = 4
const NA_TRIDU: Record<Trida, string> = { stihaci: 'stíhače', fregaty: 'fregaty', torpedovci: 'torpédovce', krizniky: 'křižníky', bitevni: 'bitevní lodě', transporty: 'transporty' }
const trup = (s: Svaz) => TRIDY[s.trida].trup

/** Proč svaz tolik ztratil: slabá strana, nevhodný protivník, kousek, nebo přesila. Jen to, co se v kole opravdu stalo. */
function proc(z: ZaznamKola, s: Svaz, od: number, konec: number, smer: Smer): string {
  const palby = z.udalosti.filter((u): u is U<'palba'> => u.typ === 'palba' && u.na === s.id && u.t + u.let >= od - 1.5 && u.t <= konec)
  const sily = new Map<string, number>()
  for (const p of palby) {
    const x = z.pred.svazy.find(y => y.id === p.od)
    sily.set(p.od, (sily.get(p.od) ?? 0) + p.pocet * p.zasah * (x ? TRIDY[x.trida].sila * TRIDY[x.trida].interval * UCINNOST[x.trida][s.trida] : 6) * (p.smer === smer ? 1 : 0.4))
  }
  const strelci = [...sily].sort((a, b) => b[1] - a[1]).filter((x, _, v) => x[1] >= v[0][1] * 0.25)
  const hlavni = strelci[0]?.[0]
  if (!hlavni) return ''
  const kdo = z.pred.svazy.find(x => x.id === hlavni), odkud = `Pálil ${kdo ? 'svaz' : 'pevnostní díl'} ${jmeno(z.po, hlavni)}, ${SMER[smer]}.`
  const f = z.rozkazy.find(r => r.svaz === s.id)?.formace ?? s.formace, nas = FORMACE[f].dostava[smer]
  const kousek = z.udalosti.find((u): u is U<'kousek'> => u.typ === 'kousek' && u.svaz === hlavni && u.t <= konec)
  const zed = z.udalosti.some(u => u.typ === 'kousek' && u.svaz === s.id && u.kousek === 'zed')
  if (kousek && (kousek.kousek === 'salva' || kousek.kousek === 'lov' || kousek.kousek === 'prulet')) return `${odkud} Zabral kousek ${KOUSKY[kousek.kousek].jmeno}.`
  // zbraň, která udělala nejvíc: buď sedí na třídu, nebo šla do slabé strany; řekne se to, co vážilo víc
  const zbran = palby.filter(p => p.od === hlavni).sort((a, b) => b.pocet * b.zasah - a.pocet * a.zasah)[0]?.zbran, sedi = zbran ? UCINNOST_ZBRANI[zbran][s.trida] : 1
  if (zbran && sedi >= 1.4 && (sedi > nas || zed)) return `${odkud} ${ZBRANE[zbran].jmeno} na ${NA_TRIDU[s.trida]} platí ${krat(sedi)}.`
  if (nas >= 1.3 && !zed) return `${odkud} ${FORMACE[f].jmeno} odtud dostává ${krat(nas)}.`
  if (strelci.length > 1) return `Střílelo na něj víc svazů naráz: ${strelci.slice(0, 3).map(x => jmeno(z.po, x[0])).join(', ')}.`
  return odkud
}

export function okamziky(z0: ZaznamKola): Okamzik[] {
  // co hráč neurčil ani po kole, zůstane kontaktem i tady
  const po = videno(z0.po), jm = new Map(po.svazy.map(x => [x.id, x])), z: ZaznamKola = { ...z0, po, pred: { ...z0.pred, svazy: z0.pred.svazy.map(x => ({ ...x, jmeno: jm.get(x.id)?.jmeno ?? x.jmeno })) } }
  const ven: Okamzik[] = [], celkem = { hrac: 0, souper: 0 }
  for (const s of z.pred.svazy) if (s.prilet <= z.kolo) celkem[s.strana] += zivych(s) * trup(s)
  for (const s of z.pred.svazy) {
    const padle = z.udalosti.filter((u): u is U<'ztrata'> => u.typ === 'ztrata' && u.svaz === s.id)
    const vlajka = z.udalosti.find(u => u.typ === 'vlajkova' && u.svaz === s.id), zlom = z.udalosti.find(u => u.typ === 'zlom' && u.svaz === s.id)
    // nejhorší čtyři sekundy svazu; když padla vlajková loď nebo se zlomil, tak ty kolem toho
    let nej = -1, n = 0
    const pevny = (vlajka ?? zlom)?.t
    padle.forEach((a, i) => { const k = padle.filter(b => b.t >= a.t && b.t < a.t + OKNO).length; if ((pevny === undefined || (a.t <= pevny + 0.6 && a.t + OKNO >= pevny)) && k > n) { n = k; nej = i } })
    if (nej < 0 && pevny === undefined) continue
    const t0 = nej >= 0 ? padle[nej].t : Math.max(0, pevny! - 2), t1 = Math.min(z.delka, Math.max(t0 + (nej >= 0 ? OKNO : 2), pevny ?? 0))
    const tady = padle.filter(u => u.t >= t0 && u.t <= t1), pocty = new Map<Smer, number>()
    for (const u of tady) pocty.set(u.smer, (pocty.get(u.smer) ?? 0) + 1)
    const smer = [...pocty].sort((a, b) => b[1] - a[1])[0]?.[0] ?? 'celo', nase = s.strana === 'hrac'
    const vaha = tady.length * trup(s) / (celkem[s.strana] || 1) + (vlajka ? 1 : 0) + (zlom ? 0.06 : 0)
    if (!vlajka && !zlom && tady.length < 2) continue
    const text = vlajka ? `Svaz ${s.jmeno}: padla vlajková loď.` : zlom ? `Svaz ${s.jmeno} se zlomil a utíká.` : `Svaz ${s.jmeno} přišel o ${lodi(tady.length)}.`
    ven.push({ od: t0, do: t1, druh: nase ? 'jejich' : 'nasi', text, proc: proc(z, s, t0, t1, smer), vaha, svaz: s.id })
  }
  for (const u of z.udalosti) {
    if (u.typ === 'stanice') ven.push({ od: u.t, do: u.t, svaz: '', vaha: 0.3, druh: u.drzi === 'hrac' ? 'nasi' : 'jejich', text: u.drzi === 'hrac' ? 'Stanice přešla k nám.' : u.drzi === 'souper' ? 'Stanici drží oni.' : 'O stanici jsme přišli.', proc: u.drzi === 'hrac' ? 'Od teď opravuje nás a pálí za nás.' : 'Pálí proti nám a opravuje je.' })
    if (u.typ === 'sekce') {
      const p = [...z.udalosti].filter((x): x is U<'palba'> => x.typ === 'palba' && x.na === u.sekce && x.t <= u.t).at(-1)
      if (!ven.some(x => x.svaz === 'sekce' && Math.abs(x.od - u.t) < 1)) ven.push({ od: u.t, do: u.t, svaz: 'sekce', vaha: 0.32, druh: z.pred.stanice.drzi === 'hrac' ? 'jejich' : 'nasi', text: `${jmeno(z.po, u.sekce)}: zničeno.`, proc: p ? `Poslední salvu vypálil svaz ${jmeno(z.po, p.od)}.` : '' })
    }
  }
  ven.sort((a, b) => b.vaha - a.vaha)
  // drobnosti jen tehdy, když se nic většího nestalo
  const velke = ven.filter(x => x.vaha >= 0.02); if (velke.length) ven.splice(0, ven.length, ...velke); else ven.splice(1)
  const vyber: Okamzik[] = []
  const volny = (x: Okamzik) => !vyber.some(y => y.svaz === x.svaz && x.svaz !== '')
  for (const x of ven) if (vyber.length < 3 && volny(x)) vyber.push(x)
  // ať není vidět jen jedna strana mince
  for (const d of ['nasi', 'jejich'] as const) if (vyber.length && !vyber.some(x => x.druh === d)) { const x = ven.find(y => y.druh === d && volny(y)); if (x) { if (vyber.length === 3) vyber.pop(); vyber.push(x) } }
  return vyber.sort((a, b) => a.od - b.od)
}

/** Co průzkum v tomto kole určil a kdo na koho může v příštím kole dostřelit. */
export function vyhled(z: ZaznamKola) {
  const po = videno(z.po), boji = (s: Svaz) => s.stav === 'boj' && s.prilet <= z.po.kolo
  const byl = new Map(z.pred.svazy.map(s => [s.id, s.urceny !== false]))
  const urceni = po.svazy.filter(s => s.strana === 'souper' && boji(s) && s.urceny !== false && byl.get(s.id) === false)
    .map(s => ({ s, kdo: z.udalosti.find((u): u is U<'urcen'> => u.typ === 'urcen' && u.svaz === s.id)?.kdo ?? null }))
  const nezname = po.svazy.filter(s => s.strana === 'souper' && boji(s) && !znama(s, 'hrac')).length
  const dostreli = (strana: 'hrac' | 'souper') => po.svazy.filter(s => s.strana !== strana && boji(s))
    .map(s => ({ cil: s.jmeno, kdo: hrozby(po, s).map(h => jmeno(po, h.svaz)) })).filter(x => x.kdo.length).sort((a, b) => b.kdo.length - a.kdo.length)
  return { urceni, nezname, my: dostreli('hrac'), oni: dostreli('souper') }
}
function Vyhled({ z }: { z: ZaznamKola }) {
  const v = vyhled(z)
  const radky = (l: { cil: string; kdo: string[] }[]) => l.slice(0, 3).map(x => <li><span>{x.kdo.slice(0, 2).join(', ')}{x.kdo.length > 2 ? ` +${x.kdo.length - 2}` : ''}</span><Sipka /><b>{x.cil}</b></li>)
  return (
    <div class="vyhled">
      {v.urceni.length > 0 && <>
        <h3>Průzkum určil</h3>
        <ul class="urceni">{v.urceni.slice(0, 5).map(({ s, kdo }) => <li><IkonaTridy t={s.trida} /><span><b>{s.jmeno}</b><small>{TRIDY[s.trida].jmeno}, {vyzbrojSvazu(s).jmeno.toLowerCase()}{kdo ? `, zahlédli: ${jmeno(z.po, kdo)}` : ''}</small></span></li>)}</ul>
      </>}
      {v.nezname > 0 && <p class="tlum">Neurčených kontaktů: {v.nezname}. {v.urceni.length ? '' : 'Nejdál vidí stíhači a svazy nahoře, pošli je blíž.'}</p>}
      {v.my.length + v.oni.length === 0 ? <p class="tlum">Ani v příštím kole na sebe nedosáhnete, pokud nepoletíte vstříc.</p> : (
        <div class="dosahy">
          <div><h3>Příští kolo můžeme trefit</h3>{v.my.length ? <ul>{radky(v.my)}</ul> : <p class="tlum">Zatím nikoho.</p>}</div>
          <div class="oni"><h3>Příští kolo mohou trefit nás</h3>{v.oni.length ? <ul>{radky(v.oni)}</ul> : <p class="tlum">Zatím nikoho.</p>}</div>
        </div>
      )}
    </div>
  )
}

export function Shrnuti({ hra }: { hra: Hra }) {
  const s = hra.stav, z = s.zaznam
  if (!z) return null
  const konecMise = !!s.tazeni && !!s.bitva?.konec
  const ztraty = (k: 'hrac' | 'souper') => z.po.svazy.reduce((a, x) => a + (x.strana === k ? z.bilance[x.id]?.ztratil ?? 0 : 0), 0)
  const nase = ztraty('hrac'), jejich = ztraty('souper'), chvile = okamziky(z)
  // co se tímhle kolem pohnulo v zadání mise
  const cile = (z.po.mise?.cile ?? []).filter(c => c.stav !== 'bezi' && z.pred.mise?.cile.find(p => p.id === c.id)?.stav === 'bezi')
  const zbyva = z.po.maxKol - z.kolo
  return (
    <section class="shrnuti lista" aria-label="Shrnutí kola" data-prekazka>
      <header>
        <h2>{konecMise ? 'Bitva skončila' : `Kolo ${z.kolo}`}</h2>
        {z.kolo === 1 && nase + jejich === 0 ? <p class="tlum">Přiblížení, nestřílelo se.</p> : <p>Zničili jsme <b class="nasi">{jejich}</b>, ztratili <b class="jejich">{nase}</b>{!konecMise && zbyva > 0 && <span class="tlum"> · zbývá {sklonuj(zbyva, 'kolo', 'kola', 'kol')}</span>}</p>}
      </header>
      {cile.map(c => <p class={'cil-zmena ' + (c.stav === 'splnen' ? 'nasi' : 'jejich')}>{c.stav === 'splnen' ? 'Splněno' : 'Nesplněno'}: {osloveni(c.text, s.tazeni)}</p>)}
      {z.udalosti.filter((u): u is U<'posily'> => u.typ === 'posily').map(u => { const x = z.po.svazy.find(y => y.id === u.svaz)!; return <p class={'cil-zmena ' + (x.strana === 'hrac' ? 'nasi' : 'jejich')}>{x.strana === 'hrac' ? 'Dorazily nám posily' : 'Dorazily jim posily'}: {TRIDY[x.trida].jmeno.toLowerCase()}, {lodi(x.lode.filter(l => l > 0).length)}.</p> })}
      {chvile.length ? (
        <ol class="chvile">
          {chvile.map(x => (
            <li class={x.druh}>
              <button onClick={() => { void hra.akce.znovuPrehrat(Math.max(0, x.od - 1.5), Math.min(z.delka, x.do + 2)) }} aria-label={`Přehrát od ${Math.round(x.od)}. sekundy: ${x.text}`}>
                <time>{Math.round(x.od)} s</time>
                <span><b>{x.text}</b>{x.proc && <small>{x.proc}</small>}</span>
                <em><Sipka />Přehrát</em>
              </button>
            </li>
          ))}
        </ol>
      ) : nase + jejich > 0 ? <p class="tlum">Jen drobné šrámy. K dobré ráně se nikdo nedostal.</p> : null}
      {!konecMise && !z.po.konec && (chvile.length < 2 || z.kolo === 1) && <Vyhled z={z} />}
      <div class="dvojice">
        <button class="tl" onClick={() => { void hra.akce.znovuPrehrat() }}>Celé kolo znovu</button>
        <button class="zlate velke" data-dal autoFocus onClick={() => hra.akce.dalsiKolo()}>{konecMise ? 'Hlášení' : 'Další kolo'}</button>
      </div>
    </section>
  )
}
