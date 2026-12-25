/**
 * Souboj na dálku ve hře: z toho, co hlásí klient, vybírá obrazovku a kolo k přehrání. Pravidla ani vzhled tu nejsou.
 * Hráč sleduje jen svůj pohled ze serveru, soupeřovy plány nejsou a na server jdou jen přesuny a Rozkaz[].
 */
import type { StavBitvy, Rozkaz, ZaznamKola } from '../jadro/typy'
import { rozestav } from '../jadro/rozestaveni'
import { vytvorKlienta, type Prostredi } from '../souboj/klient'
import type { NastaveniSouboje, PohledSouboje } from '../souboj/typy'
import type { HraStav } from './hra'

export interface AkceDalky {
  /** z odkazu nebo ze seznamu */ otevrit(id: string, klic?: string | null): void
  zalozit(jmeno: string, n: NastaveniSouboje): Promise<boolean>
  pripojit(jmeno: string): Promise<boolean>
  /** vyzývatel si smí postavit flotilu dřív, než se soupeř přidá */ rozestavit(): void
  /** vezme výzvu zpátky, dokud se nikdo nepřidal */ zrusit(): void
  odveta(): void
  veta(cislo: number): void
  zapomen(id: string): void
  /** zeptá se na rozehrané souboje v seznamu */ obnov(): void
  odkaz(): string | null
  odkazProNavrat(): string | null
}
interface Most {
  stav(): HraStav
  zmen(n: Partial<HraStav>): void
  /** postaví scénu; false = hráč mezitím odešel */ nahraj(b: StavBitvy): Promise<boolean>
  rozestaveni(b: StavBitvy): void
  planovani(b: StavBitvy): void
  /** klidná bitva bez ovládání: čeká se na soupeře */ ukaz(b: StavBitvy): void
  pozadi(): void
  prehraj(z: ZaznamKola): Promise<void>
  /** přeruší přehrávání a ukáže výsledek */ konec(b: StavBitvy): void
  doMenu(): void
}

export function vytvorDalku(m: Most, prostredi: Partial<Prostredi> = {}) {
  const klient = vytvorKlienta(prostredi)
  /** běží souboj na dálku, od otevření do odchodu do menu */ let bezi = false
  /** pro který souboj stojí scéna */ let scena = ''
  /** vyzývatel staví, i když ještě čeká na soupeře */ let stavi = false
  let hraje = false
  const nadpis = typeof document === 'undefined' ? '' : document.title

  if (typeof document !== 'undefined') document.addEventListener('visibilitychange', () => { if (document.visibilityState !== 'hidden') document.title = nadpis })

  const naTahu = (d: PohledSouboje | null) => !!d && (d.faze === 'rozkazy' || d.faze === 'rozestaveni') && !d.odevzdano
  /** flotila tak, jak ji hráč odevzdal; do spočítání ji server v rozestavení neukazuje */
  const postavena = (d: PohledSouboje) => (d.moje?.presuny ? { ...rozestav(d.bitva, d.moje.presuny), ...(d.moje.sestava ? { sestavy: { hrac: d.moje.sestava } } : {}) } : d.bitva)

  /** Srovná obrazovku s tím, co platí. Volá se po každé změně a po každém dohraném kroku; rozehrané kolo ani shrnutí nepřeruší. */
  async function srovnej(): Promise<void> {
    const k = klient.stav, d = k.souboj
    if (typeof document !== 'undefined') document.title = bezi && naTahu(d) && document.visibilityState === 'hidden' ? `Jsi na tahu · ${nadpis}` : nadpis
    if (!bezi || hraje) return
    const f = m.stav().faze, klid = (b: StavBitvy | null) => { if (m.stav().faze !== 'dalka' || m.stav().bitva !== b) { if (b) m.ukaz(b); else { scena = ''; m.pozadi(); m.zmen({ faze: 'dalka', bitva: null }) } } }
    if (f === 'nahravani' || f === 'prehravani' || f === 'shrnuti' || f === 'konec') return
    if (k.rezim !== 'hra' || !d) { klid(null); return }
    if (d.faze === 'ceka' && !(stavi && !d.odevzdano)) { stavi = false; klid(null); return }
    if (d.faze === 'konec' && d.vysledek?.duvod === 'zruseno') { m.doMenu(); return }
    if (scena !== d.id) {
      scena = d.id
      if (!await m.nahraj(d.faze === 'ceka' || d.faze === 'rozestaveni' ? postavena(d) : k.kPrehrani?.pred ?? d.bitva)) return
      return srovnej()
    }
    if (k.kPrehrani) { await prehraj(k.kPrehrani); return }
    if (k.nevidel > 0) { if (f !== 'dalka') klid(m.stav().bitva ?? d.bitva); return }   // kolo se teprve stahuje
    if (d.faze === 'konec') { hraje = true; await dotahni(d.odehrano); hraje = false; if (bezi) m.konec(d.bitva); return }
    if (d.odevzdano) { if (f !== 'dalka' || m.stav().bitva?.kolo !== d.bitva.kolo) klid(postavena(d)); return }
    if (d.faze === 'rozkazy') { if (f !== 'planovani' || m.stav().bitva?.kolo !== d.kolo) m.planovani(d.bitva); return }
    if (f !== 'rozestaveni') m.rozestaveni(postavena(d))
  }
  /** Na konci se ukazuje průběh celé bitvy: stáhnou se i kola z minulých dní. */
  async function dotahni(kol: number) {
    const mam = new Map(m.stav().historie.map((x) => [x.kolo, x]))
    for (let k = 1; k <= kol && bezi; k++) if (!mam.has(k)) { const x = await klient.kolo(k); if (x) mam.set(k, x); else break }
    if (bezi) m.zmen({ historie: [...mam.values()].sort((a, b) => a.kolo - b.kolo) })
  }
  async function prehraj(z: ZaznamKola) {
    hraje = true
    if (z.po.konec) await dotahni(z.kolo - 1)
    if (!bezi) { hraje = false; return }
    m.zmen({ historie: [...m.stav().historie.filter((x) => x.kolo !== z.kolo), z] })
    await m.prehraj(z)
    hraje = false
    if (bezi && z.po.konec) klient.prehrano(z)
  }
  klient.odber((dalka) => { m.zmen({ dalka }); void srovnej() })
  function zacni() { bezi = true; scena = ''; stavi = false; hraje = false; m.zmen({ tazeni: null, plavba: null, denni: null, historie: [], zaznam: null, rozkazy: {}, vybrany: null, zkoumany: null, napoveda: null }) }
  /** po nepovedeném kroku zůstane hráč, kde byl */
  const po = (ok: boolean) => { if (ok) void srovnej(); return ok }

  const akce: AkceDalky = {
    otevrit(id, klic) { zacni(); m.pozadi(); m.zmen({ faze: 'dalka', bitva: null }); void klient.otevrit(id, klic).then(srovnej) },
    async zalozit(jmeno, n) { const ok = await klient.zalozit(jmeno, n); if (ok) zacni(); return po(ok) },
    pripojit: async (jmeno) => po(await klient.pripojit(jmeno)),
    rozestavit() { stavi = true; void srovnej() },
    zrusit() { if (klient.stav.souboj?.faze === 'ceka') void klient.vzdat() },
    odveta() { const d = klient.stav.souboj; if (d?.faze !== 'konec') return; void klient.odveta().then((ok) => { if (!ok) return; zacni(); m.pozadi(); m.zmen({ faze: 'dalka', bitva: null }); void srovnej() }) },
    veta: (n) => { void klient.veta(n) },
    zapomen: (id) => klient.zapomen(id),
    obnov: () => { void klient.obnov() },
    odkaz: () => klient.odkaz(),
    odkazProNavrat: () => klient.odkazProNavrat(),
  }
  return {
    akce, klient,
    bezi: () => bezi,
    odesliRozestaveni(b: StavBitvy) {
      stavi = false
      void klient.odeslatRozestaveni(b.svazy.filter((s) => s.strana === 'hrac').map((s) => ({ svaz: s.id, x: s.poloha[0], z: s.poloha[2], hladina: s.hladina, formace: s.formace, celo: s.celo, ...(s.vyzbroj ? { vyzbroj: s.vyzbroj } : {}) })), b.sestavy?.hrac).then(srovnej)
    },
    odesliRozkazy(r: Rozkaz[], sestava: string | null) { void klient.odeslatRozkazy(r, sestava).then(srovnej) },
    /** hráč zavřel shrnutí kola */
    poKole(z: ZaznamKola | null) { if (z) klient.prehrano(z); m.zmen({ faze: 'dalka' }); void srovnej() },
    async vzdat() { if (await klient.vzdat() && klient.stav.souboj?.faze === 'konec') { hraje = false; m.konec(klient.stav.souboj.bitva) } },
    odejit() { if (!bezi) return; bezi = false; hraje = false; klient.zavrit() },
  }
}
export type Dalka = ReturnType<typeof vytvorDalku>
