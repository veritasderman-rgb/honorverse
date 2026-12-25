/** Shrnutí kola: dvě až tři chvíle, které rozhodly, proč, a tlačítko, které je přehraje. */
import type { Hra } from '../hra/hra'
import { FORMACE, KOUSKY, TRIDY, UCINNOST } from '../jadro/data'
import type { Smer, Svaz, Udalost, ZaznamKola } from '../jadro/typy'
import { osloveni } from './data'
import { videno } from './videno'
import { Sipka } from './ikony'
import { jmeno, lodi, sklonuj, SMER, zivych } from './pomoc'

type U<T extends Udalost['typ']> = Extract<Udalost, { typ: T }>
export interface Okamzik { od: number; do: number; druh: 'nasi' | 'jejich'; text: string; proc: string; vaha: number; svaz: string }
const krat = (n: number) => n.toLocaleString('cs-CZ', { maximumFractionDigits: 1 }) + '×'
const OKNO = 4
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
  if (nas >= 1.3 && !zed) return `${odkud} ${FORMACE[f].jmeno} odtud dostává ${krat(nas)}.`
  if (kdo && UCINNOST[kdo.trida][s.trida] >= 1.4) return `${odkud} Na ${{ stihaci: 'stíhače', fregaty: 'fregaty', torpedovci: 'torpédovce', krizniky: 'křižníky', bitevni: 'bitevní lodě', transporty: 'transporty' }[s.trida]} platí tahle zbraň ${krat(UCINNOST[kdo.trida][s.trida])}.`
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
    if (!vlajka && !zlom && (tady.length < 2 || vaha < 0.02)) continue
    const text = vlajka ? `Svaz ${s.jmeno}: padla vlajková loď.` : zlom ? `Svaz ${s.jmeno} se zlomil a utíká.` : `Svaz ${s.jmeno} přišel o ${lodi(tady.length)}.`
    ven.push({ od: t0, do: t1, druh: nase ? 'jejich' : 'nasi', text, proc: proc(z, s, t0, t1, smer), vaha, svaz: s.id })
  }
  for (const u of z.udalosti) {
    if (u.typ === 'stanice') ven.push({ od: u.t, do: u.t, svaz: '', vaha: 0.3, druh: u.drzi === 'hrac' ? 'nasi' : 'jejich', text: u.drzi === 'hrac' ? 'Stanice přešla k nám.' : u.drzi === 'souper' ? 'Stanici drží oni.' : 'O stanici jsme přišli.', proc: u.drzi === 'hrac' ? 'Od teď opravuje nás a pálí za nás.' : 'Pálí proti nám a opravuje je.' })
    if (u.typ === 'sekce') {
      const p = [...z.udalosti].filter((x): x is U<'palba'> => x.typ === 'palba' && x.na === u.sekce && x.t <= u.t).at(-1)
      if (!ven.some(x => x.svaz === 'sekce' && Math.abs(x.od - u.t) < 1)) ven.push({ od: u.t, do: u.t, svaz: 'sekce', vaha: 0.32, druh: z.pred.stanice.drzi === 'hrac' ? 'jejich' : 'nasi', text: `${jmeno(z.po, u.sekce)}: zničeno.`, proc: p ? `Poslední salvu dal svaz ${jmeno(z.po, p.od)}.` : '' })
    }
  }
  ven.sort((a, b) => b.vaha - a.vaha)
  const vyber: Okamzik[] = []
  const volny = (x: Okamzik) => !vyber.some(y => y.svaz === x.svaz && x.svaz !== '')
  for (const x of ven) if (vyber.length < 3 && volny(x)) vyber.push(x)
  // ať není vidět jen jedna strana mince
  for (const d of ['nasi', 'jejich'] as const) if (vyber.length && !vyber.some(x => x.druh === d)) { const x = ven.find(y => y.druh === d && volny(y)); if (x) { if (vyber.length === 3) vyber.pop(); vyber.push(x) } }
  return vyber.sort((a, b) => a.od - b.od)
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
        <p>Zničili jsme <b class="nasi">{jejich}</b>, ztratili <b class="jejich">{nase}</b>{!konecMise && zbyva > 0 && <span class="tlum"> · zbývá {sklonuj(zbyva, 'kolo', 'kola', 'kol')}</span>}</p>
      </header>
      {cile.map(c => <p class={'cil-zmena ' + (c.stav === 'splnen' ? 'nasi' : 'jejich')}>{c.stav === 'splnen' ? 'Splněno' : 'Nesplněno'}: {osloveni(c.text, s.tazeni)}</p>)}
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
      ) : <p class="tlum">{nase + jejich > 0 ? 'Jen drobné šrámy, nikdo se nedostal na dobrou ránu.' : 'Nikdo na nikoho nedostřelil.'}</p>}
      <div class="dvojice">
        <button class="tl" onClick={() => { void hra.akce.znovuPrehrat() }}>Celé kolo znovu</button>
        <button class="zlate velke" data-dal autoFocus onClick={() => hra.akce.dalsiKolo()}>{konecMise ? 'Hlášení' : 'Další kolo'}</button>
      </div>
    </section>
  )
}
