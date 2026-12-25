/** Společné drobnosti: zvukový panel, okno, bublina s vysvětlením. */
import type { ComponentChildren } from 'preact'
import { useEffect, useRef, useState } from 'preact/hooks'
import type { Hra } from '../hra/hra'
import { Zvuk as IkonaZvuku } from './ikony'

export function NastaveniZvuku({ hra }: { hra: Hra }) {
  const z = hra.stav.zvuk
  const posuv = (klic: 'hudba' | 'efekty', popis: string) => (
    <label class="posuv">
      <span>{popis}</span>
      <input type="range" min="0" max="1" step="0.05" value={z[klic]} disabled={z.ticho}
        onInput={e => hra.akce.zvuk({ [klic]: +(e.target as HTMLInputElement).value })} />
    </label>
  )
  return (
    <div class="zvuk">
      <button class="tl" aria-pressed={z.ticho} onClick={() => hra.akce.zvuk({ ticho: !z.ticho })}>
        <IkonaZvuku ticho={z.ticho} />{z.ticho ? 'Zvuk vypnutý' : 'Zvuk zapnutý'}
      </button>
      {posuv('hudba', 'Hudba')}
      {posuv('efekty', 'Efekty')}
    </div>
  )
}

export function Okno({ nazev, zavrit, children }: { nazev: string; zavrit: () => void; children: ComponentChildren }) {
  const ref = useRef<HTMLDivElement>(null)
  // zaostření zůstane v okně a po zavření se vrátí, kde bylo
  useEffect(() => { const pred = document.activeElement as HTMLElement | null; ref.current?.focus(); return () => { if (pred?.isConnected) pred.focus() } }, [])
  const tab = (e: KeyboardEvent) => {
    if (e.key !== 'Tab' || !ref.current) return
    const l = [...ref.current.querySelectorAll<HTMLElement>('button:not(:disabled), input:not(:disabled), select, [tabindex="0"]')]
    const kraj = e.shiftKey ? l[0] : l.at(-1), jinam = e.shiftKey ? l.at(-1) : l[0]
    if (document.activeElement === kraj || (e.shiftKey && document.activeElement === ref.current)) { e.preventDefault(); jinam?.focus() }
  }
  return (
    <div class="zaves" onClick={e => { if (e.target === e.currentTarget) zavrit() }}>
      <div class="okno" role="dialog" aria-modal="true" aria-label={nazev} tabIndex={-1} ref={ref} onKeyDown={tab}>
        <div class="okno-hlava"><h2>{nazev}</h2><button class="tl" onClick={zavrit}>Zavřít</button></div>
        {children}
      </div>
    </div>
  )
}

/** Vysvětlení k prvkům s data-popis: po najetí myší nebo po podržení prstem. */
export function Bublina({ koren }: { koren: HTMLElement }) {
  const [b, setB] = useState<{ text: string; el: Element } | null>(null)
  const ref = useRef<HTMLDivElement>(null)
  useEffect(() => {
    let cekani = 0, drzeno = false, x = 0, y = 0, mx = -1, my = -1
    const najdi = (e: Event) => (e.target as Element).closest?.('[data-popis]') ?? null
    const zrus = () => { clearTimeout(cekani); setB(null) }
    const ukaz = (el: Element, za: number, prst: boolean) => {
      clearTimeout(cekani)
      cekani = window.setTimeout(() => { drzeno = prst; setB({ text: el.getAttribute('data-popis')!, el }) }, za)
    }
    const nad = (e: PointerEvent) => { if (e.pointerType === 'mouse') { // prvek přijel pod stojící myš: nikdo se na nic neptal
      if (e.clientX === mx && e.clientY === my) return
      const el = najdi(e); if (el) ukaz(el, 350, false); else zrus() } }
    const dolu = (e: PointerEvent) => {
      drzeno = false; x = mx = e.clientX; y = my = e.clientY
      const el = najdi(e)
      if (e.pointerType === 'mouse') zrus(); else if (el) ukaz(el, 450, true)
    }
    const posun = (e: PointerEvent) => { if (e.pointerType === 'mouse') { mx = e.clientX; my = e.clientY } if (e.pointerType !== 'mouse' && Math.hypot(e.clientX - x, e.clientY - y) > 10) zrus() }
    const nahoru = (e: PointerEvent) => { if (e.pointerType !== 'mouse') { clearTimeout(cekani); window.setTimeout(() => setB(null), 1800) } }
    // po podržení se tlačítko nestiskne
    const klik = (e: Event) => { if (drzeno) { drzeno = false; e.stopPropagation(); e.preventDefault() } }
    const nabidka = (e: Event) => { if (najdi(e)) e.preventDefault() }
    koren.addEventListener('pointerover', nad)
    koren.addEventListener('pointerleave', zrus)
    koren.addEventListener('pointerdown', dolu)
    koren.addEventListener('pointermove', posun)
    koren.addEventListener('pointerup', nahoru)
    koren.addEventListener('pointercancel', zrus)
    koren.addEventListener('click', klik, true)
    koren.addEventListener('contextmenu', nabidka)
    return () => {
      clearTimeout(cekani)
      koren.removeEventListener('pointerover', nad); koren.removeEventListener('pointerleave', zrus)
      koren.removeEventListener('pointerdown', dolu); koren.removeEventListener('pointermove', posun)
      koren.removeEventListener('pointerup', nahoru); koren.removeEventListener('pointercancel', zrus)
      koren.removeEventListener('click', klik, true); koren.removeEventListener('contextmenu', nabidka)
    }
  }, [])
  useEffect(() => {
    const d = ref.current
    if (!b || !d) return
    if (!b.el.isConnected) { setB(null); return }
    const k = koren.getBoundingClientRect(), r = b.el.getBoundingClientRect()
    const x = Math.max(8, Math.min(k.width - d.offsetWidth - 8, r.left - k.left + r.width / 2 - d.offsetWidth / 2))
    let y = r.top - k.top - d.offsetHeight - 8
    if (y < 8) y = r.bottom - k.top + 8
    d.style.transform = `translate(${x}px, ${y}px)`
    d.style.visibility = 'visible'
  })
  return b ? <div class="bublina" role="tooltip" ref={ref}>{b.text}</div> : null
}
