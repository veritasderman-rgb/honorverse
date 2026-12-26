/** Velení záměrem: tři karty křídel, jeden odhad za flotilu a jedna volba zásahu. Rozkazy svazů z toho skládá src/veleni. */
import { useEffect, useRef, useState } from 'preact/hooks'
import type { Hra, HraStav, RadaStabu } from '../hra/hra'
import { HLADINY_DATA, JMENA_HLADIN, KOUSKY, ZASAHY } from '../jadro/data'
import { odhad } from '../jadro/odhad'
import type { Hladina, StavBitvy, Zasah } from '../jadro/typy'
import { odhadKridel, platnyZamysl, prelozit, smeryObchvatu, stredKridla, type IdKridla, type Kridlo, type Zamysl, type ZamyslTransportu } from '../veleni'
import { svazySkupiny, type IdSkupiny } from '../hra/veleni'
import { mistoNabidky, popisTransportu, popisZamyslu, procNe, procNeplati } from '../scena/plan/kridla'
import { postava } from './data'
import { IkonaPostoje, IkonaTridy, IkonaZasahu, Zamek } from './ikony'
import { Portret } from './lide'
import { jmeno, rozmezi, stred, zivych } from './pomoc'
import { videno } from './videno'
import './kridla.css'

const KRYT: Record<IdSkupiny, string> = { linie: 'Krýt Linii', uder: 'Krýt Úder', clona: 'Krýt Clonu', transporty: 'Krýt transporty' }
const DO: Record<IdKridla, string> = { linie: 'Do Linie', uder: 'Do Úderu', clona: 'Do Clony' }
const ZKRATKA: Record<Zasah, string> = { soustredit: 'Terč', rozevrit: 'Úhyb', plnyTah: 'Tah', vzpruha: 'Duch' }
const klid = (b: StavBitvy) => !b.mise && b.kolo === 1
const zamerSlovy = (b: StavBitvy, z: Zamysl | undefined) => popisZamyslu(z, id => jmeno(b, id))
/** Co by křídlo stálo a přineslo s jiným záměrem; ostatní letí podle plánu. */
function zkus(s: HraStav, id: IdKridla, z: Zamysl) {
  const v = s.veleni, r = prelozit(s.bitva!, 'hrac', v.kridla, { ...v.zamysly, [id]: z }, v.zamcene.flatMap(x => s.rozkazy[x] ?? []), { zamery: s.zamery, zasahy: v.zasahy, kousky: v.kousky, transporty: v.transporty?.zamysl })
  return odhadKridel(s.bitva!, v.kridla.filter(k => k.id === id), r, s.zamery, odhad(s.bitva!, r, s.zamery))[0]
}

/** E a Q: u útoku zdola – přímo – shora, u přesunu hladina. */
function vyskaZamyslu(s: HraStav, id: IdKridla, o: 1 | -1): Zamysl | null {
  const z = s.veleni.zamysly[id], b = videno(s.bitva!)
  if (z?.typ === 'uder' || z?.typ === 'obejit') {
    const smery = smeryObchvatu(b, z.cil), ted = z.typ === 'uder' || z.odkud === 'zboku' ? 0 : z.odkud === 'shora' ? 1 : -1, n = ted + o
    return n === 0 ? { typ: 'uder', cil: z.cil } : n === 1 && smery.includes('shora') ? { typ: 'obejit', cil: z.cil, odkud: 'shora' } : n === -1 && smery.includes('zdola') ? { typ: 'obejit', cil: z.cil, odkud: 'zdola' } : null
  }
  const k = s.veleni.kridla.find(x => x.id === id), c = z?.typ === 'drzet' && z.kam ? z.kam : k && stredKridla(b, k), h = (c?.hladina ?? 0) + o
  return c && (!z || z.typ === 'drzet') && Math.abs(h) <= 1 ? { typ: 'drzet', kam: { x: Math.round(c.x), z: Math.round(c.z), hladina: h as Hladina } } : null
}

/** Pravděpodobná hodnota a za ní rozmezí; samotné „0–355“ se nedá použít k rozhodnutí. */
const asi = (r: [number, number]) => r[1] - r[0] < 4 ? rozmezi(r) : <>asi {stred(r)} <small class="tlum">({rozmezi(r)})</small></>

/** Co kolo přinese celé flotile. Sekce pevnosti nejsou lodě, do zničených se nepočítají. */
function Souhrn({ s, b }: { s: HraStav; b: StavBitvy }) {
  const sekce = new Set(b.stanice.sekce.map(x => x.id)), o = Object.values(s.odhady), celkem = (str: 'hrac' | 'souper') => b.svazy.filter(x => x.strana === str).reduce((a, x) => a + zivych(x), 0)
  const soucet = (f: (x: (typeof o)[number]) => [number, number], strop: number): [number, number] => [Math.min(strop, o.reduce((a, x) => a + f(x)[0], 0)), Math.min(strop, o.reduce((a, x) => a + f(x)[1], 0))]
  const ztratime = soucet(x => x.ztratim, celkem('hrac')), znicime = soucet(x => (x.zasahnu && sekce.has(x.zasahnu.na) ? [0, 0] : x.znicim), celkem('souper'))
  const trup = o.some(x => x.vDosahu && x.zasahnu && sekce.has(x.zasahnu.na))
  if (klid(b)) return <p class="kr-souhrn prvni" data-pr="odhad">V 1. kole se nestřílí. Zaujmi místo.</p>
  return (
    <p class="kr-souhrn" data-pr="odhad" aria-live="polite">
      <span>Ztratíme <b class="jejich">{asi(ztratime)}</b></span>
      <span>Zničíme <b class="nasi">{asi(znicime)}</b></span>
      {trup && <span class="tlum">a trup {b.stanice.rezim === 'pevnost' ? 'pevnosti' : 'stanice'}</span>}
    </p>
  )
}

function KartaKridla({ hra, k, b, poradi }: { hra: Hra; k: Kridlo; b: StavBitvy; poradi: number }) {
  const s = hra.stav, v = s.veleni, moje = b.svazy.filter(x => k.svazy.includes(x.id)), vyb = v.vybrane === k.id
  const n = moje.reduce((a, x) => a + zivych(x), 0), celkem = moje.reduce((a, x) => a + x.lode.length, 0)
  const o = klid(b) ? undefined : v.odhady.find(x => x.kridlo === k.id), z = v.zamysly[k.id], ztrata = o ? Math.min(n, stred(o.ztratim)) : 0
  const zamky = k.svazy.filter(x => v.zamcene.includes(x)).length, zasah = k.svazy.map(x => s.rozkazy[x]?.zasah).find(Boolean), kousek = k.svazy.some(x => s.rozkazy[x]?.kousek)
  // tažení začne na kartě a pokračuje nad scénou; nad lištou se nic nezadává
  const tah = useRef<{ x: number; y: number; jede: boolean } | null>(null), jelo = useRef(false)
  useEffect(() => {
    const f = (e: KeyboardEvent) => { if (e.key !== 'Escape' || !tah.current?.jede) return; tah.current = null; e.stopImmediatePropagation(); hra.akce.tahKridla(k.id, 0, 0, 'zrusit') }
    addEventListener('keydown', f, true); return () => removeEventListener('keydown', f, true)
  }, [k.id])
  const nadKartou = (e: PointerEvent) => { const c = document.elementFromPoint(e.clientX, e.clientY)?.closest('[data-kridlo]')?.getAttribute('data-kridlo') as IdSkupiny | undefined; return c && c !== k.id ? c : undefined }
  const nadListou = (e: PointerEvent) => e.clientY > ((e.currentTarget as Element).closest('.lista')?.getBoundingClientRect().top ?? Infinity)
  const konec = (e: PointerEvent) => {
    const t = tah.current; tah.current = null
    if (!t) return
    const r = (e.currentTarget as Element).getBoundingClientRect(), doma = e.clientX > r.left && e.clientX < r.right && e.clientY > r.top && e.clientY < r.bottom
    hra.akce.tahKridla(k.id, e.clientX, e.clientY, !t.jede || doma || e.type === 'pointercancel' ? 'zrusit' : 'konec')
    // ujetá ruka při kliknutí: karta zůstala doma, bere se to jako klik
    if (doma) jelo.current = false
  }
  // cíl utekl nebo padl: štáb zatím bije nejvhodnějšího v dosahu a karta si řekne o nový
  const plati = z && platnyZamysl(s.bitva!, 'hrac', v.kridla, k.id, z), zastaral = plati ? procNeplati(z, plati, b) : null
  const text = zastaral ?? zamerSlovy(b, z)
  return (
    <button class={`karta-kridla${vyb ? ' vybrana' : ''}${v.zadane.includes(k.id) ? ' zadana' : ''}${zastaral ? ' zastarala' : ''}`}
      data-popis={zastaral ? `Zatím: ${zamerSlovy(b, plati)}.` : undefined} data-kridlo={k.id} aria-pressed={vyb}
      aria-label={`${poradi}. křídlo ${k.jmeno}, ${n} z ${celkem} lodí. ${text}.${zamky ? ` Ručně upravených svazů: ${zamky}.` : ''}`}
      onPointerDown={e => { if (e.button) return; jelo.current = false; tah.current = { x: e.clientX, y: e.clientY, jede: false }; hra.akce.tahKridla(k.id, e.clientX, e.clientY, 'stisk'); try { e.currentTarget.setPointerCapture(e.pointerId) } catch { /* ukazatel už zmizel */ } }}
      onPointerMove={e => {
        const t = tah.current; if (!t) return
        if (!t.jede && Math.hypot(e.clientX - t.x, e.clientY - t.y) < 9) return
        t.jede = jelo.current = true
        const nad = nadKartou(e)
        hra.akce.tahKridla(k.id, e.clientX, e.clientY, nad || !nadListou(e) ? 'tah' : 'zpet', nad)
      }}
      onPointerUp={konec} onPointerCancel={konec}
      onClick={() => { if (jelo.current) { jelo.current = false; return } hra.akce.prepniKridlo(k.id) }}>
      <span class="kk-hlava"><b>{k.jmeno}</b>{zamky > 0 && <Zamek />}{zasah && <IkonaZasahu z={zasah} />}{kousek && <i class="kosoctverec">★</i>}<strong>{n}</strong></span>
      <span class="kk-tridy">{moje.filter(x => zivych(x) > 0).map(x => <IkonaTridy t={x.trida} />)}</span>
      <span class="k-trup"><i style={{ width: `${(n / Math.max(1, celkem)) * 100}%` }} />{ztrata > 0 && <u style={{ left: `${((n - ztrata) / celkem) * 100}%`, width: `${(ztrata / celkem) * 100}%` }} />}</span>
      <span class={'kk-zamer' + (z ? '' : ' tlum')}>{text}</span>
      <span class="kk-odhad">{o && <><em class="jejich">−{stred(o.ztratim)}</em>{o.vDosahu ? <em class="nasi">+{stred(o.znicim)}</em> : <small>nedostřelí</small>}</>}</span>
    </button>
  )
}

const UKOLY: { z: ZamyslTransportu; jmeno: string; popis: string }[] = [
  { z: 'pruchod', jmeno: 'K průchodu', popis: 'Nejkratší cestou do průchodu. Lovci půjdou po nich.' },
  { z: 'pockat', jmeno: 'Počkat', popis: 'Zůstat na místě v těsné formaci, než křídla vyčistí cestu.' },
  { z: 'schovat', jmeno: 'Do pole', popis: 'Schovat se mezi asteroidy, kde se hůř zaměřuje.' },
]
const maPruchod = (b: StavBitvy, svazy: string[]) => !!b.mise?.cile.some(c => c.stav === 'bezi' && c.cil.druh === 'dovest' && c.cil.svazy.some(x => svazy.includes(x)))
/** Transporty: užší karta bez tažení, úkol se volí v řadě nad kartami. */
function KartaTransportu({ hra, b }: { hra: Hra; b: StavBitvy }) {
  const s = hra.stav, v = s.veleni, t = v.transporty!, moje = b.svazy.filter(x => t.svazy.includes(x.id)), n = moje.reduce((a, x) => a + zivych(x), 0), celkem = moje.reduce((a, x) => a + x.lode.length, 0)
  const ztrata = klid(b) ? 0 : Math.min(n, t.svazy.reduce((a, x) => a + stred(s.odhady[x]?.ztratim ?? [0, 0]), 0)), text = popisTransportu(t.zamysl, maPruchod(b, t.svazy))
  return (
    <button class={'karta-kridla karta-transportu' + (v.vybrane === 'transporty' ? ' vybrana' : '')} data-kridlo="transporty" aria-pressed={v.vybrane === 'transporty'} aria-label={`Transporty, ${n} z ${celkem} lodí. ${text}.`}
      onClick={() => hra.akce.prepniKridlo('transporty')}>
      <span class="kk-hlava"><b>Transporty</b><strong>{n}</strong></span>
      <span class="k-trup"><i style={{ width: `${(n / Math.max(1, celkem)) * 100}%` }} />{ztrata > 0 && <u style={{ left: `${((n - ztrata) / celkem) * 100}%`, width: `${(ztrata / celkem) * 100}%` }} />}</span>
      <span class="kk-zamer">{text}</span>
      <span class="kk-odhad">{!klid(b) && <em class="jejich">−{ztrata}</em>}</span>
    </button>
  )
}
function RadaTransportu({ hra, b }: { hra: Hra; b: StavBitvy }) {
  const t = hra.stav.veleni.transporty!, pruchod = maPruchod(b, t.svazy), ted = t.zamysl ?? (pruchod ? 'pruchod' : null)
  return (
    <div class="kr-rada" role="group" aria-label="Úkol transportů" data-pr="transporty">
      {UKOLY.filter(u => (u.z !== 'pruchod' || pruchod) && (u.z !== 'schovat' || b.pole.length > 0)).map(u => (
        <button class="prik" aria-pressed={ted === u.z} data-popis={u.popis} onClick={() => hra.akce.transporty(u.z)}><IkonaPostoje x={u.z === 'pruchod' ? 'utok' : u.z === 'pockat' ? 'drzet' : 'kryt'} /><small>{u.jmeno}</small></button>
      ))}
    </div>
  )
}

/** Co jde vybranému křídlu zadat bez tažení, a zásah velení. */
function RadaKridla({ hra, k, b }: { hra: Hra; k: Kridlo; b: StavBitvy }) {
  const s = hra.stav, v = s.veleni, z = v.zamysly[k.id], [zasahy, setZasahy] = useState(false)
  useEffect(() => setZasahy(false), [k.id])
  const dej = (n: Zamysl) => hra.akce.zamysl(k.id, n)
  const maZasah = k.svazy.map(x => v.zasahy[x]).find(Boolean) ?? null, sKouskem = b.svazy.filter(x => k.svazy.includes(x.id) && x.kousek && !x.kousekPouzit && s.rozkazy[x.id]), kousky = sKouskem.filter(x => s.rozkazy[x.id].kousek)
  const body = b.veleni.hrac - v.zamcene.reduce((a, x) => a + (s.rozkazy[x]?.zasah ? ZASAHY[s.rozkazy[x].zasah!].cena : 0), 0)
  return (
    <>
      <div class="kr-rada" role="group" aria-label={`Záměr křídla ${k.jmeno}`}>
        <button class="prik" aria-pressed={z?.typ === 'drzet' && !z.kam} data-popis="Zůstat na místě a pálit na to, co přiletí." onClick={() => dej({ typ: 'drzet', kam: null })}><IkonaPostoje x="drzet" /><small>Držet</small></button>
        {[...v.kridla.map(x => x.id), ...(v.transporty ? ['transporty' as const] : [])].filter(x => x !== k.id).map(x => {
          const ne = procNe(k.id, { typ: 'kryt', koho: x }, v.zamysly)
          return <button class="prik" aria-pressed={z?.typ === 'kryt' && z.koho === x} aria-disabled={!!ne} data-popis={ne ?? 'Letět před nimi a brát rány za ně. Fregaty jim sestřelí torpéda.'} onClick={() => { if (!ne) dej({ typ: 'kryt', koho: x }) }}><IkonaPostoje x="kryt" /><small>{KRYT[x]}</small></button>
        })}
        <button class="prik" aria-pressed={z?.typ === 'stahnout'} data-popis="Odlepit se k vlastnímu kraji a zachránit lodě." onClick={() => dej({ typ: 'stahnout' })}><IkonaPostoje x="ustup" /><small>Stáhnout</small></button>
        <button class={'prik kr-zasah' + (maZasah || kousky.length ? ' zadany' : '')} data-pr="zasah" aria-expanded={zasahy} onClick={() => setZasahy(!zasahy)}>
          {maZasah ? <IkonaZasahu z={maZasah} /> : <span class="kosoctverec">{kousky.length ? '★' : '◆'}</span>}<small>{maZasah ? ZKRATKA[maZasah] : kousky.length ? KOUSKY[kousky[0].kousek!].jmeno : 'Zásah'}</small>
        </button>
      </div>
      {zasahy && (
        <div class="nabidka kr-zasahy" data-prekazka>
          <span>Zásah velení pro křídlo {k.jmeno}, jeden za kolo</span>
          {(Object.keys(ZASAHY) as Zasah[]).map(q => (
            <button class="tl" aria-pressed={maZasah === q} aria-disabled={ZASAHY[q].cena > body} onClick={() => { hra.akce.zasahKridla(k.id, maZasah === q ? null : q); setZasahy(false) }}>
              <IkonaZasahu z={q} /><span>{ZASAHY[q].jmeno}<small>{ZASAHY[q].popis}</small></span>
            </button>
          ))}
          {sKouskem.map(x => (
            <button class="tl" aria-pressed={!!s.rozkazy[x.id].kousek} onClick={() => { hra.akce.kousek(x.id, !s.rozkazy[x.id].kousek); setZasahy(false) }}>
              {x.velitel ? <Portret p={postava(x.velitel)} cls="hlava" /> : <span class="kosoctverec">★</span>}<span>{KOUSKY[x.kousek!].jmeno}<small>{x.jmeno}, jednou za bitvu. {KOUSKY[x.kousek!].popis}</small></span>
            </button>
          ))}
        </div>
      )}
    </>
  )
}

/** Po puštění ve scéně: odkud na nepřítele, u přesunu do jaké hladiny. Nic neblokuje, první možnost už platí. */
export function VolbaSmeru({ hra }: { hra: Hra }) {
  const s = hra.stav, v = s.veleni, q = v.volba, b = s.bitva!, z = q ? v.zamysly[q.kridlo] : undefined
  const ref = useRef<HTMLDivElement>(null), [cisla, setCisla] = useState<{ klic: string; o: (ReturnType<typeof zkus> | null)[] }>({ klic: '', o: [] })
  let moznosti: { jmeno: string; z: Zamysl; plati: boolean; popis: string; dej?: () => void }[] = []
  if (q?.nasi) moznosti = [{ jmeno: 'Nestřílet', z: z ?? { typ: 'drzet', kam: null }, plati: true, popis: 'Záměr zůstane.' },
    { jmeno: 'Zadat po svazech', z: { typ: 'uder', cil: q.nasi }, plati: false, popis: 'Křídlo na ně nestřílí.', dej: () => hra.akce.prepniKridlo(q.kridlo) }]
  else if (z && (z.typ === 'uder' || z.typ === 'obejit')) {
    const smery = smeryObchvatu(videno(b), z.cil), svisle = smery.filter(x => x !== 'zboku'), cil = z.cil
    moznosti = [{ jmeno: 'Přímo', z: { typ: 'uder', cil }, plati: z.typ === 'uder', popis: 'Nejkratší cestou proti čelu.' },
      ...(svisle.length > 1 ? svisle : smery).map(odkud => ({ jmeno: { shora: 'Shora', zdola: 'Zdola', zboku: 'Z boku' }[odkud], z: { typ: 'obejit' as const, cil, odkud }, plati: z.typ === 'obejit' && z.odkud === odkud, popis: 'Zasáhnout slabou stranu.' }))]
  } else if (z?.typ === 'drzet' && z.kam) {
    const kam = z.kam
    moznosti = ([1, 0, -1] as Hladina[]).map(h => ({ jmeno: JMENA_HLADIN[h], z: { typ: 'drzet', kam: { ...kam, hladina: h } }, plati: kam.hladina === h, popis: HLADINY_DATA[h].kCemu }))
  }
  const klic = q && moznosti.length ? `${q.kridlo}${JSON.stringify(moznosti.map(m => m.z))}${b.kolo}` : ''
  useEffect(() => {
    if (!klic || klid(b) || q?.nasi) return
    let i = 0, c = 0; const o: (ReturnType<typeof zkus> | null)[] = moznosti.map(() => null)
    const dal = () => { o[i] = zkus(hra.stav, q!.kridlo, moznosti[i].z); i++; setCisla({ klic, o: [...o] }); if (i < moznosti.length) c = window.setTimeout(dal, 8) }
    c = window.setTimeout(dal, 30)
    return () => clearTimeout(c)
  }, [klic])
  // u místa puštění, ale mimo cíl, křídlo a šipku mezi nimi
  useEffect(() => {
    const d = ref.current, r0 = d?.offsetParent?.getBoundingClientRect()
    if (!d || !q || !r0) return
    const dole = (d.parentElement?.querySelector('.lista')?.getBoundingClientRect().top ?? r0.bottom) - r0.top - 8
    const m = mistoNabidky(d.offsetWidth, d.offsetHeight, { x: q.x - r0.left, y: q.y - r0.top }, q.od && { x: q.od.x - r0.left, y: q.od.y - r0.top }, { x0: 8, y0: 52, x1: r0.width - 8, y1: dole }, q.plno?.map(o => ({ x0: o.x0 - r0.left, y0: o.y0 - r0.top, x1: o.x1 - r0.left, y1: o.y1 - r0.top })))
    d.style.left = `${m.x}px`; d.style.top = `${m.y}px`
  })
  if (!klic || !q) return null
  const o = cisla.klic === klic ? cisla.o : [], ted = o[moznosti.findIndex(m => m.plati)]
  return (
    <div class="volba-smeru" ref={ref} style={{ '--m': moznosti.length }} data-pr="smer" role="group" aria-label={zamerSlovy(b, z)}>
      {q.nasi && <p class="nasi-lide" role="alert">Jsou to naši lidé</p>}
      {moznosti.map((m, i) => {
        const x = o[i], a = x && stred(x.ztratim), c = x && stred(x.znicim)
        return (
          <button class="tl" aria-pressed={m.plati} onClick={m.dej ?? (() => hra.akce.zamysl(q.kridlo, m.z))}>
            <b>{m.jmeno}</b>
            {klid(b) || q.nasi ? <small>{m.popis}</small> : <span class="dopad">{x ? <><i class={ted && a! < stred(ted.ztratim) ? 'lep' : ted && a! > stred(ted.ztratim) ? 'hor' : ''}>−{a}</i><i class={ted && c! > stred(ted.znicim) ? 'lep' : ted && c! < stred(ted.znicim) ? 'hor' : ''}>+{c}</i></> : '…'}</span>}
          </button>
        )
      })}
    </div>
  )
}

/** Nevyužité body velení: jedna věta, komu je dát a co to přinese. */
function RadaKolem({ hra, b, r }: { hra: Hra; b: StavBitvy; r: RadaStabu }) {
  const jm = (id: string) => jmeno(b, id)
  // jeden svaz může dostat zásah i kousek: patří k sobě
  const komu = [...new Set([...Object.keys(r.zasahy), ...r.kousky])].map(id => {
    const z = r.zasahy[id], q = r.kousky.includes(id) ? b.svazy.find(x => x.id === id)?.kousek : null
    return <b>{jm(id)}: {z && <><IkonaZasahu z={z} /> {ZKRATKA[z]}</>}{z && q ? ' a ' : ''}{q ? `„${KOUSKY[q].jmeno}“` : ''}</b>
  })
  const zisk = [r.znicime > 0 && `zničíme o ${r.znicime} víc`, r.ztratime > 0 && `ztratíme o ${r.ztratime} míň`].filter(Boolean).join(', ')
  return (
    <p class="kr-rada kr-hint kr-stab" data-pr="rada">
      <span>Štáb radí: {komu.map((x, i) => <>{i > 0 && ', '}{x}</>)}{zisk ? `. Podle odhadu ${zisk}.` : '.'}</span>
      <button class="tl" onClick={() => hra.akce.pouzijRadu(r)}>Použít</button>
    </p>
  )
}

/** Obsah lišty, když se velí křídlům a žádné není otevřené. */
export function Kridla({ hra }: { hra: Hra }) {
  const s = hra.stav, v = s.veleni, b = videno(s.bitva!), k = v.kridla.find(x => x.id === v.vybrane)
  useEffect(() => {
    const f = (e: KeyboardEvent) => {
      if (e.ctrlKey || e.metaKey || e.altKey || e.repeat || (e.target as Element).closest?.('input, textarea, select') || document.querySelector('.vk .okno[role="dialog"]')) return
      const t = hra.stav.veleni, id = t.vybrane === 'transporty' ? null : t.vybrane
      if (e.code === 'KeyS') hra.akce.poradit()
      else if (id && e.code === 'KeyK') {
        // dokola koho krýt, co nejde, přeskočí
        const koho = [...t.kridla.map(x => x.id), ...(t.transporty ? ['transporty' as const] : [])].filter(x => x !== id && !procNe(id, { typ: 'kryt', koho: x }, t.zamysly)), z = t.zamysly[id]
        if (koho.length) hra.akce.zamysl(id, { typ: 'kryt', koho: koho[(z?.typ === 'kryt' ? koho.indexOf(z.koho) + 1 : 0) % koho.length] })
      } else if (id && (e.code === 'KeyE' || e.code === 'KeyQ')) {
        const n = vyskaZamyslu(hra.stav, id, e.code === 'KeyE' ? 1 : -1); if (n) hra.akce.zamysl(id, n)
      }
      else if (id && e.code === 'KeyD') hra.akce.zamysl(id, { typ: 'drzet', kam: null })
      else if (id && e.code === 'KeyU') hra.akce.zamysl(id, { typ: 'stahnout' })
    }
    addEventListener('keydown', f); return () => removeEventListener('keydown', f)
  }, [])
  const chybi = v.kridla.filter(x => !v.zamysly[x.id])
  // body velení rozhodují víc než cokoli jiného; když leží ladem, štáb si řekne
  const [rada, setRada] = useState<RadaStabu | null>(null)
  useEffect(() => {
    setRada(null)
    if (klid(b) || v.vybrane) return
    const t = setTimeout(() => setRada(hra.akce.rada()), 450)
    return () => clearTimeout(t)
  }, [s.rozkazy, s.zamery, v.vybrane, v.premysli])
  return (
    <>
      <div class="rozkazy kridla-rozkazy">
        <Souhrn s={s} b={b} />
        {k ? <RadaKridla hra={hra} k={k} b={b} /> : v.vybrane === 'transporty' && v.transporty ? <RadaTransportu hra={hra} b={b} />
          : rada && !v.premysli ? <RadaKolem hra={hra} b={b} r={rada} />
          : <p class="kr-rada kr-hint">{v.premysli ? 'Štáb počítá.' : chybi.length ? 'Táhni kartu křídla na nepřítele, na prázdné místo nebo na jiné křídlo, které má krýt.' : 'Záměry platí, dokud je nezměníš.'}</p>}
      </div>
      <div class={'karty-kridel' + (v.transporty ? ' s-transporty' : '')} data-pr="kridla" style={{ '--n': v.kridla.length }}>
        {v.kridla.map((x, i) => <KartaKridla key={x.id} hra={hra} k={x} b={b} poradi={i + 1} />)}
        {v.transporty && <KartaTransportu hra={hra} b={b} />}
      </div>
    </>
  )
}

/** Hlavička otevřeného křídla: zpět, přesun svazu jinam a vrácení ručně upraveného svazu štábu. */
export function HlavaKridla({ hra }: { hra: Hra }) {
  const s = hra.stav, v = s.veleni, svazy = svazySkupiny(v, v.vybrane), id = s.vybrany, naklad = v.vybrane === 'transporty'
  if (!v.vybrane || !svazy.length) return null
  return (
    <div class="kr-hlava">
      <button class="tl" onClick={() => hra.akce.prepniKridlo(v.vybrane)}>‹ Křídla</button>
      <b>{naklad ? 'Transporty' : v.kridla.find(x => x.id === v.vybrane)?.jmeno}</b>
      {id && v.zamcene.includes(id) && <button class="tl zamceny" data-popis="Svaz upravený ručně. Štáb na něj do konce kola nesahá." onClick={() => hra.akce.odemkni(id)}><Zamek /><span>Vrátit štábu</span></button>}
      {id && !naklad && svazy.includes(id) && svazy.length > 1 && v.kridla.filter(x => x.id !== v.vybrane).map(x => <button class="tl" data-popis={`Přeřadit svaz do křídla ${x.jmeno}.`} onClick={() => hra.akce.doKridla(id, x.id)}>{DO[x.id]}</button>)}
    </div>
  )
}
