/** Jediná společná instance tažení nad skutečným příběhem. Používá ji hra i UI (UI jen čtecí funkce: mise, konec, cenaOpravy). */
import { PRIBEH } from '../pribeh'
import { vytvorTazeni } from '../tazeni'
import type { RizeniTazeni } from '../tazeni/typy'

export { PRIBEH }
export const rizeni: RizeniTazeni = vytvorTazeni(PRIBEH)
