/**
 * Bojová kamera — kde se která mise odehrává: planeta, hvězda, mlhovina a co je
 * v okolí. ČISTÝ modul, jen data. Barvy a tělesa se drží taktické mapy
 * (ui/scenes.ts, ui/celestial.ts, `ambient` a `decor` scénáře), aby hráč i v záběru
 * poznal, kde je.
 *
 * Nová mise: řádek v MISTA, nebo jen jméno šablony v PRIRAZENI. Neznámá mise
 * a volná bitva dostanou VYCHOZI.
 */
import type { DecorField } from '../../sim/types'

/** typ povrchu; 'noc' = odvrácená strana obydlené planety s městy */
export type DruhPlanety = 'ocean' | 'noc' | 'kamen' | 'mesic' | 'led' | 'lava' | 'plyn'

/** směr na obloze: azimut (° od pozadí záběru, kladný ve směru palby) a výška (°) */
export type Smer = readonly [az: number, vyska: number]

export interface Planeta {
  druh: DruhPlanety
  smer: Smer
  /** úhlový poloměr (°); nad 40 už je to obzor pod lodí */
  velikost: number
  /** tmavá, střední a světlá barva povrchu */
  barvy: readonly [string, string, string]
  /** závoj ovzduší na okraji; chybí = bez ovzduší */
  vzduch?: string
  prstenec?: string
  /** posun šumu: každá planeta má jiné pevniny a pásy */
  seed?: number
}

export type ModelStavby = 'krizovatka' | 'zakladna' | 'lodenice' | 'stanice' | 'tabor'

export interface Stavba {
  model: ModelStavby
  smer: Smer
  /** vzdálenost v jednotkách scény (loď měří 30) */
  dalka: number
  /** velikost proti lodím (1 = jak je model postavený) */
  meritko: number
  natoceni?: number
  naklon?: number
  /** čí jsou světla */
  zar?: 'avalon' | 'imperium' | 'civil'
  /** stojí na povrchu planety, ne ve volném prostoru */
  naPovrchu?: boolean
}

export type DruhPole = 'asteroidy' | 'vraky' | 'miny'

export interface Pole {
  druh: DruhPole
  /** kolik kusů na počítači (telefon kreslí třetinu) */
  pocet: number
  barva?: string
}

export interface Misto {
  hvezda: { barva: string; smer: Smer; /** je vidět kotouč i se září */ videt?: boolean; /** 1 = obvyklé denní světlo */ sila?: number }
  /** dvě barvy mlhoviny a její hustota 0–1 */
  mlha: readonly [string, string, number]
  planeta?: Planeta
  /** druhé, vzdálené těleso */
  mesic?: Planeta
  stavby?: readonly Stavba[]
  pole?: readonly Pole[]
  /** barva světla odraženého zdola (chybí = podle mlhoviny) */
  odraz?: string
}

// ---- opakující se tělesa ----

const OCEAN = ['#06182a', '#3d3a22', '#c8d2e0'] as const
/** obzor pod lodí: nejčitelnější kompozice, loď stojí proti oblaku a oceánu */
const OBZOR = { smer: [4, -46], velikost: 42 } as const
const avalonPrime = (o: Partial<Planeta> = {}): Planeta =>
  ({ druh: 'ocean', ...OBZOR, barvy: OCEAN, vzduch: '#6fadee', ...o })

/** domovská obloha, když se neví nic lepšího (volná bitva, neznámá mise) */
export const VYCHOZI: Misto = {
  hvezda: { barva: '#ffe4c4', smer: [86, 24] },
  mlha: ['#2b6a8a', '#8a6242', 0.6],
  planeta: avalonPrime(),
}

// ---- obecná místa pro další mise ----

export const SABLONY = {
  /** hřbitov lodí po bitvě */
  poleVraku: {
    hvezda: { barva: '#ffcf9a', smer: [70, 14], sila: 0.9 },
    mlha: ['#5a3020', '#2c3448', 0.7],
    planeta: { druh: 'kamen', smer: [-21, 1], velikost: 10, barvy: ['#241812', '#6a4632', '#a88468'], seed: 4 },
    pole: [{ druh: 'vraky', pocet: 18 }, { druh: 'asteroidy', pocet: 14, barva: '#5a5048' }],
  },
  /** nepřátelská loděnice nad ledovým světem */
  lodenice: {
    hvezda: { barva: '#fff0d8', smer: [80, 22] },
    mlha: ['#4a3a20', '#5a2a1c', 0.5],
    planeta: { druh: 'led', ...OBZOR, barvy: ['#2a3a48', '#7f9aac', '#dfeaf0'], vzduch: '#9fd0ff', seed: 2 },
    stavby: [
      { model: 'lodenice', smer: [-25, 1], dalka: 260, meritko: 1.7, natoceni: 25, zar: 'imperium' },
      { model: 'lodenice', smer: [36, 4], dalka: 380, meritko: 1.7, natoceni: -30, zar: 'imperium' },
      { model: 'lodenice', smer: [66, 3], dalka: 460, meritko: 1.7, natoceni: 70, zar: 'imperium' },
    ],
  },
  /** zajatecký tábor na měsíci */
  taborNaMesici: {
    hvezda: { barva: '#fff2e0', smer: [64, 12], sila: 0.95 },
    mlha: ['#26304a', '#3a2a3a', 0.5],
    planeta: { druh: 'mesic', smer: [4, -47], velikost: 43, barvy: ['#2a2826', '#6e6a64', '#b4aea4'], seed: 6 },
    mesic: { druh: 'plyn', smer: [-22, 6], velikost: 6, barvy: ['#3a2a1c', '#9a7446', '#e0c290'], vzduch: '#d8a860', prstenec: '#c0a070' },
    stavby: [{ model: 'tabor', smer: [-29, -14], dalka: 0, meritko: 2, naPovrchu: true, zar: 'imperium' }],
  },
  /** hlavní svět Impéria Dorada: noční strana plná měst a obranný prstenec */
  hlavniSvet: {
    hvezda: { barva: '#ffdfa8', smer: [74, 9], videt: true, sila: 1.05 },
    mlha: ['#6a4a1c', '#6a2418', 0.7],
    planeta: { druh: 'noc', ...OBZOR, barvy: ['#1c120c', '#4a3018', '#b08850'], vzduch: '#ff9a48', seed: 8 },
    mesic: { druh: 'mesic', smer: [36, 9], velikost: 3.4, barvy: ['#2c2420', '#7a6a58', '#b8a48c'] },
    stavby: [
      { model: 'stanice', smer: [-25, 3], dalka: 300, meritko: 1.6, naklon: 14, zar: 'imperium' },
      { model: 'stanice', smer: [36, 4], dalka: 400, meritko: 1.6, naklon: -10, zar: 'imperium' },
      { model: 'zakladna', smer: [70, 4], dalka: 480, meritko: 1.8, zar: 'imperium' },
    ],
  },
  /** opevněná soustava za minovým polem */
  minovePole: {
    hvezda: { barva: '#e8dcff', smer: [82, 18] },
    mlha: ['#3a2450', '#5a2030', 0.7],
    planeta: { druh: 'plyn', smer: [-22, 1], velikost: 11, barvy: ['#2a1c34', '#6a4a72', '#b898b0'], vzduch: '#b080d0', seed: 3 },
    stavby: [{ model: 'stanice', smer: [36, 3], dalka: 340, meritko: 1.7, zar: 'imperium' }],
    pole: [{ druh: 'miny', pocet: 54 }],
  },
  /** pusté asteroidové pole */
  asteroidy: {
    hvezda: { barva: '#ffe8cc', smer: [72, 20] },
    mlha: ['#38465c', '#4a3a2c', 0.6],
    pole: [{ druh: 'asteroidy', pocet: 120 }],
  },
} as const satisfies Record<string, Misto>

// ---- hotové mise ----

export const MISTA: Readonly<Record<string, Misto>> = {
  // cvičný prostor akademie nad Avalonem Prime
  mission00: {
    hvezda: { barva: '#fff0dc', smer: [84, 30] },
    mlha: ['#24587a', '#3a5a6a', 0.45],
    planeta: avalonPrime(),
    stavby: [{ model: 'stanice', smer: [-24, 5], dalka: 330, meritko: 1.3, naklon: 12, zar: 'avalon' }],
  },
  // Strážná brána: chladná modř, prstencový obr a kamení
  mission01: {
    hvezda: { barva: '#dfe9ff', smer: [-62, 16] },
    mlha: ['#2c5688', '#34509a', 0.8],
    planeta: { druh: 'plyn', smer: [-23, 2], velikost: 8.5, barvy: ['#1c3048', '#4a6a8a', '#a8c4dc'], vzduch: '#7ab0ff', prstenec: '#8fb0d0' },
    mesic: { druh: 'mesic', smer: [35, 7], velikost: 1.8, barvy: ['#24282e', '#5a6470', '#a0aab4'] },
    pole: [{ druh: 'asteroidy', pocet: 80, barva: '#6a7684' }],
  },
  // Pomezí: prašný soumrak, obr v barvě písku
  mission02: {
    hvezda: { barva: '#ffdca0', smer: [66, 13], videt: true },
    mlha: ['#8a5626', '#5a3c50', 0.85],
    planeta: { druh: 'plyn', smer: [-24, 0], velikost: 14, barvy: ['#4a3018', '#9a7440', '#e4c890'], vzduch: '#ffc070', seed: 5 },
    pole: [{ druh: 'asteroidy', pocet: 110, barva: '#8a6c4c' }],
  },
  // Q-loď: rudá mlhovina, nízké krvavé slunce, nikde nic
  mission03: {
    hvezda: { barva: '#ffb890', smer: [72, 5], videt: true, sila: 1.05 },
    mlha: ['#96301c', '#5a1c34', 1],
    mesic: { druh: 'kamen', smer: [-24, 4], velikost: 2.6, barvy: ['#2a120c', '#7a3a2a', '#b87858'] },
    odraz: '#a03a20',
  },
  // Cádiz potichu: fialová hloubka, prstenec a daleké staveniště
  mission04: {
    hvezda: { barva: '#e6d8ff', smer: [88, 34], sila: 0.85 },
    mlha: ['#46307c', '#2c3c7a', 0.8],
    planeta: { druh: 'plyn', smer: [-22, 3], velikost: 7.5, barvy: ['#241c38', '#5a4a7a', '#a898c8'], vzduch: '#a080ff', prstenec: '#8878b0', seed: 7 },
    mesic: { druh: 'mesic', smer: [38, 6], velikost: 2, barvy: ['#28242e', '#6a6478', '#a8a4b4'] },
    stavby: [
      { model: 'zakladna', smer: [37, 2], dalka: 280, meritko: 1.5, naklon: 18, zar: 'imperium' },
      { model: 'lodenice', smer: [68, 2], dalka: 420, meritko: 1.5, natoceni: 40, zar: 'imperium' },
    ],
  },
  // Stanice Zeta: ledová Zeta IV pod zelenou oblohou
  mission05: {
    hvezda: { barva: '#e0fff0', smer: [78, 26] },
    mlha: ['#1e6a5c', '#24566a', 0.8],
    planeta: { druh: 'led', ...OBZOR, barvy: ['#1c3c40', '#6aa09c', '#e4f6f2'], vzduch: '#8fffe0', seed: 1 },
    mesic: { druh: 'plyn', smer: [-25, 6], velikost: 4, barvy: ['#1c4a44', '#3a7a6a', '#90c8b4'], vzduch: '#70e0c0', seed: 2 },
  },
  // Tharsis: vraky vlastní eskadry nad rezavou planetou
  mission06: {
    hvezda: { barva: '#ffc890', smer: [-68, 11], sila: 0.95 },
    mlha: ['#7a3018', '#4a2c3c', 0.9],
    planeta: { druh: 'kamen', ...OBZOR, barvy: ['#1e0e08', '#7a3c22', '#c88a5c'], vzduch: '#e07038', seed: 3 },
    pole: [{ druh: 'vraky', pocet: 12 }],
    odraz: '#a0502c',
  },
  // Zlatá flotila: jasné slunce a zlatý prstenec
  mission07: {
    hvezda: { barva: '#fff0c4', smer: [84, 36], sila: 1.05 },
    mlha: ['#8a6a24', '#6a4630', 0.8],
    planeta: { druh: 'plyn', smer: [-23, 0], velikost: 11, barvy: ['#5a4218', '#b08c3c', '#f4dea0'], vzduch: '#ffd870', prstenec: '#d8b868', seed: 9 },
  },
  // Kaledonská hvězda: spojenecká soustava, jasno
  mission08: {
    hvezda: { barva: '#f0f8ff', smer: [70, 16], videt: true, sila: 1.05 },
    mlha: ['#2c608c', '#3e6a94', 0.6],
    planeta: { druh: 'plyn', ...OBZOR, barvy: ['#2a5f86', '#4a86b2', '#9cc6e0'], vzduch: '#70c0ff', seed: 4 },
    mesic: { druh: 'mesic', smer: [-25, 6], velikost: 2.4, barvy: ['#2c3238', '#7a8490', '#c0c8d0'] },
  },
  // Velká armáda: soumrak nad Avalonem Prime, za zády Křižovatka
  mission09: {
    hvezda: { barva: '#ffdcb0', smer: [-70, 9] },
    mlha: ['#3a5684', '#6a4c48', 0.7],
    planeta: avalonPrime({ druh: 'noc', barvy: ['#07121e', '#2a2a1c', '#8a9ab0'], seed: 0 }),
    stavby: [{ model: 'krizovatka', smer: [-24, 3], dalka: 310, meritko: 1.15, natoceni: 24, naklon: 10, zar: 'avalon' }],
    pole: [{ druh: 'asteroidy', pocet: 40, barva: '#7a7470' }],
  },
  // Cádiz: láva, oheň a rozestavěná základna na dosah
  mission10: {
    hvezda: { barva: '#ffc880', smer: [73, 6], videt: true, sila: 1.05 },
    mlha: ['#a8441c', '#6a2a2c', 0.95],
    planeta: { druh: 'lava', ...OBZOR, barvy: ['#0e0806', '#2c1a12', '#5c4030'], vzduch: '#ff6a28', seed: 2 },
    stavby: [
      { model: 'zakladna', smer: [-25, 1], dalka: 230, meritko: 1.7, naklon: 16, zar: 'imperium' },
      { model: 'lodenice', smer: [37, 3], dalka: 330, meritko: 1.6, natoceni: 35, zar: 'imperium' },
    ],
    odraz: '#c05020',
  },
  // Stěna proti stěně: chladná modř, Avalon Prime jako pevný bod
  mission11: {
    hvezda: { barva: '#eaf2ff', smer: [-64, 22] },
    mlha: ['#2c467c', '#40448a', 0.7],
    planeta: avalonPrime({ smer: [-22, -1], velikost: 15 }),
    mesic: { druh: 'mesic', smer: [36, 7], velikost: 2.4, barvy: ['#262a30', '#70767e', '#b0b8c0'] },
  },
  // Lov na Krakena: kámen, ve kterém se dá schovat i křižník
  mission12: { ...SABLONY.asteroidy, mlha: ['#1e5a4a', '#3a4a30', 0.8], mesic: { druh: 'kamen', smer: [-24, 5], velikost: 3, barvy: ['#14201c', '#4a6456', '#94b09c'], seed: 5 } },
  // Tichá pošta: rtuťový Almadén a tma kolem
  mission13: {
    hvezda: { barva: '#cfdcff', smer: [-74, 8], sila: 0.75 },
    mlha: ['#24305c', '#1c2440', 0.6],
    planeta: { druh: 'mesic', smer: [-21, 0], velikost: 9, barvy: ['#20242c', '#6c7684', '#c4ccd8'], seed: 9 },
    stavby: [{ model: 'stanice', smer: [36, 3], dalka: 420, meritko: 1.2, zar: 'civil' }],
  },
  // Karanténa: prázdná trasa, písečné světlo
  mission14: {
    hvezda: { barva: '#ffe2ae', smer: [70, 8], videt: true },
    mlha: ['#7a6428', '#4a4630', 0.75],
    mesic: { druh: 'kamen', smer: [-24, 4], velikost: 4.5, barvy: ['#2e2412', '#806a3c', '#d0b880'], seed: 11 },
  },
  // Hřbitov u Tharsis: táž rezavá planeta jako v misi 6, o pět let chladnější
  mission15: {
    ...SABLONY.poleVraku,
    hvezda: { barva: '#d8c0ff', smer: [-68, 11], sila: 0.8 },
    mlha: ['#4a2c4c', '#2c3048', 0.8],
    planeta: { druh: 'kamen', ...OBZOR, barvy: ['#140c0c', '#4a3230', '#8a6c64'], vzduch: '#6a5468', seed: 3 },
  },
  // Incident Almadén: osada na povrchu a tribuna pro kamery
  mission16: {
    hvezda: { barva: '#ffd0b0', smer: [66, 14] },
    mlha: ['#7a2c28', '#5a3a3c', 0.75],
    planeta: { druh: 'mesic', smer: [4, -47], velikost: 43, barvy: ['#20242c', '#6c7684', '#c4ccd8'], seed: 9 },
    stavby: [{ model: 'tabor', smer: [-29, -14], dalka: 0, meritko: 2, naPovrchu: true, zar: 'civil' }],
  },
  // První úder: neděle na avalonském kotvišti
  mission17: {
    hvezda: { barva: '#fff4e4', smer: [78, 28] },
    mlha: ['#2c5478', '#3c5670', 0.5],
    planeta: { druh: 'led', ...OBZOR, barvy: ['#1c3040', '#6a90ac', '#e8f2fa'], vzduch: '#90c8ff', seed: 6 },
    stavby: [
      { model: 'krizovatka', smer: [-25, 3], dalka: 330, meritko: 1, natoceni: -18, zar: 'avalon' },
      { model: 'stanice', smer: [37, 4], dalka: 360, meritko: 1.4, naklon: 10, zar: 'avalon' },
    ],
  },
  // Konvoj smrti: nikde nic, jen prach a daleká hvězda
  mission18: {
    hvezda: { barva: '#ffc8a0', smer: [-66, 6], videt: true, sila: 0.9 },
    mlha: ['#6a4430', '#3a3444', 0.95],
    pole: [{ druh: 'vraky', pocet: 4 }],
  },
  // Meteorický déšť: loděnice za clonou padajícího kamení
  mission19: { ...SABLONY.lodenice, mlha: ['#1c6a68', '#2c4a5a', 0.75], pole: [{ druh: 'asteroidy', pocet: 150, barva: '#5a7476' }] },
  // Bratrská pomoc: zelená obloha Kaledonu
  mission20: {
    hvezda: { barva: '#f0ffe8', smer: [72, 20], sila: 1.05 },
    mlha: ['#1e6a44', '#2c5a5c', 0.75],
    planeta: { druh: 'ocean', ...OBZOR, barvy: ['#08241c', '#30482a', '#cfe0d4'], vzduch: '#a8d8c4', seed: 12 },
    mesic: { druh: 'mesic', smer: [-25, 6], velikost: 2.4, barvy: ['#2c3238', '#7a8490', '#c0c8d0'] },
  },
  // Ztracená stěna: krvavý Vesper a trosky vlastní stěny
  mission21: {
    hvezda: { barva: '#ff9a78', smer: [-70, 5], videt: true, sila: 0.95 },
    mlha: ['#8a1c2c', '#4a1c34', 1],
    planeta: { druh: 'plyn', smer: [-23, 1], velikost: 12, barvy: ['#2c0c12', '#7a2a30', '#c87868'], vzduch: '#ff5a58', seed: 13 },
    pole: [{ druh: 'vraky', pocet: 14 }],
    odraz: '#a02c34',
  },
  // Past na lovce: olivové šero mezi prstenci
  mission22: {
    hvezda: { barva: '#f6ffd0', smer: [80, 24], sila: 0.9 },
    mlha: ['#5a6a24', '#34482c', 0.7],
    planeta: { druh: 'plyn', smer: [-23, 2], velikost: 8, barvy: ['#2a3014', '#74803c', '#ccd490'], vzduch: '#c0e060', prstenec: '#a8b468', seed: 14 },
    pole: [{ druh: 'asteroidy', pocet: 40, barva: '#6e7450' }],
  },
  // Pevnost Sevilla: minové pole před branou
  mission23: { ...SABLONY.minovePole, hvezda: { barva: '#ffe4a8', smer: [82, 12], videt: true }, mlha: ['#7a5a1c', '#5a2c24', 0.8] },
  // Záchrana Hermes II: tábor na měsíci
  mission24: SABLONY.taborNaMesici,
  // Souboj admirálů: dvě lodě, prázdno a zlatý obzor
  mission25: {
    hvezda: { barva: '#ffd890', smer: [76, 6], videt: true, sila: 1.1 },
    mlha: ['#8a5c18', '#4a3024', 0.7],
    planeta: { druh: 'plyn', ...OBZOR, barvy: ['#4a3010', '#a87830', '#ecd08c'], vzduch: '#ffc458', seed: 15 },
  },
  // Přeběhlík: miny ve fialovém šeru
  mission26: { ...SABLONY.minovePole, stavby: [], pole: [{ druh: 'miny', pocet: 40 }, { druh: 'asteroidy', pocet: 30, barva: '#5c4a6c' }] },
  // Dlouhá noc: žádné slunce, jen světla lodí a měst
  mission27: {
    hvezda: { barva: '#b8c4ff', smer: [-80, 12], sila: 0.7 },
    mlha: ['#5a1c1c', '#1c2040', 0.7],
    planeta: { druh: 'noc', smer: [-22, -1], velikost: 13, barvy: ['#0a0c14', '#1c1c24', '#4a4a58'], vzduch: '#5868a0', seed: 16 },
  },
  // Spálená země: vlastní kolonie v plamenech
  mission28: {
    hvezda: { barva: '#ffc088', smer: [70, 10], sila: 0.95 },
    mlha: ['#9a3c18', '#4a2420', 0.95],
    planeta: { druh: 'lava', ...OBZOR, barvy: ['#181410', '#4a3826', '#8a7050'], vzduch: '#ff8a40', seed: 17 },
    stavby: [{ model: 'stanice', smer: [36, 4], dalka: 360, meritko: 1.3, naklon: 24, zar: 'civil' }],
    odraz: '#b04c1c',
  },
  // Dorada: hlavní svět Impéria
  mission29: SABLONY.hlavniSvet,
  // Poslední hlídka: táž obloha jako v misi 1, jen klidnější a s Křižovatkou
  mission30: {
    hvezda: { barva: '#fff2dc', smer: [-62, 16], sila: 1.05 },
    mlha: ['#2c5688', '#6a5a7a', 0.6],
    planeta: { druh: 'plyn', smer: [-23, 2], velikost: 8.5, barvy: ['#1c3048', '#4a6a8a', '#a8c4dc'], vzduch: '#7ab0ff', prstenec: '#8fb0d0' },
    mesic: { druh: 'mesic', smer: [35, 7], velikost: 1.8, barvy: ['#24282e', '#5a6470', '#a0aab4'] },
    stavby: [{ model: 'krizovatka', smer: [66, 4], dalka: 420, meritko: 1, natoceni: 24, zar: 'avalon' }],
    pole: [{ druh: 'asteroidy', pocet: 50, barva: '#6a7684' }],
  },
  side01: {
    hvezda: { barva: '#dce8ff', smer: [76, 20], sila: 0.95 },
    mlha: ['#2c4664', '#3a4a5a', 0.7],
    planeta: { druh: 'led', smer: [-23, 3], velikost: 6, barvy: ['#24343e', '#6c8894', '#d4e4ea'], vzduch: '#90c0e0', seed: 5 },
    pole: [{ druh: 'asteroidy', pocet: 100, barva: '#69707a' }],
  },
  // pirátský sklad schovaný v nejhustším poli
  side02: {
    hvezda: { barva: '#ffd8a8', smer: [68, 12], sila: 0.95 },
    mlha: ['#5a4028', '#4a3438', 0.75],
    mesic: { druh: 'kamen', smer: [-24, 5], velikost: 3.4, barvy: ['#201812', '#5c4836', '#988068'], seed: 2 },
    pole: [{ druh: 'asteroidy', pocet: 170, barva: '#7c6650' }, { druh: 'vraky', pocet: 3 }],
  },
  side03: {
    hvezda: { barva: '#e4e0ff', smer: [-66, 18], sila: 0.9 },
    mlha: ['#28365c', '#3c2c4c', 0.65],
    planeta: { druh: 'lava', smer: [-23, 4], velikost: 5, barvy: ['#120a08', '#34201a', '#6a4a38'], vzduch: '#ff7030', seed: 6 },
    pole: [{ druh: 'asteroidy', pocet: 110, barva: '#5e6070' }],
  },
}

/**
 * Místo mise. Mise bez řádku: výchozí obloha v barvě
 * jejího `ambient` a s kamením, když ho má na mapě.
 */
export function mistoMise(id: string, ambient?: string, decor?: readonly DecorField[]): Misto {
  if (MISTA[id]) return MISTA[id]
  if (!ambient && !decor?.length) return VYCHOZI
  return {
    ...VYCHOZI,
    ...(ambient ? { mlha: [ambient, VYCHOZI.mlha[1], 0.7] as const } : {}),
    ...(decor?.length ? { pole: [{ druh: 'asteroidy', pocet: Math.min(110, decor.reduce((a, d) => a + (d.count ?? 60), 0)) }] } : {}),
  }
}

/** modely, které místo potřebuje (soubory v public/models) */
export function modelyMista(m: Misto): string[] {
  const pole = (m.pole ?? []).flatMap(p => (p.druh === 'vraky' ? ['vrak', 'vrak2'] : p.druh === 'miny' ? ['mina'] : ['asteroidy']))
  return [...new Set([...pole, ...(m.stavby ?? []).map(s => s.model)])]
}
