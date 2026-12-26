/** Vlastní hra: scéna, zvuk, pravidla a rozhraní. Stahuje se, jen když se opravdu hraje (viz main.ts). */
import { vytvorScenu } from './scena'
import { vytvorZvuk } from './zvuk'
import { vytvorHru } from './hra/vytvor'
import { pripojUI } from './ui'
import type { zAdresy } from './souboj/adresa'

export function hraj(odkaz: ReturnType<typeof zAdresy>) {
  const scena = vytvorScenu(document.getElementById('scena')!)
  const hra = vytvorHru(scena, vytvorZvuk())
  pripojUI(document.getElementById('ui')!, hra)
  scena.menu(true, hra.stav.nastaveni.misto)
  if (odkaz) hra.akce.dalka.otevrit(odkaz.id, odkaz.klic)
  // uklidí offline cache staré hry (nový sw.js se sám odhlásí)
  void navigator.serviceWorker?.getRegistrations().then((r) => r.forEach((x) => void x.update())).catch(() => {})
  // pro zkoušky z konzole a Playwrightu
  if (import.meta.env.BASE_URL === './' || ['localhost', '127.0.0.1'].includes(location.hostname)) Object.assign(window, { hra, scena })
  // jen v náhledu (sestavení s relativní cestou): výběr mise v menu
  if (import.meta.env.BASE_URL === './') void import('./hra/nahled').then(({ ukazVyberMise }) => {
    const v = ukazVyberMise()
    hra.odber((x) => { v.style.display = x.faze === 'menu' ? '' : 'none' })
  })

  /** v náhledu a při ?mereni=1 i čas jednotlivých průchodů na grafice v ms */
  const casyGrafiky = () => {
    const c = (scena as { zkouska?: { post?: { hodiny?: { casy: Record<string, number> } } } }).zkouska?.post?.hodiny?.casy, j = c ? Object.keys(c) : []
    return j.length ? ` · grafika ${j.reduce((a, k) => a + c![k]!, 0).toFixed(1)} ms: ${j.sort((a, b) => c![b]! - c![a]!).map((k) => `${k} ${c![k]!.toFixed(2)}`).join(', ')}` : ''
  }

  // klávesa M: plynulost a počty, pro ladění výkonu
  let okenko: HTMLElement | null = null
  window.addEventListener('keydown', (e) => {
    if (e.key.toLowerCase() !== 'm' || e.ctrlKey || e.metaKey) return
    if (okenko) { okenko.remove(); okenko = null; return }
    const o = okenko = document.body.appendChild(document.createElement('div'))
    o.style.cssText = 'position:fixed;left:8px;top:52px;z-index:99;font:13px monospace;background:#000c;color:#fff;padding:6px 8px;pointer-events:none'
    const pis = () => { if (okenko !== o) return; const m = scena.mereni(); o.textContent = `${m.fps} fps · ${m.volani} volání · ${Math.round(m.trojuhelniky / 1000)} tis. · ${m.kvalita}${casyGrafiky()}`; setTimeout(pis, 500) }
    pis()
  })
}
