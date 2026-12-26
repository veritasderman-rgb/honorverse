/** Části rozhraní, které se stahují, až když jsou potřeba: Průlom, mapa systému a příručka. */
import type { ComponentType } from 'preact'
import { useEffect, useState } from 'preact/hooks'

function lina<P extends object>(nacti: () => Promise<ComponentType<P>>) {
  let Hotova: ComponentType<P> | null = null
  return function Lina(p: P) {
    const [, obnov] = useState(false)
    useEffect(() => { if (!Hotova) void nacti().then((c) => { Hotova = c; obnov(true) }, (e) => console.warn('část hry se nestáhla', e)) }, [])
    return Hotova ? <Hotova {...p} /> : null
  }
}
export const Prirucka = lina(() => import('./prirucka').then((m) => m.Prirucka))
export const Prulom = lina(() => import('./prulom').then((m) => m.Prulom))
export const System = lina(() => import('./system').then((m) => m.System))
