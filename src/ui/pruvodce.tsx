/** Výuka v první bitvě: každé kolo jedna nebo dvě věci na tom, co se zrovna děje. Nic neblokuje; co hráč už udělal, se přeskočí samo. */
import { useEffect, useRef, useState } from 'preact/hooks'
import type { Hra, HraStav } from '../hra/hra'
import { zivych } from './pomoc'
import { osloveni, postava } from './data'
import { Portret } from './lide'

interface Krok {
  kolo: number
  /** kdo to říká v první misi; jinde a po Halmově konci mluví Varga */
  kdo?: string
  text: (s: HraStav) => string
  /** prvek rozhraní, který se zvýrazní */
  cil?: (s: HraStav) => string
  hotovo: (s: HraStav) => boolean
  /** krok dává smysl jen někdy */
  kdyz?: (s: HraStav) => boolean
}
/** hodnota hra.stav.napoveda: od tohoto čísla jdou všechny kroky za sebou bez ohledu na kolo */
export const VSE_OD_ZACATKU = 100

const rozkazy = (s: HraStav) => Object.values(s.rozkazy)
const vlajka = (s: HraStav) => s.bitva?.svazy.find(x => x.strana === 'hrac' && x.vlajkova)?.jmeno ?? 'svaz'
const prst = () => matchMedia('(pointer: coarse)').matches
const letouni = (s: HraStav) => s.bitva?.svazy.find(x => x.strana === 'hrac' && x.trida === 'fregaty' && s.rozkazy[x.id] && zivych(x) > 0)
const sKouskem = (s: HraStav) => s.bitva?.svazy.find(x => x.strana === 'hrac' && x.kousek && !x.kousekPouzit && s.rozkazy[x.id])
const jmenoKousku = (s: HraStav) => { const x = sKouskem(s); return x?.velitel ? postava(x.velitel).jmeno : x?.jmeno ?? '' }

/** Krátký přehled do menu (Jak se hraje). */
export const KROKY: { text: string }[] = [
  { text: 'Vezmi svaz a táhni ho, kam má letět. Lístek u kurzoru ukáže ztráty a zásahy předem.' },
  { text: 'Klikni na nepřítele: cíl. Dvojklik: přiletět na dostřel a zaútočit.' },
  { text: 'Kolečko nad svazem mění hladinu. Shora a zdola se trefuje slabá strana.' },
  { text: 'Stěna pálí dopředu, koule kryje všechny strany, kužel láme morálku zblízka.' },
  { text: 'Fregaty ať někoho kryjí, sestřelí mu torpéda.' },
  { text: 'Body velení a kousky velitelů si šetři na kolo, které rozhodne.' },
  { text: 'Zbytek zadá štáb. Pak proveď kolo.' },
]
const LEKCE: Krok[] = [
  { kolo: 1, kdo: 'halm', text: s => `${vlajka(s)} je vaše. ${prst() ? 'Ťukněte' : 'Klikněte'} na ni, neurazí se.`, cil: () => '.vk .karta', hotovo: s => !!s.vybrany || rozkazy(s).some(r => r.kam || r.cil) },
  { kolo: 1, kdo: 'halm', text: () => 'Teď s ní táhněte. Modrá plocha je, kam za kolo doletí. Zlatá, kam odtamtud dostřelí.', hotovo: s => rozkazy(s).some(r => r.kam) },
  { kolo: 1, kdyz: s => !s.bitva?.mise, text: () => `V prvním kole se nestřílí. ${prst() ? 'Ťukněte' : 'Najeďte'} na nepřítele: červeně uvidíte, kam doletí a kam pak dostřelí. Postavte se tak, aby se vám to vyplatilo.`, cil: () => '[data-pr="provest"]', hotovo: () => false },
  { kolo: 1, kdo: 'halm', kdyz: s => !!s.bitva?.mise, text: () => 'Lístek u kurzoru říká, co vás to bude stát a co z toho budete mít. Až se vám čísla zalíbí, proveďte kolo.', cil: () => '[data-pr="provest"]', hotovo: () => false },
  { kolo: 2, kdo: 'halm', text: () => `Zepředu je řada jako zeď. Pošlete někoho o hladinu výš nebo níž, ${prst() ? 'ťuknutím na zlaté kolečko' : 'kolečkem nad svazem'}.`, cil: s => s.vybrany ? '[data-pr="hladina"]' : '', hotovo: s => rozkazy(s).some(r => { const x = s.bitva?.svazy.find(y => y.id === r.svaz); return !!r.kam && !!x && r.kam.hladina !== x.hladina }) },
  { kolo: 2, kdo: 'halm', text: () => `A ${prst() ? 'ťukněte' : 'klikněte'} na nepřítele, ať svaz ví, na koho. Dvakrát znamená: leťte tam a do nich.`, hotovo: s => rozkazy(s).some(r => r.cil) },
  { kolo: 3, kdyz: s => !!letouni(s), text: s => `Torpéda sestřelí ${letouni(s)?.jmeno ?? 'fregaty'}, ale jen svazu, který kryjí. Dejte jim Krýt a vyberte koho.`, cil: s => s.vybrany ? '[data-pr="kryt"]' : '', hotovo: s => rozkazy(s).some(r => r.postoj === 'kryt' && r.kryje) },
  { kolo: 4, text: () => 'Tři zlaté kosočtverce jsou body velení na tohle kolo. Terč přidá palbu, Úhyb ubere rány. Do dalšího kola se nešetří.', cil: s => s.vybrany ? '[data-pr="zasah"]' : '.vk .veleni', hotovo: s => rozkazy(s).some(r => r.zasah) },
  { kolo: 4, kdyz: s => !!sKouskem(s), text: s => `Každý velitel umí jeden kousek, jednou za bitvu. ${jmenoKousku(s)} už se nabízí. Tlačítko je vpravo v rozkazech.`, cil: s => s.vybrany ? '[data-pr="kousek"]' : '', hotovo: s => rozkazy(s).some(r => r.kousek) || !!s.bitva?.svazy.some(x => x.strana === 'hrac' && x.kousekPouzit) },
]

export function Pruvodce({ hra, koren }: { hra: Hra; koren: HTMLElement }) {
  const s = hra.stav, kolo = s.bitva?.kolo ?? 1, vse = (s.napoveda ?? 0) >= VSE_OD_ZACATKU
  const [preskoceno, setPreskoceno] = useState<{ klic: string; do: number }>({ klic: '', do: 0 })
  const klic = `${s.bitva?.seed}-${vse ? 'vse' : kolo}`
  const kroky = LEKCE.filter(k => vse || k.kolo === kolo)
  const od = preskoceno.klic === klic ? preskoceno.do : 0
  const i = kroky.findIndex((k, n) => n >= od && !k.hotovo(s) && (!k.kdyz || k.kdyz(s)))
  const krok = i < 0 ? null : kroky[i]
  // co už bylo splněné, se nevrací, ani když hráč rozkaz zase změní
  useEffect(() => { if (i > od) setPreskoceno({ klic, do: i }) }, [i, klic])
  useEffect(() => { if (!krok && (vse || kolo > 4)) hra.akce.napoveda(null) }, [krok, kolo, vse])

  const karta = useRef<HTMLDivElement>(null), zvyraz = useRef<HTMLDivElement>(null)
  const [, obnov] = useState(0)
  useEffect(() => { const f = () => obnov(v => v + 1); addEventListener('resize', f); return () => removeEventListener('resize', f) }, [])
  useEffect(() => {
    const d = karta.current, z = zvyraz.current
    if (!krok || !d || !z) return undefined
    const r0 = koren.getBoundingClientRect(), sel = krok.cil?.(s) ?? '', el = sel ? koren.querySelector(sel.replace(/^\.vk /, '')) : null
    // na telefonu má skupina display: contents, obrys se skládá z jejích tlačítek
    const casti = el ? [el, ...el.children].map(e => e.getBoundingClientRect()).filter(c => c.width > 0) : []
    if (casti.length) {
      const c = el!.getClientRects().length ? [casti[0]] : casti
      const l = Math.min(...c.map(x => x.left)), t = Math.min(...c.map(x => x.top))
      Object.assign(z.style, { display: 'block', left: `${l - r0.left - 3}px`, top: `${t - r0.top - 3}px`, width: `${Math.max(...c.map(x => x.right)) - l + 6}px`, height: `${Math.max(...c.map(x => x.bottom)) - t + 6}px` })
    } else z.style.display = 'none'
    // bublina sedí nad lištou vlevo: nezakrývá svazy uprostřed ani ovládání
    // otevřená nabídka cílů a krytí patří nad lištu taky, bublina jde nad ni (nabídka se vykreslí až po tomhle)
    const posad = () => {
      const lista = koren.querySelector('.lista')?.getBoundingClientRect(), nab = koren.querySelector('.nabidka')?.getBoundingClientRect()
      // tlačítko „Co umí?“ musí zůstat vidět, na úzkém displeji si bublina sedne nad něj
      const co = koren.querySelector('.kdo-je')?.getBoundingClientRect(), vlevo = d.offsetWidth + 16
      const strop = Math.min(lista?.top ?? r0.bottom, ...[nab, co].flatMap(x => (x && x.width && x.left - r0.left < vlevo ? [x.top] : [])))
      d.style.bottom = `${r0.bottom - strop + 10}px`
    }
    posad(); const c = requestAnimationFrame(posad); return () => cancelAnimationFrame(c)
  })
  if (!krok) return null
  // v první misi mluví starý admirál, dokud žije; jinde náčelnice štábu
  const halm = krok.kdo === 'halm' && !!s.bitva?.svazy.some(x => x.velitel === 'halm' && x.stav === 'boj'), kdo = postava(halm ? 'halm' : 'varga')
  return (
    <>
      <div class="zvyrazneni" ref={zvyraz} />
      <div class="pruvodce" ref={karta} data-prekazka>
        <Portret p={kdo} cls="maly" />
        <div class="p-telo">
          <p aria-live="polite"><b>{kdo.jmeno}</b>{osloveni(krok.text(s), s.tazeni)}</p>
          <div>
            <button class="odkaz" onClick={() => hra.akce.napoveda(null)}>Tohle umím, bez výuky</button>
            {i < kroky.length - 1 && <button class="tl" onClick={() => setPreskoceno({ klic, do: i + 1 })}>Dál</button>}
          </div>
        </div>
      </div>
    </>
  )
}
