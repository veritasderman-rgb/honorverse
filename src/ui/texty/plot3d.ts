/** Texty: výška a 3D pohled na mapě bitvy. Klíče začínají předponou „plot3d.“ a do slovníku je skládá ui/i18n.ts. */
export const TEXTY: Record<string, { cs: string; en: string }> = {
  'plot3d.shora': { cs: 'Shora', en: 'Top' },
  'plot3d.shoraTip': { cs: 'Pohled shora (V)', en: 'View from above (V)' },
  'plot3d.sikmo': { cs: 'Šikmo', en: 'Tilt' },
  'plot3d.sikmoTip': {
    cs: 'Šikmý pohled (V). Otáčí a naklání ho pravé tlačítko myši nebo dva prsty.',
    en: 'Tilted view (V). Turn and tilt it with the right mouse button or two fingers.',
  },
  'plot3d.ramuj': { cs: 'Já a cíl', en: 'Me + target' },
  'plot3d.ramujTip': {
    cs: 'Vyrámovat mě a cíl zboku (F, nebo dvojklik na cíl)',
    en: 'Frame me and the target from the side (F, or double-click the target)',
  },
  'plot3d.nalet': { cs: 'nálet {s} {v}:', en: '{s} attack {v}:' },
  'plot3d.naletShora': { cs: 'shora', en: 'top' },
  'plot3d.naletZdola': { cs: 'zdola', en: 'belly' },
  'plot3d.naletZa': { cs: 'výška za ~{m} min', en: 'altitude in ~{m} min' },
  'plot3d.naletHotovo': { cs: 'výška nabraná', en: 'at altitude' },
  'plot3d.naletDlouho': { cs: 'výška až za víc než 2 h', en: 'altitude takes over 2 h' },
  'plot3d.prilet': { cs: 'cíl u nás:', en: 'target reaches us:' },
  'plot3d.priletZa': { cs: 'za ~{m} min', en: 'in ~{m} min' },
  'plot3d.tip': {
    cs: 'Tady se létá i nad rovinou a pod ní. V šikmém pohledu uvidíš, kdo je výš.',
    en: 'Ships here fly above and below the plane. The tilted view shows who is higher.',
  },
  'plot3d.tipAno': { cs: 'Ukázat', en: 'Show me' },
  'plot3d.tipNe': { cs: 'Zůstat shora', en: 'Stay on top' },

  'plot3d.vRovine': { cs: 'v rovině', en: 'in plane' },
  'plot3d.tahni': { cs: 'táhni nahoru nebo dolů = výška', en: 'drag up or down = altitude' },
  'plot3d.vyskaKurzu': { cs: 'Výška kurzu', en: 'Course altitude' },
  'plot3d.vyskaLodi': { cs: 'jako loď', en: 'as ship' },

  'plot3d.klin.kryje': { cs: 'klín kryje', en: 'wedge covers' },
  'plot3d.klin.kryjeShora': { cs: 'klín kryje shora i zdola', en: 'wedge covers above and below' },
  'plot3d.klin.vrsek': { cs: 'obnažený vršek', en: 'exposed top' },
  'plot3d.klin.spodek': { cs: 'obnažený spodek', en: 'exposed belly' },
  'plot3d.klin.vrsekShora': { cs: 'obnažený shora i zdola', en: 'exposed above and below' },
  'plot3d.doKlinu.cil': { cs: 'PALBA DO KLÍNU', en: 'FIRE HITS HER WEDGE' },
  'plot3d.doKlinu.my': { cs: 'V CESTĚ JE VLASTNÍ KLÍN', en: 'OWN WEDGE IN THE WAY' },

  'plot3d.vyska': { cs: 'výška:', en: 'altitude:' },
  'plot3d.stoupani': { cs: 'stoupá {v} km/s', en: 'climbing {v} km/s' },
  'plot3d.klesani': { cs: 'klesá {v} km/s', en: 'descending {v} km/s' },
  'plot3d.prevyseni': { cs: 'převýšení:', en: 'relative altitude:' },
  'plot3d.nadNami': { cs: 'nad námi, {u}°', en: 'above us, {u}°' },
  'plot3d.podNami': { cs: 'pod námi, {u}°', en: 'below us, {u}°' },
  'plot3d.stejne': { cs: 've stejné výšce', en: 'level with us' },
  'plot3d.palba': { cs: 'palba:', en: 'fire:' },
  'plot3d.panel.cil': { cs: 'do klínu cíle, srovnej výšku', en: 'into her wedge, match altitude' },
  'plot3d.panel.my': { cs: 'brání vlastní klín, srovnej výšku', en: 'own wedge in the way, match altitude' },

  'plot3d.rozkazy': { cs: 'VÝŠKA:', en: 'ALTITUDE:' },
  'plot3d.rozkazyShort': { cs: 'V:', en: 'Alt:' },
  'plot3d.dzShora': { cs: 'Nálet shora', en: 'Attack from above' },
  'plot3d.dzZdola': { cs: 'Nálet zdola', en: 'Attack from below' },
  'plot3d.dzSrovnat': { cs: 'Srovnat výšku', en: 'Match altitude' },
  'plot3d.dzRovina': { cs: 'Zpět do roviny', en: 'Back to plane' },
  'plot3d.kolo.dzShora': { cs: 'Shora', en: 'Above' },
  'plot3d.kolo.dzZdola': { cs: 'Zdola', en: 'Below' },
  'plot3d.kolo.dzSrovnat': { cs: 'Srovnat', en: 'Match' },
  'plot3d.kolo.dzRovina': { cs: 'Rovina', en: 'Plane' },
  'plot3d.tip.dzShora': {
    cs: 'Nálet shora: vybrané lodě nalétnou nad cíl, z větší dálky výš (1 až 4 miliony km). Obejdou tak odvalenou loď; '
      + 'běžně letící loď shora naopak kryje klín, palba strmější než 50° skončí v něm.',
    en: 'Attack from above: the selected ships run in above the target, higher from farther out (1 to 4 million km). That gets around a rolled ship; '
      + 'a ship flying level is covered by her wedge from above, and fire steeper than 50° ends up in it.',
  },
  'plot3d.tip.dzZdola': {
    cs: 'Nálet zdola: totéž pod cílem.',
    en: 'Attack from below: the same, below the target.',
  },
  'plot3d.tip.dzSrovnat': {
    cs: 'Srovnat výšku: vybrané lodě přejdou do výšky cíle a zůstanou v ní. Palba pak nemíří do klínu.',
    en: 'Match altitude: the selected ships move to the target’s altitude and hold it, so fire no longer meets the wedge.',
  },
  'plot3d.tip.dzRovina': {
    cs: 'Zpět do roviny: vybrané lodě sestoupí (vystoupají) do roviny soustavy a zůstanou v ní.',
    en: 'Back to plane: the selected ships return to the plane of the system and stay in it.',
  },
}
