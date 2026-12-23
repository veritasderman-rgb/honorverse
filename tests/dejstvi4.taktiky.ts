/** Taktiky automatického kapitána pro mise 17–23. */
import type { Velitel } from './dejstvi4.kapitan'

const svit = (v: Velitel): void => v.jednou('svit', () => v.moje().forEach(s =>
  v.rozkaz({ kind: 'setActiveSensors', shipId: s.id, on: true })))

const d = (a: { pos: { x: number; y: number } }, b: { pos: { x: number; y: number } }): number =>
  Math.hypot(a.pos.x - b.pos.x, a.pos.y - b.pos.y)

function konvoj18(v: Velitel, spolu: boolean): void {
  svit(v)
  const zive = [1, 2].filter(v.zije)
  v.palba(zive, 'nearest')
  if (v.state.t > 760 && v.lod(10)?.side === 'neutral') v.rozkaz({ kind: 'demandSurrender', shipId: 1, targetId: 10 })
  const [lovec, strazce] = zive.sort((a, b) => Number(v.lod(b)!.missiles > 40) - Number(v.lod(a)!.missiles > 40) || a - b)
  const a = v.lod(lovec)!
  const cil = v.cile(a)[0]
  const zadni = [8, 7, 6, 5, 4, 3].find(id => v.zije(id))
  v.tah(zive, 0.8)
  if (cil && d(cil, a) < 1.6e7) v.stihej(lovec, cil.id)
  else if (zadni) v.kurz(lovec, v.lod(zadni === 8 ? 5 : zadni)!.pos.x + 4e6, 0)
  if (strazce) {
    if (spolu && cil && d(cil, a) < 1.6e7) v.stihej(strazce, cil.id)
    else if (zadni) v.stihej(strazce, zadni)
  }
  for (const id of zive) if (cil && v.lod(id)!.pods && d(cil, v.lod(id)!) < 4e6) v.rozkaz({ kind: 'launchPods', shipId: id, targetId: cil.id })
}

export const TAKTIKY: Record<string, Record<string, (v: Velitel) => void>> = {
  17: {
    // nejdřív plošiny, pak stěna u stanice; na druhý nájezd dvě lodě k trajektu
    'rozdělit': v => {
      svit(v)
      v.tah([1, 2, 3, 4], 0.7)
      const bezPlosin = ![7, 8, 9].some(id => v.zije(id))
      v.palba([1, 2, 3, 4], bezPlosin ? 'nearest' : 'spread')
      if (v.state.flags['druhy-tu']) {
        for (const id of [3, 4]) {
          const cil = [9171, 9172, 9173].filter(v.zije)[0]
          if (cil) v.stihej(id, cil)
        }
      }
      const c = v.cile(v.lod(1)!)[0]
      if (bezPlosin && c) v.jednou('podA', () => {})
      for (const s of v.moje()) {
        const n = v.cile(s)[0]
        if (n && s.pods > 0 && n.classId !== 'probe' && Math.hypot(n.pos.x - s.pos.x, n.pos.y - s.pos.y) < 6e6) {
          v.rozkaz({ kind: 'launchPods', shipId: s.id, targetId: n.id })
        }
      }
    },
    // všechno zůstane pod deštníkem stanice
    'držet': v => {
      svit(v)
      v.tah([1, 2, 3, 4], 0.6)
      v.palba([1, 2, 3, 4], [7, 8, 9].some(id => v.zije(id)) ? 'spread' : 'nearest')
    },
  },
  18: {
    // jeden torpédoborec jde nájezdům naproti, druhý drží zadní loď; komu dojdou rakety, ten se vrátí ke konvoji
    'vyzvat': v => konvoj18(v, false),
    // oba spolu na nejbližší hrozbu, konvoj zůstává chvílemi sám
    'dvojice': v => konvoj18(v, true),
  },
}
