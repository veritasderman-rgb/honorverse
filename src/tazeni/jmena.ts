/**
 * Uložené hry z doby českých jmen (docs/JMENA.md): svazy se poznají podle id a dostanou nové jméno.
 * Jména jednotlivých lodí zůstávají, jaká v rozehrané výpravě jsou.
 */
const SVAZY: Record<string, Record<string, string>> = {
  kovarna: { Kovárna: 'Meridian' }, zavora: { Závora: 'Palisade' }, jestrabi: { Jestřábi: 'Kestrel' }, jezci: { Ježci: 'Sentry' }, krtci: { Krtci: 'Halberd' },
  basta: { Bašta: 'Bastion' }, zvonice: { Zvonice: 'Bellwether' }, karavana: { Karavana: 'Caravan' }, archa: { Archa: 'Ark' }, koza: { Koza: 'Drover' },
  perina: { Peřina: 'Harbor' }, almara: { Almara: 'Haven' }, kolebka: { Kolébka: 'Cradle' }, lucerna: { Lucerna: 'Lantern' }, molo: { 'Molo tři': 'Pier Three' },
  nocni: { 'Noční hlídka': 'Night Watch', 'Noční směna': 'Night Shift' }, posledni: { 'Poslední směna': 'Last Shift' }, sedma: { 'Sedmá směna': 'Seventh Shift' },
  letka: { 'Ranní letka': 'Daybreak' }, svetla: { Světla: 'Running Lights' }, remorkery: { Remorkéry: 'Towline' }, verni: { Věrní: 'Steadfast' },
  brigadnici: { Brigádníci: 'Stopgap' }, celadka: { Čeládka: 'Homestead' }, kantyna: { Kantýna: 'Galley' }, jizni: { 'Jižní rameno': 'South Arm' },
  prvni: { 'Bez papírů': 'Undocumented', 'Dolní paluby': 'Lower Decks' }, kleste: { Kleště: 'Pincer' }, svedci: { Svědci: 'Witness' },
  upominka: { Upomínka: 'Reckoning', 'Druhá upomínka': 'Second Reckoning' }, splatka: { Splátka: 'Levy', Rampa: 'Left Behind' }, srazka: { Srážka: 'Forfeit' },
  penale: { Penále: 'Retribution' }, urok: { Úrok: 'Tithe', Poplatek: 'Toll' }, exekuce: { Exekuce: 'Vendetta' }, dluh: { Dluh: 'Old Debt', Dědictví: 'Legacy' },
  jistina: { Jistina: 'Bondsman' }, drazba: { Dražba: 'Hammerfall' }, zastava: { Zástava: 'Pledge' }, zernov: { Žernov: 'Millstone' }, dohled: { Dohled: 'Overseer' },
  lhuta: { Lhůta: 'Deadline' }, poplatek: { Poplatek: 'Toll' }, promlceni: { Promlčení: 'Null and Void' }, razitko: { Razítko: 'Mandate' }, pecet: { Pečeť: 'Great Seal' },
  predvolani: { Předvolání: 'Summons' }, cekarna: { Čekárna: 'Protocol' }, bezdokladu: { 'Bez dokladů': 'Unregistered' }, rookovi: { 'Bez dokladů': 'Unregistered' },
  's-dohled': { Dohled: 'Overseer' }, 's-krahe': { Dluh: 'Old Debt' }, 's-narizeni': { Nařízení: 'Ordinance' }, 's-penale': { Penále: 'Retribution' },
  's-ragna': { Exekuce: 'Vendetta' }, 's-ucetni': { Úrok: 'Tithe' }, 's-zastava': { Zástava: 'Pledge' },
}
/** Padlé svazy si tažení pamatuje jen jménem. */
const PODLE_STAREHO: Record<string, string> = Object.assign({}, ...Object.values(SVAZY))

export const noveJmenoPadleho = (jmeno: string): string => (Object.hasOwn(PODLE_STAREHO, jmeno) ? PODLE_STAREHO[jmeno] : jmeno)

/** Projde zápis a přejmenuje všechno, co má známé `id` a k němu staré `jmeno`. Vstup nemění; co se nemění, vrací tak, jak bylo. */
export function prejmenujSvazy<T>(x: T): T {
  if (typeof x !== 'object' || x === null) return x
  let zmena = false
  const ven = (Array.isArray(x) ? [...x] : { ...x }) as Record<string, unknown>
  for (const [k, v] of Object.entries(ven)) {
    const n = prejmenujSvazy(v)
    if (n !== v) { ven[k] = n; zmena = true }
  }
  const { id, jmeno } = ven
  if (typeof id === 'string' && typeof jmeno === 'string') {
    // svazy uskupení na mapě mají za id uskupení pořadové číslo (s-ragna-1)
    const klic = Object.hasOwn(SVAZY, id) ? id : id.replace(/-\d+$/, '')
    if (Object.hasOwn(SVAZY, klic) && Object.hasOwn(SVAZY[klic], jmeno)) { ven.jmeno = SVAZY[klic][jmeno]; zmena = true }
  }
  return (zmena ? ven : x) as T
}
