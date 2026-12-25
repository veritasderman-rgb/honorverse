/** Portrét nebo monogram. */
import type { Postava } from '../tazeni/typy'
import { monogram } from './data'

export function Portret({ p, cls }: { p: Postava; cls?: string }) {
  const c = `portret s-${p.strana} ${cls ?? ''}`
  return p.portret
    ? <img class={c} src={`${import.meta.env.BASE_URL}img/lide/${p.portret}.webp`} alt="" width="256" height="320" draggable={false} />
    : <span class={c + ' bez'} aria-hidden="true">{monogram(p.jmeno)}</span>
}

/** Stupeň zkušenosti jako prýmky. */
export function Prymky({ n, popis }: { n: number; popis?: string }) {
  if (!n) return null
  return (
    <span class="prymky" role="img" aria-label={popis ?? `Stupeň ${n}`}>
      {Array.from({ length: n }, () => <i />)}
    </span>
  )
}
