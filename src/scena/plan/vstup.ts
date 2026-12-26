/** Prsty a myš → gesta. Rozhoduje, jestli jde o ťuk, tažení rozkazu, otáčení, posun nebo dva prsty. */
export interface Gesta {
  /** Co je pod prstem: rozkaz se dá táhnout, jinak se posouvá pohled. Pravé tlačítko (nebo Shift) otáčí. */
  stisk(x: number, y: number, dotyk: boolean): 'tahni' | 'nic'
  tahZacal(x: number, y: number): void
  tah(x: number, y: number): void
  tahKonec(zrusit: boolean): void
  tuk(x: number, y: number, dotyk: boolean): void
  dvojtuk(x: number, y: number, dotyk: boolean): void
  pravyTuk(x: number, y: number): void
  najeti(x: number, y: number): void
  odjeti(): void
  otoc(dx: number, dy: number): void
  posun(dx: number, dy: number): void
  natoc(uhel: number): void
  pribliz(krat: number, x: number, y: number): void
  /** true = změnila tažené křídlo, klávesa je tím vyřízená */
  hladina(o: 1 | -1): boolean | void
  /** Kolečko tady mění hladinu místo přiblížení. */
  nadVybranym(x: number, y: number): boolean
}
type Rezim = 'nic' | 'ceka' | 'tah' | 'otaci' | 'posouva' | 'dva' | 'hotovo'

export function pripojVstup(el: HTMLElement, g: Gesta, smi: () => boolean): () => void {
  const prsty = new Map<number, { x: number; y: number }>()
  let rezim: Rezim = 'nic', druh: 'tahni' | 'nic' = 'nic', hlavni = -1
  let sx = 0, sy = 0, px = 0, py = 0, tlac = 0, stisknuto = 0, dotyk = false, posledni = { t: -1e9, x: 0, y: 0 }, kolo = 0
  let dva = { d: 0, u: 0, x: 0, y: 0 }
  const kde = (e: PointerEvent | WheelEvent): [number, number] => { const r = el.getBoundingClientRect(); return [e.clientX - r.left, e.clientY - r.top] }
  const mer = () => {
    const [a, b] = [...prsty.values()]
    return { d: Math.max(20, Math.hypot(b.x - a.x, b.y - a.y)), u: Math.atan2(b.y - a.y, b.x - a.x), x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 }
  }

  const dolu = (e: PointerEvent) => {
    if (!smi()) return
    const [x, y] = kde(e)
    prsty.set(e.pointerId, { x, y })
    try { el.setPointerCapture(e.pointerId) } catch { /* ukazatel už zmizel */ }
    if (prsty.size === 2 && e.pointerType !== 'mouse') {
      if (rezim === 'tah') g.tahKonec(true)
      rezim = 'dva'; dva = mer(); return
    }
    if (prsty.size > 1) return
    hlavni = e.pointerId; dotyk = e.pointerType !== 'mouse'; tlac = e.button; stisknuto = e.timeStamp
    sx = px = x; sy = py = y; rezim = 'ceka'
    druh = tlac === 0 && !e.shiftKey ? g.stisk(x, y, dotyk) : 'nic'
  }
  const pohyb = (e: PointerEvent) => {
    const [x, y] = kde(e), p = prsty.get(e.pointerId)
    if (!smi()) return
    if (!p) { if (e.pointerType === 'mouse' && !prsty.size) g.najeti(x, y); return }
    p.x = x; p.y = y
    if (rezim === 'dva') {
      if (prsty.size < 2) return
      const n = mer()
      g.pribliz(dva.d / n.d, n.x, n.y); g.posun(n.x - dva.x, n.y - dva.y)
      let u = n.u - dva.u; if (u > Math.PI) u -= 2 * Math.PI; if (u < -Math.PI) u += 2 * Math.PI
      g.natoc(u); dva = n; return
    }
    if (e.pointerId !== hlavni) return
    if (rezim === 'ceka') {
      if (Math.hypot(x - sx, y - sy) < (dotyk ? 9 : 4)) return
      rezim = druh === 'tahni' ? 'tah' : tlac === 2 || (tlac === 0 && e.shiftKey) ? 'otaci' : 'posouva'
      if (rezim === 'tah') g.tahZacal(sx, sy)
      else el.style.cursor = 'grabbing'
    }
    if (rezim === 'tah') g.tah(x, y)
    else if (rezim === 'otaci') g.otoc(x - px, y - py)
    else if (rezim === 'posouva') g.posun(x - px, y - py)
    px = x; py = y
  }
  const nahoru = (e: PointerEvent) => {
    if (!prsty.delete(e.pointerId)) return
    const zrus = e.type === 'pointercancel'
    if (rezim === 'dva') { rezim = prsty.size ? 'hotovo' : 'nic'; return }
    if (e.pointerId !== hlavni) { if (!prsty.size) rezim = 'nic'; return }
    if (rezim === 'posouva' || rezim === 'otaci') el.style.cursor = ''
    if (rezim === 'tah') g.tahKonec(zrus)
    else if (rezim === 'ceka' && !zrus && smi()) {
      if (tlac === 2) g.pravyTuk(sx, sy)
      else if (tlac === 0) {
        // od puštění prvního ťuku ke stisku druhého; čas dává událost, takže pomalé kreslení dvojťuk nerozdělí
        const dvojty = stisknuto - posledni.t < (dotyk ? 420 : 340) && Math.hypot(sx - posledni.x, sy - posledni.y) < (dotyk ? 36 : 24)
        if (dvojty) { g.dvojtuk(sx, sy, dotyk); posledni.t = -1e9 } else { g.tuk(sx, sy, dotyk); posledni = { t: e.timeStamp, x: sx, y: sy } }
      }
    }
    rezim = 'nic'; hlavni = -1
  }
  const kolecko = (e: WheelEvent) => {
    if (!smi()) return
    e.preventDefault()
    const d = e.deltaY || e.deltaX
    if (e.shiftKey || (!e.ctrlKey && g.nadVybranym(...kde(e)))) {
      const t = performance.now()
      if (d && t - kolo > 130) { kolo = t; g.hladina(d < 0 ? 1 : -1) }
      return
    }
    const px = d * (e.deltaMode === 1 ? 18 : e.deltaMode === 2 ? 300 : 1), [x, y] = kde(e)
    g.pribliz(Math.exp(Math.max(-160, Math.min(160, px)) * (e.ctrlKey ? 0.008 : 0.0014)), x, y)
  }
  const pryc = () => { if (!prsty.size) g.odjeti() }
  const klavesa = (e: KeyboardEvent) => {
    if (!smi() || e.ctrlKey || e.metaKey || e.altKey) return
    // Esc pustí rozdělané tažení a nic nezadá; zavření výběru si nechá na příště
    if (e.key === 'Escape' && rezim === 'tah') { rezim = 'hotovo'; g.tahKonec(true); e.stopImmediatePropagation(); return }
    const t = e.target as HTMLElement | null
    if (t && /^(INPUT|TEXTAREA|SELECT)$/.test(t.tagName)) return
    if ((e.code === 'KeyE' && g.hladina(1)) || (e.code === 'KeyQ' && g.hladina(-1))) e.stopImmediatePropagation()
  }
  const nabidka = (e: Event) => e.preventDefault()
  const puvodni = el.style.touchAction
  el.style.touchAction = 'none'
  el.addEventListener('pointerdown', dolu); el.addEventListener('pointermove', pohyb)
  el.addEventListener('pointerup', nahoru); el.addEventListener('pointercancel', nahoru)
  el.addEventListener('pointerleave', pryc); el.addEventListener('wheel', kolecko, { passive: false })
  el.addEventListener('contextmenu', nabidka); window.addEventListener('keydown', klavesa, true)
  return () => {
    el.style.touchAction = puvodni
    el.removeEventListener('pointerdown', dolu); el.removeEventListener('pointermove', pohyb)
    el.removeEventListener('pointerup', nahoru); el.removeEventListener('pointercancel', nahoru)
    el.removeEventListener('pointerleave', pryc); el.removeEventListener('wheel', kolecko)
    el.removeEventListener('contextmenu', nabidka); window.removeEventListener('keydown', klavesa, true)
  }
}
