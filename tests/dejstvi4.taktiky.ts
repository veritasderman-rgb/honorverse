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

function najezd19(v: Velitel, boje: number, nahlas: boolean): void {
  const lod = v.lod(1)!
  const doky = [2, 3, 4].filter(v.zije).sort((a, b) => d(v.lod(a)!, lod) - d(v.lod(b)!, lod))
  const nejblizsi = doky.length ? d(v.lod(doky[0])!, lod) : Infinity
  if (!lod.wedgeOn && (nahlas || v.state.flags.poplach || nejblizsi < 9e6)) {
    v.rozkaz({ kind: 'setWedge', shipId: 1, on: true })
    svit(v)
  }
  const b = v.lod(boje)!
  if (doky.length > 1 || (doky.length === 1 && nejblizsi < 9e6 && !v.state.flags['reakce-tu'])) {
    v.kurz(1, 0, -1.5e6)
    v.tah([1], 0.6)
    if (nejblizsi < 1e7) {
      v.palba([1], doky[0])
      if (lod.pods) v.rozkaz({ kind: 'launchPods', shipId: 1, targetId: doky[doky.length > 1 ? 1 : 0] })
    }
  } else {
    v.tah([1], 1)
    v.kurz(1, b.pos.x, b.pos.y)
    v.palba([1], 'nearest')
  }
}

/** nejbližší viděný nepřítel; po jednom, celá eskadra na stejný cíl */
function kaledon20(v: Velitel, setrit: boolean): void {
  svit(v)
  const moje = v.moje().map(s => s.id)
  const vlajka = v.lod(1)!
  const cile = v.cile(vlajka)
  const sami = v.state.flags['choice:m20:posvem'] && !v.state.flags.tankery
  if (sami && cile[0]) v.stihej(1, cile[0].id) // klan už útočí, nenechat ho samotného
  else v.kurz(1, 3e6, 0, true)
  v.tah(moje, 0.6)
  const cil = cile[0]
  if (v.state.flags.tankery) v.jednou('sik', () => v.sik(moje))
  if (!cil) return
  const vzd = d(cil, vlajka)
  v.palba(moje, vzd < 7.5e6 ? cil.id : 'hold')
  if (vzd < 6e6) {
    const vlny = setrit && !v.state.flags.tankery ? moje.slice(0, Math.ceil(moje.length / 2)) : moje
    for (const id of vlny) if (v.lod(id)!.pods) v.rozkaz({ kind: 'launchPods', shipId: id, targetId: cil.id })
  }
  if (cile.every(c => c.missiles === 0)) v.stihej(1, cil.id)
}

function ustup21(v: Velitel, voj: boolean): void {
  svit(v)
  v.jednou('opravy', () => {
    v.rozkaz({ kind: 'setRepairFocus', shipId: 1, focus: 'drive' })
    v.rozkaz({ kind: 'setRepairFocus', shipId: 3, focus: 'defense' })
  })
  v.palba(v.moje().map(s => s.id), 'nearest')
  const samaritan = v.lod(5)!
  // držet se těsně za lazaretem: protirakety ho kryjí
  const vedle = (id: number, dx: number, y: number): void => {
    if (!v.zije(id)) return
    const napred = v.lod(id)!.pos.x - samaritan.pos.x - dx
    const rychl = v.lod(id)!.vel.x - samaritan.vel.x
    v.kurz(id, 7e7, y)
    v.tah([id], napred + rychl * 300 > 0 ? 0.2 : 1)
  }
  vedle(1, -8e5, -3e5)
  vedle(3, -1.4e6, -9e5)
  const nesplneno = v.state.flags.rozkaz && !v.state.flags['voj-splnen'] && v.zije(6)
  const l = v.lod(2)!
  if (v.zije(2)) {
    if (voj && nesplneno) { v.stihej(2, 6); v.tah([2], 0.6) } else vedle(2, -1.5e6, 9e5)
    const c = v.cile(l)[0]
    if (c && l.pods && d(c, l) < 6e6) v.rozkaz({ kind: 'launchPods', shipId: 2, targetId: c.id })
  }
  if (voj && v.state.flags.rozkaz && !v.state.flags.vyzvednuti && v.zije(2)) { v.stihej(4, 2); v.tah([4], 0.9) }
  else vedle(4, -4e5, 1.4e6)
}

function past22(v: Velitel, zadniPrvni: boolean, brzy = false): void {
  svit(v)
  const moje = v.moje().map(s => s.id)
  v.palba(moje, 'nearest')
  const f = v.state.flags
  if (!f.signal) {
    // těsně mimo kruh relé, dokud lovec není hluboko
    if (f.hluboko || (brzy && f['lovec-tu'])) { v.tah([1], 0.8); v.kurz(1, 3e6, 1e7, true) }
    else { v.tah([1], 0.8); v.kurz(1, 3e6, 1.45e7, true) }
    return
  }
  const posily = [9225, 9226].filter(v.zije)
  if (posily.length) {
    // jedna dvojice po druhé: nejdřív lovec u konvoje
    const vedouci = v.lod(posily[0])!
    const videt = v.cile(vedouci)
    const cil = (zadniPrvni ? [9223, 9224] : [9221, 9222]).map(id => videt.find(c => c.id === id)).find(c => c) ?? videt[0]
    if (posily.length === 1) v.rozkaz({ kind: 'clearFormation', shipId: posily[0] })
    v.tah(posily, 0.8)
    if (cil) v.stihej(posily[0], cil.id)
    for (const id of posily) {
      const l = v.lod(id)!
      v.rozkaz({ kind: 'setActiveSensors', shipId: id, on: true })
      if (cil && l.pods && d(cil, l) < 6e6) v.rozkaz({ kind: 'launchPods', shipId: id, targetId: cil.id })
    }
  }
  // Aurora má splněno, uhne na sever
  v.tah([1], 1)
  v.kurz(1, -8e6, 3.5e7, true)
}

function sevilla23(v: Velitel, straze: boolean): void {
  svit(v)
  const stena = [1, 2, 3, 4, 5].filter(v.zije)
  const vlajka = v.lod(1)!
  const pevnost = v.lod(7)!
  v.tah(stena, 0.6)
  const kon = [7, 8].map(id => v.lod(id)!).filter(s => !s.destroyed && !s.surrendered && (s.id === 7 || v.state.flags.skorepina))
  // průzkumník před stěnou odstřeluje miny
  const krahujec = v.lod(6)!
  const mina = v.cile(vlajka).find(s => s.mine)
  if (v.zije(6)) {
    v.tah([6], 0.5)
    if (d(krahujec, pevnost) > 1.3e7) v.kurz(6, -1.4e7, straze ? -8e6 : 0, true)
    v.palba([6], mina ? mina.id : 'nearest')
  }
  const lovci = v.cile(vlajka).filter(s => !s.mine && ![7, 8].includes(s.id))
  const blizko = lovci.find(s => d(s, vlajka) < 7.5e6)
  if (!v.zije(7)) v.kurz(1, -5e5, 2.2e6, true) // zbývá Skořepina
  else if (straze && lovci.length && v.state.flags.poplach) v.kurz(1, -1.35e7, -8e6, true)
  else v.kurz(1, straze ? -4e6 : -6.2e6, straze ? -5e6 : 0, true)
  if (mina && d(mina, vlajka) < 4.5e6) v.palba(stena.slice(-2), mina.id)
  else v.palba(stena.slice(-2), blizko ? blizko.id : 'nearest')
  const cil = blizko ?? kon.sort((a, b) => d(a, vlajka) - d(b, vlajka))[0]
  v.palba(stena.slice(0, -2), cil && d(cil, vlajka) < 7.5e6 ? cil.id : 'hold')
  const terc = v.zije(7) ? pevnost : v.lod(8)!
  if (d(terc, vlajka) < 6.6e6) {
    for (const id of stena) if (v.lod(id)!.pods) v.rozkaz({ kind: 'launchPods', shipId: id, targetId: terc.id })
  }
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
  19: {
    // dovnitř bez klínu, plošiny na první dok, salvy na další, ven severem
    'tiše na sever': v => najezd19(v, 8, false),
    'tiše na jih': v => najezd19(v, 9, false),
    // hlasitě: klín hned, stráže vzhůru, ven jihem
    'nahlas na jih': v => najezd19(v, 9, true),
  },
  20: {
    // stěna u opatství, první vlna plošin na vlajkovou loď, druhá na „tankery“
    'dvě vlny': v => kaledon20(v, true),
    // všechny plošiny hned, pak dobíjet salvami
    'všechno hned': v => kaledon20(v, false),
  },
  21: {
    // Stálice se otočí proti předvoji, Poštolka pro čluny, ostatní domů
    'zadní voj': v => ustup21(v, true),
    // rozkaz nesplnit: všichni pohromadě a bránit se za letu
    'pohromadě': v => ustup21(v, false),
  },
  22: {
    // Aurora napřed k relé, signál až s lovcem hluboko, pak dvojice po dvojici
    'počkat u relé': v => past22(v, false),
    // posily se otočí nejdřív proti druhé dvojici, lovec se zatím zdrží s pěnou
    'druhá dvojice první': v => past22(v, true),
    'brzy': v => past22(v, false, true),
  },
  23: {
    // Krahujec čistí miny, stěna zastaví na dostřel a všechny plošiny naráz na pevnost
    'jedna vlna': v => sevilla23(v, false),
    // obejít minové pole jihem a nejdřív vylákat stráže
    'nejdřív stráže': v => sevilla23(v, true),
  },
}
