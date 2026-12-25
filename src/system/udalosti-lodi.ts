/** Události Průlomu včetně těch, které se týkají jedné jmenovité lodi: výběr, dosazení jména, následky pro loď. */
import { MAX_RYSU, type Lod } from '../flotila'
import { dosadLod, kandidati, udalostLodi, UDALOSTI_LODI, type VolbaLodi } from '../flotila/texty'
import { nahoda, smichej } from '../jadro/nahoda'
import { splneno } from '../tazeni'
import type { StavVypravy } from './pruloma'
import { priznakyCesty, udalost, uplatni, vyberUdalost, type KdeUdalost, type UdalostCesty } from './udalosti'

/** Jak často přijde událost o konkrétní lodi místo obecné. */
const O_LODI = 0.4
/** Na těchhle obecných událostech stojí konec některé výpravy. */
const DULEZITE = new Set(['paka', 'kupole', 'stitek'])
export function nabidniUdalost(s: StavVypravy, kde: KdeUdalost, seed: number): { id: string; lod: string | null } | null {
  const r = nahoda(smichej(seed, 71)), p = priznakyCesty(s), obecna = vyberUdalost(s, kde, seed)
  // navazující příběhy mají přednost, o ně by hráč neměl přijít
  if (s.lode && !obecna?.po && !(obecna && DULEZITE.has(obecna.id)) && r() < O_LODI) {
    const u = UDALOSTI_LODI.filter((x) => !(x.id in s.videne) && x.kde.includes(kde) && (!x.typy || x.typy.includes(s.typ)) && (!x.systemy || x.systemy.includes(s.system)) && (!x.vypravy || x.vypravy.includes(s.vyprava)) && splneno(p, x.kdyz) && kandidati(x, s.lode!).length > 0)
    if (u.length) {
      const x = u[Math.floor(r() * u.length)], k = kandidati(x, s.lode).sort((a, b) => (a.id < b.id ? -1 : 1))
      return { id: x.id, lod: k[Math.floor(r() * k.length)].id }
    }
  }
  return obecna ? { id: obecna.id, lod: null } : null
}
const najdi = (s: Pick<StavVypravy, 'lode'>, id: string | null | undefined): Lod | undefined => (id ? s.lode?.find((l) => l.id === id) : undefined)
/** Událost připravená k zobrazení (jméno lodi už je v textech). null = neznámá. */
export function udalostVypravy(s: Pick<StavVypravy, 'lode'>, id: string, lod?: string | null): UdalostCesty | null {
  const l = najdi(s, lod), u = udalostLodi(id)
  if (u) return l ? dosadLod(u, l) : null
  return udalost(id) ?? null
}
/** Provede volbu i s tím, co udělá s lodí. */
export function uplatniVypravu(s: StavVypravy, id: string, lod: string | null | undefined, volba: string): StavVypravy {
  const u = udalostVypravy(s, id, lod)
  if (!u) return s
  const po = uplatni(s, u, volba), n = (u.volby.find((v) => v.id === volba) as VolbaLodi | undefined)?.naLodi, l = najdi(po, lod)
  if (!n || !l) return po
  if (n.odejde) return { ...po, lode: po.lode!.filter((x) => x !== l), flotila: po.flotila.map((x) => (x.id === l.svaz ? { ...x, lodi: x.lodi - 1 } : x)).filter((x) => x.lodi > 0) }
  let rysy = n.ztratiRys ? l.rysy.filter((x) => x !== n.ztratiRys && x !== `${n.ztratiRys}:pul`) : l.rysy
  if (n.rys && !rysy.includes(n.rys)) rysy = [...rysy.filter((x) => x !== `${n.rys}:pul`), n.rys].slice(-MAX_RYSU)
  return { ...po, lode: po.lode!.map((x) => (x === l ? { ...l, rysy, jizvy: n.zhojit ? l.jizvy.slice(0, -1) : l.jizvy } : x)) }
}
