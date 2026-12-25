/** Medaile: popisy a vyhodnocení z dat bitvy a tažení. Čisté funkce, nic neukládají. */
import { TRIDY } from '../jadro/data'
import type { StavBitvy, Strana, ZaznamKola } from '../jadro/typy'
import type { StavTazeni } from '../tazeni/typy'

/** Součty přes všechny odehrané bitvy, už včetně té právě vyhodnocované. */
export interface Postup { bitvy: number; zniceno: number; torpeda: number; serie: number; denniVyhry: number }
export interface Medaile {
  id: string
  jmeno: string
  popis: string
  tajna?: boolean
  /** u číselných: kolik je potřeba a z čeho se to počítá */
  cil?: number
  z?: keyof Postup
}

export const MEDAILE: Medaile[] = [
  { id: 'prvni', jmeno: 'První zápis', popis: 'Vyhraj bitvu.' },
  { id: 'zametano', jmeno: 'Zametáno', popis: 'Vyhraj tím, že se jejich flotila rozprchne.' },
  { id: 'hlava', jmeno: 'Bez hlavy', popis: 'Vyhraj zničením jejich vlajkové lodi.' },
  { id: 'obed', jmeno: 'Do oběda hotovo', popis: 'Vyhraj nejpozději ve 4. kole.' },
  { id: 'tezka', jmeno: 'Bez úlev', popis: 'Vyhraj na těžkou obtížnost.' },
  { id: 'armagedon', jmeno: 'Sčítání lidu', popis: 'Vyhraj Armagedon.' },
  { id: 'doma', jmeno: 'Všichni k večeři', popis: 'Vyhraj a ztrať nejvýš 15 % lodí.' },
  { id: 'trupy', jmeno: 'Ani škrábanec', popis: 'Vyhraj s bitevními loděmi a žádnou z nich neztrať.' },
  { id: 'rana', jmeno: 'Jednou a dost', popis: 'Zlom svaz, který měl ještě aspoň 20 morálky, do dvou vteřin po podélné palbě.' },
  { id: 'david', jmeno: 'Málo nás a stačilo', popis: 'Vyhraj s flotilou aspoň o desetinu slabší, než je jejich.' },
  { id: 'strop', jmeno: 'Díra ve stropě', popis: 'V jedné bitvě zasáhni slabou stranu shora nebo zdola aspoň osmkrát.' },
  { id: 'destnik', jmeno: 'Deštník', popis: 'Sestřel celkem 300 torpéd mířících na tvé lodě.', cil: 300, z: 'torpeda' },
  { id: 'srot', jmeno: 'Sběrný dvůr', popis: 'Znič celkem 2 000 nepřátelských lodí.', cil: 2000, z: 'zniceno' },
  { id: 'najem', jmeno: 'Trvalé bydliště', popis: 'Vyhraj bitvu, ve které jsi držel stanici na konci aspoň čtyř kol.' },
  { id: 'kapsy', jmeno: 'Ruce v kapsách', popis: 'Vyhraj bez jediného zásahu velení.' },
  { id: 'obrat', jmeno: 'Z posledního', popis: 'Vyhraj bitvu, ve které tě na konci některého kola bylo o 15 procentních bodů míň.' },
  { id: 'staly', jmeno: 'Stálý host', popis: 'Dohraj 25 bitev.', cil: 25, z: 'bitvy' },
  { id: 'tyden', jmeno: 'Sedm dní služby', popis: 'Dohraj denní bitvu sedm dní po sobě.', cil: 7, z: 'serie' },
  { id: 'kalendar', jmeno: 'Trhací kalendář', popis: 'Vyhraj deset denních bitev započteným pokusem.', cil: 10, z: 'denniVyhry' },
  { id: 'domu', jmeno: 'Poslední zastávka', popis: 'Dokonči tažení.' },
  { id: 'cely', jmeno: 'Úplný seznam posádky', popis: 'Dokonči tažení bez jediného padlého velitele.' },
  { id: 'jediny', jmeno: 'Kdo zhasne', popis: 'Vyhraj, když ti v boji zbývá jediný svaz.', tajna: true },
  { id: 'obedpauza', jmeno: 'Strategický oběd', popis: 'Vzdej bitvu dřív, než odehraješ první kolo.', tajna: true },
  { id: 'remiza', jmeno: 'Dělená zásluha', popis: 'Dohraj bitvu nerozhodně.', tajna: true },
]

export interface OBitve { bitva: StavBitvy; historie: ZaznamKola[] }

const zive = (lode: number[]) => lode.reduce((a, l) => a + (l > 0 ? 1 : 0), 0)
/** Podíl živých lodí strany z těch, které už jsou na bojišti. */
function dil(b: StavBitvy, strana: Strana): number {
  let vse = 0, z = 0
  for (const s of b.svazy) if (s.strana === strana && s.prilet <= b.kolo) { vse += s.lode.length; z += zive(s.lode) }
  return vse ? z / vse : 0
}

/** Co z jedné bitvy přibude do součtů. */
export function prirustek({ bitva, historie }: OBitve): { zniceno: number; torpeda: number } {
  const nas = new Set(bitva.svazy.filter((s) => s.strana === 'hrac').map((s) => s.id))
  let zniceno = 0, torpeda = 0
  for (const z of historie) for (const u of z.udalosti) {
    if (u.typ === 'ztrata' && !nas.has(u.svaz)) zniceno++
    else if (u.typ === 'palba' && u.zbran === 'torpedo' && nas.has(u.na)) torpeda += u.sestreleno
  }
  return { zniceno, torpeda }
}

/** Síla, se kterou strana do bitvy vstoupila: výdrž lodí, které jsou tu od začátku. */
function vstupniSila(b: StavBitvy, strana: Strana) {
  return b.svazy.filter((s) => s.strana === strana && s.prilet === 0).reduce((a, s) => a + zive(s.lode) * TRIDY[s.trida].trup, 0)
}

function zlomilPodelnou(historie: ZaznamKola[], nas: Set<string>): boolean {
  return historie.some((z) => z.udalosti.some((u) => u.typ === 'podelna' && nas.has(u.od) && z.udalosti.some((v) => {
    if (v.typ !== 'zlom' || v.svaz !== u.na || v.t < u.t || v.t - u.t > 2) return false
    let pred = z.snimky[0]
    for (const q of z.snimky) if (q.t <= u.t) pred = q
    return (pred?.svazy[u.na]?.moralka ?? 0) >= 20
  })))
}

/** Které medaile si tahle bitva zaslouží. Vrací všechny splněné, i už dříve získané. */
export function vyhodnotBitvu(o: OBitve, p: Postup): string[] {
  const { bitva: b, historie } = o, k = b.konec, ven: string[] = []
  if (!k) return ven
  const kdyz = (id: string, plati: boolean) => { if (plati) ven.push(id) }
  for (const m of MEDAILE) if (m.cil && m.z) kdyz(m.id, p[m.z] >= m.cil)
  const nase = b.svazy.filter((s) => s.strana === 'hrac'), nas = new Set(nase.map((s) => s.id))
  kdyz('rana', zlomilPodelnou(historie, nas))
  kdyz('strop', historie.reduce((a, z) => a + z.udalosti.filter((u) => u.typ === 'podelna' && nas.has(u.od) && (u.smer === 'shora' || u.smer === 'zdola')).length, 0) >= 8)
  kdyz('obedpauza', k.duvod === 'vzdal' && historie.length === 0)
  kdyz('remiza', k.vitez === 'nikdo')
  if (k.vitez !== 'hrac') return ven
  const prvni = historie[0]?.pred ?? b
  const celkem = nase.reduce((a, s) => a + s.lode.length, 0), ztraty = nase.reduce((a, s) => a + s.lode.length - zive(s.lode), 0)
  const bitevni = nase.filter((s) => s.trida === 'bitevni')
  kdyz('prvni', true)
  kdyz('zametano', k.duvod === 'rozprasen')
  kdyz('hlava', k.duvod === 'vlajkova')
  kdyz('obed', historie.length > 0 && b.kolo <= 4)
  kdyz('tezka', b.obtiznost === 'tezka')
  kdyz('armagedon', !b.mise && b.velikost === 'armagedon')
  kdyz('doma', celkem > 0 && ztraty <= celkem * 0.15)
  kdyz('trupy', bitevni.length > 0 && bitevni.every((s) => zive(s.lode) === s.lode.length))
  kdyz('david', vstupniSila(prvni, 'hrac') <= 0.9 * vstupniSila(prvni, 'souper'))
  kdyz('najem', historie.filter((z) => z.po.stanice.drzi === 'hrac').length >= 4)
  kdyz('kapsy', historie.length > 0 && historie.every((z) => z.rozkazy.every((r) => !nas.has(r.svaz) || !r.zasah)))
  kdyz('obrat', historie.some((z) => dil(z.po, 'souper') - dil(z.po, 'hrac') >= 0.15))
  kdyz('jediny', nase.length > 1 && nase.filter((s) => s.stav === 'boj' && zive(s.lode) > 0 && s.prilet <= b.kolo).length === 1)
  return ven
}

export function vyhodnotTazeni(t: StavTazeni): string[] {
  if (!t.konec) return []
  return t.padli.some((p) => p.velitel) ? ['domu'] : ['domu', 'cely']
}
