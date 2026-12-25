/** Průvodce první bitvou: jedna věta a zvýrazněný prvek. */
import { useEffect, useRef, useState } from 'preact/hooks'
import type { Hra } from '../hra/hra'

export const KROKY: { text: string; cil: string }[] = [
  { text: 'Klepni na kartu svého svazu.', cil: '[data-pr="karty"]' },
  { text: 'Táhni svazem po scéně tam, kam má letět.', cil: '' },
  { text: 'Změň hladinu: shora a zdola trefíš slabé místo.', cil: '[data-pr="hladina"]' },
  { text: 'Vyber formaci: stěna pálí dopředu, koule kryje všechny strany.', cil: '[data-pr="formace"]' },
  { text: 'Tahle věta ti předem řekne, co rozkaz udělá.', cil: '[data-pr="odhad"]' },
  { text: 'Ostatní zadej stejně, nebo nech poradit štáb.', cil: '[data-pr="poradit"]' },
  { text: 'Hotovo? Proveď kolo.', cil: '[data-pr="provest"]' },
]

const CILE = { text: 'Tady vidíš, co po tobě mise chce. Klepnutím seznam otevřeš.', cil: '[data-pr="cile"]' }
const KOUSEK = { text: 'Velitel má jeden kousek za bitvu. Vyber jeho svaz a šetři ho na pravou chvíli.', cil: '[data-pr="kousek"]' }

/** V misi přibývá krok o cílech a o kousku velitele. */
function kroky(s: Hra['stav']) {
  const k = [...KROKY]
  if (s.bitva?.svazy.some(x => x.strana === 'hrac' && x.kousek && !x.kousekPouzit)) k.splice(k.length - 2, 0, KOUSEK)
  if (s.bitva?.mise) k.unshift(CILE)
  return k
}

export function Pruvodce({ hra, koren }: { hra: Hra; koren: HTMLElement }) {
  const s = hra.stav
  const k = s.napoveda
  const seznam = kroky(s)
  const krok = k === null ? null : seznam[k] ?? null
  const karta = useRef<HTMLDivElement>(null)
  const zvyraz = useRef<HTMLDivElement>(null)
  const [vyska, setVyska] = useState(0)
  // krok se posune sám, jakmile hráč udělá, co chce
  const r = s.vybrany ? s.rozkazy[s.vybrany] : undefined
  const stopa = krok === KROKY[1] ? JSON.stringify(r?.kam ?? null) : krok === KROKY[2] ? String(r?.kam?.hladina ?? '')
    : krok === KROKY[3] ? r?.formace ?? '' : ''
  const start = useRef<{ k: number | null; svaz: string | null; stopa: string }>({ k: null, svaz: null, stopa: '' })
  useEffect(() => {
    const a = start.current
    if (a.k !== k || a.svaz !== s.vybrany) {
      start.current = { k, svaz: s.vybrany, stopa }
      if (krok === KROKY[0] && s.vybrany) hra.akce.napoveda(k! + 1)
    } else if (stopa !== a.stopa && k !== null) hra.akce.napoveda(k + 1)
  })
  // změna šířky okna posune prvky
  useEffect(() => { const f = () => setVyska(v => v + 1); addEventListener('resize', f); return () => removeEventListener('resize', f) }, [])
  useEffect(() => {
    const d = karta.current, z = zvyraz.current
    if (!krok || !d || !z) return
    const r0 = koren.getBoundingClientRect()
    const el = krok.cil ? koren.querySelector(krok.cil) : null
    if (!el) {
      z.style.display = 'none'
      d.style.left = `${Math.max(8, (r0.width - d.offsetWidth) / 2)}px`
      d.style.top = `${Math.max(48, r0.height * 0.22)}px`
      return
    }
    // na telefonu má skupina display: contents, obrys se skládá z jejích tlačítek
    const casti = [el, ...el.children].map(e => e.getBoundingClientRect()).filter(c => c.width > 0)
    if (!casti.length) return
    const r = casti[0].width && el.getClientRects().length ? casti[0] : new DOMRect(
      Math.min(...casti.map(c => c.left)), Math.min(...casti.map(c => c.top)),
      Math.max(...casti.map(c => c.right)) - Math.min(...casti.map(c => c.left)),
      Math.max(...casti.map(c => c.bottom)) - Math.min(...casti.map(c => c.top)))
    Object.assign(z.style, { display: 'block', left: `${r.left - r0.left - 3}px`, top: `${r.top - r0.top - 3}px`, width: `${r.width + 6}px`, height: `${r.height + 6}px` })
    // bublina patří nad celou lištu, aby nezakrývala ovládání
    const lista = koren.querySelector('.lista')?.getBoundingClientRect()
    const strop = Math.min(r.top, lista?.top ?? r.top) - r0.top
    d.style.left = `${Math.max(8, Math.min(r0.width - d.offsetWidth - 8, r.left - r0.left + r.width / 2 - d.offsetWidth / 2))}px`
    d.style.top = `${Math.max(48, strop - d.offsetHeight - 10)}px`
  })
  if (!krok || k === null) return null
  return (
    <>
      <div class="zvyrazneni" ref={zvyraz} />
      <div class="pruvodce" ref={karta} data-v={vyska}>
        <p aria-live="polite">{krok.text}</p>
        <div>
          <span>{k + 1} z {seznam.length}</span>
          <button class="tl" onClick={() => hra.akce.napoveda(null)}>Ukončit</button>
          <button class="zlate" onClick={() => hra.akce.napoveda(k + 1 < seznam.length ? k + 1 : null)}>{k + 1 < seznam.length ? 'Dál' : 'Rozumím'}</button>
        </div>
      </div>
    </>
  )
}
