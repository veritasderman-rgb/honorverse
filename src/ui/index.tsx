/** Rozhraní nad 3D scénou. Kořen propouští kliky, chytají je jen ovládací prvky. */
import { render } from 'preact'
import { useEffect, useReducer } from 'preact/hooks'
import type { Hra } from '../hra/hra'
import './styl.css'
import { Menu, Nahravani } from './menu'
import { Akce, Hlasky, Karty, Prehravac, Pruh, Rozkazy } from './bitva'
import { Konec, Shrnuti } from './vysledky'
import { Pruvodce } from './pruvodce'
import { Bublina } from './zaklad'
import { zeZaznamu } from './pomoc'

function UI({ hra, koren }: { hra: Hra; koren: HTMLElement }) {
  const [, obnov] = useReducer((n: number) => n + 1, 0)
  useEffect(() => { const odhlas = hra.odber(() => obnov(0)); obnov(0); return odhlas }, [hra])
  const s = hra.stav
  const zive = s.faze === 'prehravani' && s.zaznam ? zeZaznamu(s.zaznam, s.cas) : null
  const vBitve = !!s.bitva && (s.faze === 'planovani' || s.faze === 'prehravani' || s.faze === 'shrnuti')
  return (
    <>
      {s.faze === 'menu' && <Menu hra={hra} />}
      {s.faze === 'nahravani' && <Nahravani podil={s.nahrano} />}
      {vBitve && <Pruh hra={hra} zive={zive} />}
      {vBitve && s.faze === 'planovani' && (
        <footer class={'lista planovani' + (s.vybrany ? ' s-vyberem' : '')}>
          <Rozkazy hra={hra} />
          <Karty hra={hra} zive={null} />
          <Akce hra={hra} />
        </footer>
      )}
      {vBitve && s.faze === 'prehravani' && (
        <footer class="lista prehravani">
          <Prehravac hra={hra} />
          <Karty hra={hra} zive={zive} />
        </footer>
      )}
      {vBitve && s.faze === 'prehravani' && <Hlasky hra={hra} />}
      {vBitve && s.faze === 'shrnuti' && <Shrnuti hra={hra} />}
      {s.faze === 'konec' && s.bitva && <Konec hra={hra} />}
      {s.faze === 'planovani' && s.napoveda !== null && <Pruvodce hra={hra} koren={koren} />}
      <Bublina koren={koren} />
    </>
  )
}

function klavesy(hra: Hra, koren: HTMLElement) {
  return (e: KeyboardEvent) => {
    if (e.ctrlKey || e.metaKey || e.altKey) return
    const s = hra.stav
    const okno = koren.querySelector<HTMLElement>('.okno[role="dialog"] .okno-hlava button')
    if (e.key === 'Escape') {
      if (okno) { okno.click(); return }
      if (s.faze === 'planovani') { if (s.rezim !== 'pohyb') hra.akce.rezim('pohyb'); else hra.akce.vybrat(null) }
      return
    }
    const vPoli = (e.target as Element).closest?.('input, textarea, select')
    if (okno || vPoli) return
    if (e.code === 'Space') {
      if (s.faze !== 'planovani' && s.faze !== 'prehravani') return
      e.preventDefault()
      if (e.repeat) return
      if (s.faze === 'planovani') { if (s.napoveda !== null) hra.akce.napoveda(null); void hra.akce.provest() } else hra.akce.preskocit()
    } else if (/^[1-9]$/.test(e.key) && (s.faze === 'planovani' || s.faze === 'prehravani')) {
      const sv = s.bitva?.svazy.filter(x => x.strana === 'hrac')[+e.key - 1]
      if (sv) hra.akce.vybrat(sv.id)
    } else if (e.key.toLowerCase() === 'z' || e.key.toLowerCase() === 'y') { if (s.faze === 'planovani') hra.akce.zpet() }
    else if (e.key.toLowerCase() === 'f' && (s.faze === 'planovani' || s.faze === 'prehravani')) hra.akce.film(!s.film)
  }
}

export function pripojUI(koren: HTMLElement, hra: Hra): () => void {
  const el = document.createElement('div')
  el.className = 'vk'
  el.lang = 'cs'
  koren.appendChild(el)
  render(<UI hra={hra} koren={el} />, el)
  const k = klavesy(hra, el)
  // mezerník na zaostřeném tlačítku by ho jinak ještě stiskl při puštění (Firefox)
  let drzim = false
  const dolu = (e: KeyboardEvent) => { k(e); if (e.code === 'Space') drzim = e.defaultPrevented }
  const nahoru = (e: KeyboardEvent) => { if (e.code === 'Space' && drzim) { drzim = false; e.preventDefault() } }
  window.addEventListener('keydown', dolu)
  window.addEventListener('keyup', nahoru)
  return () => { window.removeEventListener('keydown', dolu); window.removeEventListener('keyup', nahoru); render(null, el); el.remove() }
}
