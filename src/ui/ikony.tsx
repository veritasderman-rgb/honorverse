/** Všechny ikony jako jednoduché SVG v mřížce 24×24. */
import type { JSX } from 'preact'
import type { Formace, Postoj, Trida, Zasah } from '../jadro/typy'

function S({ d, plne, cls }: { d: JSX.Element; plne?: boolean; cls?: string }) {
  return (
    <svg class={'iko ' + (cls ?? '')} viewBox="0 0 24 24" aria-hidden="true" fill={plne ? 'currentColor' : 'none'}
      stroke={plne ? 'none' : 'currentColor'} stroke-width="2" stroke-linecap="round" stroke-linejoin="round">{d}</svg>
  )
}
const p = (d: string) => <path d={d} />

const TRIDY: Record<Trida, JSX.Element> = {
  stihaci: p('M7 3l3 6-3-1.6L4 9zM17 3l3 6-3-1.6L14 9zM12 12l3.6 8-3.6-2-3.6 2z'),
  fregaty: p('M12 2l4 9v9l-4-2.5L8 20v-9z'),
  torpedovci: p('M9 3h6v12l-3 3-3-3zM4 8h2v10H4zM18 8h2v10h-2zM11 20h2v3h-2z'),
  krizniky: p('M12 1l3 6v5l4 3v5h-4l-1 3h-4l-1-3H5v-5l4-3V7z'),
  bitevni: p('M9 2h6l1 5 5 4v9l-4 2H7l-4-2v-9l5-4z'),
  transporty: p('M7 4h10v4H7zM5 9h14v5H5zM7 15h10v5H7z'),
}
export const IkonaTridy = ({ t }: { t: Trida }) => <S plne d={TRIDY[t]} />

const tecky = (b: [number, number][]) => <>{b.map(([x, y]) => <circle cx={x} cy={y} r="1.9" />)}</>
const FORMACE: Record<Formace, JSX.Element> = {
  stena: tecky([[3, 9], [9, 9], [15, 9], [21, 9], [3, 15], [9, 15], [15, 15], [21, 15]]),
  kuzel: tecky([[12, 4], [9, 10], [15, 10], [6, 16], [12, 16], [18, 16], [3, 21], [21, 21]]),
  koule: tecky([[12, 3], [18.4, 5.6], [21, 12], [18.4, 18.4], [12, 21], [5.6, 18.4], [3, 12], [5.6, 5.6], [12, 12]]),
  rozptyl: tecky([[4, 4], [17, 3], [11, 9], [21, 12], [3, 14], [14, 16], [7, 21], [20, 21]]),
}
export const IkonaFormace = ({ f }: { f: Formace }) => <S plne d={FORMACE[f]} />

const POSTOJE: Record<Postoj, JSX.Element> = {
  utok: p('M4 20L18 6M11 4h9v9M4 13l7 7'),
  drzet: p('M5 5h14M5 19h14M12 5v14M8 12h8'),
  kryt: p('M12 2l8 3v7c0 5-3.500 8-8 10-4.500-2-8-5-8-10V5z'),
  ustup: p('M9 6l-6 6 6 6M3 12h11a6 6 0 006-6V4'),
}
export const IkonaPostoje = ({ x }: { x: Postoj }) => <S d={POSTOJE[x]} />

const ZASAHY: Record<Zasah, JSX.Element> = {
  soustredit: <><circle cx="12" cy="12" r="6" />{p('M12 1v6M12 17v6M1 12h6M17 12h6')}</>,
  rozevrit: p('M10 6l-7 6 7 6M14 6l7 6-7 6'),
  plnyTah: p('M4 5l8 7-8 7M13 5l8 7-8 7'),
  vzpruha: p('M13 2L5 13h6l-1 9 9-12h-6z'),
}
export const IkonaZasahu = ({ z }: { z: Zasah }) => <S d={ZASAHY[z]} />

export const Hladina = ({ h }: { h: -1 | 0 | 1 }) =>
  <S plne d={h === 1 ? p('M12 5l8 13H4z') : h === -1 ? p('M12 19L4 6h16z') : <circle cx="12" cy="12" r="6" />} />

export const IkonaMin = () => <S d={<><circle cx="12" cy="12" r="5.5" />{p('M12 2v4M12 18v4M2 12h4M18 12h4M5 5l2.800 2.800M16.200 16.200L19 19M19 5l-2.800 2.800M7.800 16.200L5 19')}</>} />
export const Sipka = () => <S d={p('M3 12h17M14 6l6 6-6 6')} />
export const Cil = () => <S d={<><circle cx="12" cy="12" r="8" /><circle cx="12" cy="12" r="2" /></>} />
export const Nabidka = () => <S d={p('M4 6h16M4 12h16M4 18h16')} />
export const Zvuk = ({ ticho }: { ticho: boolean }) =>
  <S d={p(ticho ? 'M4 9h4l5-4v14l-5-4H4zM17 9l5 6M22 9l-5 6' : 'M4 9h4l5-4v14l-5-4H4zM17 8a6 6 0 010 8')} />
export const Zpet = () => <S d={p('M9 5L4 10l5 5M4 10h10a6 6 0 010 12h-2')} />
export const Stab = () => <S d={p('M12 3l2.600 5.600 6 .700-4.500 4.100 1.200 6L12 16.400 6.700 19.400l1.200-6L3.400 9.300l6-.700z')} />
export const Zamek = () => <S cls="zamek" d={<><rect x="5" y="11" width="14" height="9" />{p('M8 11V8a4 4 0 018 0v3')}</>} />
export const TriKridla = () => <S d={p('M12 3l4 7H8zM5 13l4 7H1zM19 13l4 7h-8z')} />
export const Posuvniky = () => <S d={p('M4 7h16M4 12h16M4 17h16M9 5v4M15 10v4M7 15v4')} />
export const Film = () => <S d={p('M3 7h13v11H3zM16 11l5-3v9l-5-3z')} />
export const Preskocit = () => <S plne d={p('M4 5l9 7-9 7zM13 5l7 7-7 7zM20 5h2v14h-2z')} />
export const Velitelska = () => <S plne cls="vlajka" d={p('M5 3h15l-4 5 4 5H7v9H5z')} />
