/** Jen v náhledu (sestavení s relativní cestou): výběr mise, aby šla kterákoli zkusit hned. Do ostré hry se nedostane. */
import { novaMise } from '../jadro'
import { KLIC } from '../tazeni/uloziste'
import type { Rozhodnuti, StavTazeni } from '../tazeni/typy'
import { PRIBEH, rizeni } from './rizeni'

/** Pozice před misí: předchozí se prohlásí za vyhrané s menšími ztrátami, volby se berou náhodně. */
export function poziceMise(id: string): StavTazeni {
  let s = rizeni.nove({ obtiznost: 'stredni', osloveni: 'Admirále', seed: (Math.random() * 1e9) | 0 })
  const zvol = (x: Rozhodnuti | undefined) => {
    const v = rizeni.volby(s, x)
    if (x && v.length) { s = rizeni.rozhodni(s, x, v[Math.floor(Math.random() * v.length)]!.id); s = { ...s, priznaky: { ...s.priznaky, [`_rozhodnuto-${x.id}`]: true } } }
  }
  for (let m = rizeni.mise(s); m && m.id !== id; m = rizeni.mise(s)) {
    zvol(m.pred)
    const vyb = [...s.flotila].sort((a, b) => Number(b.vlajkova) - Number(a.vlajkova)).slice(0, m.mist).map((x) => x.id)
    const b = novaMise(rizeni.zadani(s, vyb))
    b.konec = { vitez: 'hrac', duvod: 'cile' } as typeof b.konec
    for (const c of b.mise?.cile ?? []) c.stav = 'splnen'
    s = rizeni.uzavri(s, b, vyb, 5).stav
    zvol(m.po)
  }
  return s
}
export function ukazVyberMise() {
  const v = document.createElement('select')
  v.setAttribute('aria-label', 'Náhled: skočit na misi')
  v.style.cssText = 'position:fixed;left:8px;bottom:8px;z-index:99;background:#0d1626;color:#cfe0ff;border:1px solid #35507a;border-radius:4px;padding:6px 8px;font:13px "Fira Sans",sans-serif;opacity:.85'
  v.innerHTML = '<option value="">Náhled: skočit na misi…</option>' + PRIBEH.mise.map((m) => `<option value="${m.id}">${m.cislo}. ${m.nazev}</option>`).join('')
  v.onchange = () => { if (v.value) { localStorage.setItem(KLIC, JSON.stringify(poziceMise(v.value))); location.reload() } }
  document.body.append(v)
  return v
}
