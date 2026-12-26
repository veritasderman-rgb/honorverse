/**
 * Telefon (dotyk bez myši a kratší strana pod 700 px): hra se nespustí a nic velkého se nestahuje,
 * ukáže se jediná obrazovka s odkazem pro počítač. Bez Preactu a bez stylů hry, ať je to hned.
 */
import type { zAdresy } from './souboj/adresa'

type Odkaz = ReturnType<typeof zAdresy>

export function jenPocitac(dotaz: (q: string) => { matches: boolean } = (q) => matchMedia(q), obrazovka: { width: number; height: number } = screen): boolean {
  return dotaz('(pointer: coarse) and (hover: none)').matches && Math.min(obrazovka.width, obrazovka.height) < 700
}

/** Odkaz k přenesení na počítač: u souboje i s klíčem, který mezitím zmizel z adresy. */
export function adresaProPocitac(web: string, cesta: string, o: Odkaz): string {
  return o ? `${web}${cesta}?souboj=${o.id}${o.klic ? `#klic=${o.klic}` : ''}` : web + cesta
}

export function ukazBranu(koren: HTMLElement, o: Odkaz): void {
  const adresa = adresaProPocitac(location.origin, location.pathname, o)
  koren.lang = 'cs'
  koren.innerHTML = `<style>
.brana{pointer-events:auto;touch-action:manipulation;box-sizing:border-box;height:100%;overflow:auto;display:flex;flex-direction:column;align-items:center;justify-content:safe center;gap:14px;padding:24px;text-align:center;font:17px/1.45 system-ui,sans-serif;color:#e8eef2}
.brana h1{margin:0;font-size:28px;letter-spacing:.14em;text-transform:uppercase}
.brana img{width:min(100%,460px);height:auto;max-height:36vh;object-fit:contain;opacity:.85}
.brana p{margin:0;max-width:30em}
.brana b{color:#ff8a70}
.brana button{font:inherit;font-weight:700;min-height:48px;padding:0 22px;border:0;border-radius:4px;background:#e2b252;color:#140f04}
.brana input{width:min(100%,420px);box-sizing:border-box;font:14px monospace;padding:10px;background:#000;color:#9fb0bb;border:1px solid #334;border-radius:4px}
</style>
<main class="brana">
  <h1>Velkoadmirál</h1>
  <img src="${import.meta.env.BASE_URL}img/lode/praporec.webp" width="800" height="500" alt="">
  <p data-vyzva hidden><b></b> tě vyzývá na souboj.</p>
  <p>Velkoadmirál se hraje na počítači. Velká flotila potřebuje myš a pořádnou obrazovku.</p>
  <button type="button">Zkopírovat odkaz</button>
  <input type="text" readonly hidden aria-label="Odkaz na hru">
</main>`
  const tlacitko = koren.querySelector('button')!, pole = koren.querySelector('input')!
  tlacitko.addEventListener('click', () => {
    // bez schránky (starý prohlížeč, vložená stránka) se odkaz ukáže k ručnímu zkopírování
    const rucne = () => { pole.hidden = false; pole.value = adresa; pole.select() }
    if (!navigator.clipboard) return rucne()
    navigator.clipboard.writeText(adresa).then(() => { tlacitko.textContent = 'Zkopírováno' }, rucne)
  })
  // jméno vyzyvatele: jen z cizího odkazu; vlastní souboj se tu neotvírá
  if (o && !o.klic) void import('./souboj/klient').then(async ({ vytvorKlienta }) => {
    const klient = vytvorKlienta({ uloziste: null })
    await klient.otevrit(o.id)
    const p = klient.stav.pozvanka
    klient.znicit()
    if (!p) return
    const v = koren.querySelector<HTMLElement>('[data-vyzva]')!
    v.querySelector('b')!.textContent = p.vyzyvatel
    v.hidden = false
  }).catch(() => {})
}
