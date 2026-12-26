/** Vypínače obrazových efektů kvality 2. Na zkoušku a měření: ?bez=objem,ao,sonda … nebo za běhu EFEKTY.ao = false. */
export const EFEKTY = {
  /** raymarch prachu a plynu s paprsky slunce */ objem: true,
  /** zastínění a kontaktní stíny v obraze */ ao: true,
  /** odrazy a rozptýlené světlo z krychle okolí */ sonda: true,
  /** hloubka ostrosti ve filmových záběrech */ ostrost: true,
  /** rozmazání pohybu kamery ve filmových záběrech */ pohyb: true,
  /** dočištění hran po vyhlazení */ hrany: true,
  /** záře z jasných míst */ zare: true,
  /** přizpůsobení oka */ oko: true,
}
if (typeof location !== 'undefined') for (const k of (new URLSearchParams(location.search).get('bez') ?? '').split(',')) if (k in EFEKTY) EFEKTY[k as keyof typeof EFEKTY] = false
