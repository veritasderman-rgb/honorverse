/**
 * Mapy systémů: čtyři ruční pro tažení (skutečná tělesa, vzdálenosti přizpůsobené hře) a sedm typů generovaných pro Průlom.
 * Každý typ si říká o jinou taktiku; napsaná je v poli `rada`.
 */
import { nahoda, smichej } from '../jadro/nahoda'
import type { Misto, Obtiznost, Strana, Vec3 } from '../jadro/typy'
import type { Slozeni } from './flotily'
import type { Teleso } from './typy'
import type { Poslani, Povaha } from './vnitrek'
import { JMENA_HVEZD, JMENA_MAJAKU, JMENA_STANIC, JMENA_SYSTEMU, JMENA_TELES, POPISY_SYSTEMU } from './vypravy'

export interface ZadaniUskupeni {
  id: string; jmeno: string; kdo: 'prstenec' | 'rada'; povaha: Povaha; ukol: Poslani['ukol']; slozeni: Slozeni
  /** síla vůči hráčově flotile */ dil: number
  poloha: Vec3; rychlost?: Vec3; /** těleso, které hlídá */ misto?: string; trasa?: Vec3[]
  velitel?: string; vlajkova?: boolean; zkusenost?: 0 | 1 | 2 | 3; /** čeká s vypnutými motory */ tise?: boolean
}
export interface Sablona {
  id: string; typ: string; jmeno: string; misto: Misto
  /** jedna věta, co je to za místo */ popis: string
  /** jedna věta, jak tu létat */ rada: string
  telesa: Teleso[]; /** kudy flotila přiletěla */ vstup: string
  start: { poloha: Vec3; rychlost: Vec3 }
  lhuta: number; /** násobek dohledu */ dohled: number
  souper: ZadaniUskupeni[]
  miny: { strana: Strana; poloha: Vec3; polomer: number; sila: number }[]
}
type Navic = Partial<Teleso>
const teleso = (druh: Teleso['druh']) => (id: string, jmeno: string, poloha: Vec3, polomer: number, o: Navic = {}): Teleso => ({ id, druh, jmeno, poloha, polomer, ...o })
const slunce = teleso('slunce'), planeta = teleso('planeta'), mesic = teleso('mesic'), pas = teleso('pas'), stanice = teleso('stanice'), majak = teleso('majak'), vrak = teleso('vrak')

/* ---- Tažení ---- */
const SATURN: Sablona = {
  id: 'saturn', typ: 'obr', jmeno: 'Saturnův prostor', misto: 'saturn', lhuta: 18, dohled: 1,
  popis: 'Prstence, devět měsíců a jediný průchod domů.', rada: 'Saturn zakryje celou flotilu. Kdo zatočí za ním, o tom se neví.',
  telesa: [
    planeta('saturn', 'Saturn', [0, 0, 0], 2.6), pas('prstence', 'Prstence', [0, 0, 0], 5.2),
    mesic('mimas', 'Mimas', [5.6, 0.2, 3.4], 0.3), mesic('enceladus', 'Enceladus', [-7.2, 0.3, 4.6], 0.35, { zasoby: { palivo: 60 } }), mesic('tethys', 'Tethys', [3.2, -0.4, -9.8], 0.4, { zasoby: { palivo: 30 } }),
    mesic('dione', 'Dione', [-10.6, -0.5, -6.4], 0.4), mesic('rhea', 'Rhea', [12.4, 0.8, -8.2], 0.5, { zasoby: { palivo: 30, ocel: 25 } }), mesic('titan', 'Titan', [15.8, -1.2, 9.6], 0.9, { zasoby: { palivo: 100, naboje: 40 } }),
    mesic('hyperion', 'Hyperion', [-4.8, 1.8, 19.4], 0.3), mesic('iapetus', 'Iapetus', [-19.4, 4.6, 13.2], 0.5, { zasoby: { palivo: 30 } }), mesic('phoebe', 'Phoebe', [-14.4, -5.2, -20.6], 0.3, { zasoby: { ocel: 40 } }),
    stanice('rampa', 'Nákladní rampa', [-22.6, 0.4, 3.2], 0.4, { drzi: 'hrac', zasoby: { palivo: 60, naboje: 80 }, udalost: 'zvoneni' }),
    majak('majak-saturn', 'Maják Saturn', [25.6, 3.4, -13.8], 0.6, { drzi: null, vede: 'jupiter', udalost: 'majak' }),
    vrak('zvonice', 'Vrak Bellwetheru', [-16.8, 0.6, -1.4], 0.3, { zasoby: { ocel: 20, naboje: 20 } }),
  ],
  vstup: 'rampa', start: { poloha: [-22, 0.4, 4.4], rychlost: [0, 0, 0] },
  souper: [
    { id: 's-ragna', jmeno: 'Vendetta', kdo: 'prstenec', povaha: 'ragna', ukol: 'lovi', slozeni: 'lovci', dil: 0.5, poloha: [-15.5, 1.2, 26.4], rychlost: [0.4, 0, -2.4], velitel: 'ragna', zkusenost: 2 },
    { id: 's-krahe', jmeno: 'Old Debt', kdo: 'prstenec', povaha: 'krahe', ukol: 'hlida', slozeni: 'linie', dil: 0.7, poloha: [7.4, 0.6, -21.2], misto: 'majak-saturn', velitel: 'krahe', vlajkova: true, zkusenost: 3 },
    { id: 's-penale', jmeno: 'Retribution', kdo: 'prstenec', povaha: 'krahe', ukol: 'hlidkuje', slozeni: 'hlidka', dil: 0.35, poloha: [16.8, -0.8, 6.2], misto: 'titan', trasa: [[14.2, -0.6, 6.4], [9.8, 0.6, -12.2], [21.6, 2, -8.4]] },
  ],
  miny: [],
}
const JUPITER: Sablona = {
  id: 'jupiter', typ: 'obr', jmeno: 'Jupiterův prostor', misto: 'jupiter', lhuta: 18, dohled: 0.9,
  popis: 'Čtyři velké měsíce, tanker s dvojím účetnictvím a zkratka mezi kameny.', rada: 'Kameny půlí dálku, na kterou je vás vidět. Taky je v nich někdo první.',
  telesa: [
    planeta('jupiter', 'Jupiter', [0, 0, 0], 3.2),
    mesic('amalthea', 'Amalthea', [4.8, 0.2, -2.6], 0.25), mesic('io', 'Io', [-7.4, -0.3, -5.8], 0.5, { udalost: 'archiv', zasoby: { ocel: 25 } }), mesic('europa', 'Europa', [9.6, 0.4, 6.2], 0.45, { zasoby: { palivo: 80 } }),
    mesic('ganymed', 'Ganymed', [-4.2, 0.8, 15.6], 0.7, { zasoby: { palivo: 40, naboje: 40 } }), mesic('callisto', 'Callisto', [17.8, -1.6, -13.4], 0.65, { zasoby: { palivo: 40, ocel: 25 } }), mesic('himalia', 'Himalia', [-21.4, 5.4, -16.2], 0.25),
    pas('mracna', 'Kamenná mračna', [6.4, -2.2, 21.8], 5.4, { udalost: 'mracna' }), pas('chvost', 'Chvost', [15.6, -1.4, 13.8], 3.6),
    stanice('tanker', 'Tankovací stanice', [-15.8, 0.6, 8.8], 0.4, { drzi: 'souper', zasoby: { palivo: 140 }, udalost: 'tanker' }),
    majak('majak-jupiter', 'Maják Jupiter', [-26.2, 1.4, -2.6], 0.6, { drzi: null, vede: 'saturn' }), majak('majak-mars', 'Vnitřní Maják', [26.4, -2.8, 4.6], 0.6, { drzi: null, vede: 'mars' }),
    vrak('nakladak', 'Rozříznutý náklaďák', [1.8, 3.4, -19.6], 0.3, { zasoby: { ocel: 30, naboje: 30 } }),
  ],
  vstup: 'majak-jupiter', start: { poloha: [-24.6, 1.2, -2.2], rychlost: [2.2, 0, 0.4] },
  souper: [
    { id: 's-krahe', jmeno: 'Old Debt', kdo: 'prstenec', povaha: 'krahe', ukol: 'hlida', slozeni: 'linie', dil: 0.65, poloha: [20.4, -1.4, -6.8], misto: 'majak-mars', velitel: 'krahe', vlajkova: true, zkusenost: 3 },
    { id: 's-ucetni', jmeno: 'Tithe', kdo: 'prstenec', povaha: 'krahe', ukol: 'hlidkuje', slozeni: 'hlidka', dil: 0.45, poloha: [-14.2, 0.4, 10.2], misto: 'tanker', trasa: [[-13.4, 0.4, 10.8], [-3.2, 1.2, 18.2], [-9.4, 0, -4.2]] },
    { id: 's-ragna', jmeno: 'Vendetta', kdo: 'prstenec', povaha: 'ragna', ukol: 'lovi', slozeni: 'lovci', dil: 0.5, poloha: [8.8, -2, 21.2], tise: true, velitel: 'ragna', zkusenost: 2 },
  ],
  miny: [{ strana: 'souper', poloha: [11.2, -1.8, 17.8], polomer: 1.4, sila: 1 }],
}
const MARS: Sablona = {
  id: 'mars', typ: 'uzel', jmeno: 'Marsovský prostor', misto: 'mars', lhuta: 16, dohled: 1.05,
  popis: 'Malá planeta, dva malé měsíce a obrovská loděnice. Schovat se tu skoro není kde.', rada: 'Loděnice vidí daleko. Obleť ji vysoko, nebo za Marsem.',
  telesa: [
    slunce('slunce', 'Slunce', [-6.2, -4.4, -25.8], 2.2), planeta('mars', 'Mars', [1.6, 0, 0.8], 1.9),
    mesic('phobos', 'Phobos', [5.2, 0.3, -1.6], 0.25, { zasoby: { palivo: 30, naboje: 20 } }), mesic('deimos', 'Deimos', [-6.8, 0.8, 6.2], 0.22, { zasoby: { palivo: 50 } }),
    stanice('lodenice', 'Loděnice nad kaňonem', [2.4, 1.4, 4.6], 0.6, { drzi: 'souper', zasoby: { palivo: 100, naboje: 100, ocel: 80 }, udalost: 'kanon' }),
    stanice('pristav', 'Přístav domobrany', [-17.4, -1.2, 14.6], 0.4, { drzi: null, zasoby: { palivo: 60, naboje: 80 }, udalost: 'veleni' }),
    pas('trojane', 'Trojané', [14.8, 3.2, 17.4], 4.2), pas('odpad', 'Odpad z loděnic', [-9.6, -1.6, -10.8], 3.2, { zasoby: { ocel: 40 } }),
    majak('majak-mars', 'Vnitřní Maják', [-26.4, 1.8, -7.6], 0.6, { drzi: null, vede: 'jupiter' }), majak('majak-mesic', 'Maják Mars', [25.8, -1.2, -9.4], 0.6, { drzi: null, vede: 'zeme' }),
    vrak('parlamentar', 'Loď s bílým pruhem', [10.4, -3.6, -17.2], 0.3, { udalost: 'vlajky', zasoby: { ocel: 20 } }),
  ],
  vstup: 'majak-mars', start: { poloha: [-24.8, 1.6, -6.8], rychlost: [2.2, 0, 0.6] },
  souper: [
    { id: 's-ragna', jmeno: 'Vendetta', kdo: 'prstenec', povaha: 'ragna', ukol: 'lovi', slozeni: 'lovci', dil: 0.5, poloha: [4.6, 1.8, 7.2], velitel: 'ragna', zkusenost: 2 },
    { id: 's-krahe', jmeno: 'Old Debt', kdo: 'prstenec', povaha: 'krahe', ukol: 'hlida', slozeni: 'linie', dil: 0.65, poloha: [19.6, 0.4, -3.2], misto: 'majak-mesic', velitel: 'krahe', vlajkova: true, zkusenost: 3 },
    { id: 's-zastava', jmeno: 'Pledge', kdo: 'prstenec', povaha: 'krahe', ukol: 'hlida', slozeni: 'pevnost', dil: 0.4, poloha: [2.4, 1.4, 6], misto: 'lodenice' },
  ],
  miny: [{ strana: 'souper', poloha: [6.8, 1.2, 1.8], polomer: 1.2, sila: 1 }],
}
const ZEME: Sablona = {
  id: 'zeme', typ: 'uzel', jmeno: 'Země a Měsíc', misto: 'zeme', lhuta: 16, dohled: 1.1,
  popis: 'Doma. Každá stanice má radar a každý radar má úředníka.', rada: 'Rada reaguje podle předpisu, o hodinu později. Tu hodinu využij.',
  telesa: [
    slunce('slunce', 'Slunce', [9.2, 3.6, 27.4], 2.4), planeta('zeme', 'Země', [6.4, 0, -2.2], 2.1), mesic('mesic', 'Měsíc', [-6.8, 0.6, 5.4], 0.7, { zasoby: { palivo: 80, naboje: 20 } }),
    stanice('lavka', 'Stanice Lávka', [6.8, 0.8, 1.2], 0.45, { drzi: 'hrac', zasoby: { palivo: 60, naboje: 60 }, udalost: 'smena' }), stanice('podatelna', 'Podatelna', [-0.6, 2.4, -14.2], 0.4, { drzi: 'souper', zasoby: { palivo: 60, naboje: 60, ocel: 40 } }),
    stanice('zrcadlo', 'Zrcadlo', [-13.4, -2.4, 17.8], 0.35, { drzi: 'souper', zasoby: { palivo: 40 } }), mesic('cruithne', 'Cruithne', [18.8, -5.2, 12.4], 0.2, { zasoby: { palivo: 40, ocel: 20 } }),
    pas('smeti', 'Zemské smetí', [11.8, -0.8, -9.6], 3.4), vrak('vytah', 'Utržený výtah', [-14.8, 1.2, -9.4], 0.3, { zasoby: { ocel: 45 } }),
    majak('majak-mesic', 'Maják Měsíc', [-26.2, -0.6, 3.8], 0.6, { drzi: null, vede: 'mars' }), majak('majak-domov', 'Domácí Maják', [25.2, 1.8, -5.4], 0.6, { drzi: 'souper', vede: 'domu', udalost: 'slunovrat' }),
  ],
  vstup: 'majak-mesic', start: { poloha: [-24.6, -0.4, 3.6], rychlost: [2.2, 0, 0] },
  souper: [
    { id: 's-dohled', jmeno: 'Overseer', kdo: 'rada', povaha: 'rada', ukol: 'hlidkuje', slozeni: 'hlidka', dil: 0.5, poloha: [-9.8, 1.8, -13.2], misto: 'podatelna', trasa: [[-10.4, 1.4, -12.8], [-14.2, -0.6, 2.4], [-2.6, 1.2, -9.4]] },
    { id: 's-narizeni', jmeno: 'Ordinance', kdo: 'rada', povaha: 'rada', ukol: 'hlida', slozeni: 'pevnost', dil: 0.7, poloha: [23.4, 1.6, -4.2], misto: 'majak-domov', vlajkova: true, zkusenost: 1 },
    { id: 's-ragna', jmeno: 'Vendetta', kdo: 'prstenec', povaha: 'ragna', ukol: 'lovi', slozeni: 'lovci', dil: 0.5, poloha: [-8.4, 3.2, 24.6], velitel: 'ragna', zkusenost: 3 },
  ],
  miny: [{ strana: 'souper', poloha: [21.4, 1.6, -5], polomer: 1.2, sila: 1 }],
}
/** V tažení je východ jen jeden a flotila musí vystačit i na mise, proto slabší soupeř než v Průlomu. */
const TLAK_TAZENI = 0.7
export const RUCNI: Record<string, Sablona> = { saturn: SATURN, jupiter: JUPITER, mars: MARS, zeme: ZEME }

/* ---- Generované systémy pro Průlom ---- */
export type TypSystemu = 'dvojhvezda' | 'prazdny' | 'pas' | 'obr' | 'kolonie' | 'uzel' | 'mlhovina'
export const TYPY: Record<TypSystemu, { jmeno: string; popis: string; rada: string; nebezpeci: 1 | 2 | 3; zasoby: 0 | 1 | 2 | 3 }> = {
  dvojhvezda: { jmeno: 'Dvojhvězda', ...POPISY_SYSTEMU.dvojhvezda, nebezpeci: 2, zasoby: 1 },
  prazdny: { jmeno: 'Prázdný systém', ...POPISY_SYSTEMU.prazdny, nebezpeci: 2, zasoby: 0 },
  pas: { jmeno: 'Pás kamení', ...POPISY_SYSTEMU.pas, nebezpeci: 2, zasoby: 2 },
  obr: { jmeno: 'Plynný obr', ...POPISY_SYSTEMU.obr, nebezpeci: 2, zasoby: 3 },
  kolonie: { jmeno: 'Opuštěná kolonie', ...POPISY_SYSTEMU.kolonie, nebezpeci: 1, zasoby: 3 },
  uzel: { jmeno: 'Hlídaný uzel', ...POPISY_SYSTEMU.uzel, nebezpeci: 3, zasoby: 2 },
  mlhovina: { jmeno: 'Mlhovina', ...POPISY_SYSTEMU.mlhovina, nebezpeci: 1, zasoby: 1 },
}
/** Vygeneruje systém. `cesty` = kam vedou východy (jeden až tři; první je blíž a hlídaný). */
export function vygeneruj(typ: TypSystemu, seed: number, obtiznost: Obtiznost, cesty: string[] = ['domu', 'domu']): Sablona {
  const r = nahoda(smichej(seed, 9001 + Object.keys(TYPY).indexOf(typ))), mezi = (a: number, b: number) => a + (b - a) * r(), zn = () => (r() < 0.5 ? -1 : 1)
  const vyber = (z: string[]) => z.splice(Math.floor(r() * z.length), 1)[0]
  const mala = JMENA_TELES.slice(), hv = JMENA_HVEZD.slice(), jm = JMENA_MAJAKU.slice(), st = JMENA_STANIC.slice(), jmeno = vyber(hv), nazev = vyber(JMENA_SYSTEMU.slice()), z0 = zn()
  const bod = (x: number, y: number, z: number): Vec3 => [+x.toFixed(1), +y.toFixed(1), +z.toFixed(1)]
  const mezilehly = (a: Vec3, b: Vec3, k: number): Vec3 => bod(a[0] + (b[0] - a[0]) * k, a[1] + (b[1] - a[1]) * k, a[2] + (b[2] - a[2]) * k)
  const vstup = bod(-26.5, mezi(-2, 2), z0 * mezi(4, 14))
  const kde: Vec3[] = [bod(mezi(22, 26), mezi(-3, 3), z0 * mezi(2, 8)), bod(mezi(17, 23), mezi(-4, 5), -z0 * mezi(14, 19)), bod(mezi(4, 10), mezi(3, 6) * zn(), -z0 * mezi(24, 27))]
  const vychody = cesty.slice(0, 3).map((vede, i) => majak(`majak-${i + 1}`, vyber(jm), kde[i], 0.6, { drzi: null, vede }))
  const t: Teleso[] = [majak('vstup', 'Maják za námi', vstup, 0.6, { drzi: null, vede: 'zpet' }), ...vychody]
  const V1 = vychody[0].poloha, V2 = vychody[1]?.poloha ?? V1, druhy = vychody[1]?.id ?? 'majak-1'
  const u: ZadaniUskupeni[] = [], miny: Sablona['miny'] = []
  let dohled = 1, lhuta = 17, misto: Misto = 'saturn'
  const id = () => `s-${u.length + 1}`, kdeJe = (x: string) => t.find((y) => y.id === x)!.poloha
  const lovec = (dil: number, o: Partial<ZadaniUskupeni> = {}) => u.push({ id: id(), jmeno: 'Vendetta', kdo: 'prstenec', povaha: 'ragna', ukol: 'lovi', slozeni: 'lovci', dil, poloha: bod(vstup[0] + mezi(3, 8), mezi(-2, 2), vstup[2] + z0 * mezi(14, 17)), velitel: 'ragna', zkusenost: 2, ...o })
  const strazce = (dil: number, hlida: string, o: Partial<ZadaniUskupeni> = {}) => { const p = kdeJe(hlida); u.push({ id: id(), jmeno: 'Old Debt', kdo: 'prstenec', povaha: 'krahe', ukol: 'hlida', slozeni: 'linie', dil, poloha: bod(p[0] - mezi(2, 5), p[1], p[2] + mezi(-3, 3)), misto: hlida, zkusenost: 2, ...o }) }
  const hlidka = (dil: number, trasa: Vec3[], o: Partial<ZadaniUskupeni> = {}) => u.push({ id: id(), jmeno: 'Overseer', kdo: 'rada', povaha: 'rada', ukol: 'hlidkuje', slozeni: 'hlidka', dil, poloha: trasa[0], trasa, zkusenost: 1, ...o })
  const KRAHE = { velitel: 'krahe', vlajkova: true, zkusenost: 3 as const }, BEZE_JMENA = { velitel: undefined, zkusenost: 1 as const }

  // Bližší východ hlídá síla, na kterou se čelem nechodí. U vzdálenějšího je jen hlídka: tam vede manévr, když ho silná flotila neprohlédne včas.
  if (typ === 'dvojhvezda') {
    misto = 'mars'
    t.push(slunce('slunce-a', jmeno, bod(mezi(-7, -3), 0, z0 * mezi(2, 5)), 2.8), slunce('slunce-b', `${jmeno} menší`, bod(mezi(5, 9), mezi(-1, 1), -z0 * mezi(1, 5)), 2.1),
      planeta('planeta', vyber(hv), bod(mezi(-2, 4), mezi(-1, 1), -z0 * mezi(13, 17)), 1.2), mesic('mesic-1', vyber(mala), bod(mezi(12, 16), mezi(-2, 2), z0 * mezi(11, 15)), 0.4, { zasoby: { palivo: 60 } }))
    lovec(0.5); strazce(0.9, 'majak-1', KRAHE); hlidka(0.65, [mezilehly(V2, V1, 0.25), mezilehly(vstup, V2, 0.6)], { kdo: 'prstenec', povaha: 'krahe', jmeno: 'Tithe', misto: druhy })
  } else if (typ === 'prazdny') {
    dohled = 1.15; lhuta = 14
    t.push(slunce('slunce', jmeno, bod(mezi(-3, 3), mezi(-5, 5), z0 * mezi(-3, 3)), 0.9), mesic('mesic-1', vyber(mala), bod(mezi(-4, 6), mezi(-3, 3), -z0 * mezi(8, 13)), 0.3, { zasoby: { palivo: 40 } }), vrak('vrak-1', 'Tichý vrak', bod(mezi(6, 12), mezi(-3, 3), z0 * mezi(14, 20)), 0.3, { zasoby: { ocel: 30 }, udalost: 'vrak' }))
    lovec(0.5); lovec(0.4, { ...BEZE_JMENA, jmeno: 'Forfeit', poloha: bod(mezi(6, 12), mezi(-3, 3), -z0 * mezi(2, 6)) }); strazce(0.75, 'majak-1', { jmeno: 'Tithe', slozeni: 'hlidka' }); if (vychody.length > 1) hlidka(0.5, [mezilehly(V2, V1, 0.1), mezilehly(vstup, V2, 0.7)], { kdo: 'prstenec', povaha: 'krahe', jmeno: 'Retribution', misto: druhy })
  } else if (typ === 'pas') {
    misto = 'jupiter'
    t.push(slunce('slunce', jmeno, bod(mezi(-4, 2), mezi(-6, -4), z0 * mezi(-22, -16)), 1.8))
    const p: Teleso[] = []
    for (let i = 0; i < 6; i++) p.push(pas(`pas-${i + 1}`, i === 2 ? vyber(mala) : 'Kamení', bod(-14 + i * 6 + mezi(-1, 1), mezi(-1.5, 1.5), z0 * (7 - i * 3.4 + mezi(-2, 2))), +mezi(3, 4.4).toFixed(1), i === 2 ? { zasoby: { palivo: 50, ocel: 30 }, udalost: 'pas' } : i === 4 ? { zasoby: { ocel: 40 } } : {}))
    t.push(...p, stanice('dul', `Důl ${vyber(st)}`, bod(mezi(2, 7), mezi(1, 3), z0 * mezi(12, 16)), 0.35, { drzi: null, zasoby: { palivo: 40, naboje: 60 }, udalost: 'stanice' }))
    for (const i of [1, 3, 5]) miny.push({ strana: 'souper', poloha: mezilehly(p[i].poloha, V1, 0.12), polomer: 1.3, sila: 1 })
    lovec(0.35, { ...BEZE_JMENA, poloha: p[4].poloha, tise: true, jmeno: 'Forfeit' }); lovec(0.45); strazce(0.85, 'majak-1'); strazce(0.65, druhy, { jmeno: 'Tithe', slozeni: 'hlidka', zkusenost: 1 })
  } else if (typ === 'obr') {
    misto = 'jupiter'; lhuta = 19
    const c = bod(mezi(-2, 3), 0, mezi(-3, 3)), posun = mezi(0, 6)
    t.push(planeta('obr', jmeno, c, 3))
    for (let i = 0; i < 5; i++) {
      const uhel = posun + i * 1.257 + mezi(-0.3, 0.3), d = 7 + i * 2.6
      t.push(mesic(`mesic-${i + 1}`, vyber(mala), bod(c[0] + Math.cos(uhel) * d, mezi(-1.5, 1.5), c[2] + Math.sin(uhel) * d), +mezi(0.35, 0.65).toFixed(2), i % 2 === 0 ? { zasoby: { palivo: 60, ...(i === 2 ? { naboje: 50 } : {}) } } : i === 3 ? { zasoby: { ocel: 35 }, udalost: 'mesic' } : {}))
    }
    lovec(0.5); strazce(0.95, 'majak-1', KRAHE); hlidka(0.7, [mezilehly(c, V2, 0.75), kdeJe('mesic-3')], { kdo: 'prstenec', povaha: 'krahe', jmeno: 'Retribution', misto: 'mesic-3' })
  } else if (typ === 'kolonie') {
    misto = 'mars'
    const k = bod(mezi(2, 5), 0.8, -z0 * mezi(4, 6))
    t.push(slunce('slunce', jmeno, bod(mezi(4, 10), mezi(4, 6), z0 * mezi(19, 24)), 1.8), planeta('planeta', vyber(hv), bod(mezi(-3, 2), 0, mezi(-2, 2)), 1.7), mesic('mesic-1', vyber(mala), bod(mezi(-9, -5), mezi(0, 2), -z0 * mezi(7, 10)), 0.4),
      stanice('kolonie', vyber(st), k, 0.5, { drzi: null, zasoby: { palivo: 100, naboje: 100, ocel: 60 }, udalost: 'stanice' }), vrak('vrak-1', 'Evakuační člun', bod(mezi(9, 13), mezi(-2, 2), z0 * mezi(6, 10)), 0.3, { zasoby: { ocel: 20 }, udalost: 'vrak' }))
    lovec(0.5, { poloha: bod(k[0] + mezi(3, 4), k[1] + 1, k[2] - z0 * mezi(3, 4)), tise: true }); lovec(0.4); strazce(0.85, 'majak-1'); strazce(0.65, druhy, { jmeno: 'Levy', slozeni: 'hlidka', zkusenost: 1 })
    miny.push({ strana: 'souper', poloha: bod(k[0] - 1.4, k[1], k[2] + z0 * 1.2), polomer: 1, sila: 0.8 })
  } else if (typ === 'uzel') {
    misto = 'zeme'; lhuta = 18
    t.push(slunce('slunce', jmeno, bod(mezi(-8, -3), mezi(-6, -4), -z0 * mezi(20, 24)), 2), planeta('planeta', vyber(hv), bod(mezi(-4, 1), 0, z0 * mezi(1, 5)), 1.8), mesic('mesic-1', vyber(mala), bod(mezi(-10, -7), mezi(-2, 1), -z0 * mezi(3, 7)), 0.4, { zasoby: { palivo: 50 }, udalost: 'mesic' }),
      stanice('celnice', `Celnice ${vyber(mala)}`, mezilehly(V1, V2, 0.45), 0.5, { drzi: 'souper', zasoby: { palivo: 80, naboje: 80, ocel: 50 } }))
    for (const v of vychody) v.drzi = 'souper'
    const RADA = { kdo: 'rada' as const, povaha: 'rada' as const, zkusenost: 1 as const }
    strazce(0.95, 'majak-1', { ...RADA, jmeno: 'Ordinance', slozeni: 'pevnost', vlajkova: true }); strazce(0.7, druhy, { ...RADA, jmeno: 'Annex' }); lovec(0.4, { ...BEZE_JMENA, jmeno: 'Forfeit' }); hlidka(0.35, [bod(6, 1, z0 * 9), bod(-6, 0, z0 * 12), bod(-4, 2, -z0 * 8), bod(9, 1, -z0 * 7)])
    miny.push({ strana: 'souper', poloha: mezilehly(V1, vstup, 0.09), polomer: 1.3, sila: 1 })
  } else {
    misto = 'jupiter'; dohled = 0.36
    t.push(slunce('slunce', jmeno, bod(mezi(-2, 4), mezi(-3, 3), mezi(-4, 4)), 1.6), mesic('mesic-1', vyber(mala), bod(mezi(-8, -3), mezi(-2, 2), -z0 * mezi(9, 13)), 0.4, { zasoby: { palivo: 60 } }), pas('pas-1', 'Husté místo', bod(mezi(10, 14), mezi(-2, 2), z0 * mezi(-6, -2)), 4.2), vrak('vrak-1', 'Loď bez světel', bod(mezi(3, 8), mezi(1, 4), z0 * mezi(9, 14)), 0.3, { zasoby: { ocel: 30, naboje: 30 }, udalost: 'vrak' }))
    lovec(0.5, { poloha: bod(vstup[0] + 9, 1, vstup[2] + z0 * 9) }); hlidka(0.4, [mezilehly(vstup, V1, 0.55), mezilehly(vstup, V2, 0.6)], { kdo: 'prstenec', povaha: 'krahe', jmeno: 'Tithe' }); strazce(0.85, 'majak-1'); strazce(0.6, druhy, { jmeno: 'Retribution', slozeni: 'hlidka' })
  }
  if (obtiznost !== 'lehka' && typ !== 'mlhovina' && r() < (obtiznost === 'tezka' ? 0.8 : 0.4)) u.push({ id: id(), jmeno: 'Claimant', kdo: 'prstenec', povaha: 'krahe', ukol: 'navnada', slozeni: 'svetlo', dil: 0.12, poloha: mezilehly(vstup, V2, 0.75), misto: druhy })
  const dx = V1[0] - vstup[0], dz = V1[2] - vstup[2], l = Math.hypot(dx, dz)
  return {
    id: `gen:${typ}`, typ, jmeno: nazev, misto, popis: TYPY[typ].popis, rada: TYPY[typ].rada, telesa: t, vstup: 'vstup', lhuta, dohled, souper: u, miny,
    start: { poloha: bod(vstup[0] + 1.4, vstup[1], vstup[2]), rychlost: bod((dx / l) * 2.4, 0, (dz / l) * 2.4) },
  }
}
/**
 * `saturn`, `jupiter`, `mars`, `zeme`, nebo `gen:<typ>[:<kam vedou východy>[:<tlak>]]`, třeba `gen:pas:obr,uzel:0.7`.
 * Tlak násobí sílu soupeře: výprava začíná mírněji a přituhuje. Stráž u bližšího Majáku povoluje méně, ta má zůstat zdí, kterou je lepší obejít.
 */
export function najdiSablonu(id: string, seed: number, obtiznost: Obtiznost): Sablona {
  if (Object.hasOwn(RUCNI, id)) { const m = structuredClone(RUCNI[id]); for (const u of m.souper) u.dil *= TLAK_TAZENI; return m }
  const [g, typ, cesty, tlak] = id.split(':')
  if (g !== 'gen' || !Object.hasOwn(TYPY, typ)) throw new Error(`Neznámý systém ${id}`)
  const m = vygeneruj(typ as TypSystemu, seed, obtiznost, cesty ? cesty.split(',') : undefined), k = Number(tlak) || 1
  return { ...m, id, souper: m.souper.map((u) => (u.ukol === 'navnada' ? u : { ...u, dil: u.dil * (u.ukol === 'hlida' && u.misto === 'majak-1' ? 0.6 + 0.4 * k : k) })) }
}
