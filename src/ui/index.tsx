/** Rozhraní nad 3D scénou. Kořen propouští kliky, chytají je jen ovládací prvky. */
import { render } from 'preact'
import { useEffect, useReducer } from 'preact/hooks'
import type { Hra } from '../hra/hra'
import { svazySkupiny, type IdSkupiny } from '../hra/veleni'
import './styl.css'
import { Menu, Nahravani } from './menu'
import { Cile, Vysilacka, Hlasky, Karty, Planovani, Prehravac, Pruh } from './bitva'
import { Konec } from './vysledky'
import { Rozestaveni } from './rozestaveni'
import { Shrnuti } from './kolo'
import { sledujZaznamy } from './zaznamy.uloziste'
import { Pruvodce } from './pruvodce'
import { Bublina } from './zaklad'
import { zeZaznamu } from './pomoc'
import { Rozhovor } from './rozhovor'
import { Brifink, Epilog, Lodenice, Mapa, Zprava } from './tazeni'
import { Prulom, System } from './lina'
import { Souboj, Stitek } from './souboj'
import './tazeni.css'

function UI({ hra, koren }: { hra: Hra; koren: HTMLElement }) {
  const [, obnov] = useReducer((n: number) => n + 1, 0)
  useEffect(() => { const odhlas = hra.odber(() => obnov(0)); obnov(0); return odhlas }, [hra])
  const s = hra.stav
  const zive = s.faze === 'prehravani' && s.zaznam ? zeZaznamu(s.zaznam, s.cas) : null
  const vBitve = !!s.bitva && (s.faze === 'planovani' || s.faze === 'prehravani' || s.faze === 'shrnuti')
  return (
    <>
      {s.faze === 'menu' && <Menu hra={hra} />}
      {s.faze === 'dalka' && <Souboj hra={hra} />}
      {(s.faze === 'planovani' || s.faze === 'rozestaveni') && s.dalka.souboj && <Stitek hra={hra} />}
      {s.faze === 'vyprava' && s.plavba && <Prulom plavba={s.plavba} akce={hra.akce.plavba} />}
      {s.faze === 'plavba' && (s.preletMapa ?? s.plavba?.ovladac) && <System o={(s.preletMapa ?? s.plavba!.ovladac)!} />}
      {s.faze === 'nahravani' && <Nahravani podil={s.nahrano} zpet={() => hra.akce.doMenu()} />}
      {s.faze === 'rozhovor' && s.rozhovor && <Rozhovor hra={hra} />}
      {s.faze === 'mapa' && s.tazeni && <Mapa hra={hra} />}
      {s.faze === 'brifink' && s.tazeni && <Brifink hra={hra} />}
      {s.faze === 'lodenice' && s.tazeni && <Lodenice hra={hra} />}
      {s.faze === 'zprava' && s.tazeni && s.zprava && <Zprava hra={hra} />}
      {s.faze === 'epilog' && s.tazeni && <Epilog hra={hra} />}
      {s.faze === 'rozestaveni' && s.bitva && <Rozestaveni hra={hra} />}
      {vBitve && <Cile hra={hra} />}
      {vBitve && <Vysilacka hra={hra} />}
      {vBitve && <Pruh hra={hra} zive={zive} />}
      {vBitve && s.faze === 'planovani' && <Planovani hra={hra} />}
      {vBitve && s.faze === 'prehravani' && (
        <footer data-spodek class="lista prehravani">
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
    const boj = s.faze === 'planovani' || s.faze === 'prehravani'
    const tlacitko = (e.target as Element).closest?.('button, a')
    // mapa systému má vlastní klávesy
    if (s.faze === 'plavba') return
    if (e.key === 'Escape') {
      if (okno) { okno.click(); return }
      if (s.faze === 'rozestaveni' && (s.vybrany || s.zkoumany)) { hra.akce.vybrat(null); hra.akce.zkoumat(null); return }
      if (!boj) { koren.querySelector<HTMLElement>('[data-zpet]')?.click(); return }
      if (s.faze === 'planovani') { if (s.rezim !== 'pohyb') hra.akce.rezim('pohyb'); else if (s.vybrany || s.zkoumany) { hra.akce.vybrat(null); hra.akce.zkoumat(null) } else if (!s.podrobne && s.veleni.vybrane) hra.akce.prepniKridlo(null) }
      return
    }
    const vPoli = (e.target as Element).closest?.('input, textarea, select')
    if (okno || vPoli) return
    if (!boj && (e.code === 'Space' || e.key === 'Enter')) {
      // zaostřené tlačítko se stiskne samo
      if (tlacitko) return
      e.preventDefault()
      if (!e.repeat) koren.querySelector<HTMLElement>('[data-dal]')?.click()
    } else if (/^[1-4]$/.test(e.key) && s.faze === 'rozhovor') {
      koren.querySelector<HTMLElement>(`[data-volba="${e.key}"]`)?.click()
    } else if ((e.key === 'ArrowLeft' || e.key === 'ArrowRight') && s.faze === 'planovani') {
      if (!s.podrobne && !s.veleni.otevrene) {
        const k = s.veleni.kridla, i = k.findIndex(x => x.id === s.veleni.vybrane), d = e.key === 'ArrowRight' ? 1 : -1
        if (k.length > 1 || i < 0) hra.akce.prepniKridlo(k[i < 0 ? 0 : (i + d + k.length) % k.length]?.id ?? null)
        return
      }
      const moje = s.bitva?.svazy.filter(x => x.strana === 'hrac' && x.stav === 'boj' && x.prilet <= s.bitva!.kolo) ?? []
      if (!moje.length) return
      const i = moje.findIndex(x => x.id === s.vybrany), d = e.key === 'ArrowRight' ? 1 : -1
      hra.akce.vybrat(moje[i < 0 ? 0 : (i + d + moje.length) % moje.length].id)
    } else if (e.key === 'Tab' && s.faze === 'planovani') {
      // Tab jde po křídlech, v otevřeném křídle a v podrobném režimu po svazech
      const v = s.veleni, d = e.shiftKey ? -1 : 1, ids = !s.podrobne && !v.otevrene ? [...v.kridla.map(k => k.id), ...(v.transporty ? ['transporty' as const] : [])] : (s.podrobne ? s.bitva!.svazy.map(x => x.id) : svazySkupiny(v, v.vybrane)).filter(x => s.rozkazy[x])
      if (!ids.length) return
      e.preventDefault()
      const i = (ids as string[]).indexOf((!s.podrobne && !v.otevrene ? v.vybrane : s.vybrany) ?? ''), n = ids[i < 0 ? (d > 0 ? 0 : ids.length - 1) : (i + d + ids.length) % ids.length]
      if (s.podrobne || v.otevrene) hra.akce.vybrat(n); else if (n !== v.vybrane) hra.akce.prepniKridlo(n as IdSkupiny)
    } else if (e.code === 'Space') {
      e.preventDefault()
      if (e.repeat) return
      if (s.faze === 'planovani') void hra.akce.provest(); else hra.akce.preskocit()
    } else if (/^[1-9]$/.test(e.key) && (s.faze === 'planovani' || s.faze === 'prehravani')) {
      if (s.faze === 'planovani' && !s.podrobne && !s.veleni.otevrene) { const k = s.veleni.kridla[+e.key - 1]; if (k) hra.akce.prepniKridlo(k.id); return }
      const sv = s.bitva?.svazy.filter(x => x.strana === 'hrac' && !x.odletel)[+e.key - 1]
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
  // před vykreslením: záznamy musí stav dostat dřív než obrazovky
  const odhlasZaznamy = sledujZaznamy(hra)
  render(<UI hra={hra} koren={el} />, el)
  const k = klavesy(hra, el)
  // mezerník na zaostřeném tlačítku by ho jinak ještě stiskl při puštění (Firefox)
  let drzim = false
  const dolu = (e: KeyboardEvent) => { k(e); if (e.code === 'Space') drzim = e.defaultPrevented }
  const nahoru = (e: KeyboardEvent) => { if (e.code === 'Space' && drzim) { drzim = false; e.preventDefault() } }
  window.addEventListener('keydown', dolu)
  window.addEventListener('keyup', nahoru)
  return () => { odhlasZaznamy(); window.removeEventListener('keydown', dolu); window.removeEventListener('keyup', nahoru); render(null, el); el.remove() }
}
