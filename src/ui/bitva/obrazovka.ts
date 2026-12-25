/**
 * Tahová bitva na obrazovce. Hráč každé lodi určí pole, výšku, natočení a jednu
 * akci; předpověď počítá stejná funkce, která pak kolo provede, takže čísla
 * u lodí nejsou odhad. Kreslí ji 3D scéna, bez grafiky stejná data na plátno.
 */
import './bitva.css'
import { SHIP_CLASSES } from '../../data/defs'
import { shipClassName } from '../../data/shipsEn'
import { KOL, ORBITA_VYHRA } from '../../bitva/data'
import { daleko, klic, stejne, vzdal } from '../../bitva/hex'
import {
  cesta, dopad, dosah, jenZaNepritele, klin, letKol, lodId, lzeAkce, lzeNatocit, naOkraji, naOrbite, Obrana, prekazkaRaket, presmeruj, proved, ranaEnergie, raketNa, teren, vidimeZamer, zaNepritelem, zive, ztrata,
  type Navic,
} from '../../bitva/pravidla'
import { dohraj } from '../../bitva/rychle'
import { naplanuj, STYL, type Styl } from '../../bitva/souper'
import type { Akce, Bitva, BLod, Bod, Str, Tah, Tahy, Udalost, Velitel } from '../../bitva/typy'
import { jeTelefon, maGrafiku } from '../bojkamera/grafika'
import { Kvalita, STUPNE } from '../bojkamera/kvalita'
import { t, tf } from '../i18n'
import { dojed, ohnisko, posunPohled, promitni, type Platno, type Pohled } from '../mapa/kamera'
import { avatarHtml, esc, SHIP_IMAGES } from '../panels'
import type { UiDeps } from '../posadka/rozhovor'
import { casovani } from './casovani'
import { AudioManager } from '../audio'
import type { filmovyZaber } from './film'
import { rohy, ROZTEC, SMER_Y, svet } from './prostor'
import type { Bojiste3D, HoloM, PoleM, Prehravka, SipkaM, VzhledMista } from './scena'
import { ZvukBitvy } from './zvuk'

export interface VolbyBoje {
  bitva: Bitva
  styl: Styl
  vzhled: VzhledMista
  titul: string
  /** barva nepřítele v popiscích */
  barvaOni: string
  ui: UiDeps
  /** bitva skončila; `velel` = false, když ji hráč pustil kapitánům */
  konec: (s: Bitva) => void
  /** rady do první bitvy tohohle druhu; bez nich platí obecná výuka */
  rady?: string[]
  /** akce a důstojníci, které se ve výukové bitvě neukazují, a které jsou poprvé vidět */
  skryj?: readonly string[]
  nove?: readonly string[]
  /** co je potřeba splnit, když nejde o obyčejnou bitvu */
  ukol?: string
  /** soupeř, který mluví: co řekne v dané chvíli, nebo null */
  protivnik?: { id: number; hlas: (kdy: 'pul' | 'nase' | 'unik' | 'padl') => string | null }
}

type Miri = { co: 'salva' | 'plosiny' | 'energie' | 'vyzva' | 'rusit'; druha: boolean } | { co: 'ticho' } | { co: 'presmeruj'; salva: number | null }
const MY = 0x6cc4ff, ONI = 0xff3f4c, ZELENA = 0x7dffb0, ZLATA = 0xffc85a, SEDA = 0x4c7d99
const AKCE = ['salva', 'plosiny', 'energie', 'odval', 'clona', 'rusit', 'navnada', 'oprava', 'vyzva', 'odlet'] as const
const NA_CIL = new Set(['salva', 'plosiny', 'energie', 'vyzva', 'rusit'])
const IKONA: Record<string, string> = { salva: '➶', plosiny: '⇶', energie: '✦', odval: '⟳', clona: '◍', rusit: '≋', navnada: '◇', oprava: '✚', vyzva: '⚑', odlet: '⇥', nic: '·' }
const KLIC_UCENI = 'wob-bitva-uceni-v1'
const typ = (l: BLod): string => (l.stanice ? t('tb.stanice') : l.trida === 'kolebka' ? t('tb.archa') : t(`hull.${SHIP_CLASSES[l.trida].hullCode}`))
const jm = (l: BLod): string => (l.stanice ? t('tb.stanice') : l.jmeno || shipClassName(SHIP_CLASSES[l.trida]))
const klid = (): boolean => matchMedia('(prefers-reduced-motion: reduce)').matches

export function hrajBitvu(v: VolbyBoje): void { new Boj(v) }

class Boj {
  private s: Bitva
  private el = document.createElement('div')
  private vrstva: HTMLCanvasElement
  private scena: Bojiste3D | null = null
  private zvuk = new ZvukBitvy()
  private p: Platno = { w: 1, h: 1, l: 0, r: 0, t: 0, b: 0 }
  private cil: Pohled
  private ted: Pohled
  private plan: Tahy = {}
  private rucne = new Set<number>()
  private navic: Navic = {}
  /** stav před posledním kolem; jednou za bitvu se k němu jde vrátit */
  private vratka: { s: Bitva; plan: Tahy; navic: Navic } | null = null
  private vraceno = false
  private predpoved: { s: Bitva; u: Udalost[] } = { s: null as unknown as Bitva, u: [] }
  private vyber: number | null = null
  private nad: number | null = null
  private nadPole: Bod | null = null
  private patro = 0
  private miri: Miri | null = null
  private hlaska = ''
  private hra: { p: Prehravka; t: number; hotovo: () => void; zneloKe: number; pred: Pohled; rucne?: boolean } | null = null
  private film: { i: number; t: number } | null = null
  private zaznam: Prehravka[] = []
  private pole: PoleM[] = []
  private sipky: SipkaM[] = []
  private holo: HoloM[] = []
  private kresli = true
  private raf = 0
  private minule = performance.now()
  private zavreno = false
  private uceni = 0
  private senzory = false
  /** loď, kterou plán posílá na smrt: první stisk jen varuje */
  private varovano = false
  private poplach = false
  private rady = [t('tb.uceni1'), t('tb.uceni2'), t('tb.uceni3')]
  private kvalita = new Kvalita(jeTelefon() ? 1 : 0)
  private uklid: (() => void)[] = []

  constructor(private v: VolbyBoje) {
    this.s = v.bitva
    if (v.rady) this.rady = v.rady
    else try { this.uceni = Number(localStorage.getItem(KLIC_UCENI) ?? 0) } catch { /* bez úložiště */ }
    this.cil = this.celek()
    this.ted = { ...this.cil, d: this.cil.d * 2.4, yaw: this.cil.yaw - 1.1, sklon: 0.25 }
    this.el.id = 'boj'
    this.el.innerHTML = '<canvas class="tb-3d" aria-hidden="true"></canvas><canvas class="tb-vrstva"></canvas><i class="tb-pruh"></i><i class="tb-pruh dole"></i>'
      + '<header class="tb-lista"></header><div class="tb-lode"></div><aside class="tb-info"></aside><div class="tb-posadka"></div><div class="tb-rozkazy"></div><div class="tb-provest"></div><div class="tb-uceni"></div><div class="tb-hlas" role="status"></div>'
      + `<button class="tb-zavrit" data-a="film">${t('tb.filmKonec')}</button>`
    document.body.append(this.el)
    this.vrstva = this.el.querySelector('.tb-vrstva')!
    this.ovladani()
    this.velikost()
    this.noveKolo()
    this.raf = requestAnimationFrame(this.krok)
    void this.zapni3D()
  }

  private celek(): Pohled {
    const naVysku = window.innerHeight > window.innerWidth
    return { x: 0, y: 0, z: 6, d: naVysku ? 640 : 455, yaw: -0.32, sklon: naVysku ? 0.86 : 0.62 }
  }
  /** hráč si kameru nastavil sám: dokud nezmáčkne „Celá deska“, nehýbat s ní */
  private vlastniPohled = false
  /** po kole najede na lodě: z dálky je vidět deska, zblízka boj */
  private naLode(): Pohled {
    const b = zive(this.s).map(l => svet(l))
    if (b.length < 2) return this.celek()
    const [x0, x1, z0, z1] = [Math.min(...b.map(p => p[0])), Math.max(...b.map(p => p[0])), Math.min(...b.map(p => p[2])), Math.max(...b.map(p => p[2]))]
    const c = this.celek(), d = Math.min(c.d, Math.max(c.d * 0.56, 150 + Math.max(x1 - x0, (z1 - z0) * 1.25) * 1.25))
    return { ...c, x: (x0 + x1) / 2, z: (z0 + z1) / 2 + 6, d, yaw: this.cil.yaw, sklon: this.cil.sklon }
  }
  /**
   * Kamera při provádění kola: sleduje, co se zrovna děje (let, palba zblízka, dopady, odpaly),
   * nízko a zblízka. Mění se jen po fázích, aby neposkakovala za každou raketou.
   */
  private rezie(p: Prehravka, t: number, pred: Pohled): Pohled {
    const c = p.c, kdo = new Set<number>()
    if (t < c.pohyb[1] - 0.3) for (const e of p.u) { if (e.e === 'pohyb' && e.cesta.length > 1) kdo.add(e.lod) }
    else if (c.energie.length && t < c.energie[c.energie.length - 1].t + 0.5) for (const { e } of c.energie) { if (e.e === 'energie') { kdo.add(e.od); kdo.add(e.cil) } }
    else if (c.salvy.size && t < c.dopady[1] + 0.6) for (const a of c.salvy.values()) kdo.add(a.e.cil)
    else if (t < c.posila) for (const { e } of c.odpaly) if (e.e === 'odpal') kdo.add(e.od)
    const lode = p.s0.lode.concat(p.s1.lode).filter(l => (kdo.size ? kdo.has(l.id) : l.stav === 'boj')).map(l => svet(l))
    if (!lode.length) return pred
    const [x0, x1, z0, z1] = [Math.min(...lode.map(b => b[0])), Math.max(...lode.map(b => b[0])), Math.min(...lode.map(b => b[2])), Math.max(...lode.map(b => b[2]))]
    const naVysku = window.innerHeight > window.innerWidth
    return { x: (x0 + x1) / 2, y: lode.reduce((a, b) => a + b[1], 0) / lode.length, z: (z0 + z1) / 2, d: Math.min(pred.d, (naVysku ? 130 : 84) + Math.hypot(x1 - x0, z1 - z0) * (naVysku ? 1.6 : 0.92 * Math.min(1, Math.max(0.7, 1.7 * window.innerHeight / window.innerWidth)))), yaw: pred.yaw + 0.18 + t * 0.035, sklon: 0.36 }
  }
  /** přijde až s 3D scénou, aby hlavní balík netáhl three.js */
  private filmovyZaber: typeof filmovyZaber | null = null
  private async zapni3D(): Promise<void> {
    if (!maGrafiku()) { this.el.classList.add('plocha'); return }
    try {
      const { Bojiste3D, filmovyZaber } = await import('./scena')
      if (this.zavreno) return
      const sc = new Bojiste3D(this.el.querySelector('.tb-3d')!, this.s, this.v.vzhled, jeTelefon())
      sc.velikost(this.p, this.kvalita.stupen)
      await sc.hotovo
      if (this.zavreno) { sc.zlikviduj(); return }
      this.scena = sc
      this.filmovyZaber = filmovyZaber
      sc.stav(this.s)
      this.el.classList.add('ve3d')
      this.srovnej()
    } catch (e) { console.warn('Bitva: 3D se nepodařilo spustit', e); this.bez3D() }
  }
  private bez3D(): void {
    this.scena?.zlikviduj()
    this.scena = null
    this.el.classList.remove('ve3d')
    this.el.classList.add('plocha')
    this.kresli = true
  }

  // ---------- kolo ----------

  /** další rada přijde na klepnutí, nebo s dalším kolem */
  private dalsiRada(): void {
    this.uceni++
    if (!this.v.rady) try { localStorage.setItem(KLIC_UCENI, String(this.uceni)) } catch { /* bez úložiště */ }
  }
  private noveKolo(): void {
    if (this.uceni < Math.min(this.rady.length, this.s.kolo - 1)) this.dalsiRada()
    this.s.plan = this.s.vysledek ? {} : naplanuj(this.s, 'oni', this.v.styl)
    this.plan = {}
    this.navic = {}
    this.rucne.clear()
    this.miri = null
    this.hlaska = ''
    const moje = zive(this.s, 'my')
    if (!moje.some(l => l.id === this.vyber)) this.vyber = moje.find(l => !l.civil)?.id ?? moje[0]?.id ?? null
    this.patro = this.lod()?.l ?? 0
    if (this.s.kolo > 1 && !this.vlastniPohled && !this.senzory) this.cil = this.naLode()
    this.srovnej()
  }
  private lod(): BLod | undefined { const l = this.vyber === null ? undefined : lodId(this.s, this.vyber); return l?.strana === 'my' && l.stav === 'boj' ? l : undefined }
  private tah(l: BLod): Tah { return this.plan[l.id] ?? { kam: { q: l.q, r: l.r, l: l.l }, smer: l.smer, akce: { a: 'nic' } } }
  private navicPohyb(l: BLod): number { return this.navic.tah?.includes(l.id) ? 2 : 0 }
  /** plán nepřítele, jak ho vidíme: bez lodí mimo dosah senzorů */
  private videne(): Tahy { return Object.fromEntries(Object.entries(this.s.plan).filter(([id]) => { const l = lodId(this.s, Number(id)); return l && vidimeZamer(this.s, l) })) }

  /** po každé změně rozkazu: přepočítat předpověď a překreslit všechno */
  private predtim = AudioManager.rezim
  private srovnej(): void {
    this.varovano = false
    if (!this.s.vysledek) this.podkresli()
    this.predpoved = this.s.vysledek ? { s: this.s, u: [] } : proved(this.s, { ...this.videne(), ...this.plan }, this.navic)
    const ohrozena = this.ohrozene().length > 0
    if (ohrozena && !this.poplach) this.zvuk.poplach()
    this.poplach = ohrozena
    this.el.classList.toggle('poplach', ohrozena)
    this.sestavObraz()
    this.scena?.pole(this.pole)
    this.scena?.sipky(this.sipky)
    this.scena?.hologramy(this.holo)
    this.lista()
    this.seznam()
    this.rozkazy()
    this.info()
    this.posadka()
    this.el.querySelector('.tb-uceni')!.innerHTML = this.uceni < this.rady.length && !this.hra && !this.film && !this.s.vysledek ? `<p>${esc(this.rady[this.uceni])}</p><button data-a="uceni">${t('tb.rozumim')}</button>` : ''
    this.kresli = true
  }

  /** co se má v prostoru rozsvítit; stejná data kreslí 3D i plochá náhrada */
  private sestavObraz(): void {
    const s = this.s, l = this.lod(), pole: PoleM[] = [], sip: SipkaM[] = [], hol: HoloM[] = []
    this.pole = pole; this.sipky = sip; this.holo = hol
    if (s.vysledek) return
    const n = l ? this.navicPohyb(l) : 0, d = l && !l.stanice ? dosah(s, l, n) : null, obs = this.obsazeno(l)
    const P = s.polomer
    for (const v of [-1, 0, 1]) for (let q = -P; q <= P; q++) for (let r = -P; r <= P; r++) {
      const b = { q, r, l: v }
      if (vzdal(b, { q: 0, r: 0 }) > P) continue
      const ter = teren(s, b)
      if (ter === 'planeta') continue
      const lze = d?.has(klic(b)) && !obs.has(klic(b))
      if (v !== this.patro) { if (lze) pole.push({ b, barva: MY, jas: 0.07 }); continue }
      const orb = s.ukol.druh === 'boj' && naOrbite(s, b), ven = !!l && jenZaNepritele(s, l) && naOkraji(s, b) && zaNepritelem(s, b)
      if (ven) { pole.push({ b, barva: ZELENA, jas: 0.6, plne: 0.6 }); continue }
      if (lze) pole.push({ b, barva: ter === 'mlha' ? 0xb48cff : ter ? 0xc08a5a : orb ? ZLATA : MY, jas: 0.55, plne: 0.32 })
      else pole.push({ b, barva: orb ? ZLATA : ter === 'mlha' ? 0x8a6ad0 : SEDA, jas: orb || ter === 'mlha' ? 0.2 : 0.1, plne: orb ? 0.25 : 0 })
    }
    const pred = this.predpoved.s, vid = this.videne()
    for (const a of zive(s)) {
      const moje = a.strana === 'my', plan = moje ? this.plan[a.id] : vid[a.id], barva = moje ? MY : ONI, vyb = a.id === this.vyber || a.id === this.nad
      const kam = plan?.kam ?? a
      pole.push({ b: a, barva, jas: vyb ? 1 : 0.6, plne: vyb ? 0.8 : 0.35 })
      // kolmice k zobrazené hladině: kdo je nahoře a kdo dole
      if (a.l !== this.patro) sip.push({ a, b: { ...a, l: this.patro }, barva, jas: 0.28, oblouk: 0, sire: 0.22 })
      if (!plan) continue
      if (!stejne(kam, a) || plan.smer !== a.smer || plan.akce.a === 'odval') {
        hol.push({ klic: `h${a.id}`, trida: a.trida, stanice: a.stanice, b: kam, smer: plan.smer, barva, jas: vyb ? 1.35 : 0.8, odvalena: plan.akce.a === 'odval' })
        pole.push({ b: kam, barva, jas: vyb ? 0.95 : 0.4, plne: 0.4 })
        if (!stejne(kam, a)) sip.push({ a, b: kam, barva, jas: vyb ? 0.9 : 0.4, oblouk: 0, sire: 0.4, pres: cesta(dosah(s, a, moje ? this.navicPohyb(a) : 0), kam) })
      }
      for (const ak of [plan.akce, ...(this.navic.druha?.[a.id] ? [this.navic.druha[a.id]] : [])]) {
        const c = 'cil' in ak ? lodId(pred, ak.cil) : ak.a === 'rusit' ? lodId(pred, ak.koho) : undefined
        if (!c || (!moje && this.navic.ticho?.includes(a.id))) continue
        const letem = ak.a === 'salva' || ak.a === 'plosiny'
        sip.push({ a: kam, b: c, barva: ak.a === 'rusit' || ak.a === 'vyzva' ? ZELENA : barva, jas: vyb || c.id === this.nad ? 1.2 : 0.5, oblouk: letem ? 0.2 : 0.03, tok: letem, sire: letem ? 0.5 : 0.9 })
      }
    }
    if (this.nadPole && l && d?.has(klic(this.nadPole)) && !obs.has(klic(this.nadPole))) pole.push({ b: this.nadPole, barva: ZELENA, jas: 1, plne: 1 })
  }
  /** pole, na která loď nesmí: tam budou jiní */
  private obsazeno(l?: BLod): Set<number> {
    const o = new Set<number>(), vid = this.videne()
    for (const a of zive(this.s)) if (a.id !== l?.id) o.add(klic((a.strana === 'my' ? this.plan[a.id] : vid[a.id])?.kam ?? a))
    return o
  }

  private nastav(l: BLod, z: Partial<Tah>): void {
    const n = { ...this.tah(l), ...z }
    if (n.akce.a !== 'nic' && lzeAkce(this.s, l, n)) n.akce = { a: 'nic' }
    this.plan[l.id] = n
    this.srovnej()
  }
  private let(l: BLod, b: Bod): boolean {
    const n = this.navicPohyb(l), k = dosah(this.s, l, n).get(klic(b))
    if (!k || l.stanice || this.obsazeno(l).has(klic(b))) return false
    const chce = this.tah(l).smer
    this.zvuk.ui(0)
    this.nastav(l, { kam: k.b, smer: this.rucne.has(l.id) && lzeNatocit(l, k, chce, n) ? chce : k.smer })
    return true
  }
  private otoc(o: number): void {
    const l = this.lod()
    if (!l) return
    const n = this.navicPohyb(l), tah = this.tah(l), k = dosah(this.s, l, n).get(klic(tah.kam))
    const smer = (tah.smer + o + 6) % 6
    if (!k || (!lzeNatocit(l, k, smer, n))) { this.rekni(t('tb.ne.natocit')); return }
    this.rucne.add(l.id)
    this.nastav(l, { smer })
  }
  private vyska(o: number): void {
    const v = Math.max(-1, Math.min(1, this.patro + o)), l = this.lod()
    this.patro = v
    if (!l || !this.let(l, { ...this.tah(l).kam, l: v })) this.srovnej()
  }
  private rekni(x: string): void { this.hlaska = x; this.zvuk.ui(2); this.rozkazy() }

  private akce(a: typeof AKCE[number]): void {
    const l = this.lod()
    if (!l) return
    const druha = this.miri !== null && 'druha' in this.miri && this.miri.druha
    this.hlaska = ''
    if (NA_CIL.has(a)) { this.miri = this.miri && this.miri.co === a ? null : { co: a as 'salva', druha }; this.srovnej(); return }
    this.zadej(l, { a } as Akce, druha)
  }
  private zadej(l: BLod, a: Akce, druha: boolean): void {
    const tah = this.tah(l), ne = lzeAkce(this.s, l, { ...tah, akce: a })
    if (ne) { this.rekni(t(`tb.ne.${ne}`)); return }
    this.miri = null
    this.zvuk.ui(1)
    if (druha) { this.navic.druha = { [l.id]: a }; this.srovnej(); return }
    const stejna = JSON.stringify(tah.akce) === JSON.stringify(a)
    this.nastav(l, { akce: stejna ? { a: 'nic' } : a })
  }

  private klikLod(c: BLod): void {
    const l = this.lod(), m = this.miri
    this.hlaska = ''
    if (m?.co === 'ticho') {
      if (c.strana !== 'oni') return
      this.navic.ticho = [c.id]; this.miri = null; this.zvuk.ui(1); this.srovnej(); return
    }
    if (m?.co === 'presmeruj') {
      if (m.salva === null) return
      const ne = presmeruj(this.s, m.salva, c.id)
      if (ne) { this.rekni(t(`tb.ne.${ne}`)); return }
      this.miri = null; this.zvuk.ui(1); this.srovnej(); return
    }
    if (m && l) {
      if ((m.co === 'rusit') !== (c.strana === 'my')) { this.rekni(t('tb.ne.cil')); return }
      this.zadej(l, m.co === 'rusit' ? { a: 'rusit', koho: c.id } : { a: m.co, cil: c.id }, m.druha)
      return
    }
    if (c.strana === 'my') {
      // druhé klepnutí na vybranou loď její rozkaz zahodí
      if (c.id === this.vyber && this.plan[c.id]) { delete this.plan[c.id]; this.rucne.delete(c.id) }
      this.vyber = c.id; this.patro = this.tah(c).kam.l; this.zvuk.ui(0); this.srovnej(); return
    }
    this.nad = c.id
    if (!l || l.civil) { this.srovnej(); return }
    // klepnutí na nepřítele: zblízka energie, jinak rakety
    const pc = lodId(this.predpoved.s, c.id) ?? c, tam = { ...l, ...this.tah(l).kam, smer: this.tah(l).smer }
    const blizko = ranaEnergie(this.s, tam, pc).n > 0
    this.zadej(l, { a: blizko ? 'energie' : 'salva', cil: c.id }, false)
  }

  /** naše lodě, které podle předpovědi tohle kolo nepřežijí */
  private ohrozene(): BLod[] { return this.s.vysledek ? [] : zive(this.s, 'my').filter(l => lodId(this.predpoved.s, l.id)?.stav === 'znicena') }
  private proved(): void {
    if (this.hra || this.film || this.s.vysledek) return
    const o = this.ohrozene()
    if (o.length && !this.varovano) { this.varovano = true; this.hlaska = tf('tb.varovani', { l: o.map(jm).join(', ') }); this.zvuk.ui(2); this.rozkazy(); return }
    const s0 = this.s
    if (!this.vraceno && this.v.styl !== STYL.tvrdy) this.vratka = { s: structuredClone(s0), plan: { ...this.plan }, navic: structuredClone(this.navic) }
    s0.velitele.xo -= this.navic.druha ? 1 : 0
    s0.velitele.engineer -= this.navic.tah?.length ?? 0
    s0.velitele.comms -= this.navic.ticho?.length ? 1 : 0
    const { s, u } = proved(s0, { ...s0.plan, ...this.plan }, this.navic), p: Prehravka = { s0, s1: s, u, c: casovani(u, s0.ukol.druh === 'prulom' ? s0.ukol.lod : undefined) }
    this.zaznam.push(p)
    this.miri = null
    this.el.classList.add('bezi')
    const pred = this.cil
    this.hra = {
      p, t: 0, zneloKe: -1, pred, hotovo: () => {
        if (!this.hra?.rucne) this.cil = pred
        this.hra = null
        this.el.classList.remove('bezi')
        this.s = s
        this.scena?.stav(s)
        this.promluv(s0, s)
        this.noveKolo()
        if (s.vysledek) this.konec()
      },
    }
    this.pole = []; this.sipky = []; this.holo = []
    this.provest()
    if (!this.scena) this.hra.t = Math.max(0, p.c.delka - 1.4)
  }

  /** poslední kolo byl jen výpočet: zpátky před něj, i s rozkazy, které v něm platily */
  private vrat(): void {
    const z = this.vratka
    if (!z || this.hra || this.film || this.s.vysledek) return
    this.vratka = null
    this.vraceno = true
    this.zaznam.pop()
    this.s = z.s
    this.scena?.stav(z.s)
    const plan = z.s.plan
    this.noveKolo()
    this.s.plan = plan
    this.plan = z.plan
    this.navic = z.navic
    this.hlaska = t('tb.vraceno')
    this.zvuk.ui(1)
    this.srovnej()
  }

  // ---------- smyčka ----------

  private krok = (ted: number): void => {
    if (this.zavreno) return
    this.raf = requestAnimationFrame(this.krok)
    const ms = ted - this.minule
    if (document.hidden || ms < 13) return
    this.minule = ted
    // softwarové vykreslování v testech smí skákat po delších krocích
    const dt = Math.min(maGrafiku.vynutit() ? 0.4 : 0.1, ms / 1000), j = dojed(this.ted, this.cil, dt)
    this.ted = j.v
    const h = this.hra
    let zaber: { oko: import('three').Vector3; cil: import('three').Vector3; zpomal: number } | null = null
    if (this.film && this.filmovyZaber) {
      const p = this.zaznam[this.film.i]
      zaber = this.filmovyZaber(p, this.film.t, this.s.seed)
      const od = this.film.t
      this.film.t += dt * zaber.zpomal
      this.zvuk.useku(p.c, od, this.film.t)
      this.scena?.snimek(zaber, dt * zaber.zpomal, p, this.film.t)
      if (this.film.t >= p.c.delka) { this.film = this.film.i + 1 < this.zaznam.length ? { i: this.film.i + 1, t: 0 } : { i: 0, t: 0 } }
    } else if (h) {
      const v = h.p.c.vrchol
      if (this.scena && !h.rucne && !this.senzory && !klid()) this.cil = this.rezie(h.p, h.t, h.pred)
      // střih na rozhodující zásah; při klidném kole kamera zůstává nad deskou
      if (this.scena && this.filmovyZaber && v && v.vaha >= 5 && !klid() && h.t > v.t - 0.8 && h.t < v.t + (v.brana ? 9 : 1.6)) zaber = this.filmovyZaber(h.p, h.t, this.s.seed)
      const od = h.t
      h.t += dt * (zaber?.zpomal ?? 1)
      this.zvuk.useku(h.p.c, od, h.t)
      this.scena?.snimek(zaber ?? this.ted, dt * (zaber?.zpomal ?? 1), h.p, h.t)
      this.el.classList.toggle('strih', !!zaber)
      this.vrstvaHry(h.p, h.t, !!zaber)
      if (h.t >= h.p.c.delka) { this.el.classList.remove('strih'); h.hotovo() }
      return
    } else this.scena?.snimek(this.ted, dt)
    if (this.scena) {
      const q = maGrafiku.vynutit() ? 'stejne' : this.kvalita.zmer(ms)
      if (q === 'zmena') this.scena.velikost(this.p, this.kvalita.stupen)
      else if (q === 'vzdat') this.bez3D()
    }
    if (this.film) { const g = this.vrstva.getContext('2d')!; g.clearRect(0, 0, this.vrstva.width, this.vrstva.height); return }
    // blikající předpověď potřebuje překreslovat pořád, ale stačí 20× za vteřinu
    if (j.jede || this.kresli || Math.floor(ted / 50) !== Math.floor((ted - ms) / 50)) { this.kresli = false; this.popisky(ted / 1000) }
  }

  private velikost = (): void => {
    const w = window.innerWidth, h = window.innerHeight, tel = document.body.classList.contains('phone'), k = Math.min(2, devicePixelRatio || 1)
    this.p = tel ? h > w ? { w, h, l: 0, r: 0, t: 96, b: 250 } : { w, h, l: 60, r: 170, t: 40, b: 70 } : { w, h, l: 190, r: 290, t: 50, b: 120 }
    this.vrstva.width = w * k
    this.vrstva.height = h * k
    this.scena?.velikost(this.p, this.kvalita.stupen)
    this.kresli = true
  }

  // ---------- 2D vrstva: popisky, čísla a plochá náhrada ----------

  private kontext(): CanvasRenderingContext2D {
    const g = this.vrstva.getContext('2d')!, k = this.vrstva.width / this.p.w
    g.setTransform(k, 0, 0, k, 0, 0)
    g.clearRect(0, 0, this.p.w, this.p.h)
    g.textAlign = 'center'
    g.textBaseline = 'middle'
    return g
  }
  /** kde na obrazovce visí letící salva */
  private kdeSalva(v: Bitva['salvy'][number]): { x: number; y: number; m: number } {
    const c = lodId(this.s, v.cil), a = svet(v.od), b = c ? svet(c) : a, u = v.zbyva > 1 ? 0.3 : 0.58
    return promitni(this.ted, this.p, [a[0] + (b[0] - a[0]) * u, a[1] + (b[1] - a[1]) * u + 7, a[2] + (b[2] - a[2]) * u])
  }
  private xy(b: Bod): { x: number; y: number; m: number } { return promitni(this.ted, this.p, svet(b)) }
  private pismo(g: CanvasRenderingContext2D, px: number, tuc = false): void { g.font = `${tuc ? 700 : 500} ${px}px "Segoe UI", system-ui, sans-serif` }
  private napis(g: CanvasRenderingContext2D, x: string, a: number, b: number, c: string): void {
    g.strokeStyle = '#02060acc'; g.lineWidth = 3.5; g.lineJoin = 'round'
    g.strokeText(x, a, b); g.fillStyle = c; g.fillText(x, a, b)
  }
  /** trup po dílcích; co v tomhle kole ubude, bliká */
  private dilky(g: CanvasRenderingContext2D, l: BLod, po: number, x: number, y: number, cas: number): void {
    const n = l.trupMax, w = Math.min(5, Math.max(2.4, 78 / n)), sir = n * (w + 1) - 1
    for (let i = 0; i < n; i++) {
      const je = i < l.trup, bude = i < po
      g.fillStyle = !je ? '#24323a' : bude ? (l.trup / n > 0.5 ? '#79e08a' : l.trup / n > 0.25 ? '#e6c262' : '#ff8a6a') : Math.sin(cas * 9) > -0.2 ? '#ff3b2a' : '#5a1a14'
      g.fillRect(x - sir / 2 + i * (w + 1), y, w, 5)
    }
  }
  private popisky(cas: number): void {
    const g = this.kontext(), s = this.s, pred = this.predpoved.s, tel = document.body.classList.contains('phone')
    if (!this.scena) this.plocha(g)
    if (s.vysledek) return
    if (this.senzory) this.dostrely(g)
    // štítky letících salv; ty, co by se překryly, se rozestoupí
    const stitky = s.salvy.map(v => ({ v, q: this.kdeSalva(v) })).filter(a => a.q.m > 0).sort((a, b) => a.q.y - b.q.y)
    const hotove: { x: number; y: number }[] = []
    for (const { v, q } of stitky) {
      let y = q.y - 14
      while (hotove.some(h => Math.abs(h.x - q.x) < 46 && Math.abs(h.y - y) < 18)) y -= 18
      hotove.push({ x: q.x, y })
      const barva = v.strana === 'my' ? '#a9dcff' : '#ffb59c', x = `➶${v.n}`
      this.pismo(g, 12, true)
      const w = g.measureText(x).width + 12 + v.zbyva * 6
      if (y < q.y - 20) { g.strokeStyle = `${barva}66`; g.lineWidth = 1; g.beginPath(); g.moveTo(q.x, y + 8); g.lineTo(q.x, q.y); g.stroke() }
      g.fillStyle = v.strana === 'my' ? '#06202fe6' : '#2c0f08e6'
      g.strokeStyle = this.miri?.co === 'presmeruj' && v.strana === 'my' ? '#7dffb0' : barva
      g.lineWidth = v.zbyva === 1 ? 1.6 : 0.8
      g.beginPath(); g.roundRect(q.x - w / 2, y - 8, w, 16, 8); g.fill(); g.stroke()
      g.fillStyle = barva; g.textAlign = 'left'; g.fillText(x, q.x - w / 2 + 5, y + 0.5); g.textAlign = 'center'
      for (let i = 0; i < v.zbyva; i++) { g.beginPath(); g.arc(q.x + w / 2 - 6 - i * 6, y, 1.9, 0, 7); g.fill() }
    }
    for (const b of s.bedny) { const q = this.xy(b); if (q.m > 0) { this.pismo(g, 11, true); this.napis(g, `+${b.n}`, q.x, q.y - 12, '#ffd98a') } }
    const lode = zive(s).map(l => ({ l, q: this.xy(l) })).filter(a => a.q.m > 0).sort((a, b) => a.q.m - b.q.m)
    // jména a trupy pod sebou, když jsou lodě na jednom místě
    const mista = new Map<number, number>(), dane: { x: number; y: number }[] = []
    for (const { l, q } of [...lode].sort((a, b) => a.q.y - b.q.y || a.l.id - b.l.id)) {
      let y = q.y + 10 + 6 * q.m
      for (let i = 0; i < 6 && dane.some(d => Math.abs(d.x - q.x) < 74 && Math.abs(d.y - y) < 27); i++) y += 9
      dane.push({ x: q.x, y })
      mista.set(l.id, y)
    }
    const m = this.miri, moje = this.lod()
    for (const { l, q } of lode) {
      const y = mista.get(l.id)!, vyb = l.id === this.vyber, na = l.id === this.nad, po = lodId(pred, l.id) ?? l, barva = l.strana === 'my' ? '#a9dcff' : this.v.barvaOni
      if (y > q.y + 30 + 6 * q.m) { g.strokeStyle = `${barva}55`; g.lineWidth = 1; g.beginPath(); g.moveTo(q.x, q.y + 4); g.lineTo(q.x, y - 8); g.stroke() }
      if (vyb || na || !tel) { this.pismo(g, 12, vyb); this.napis(g, jm(l), q.x, y, vyb ? '#ffffff' : barva) }
      this.dilky(g, l, po.stav === 'znicena' ? 0 : po.trup, q.x, y + 9, cas)
      const ub = l.trup - (po.stav === 'znicena' ? 0 : po.trup)
      this.pismo(g, 15, true)
      if (po.stav === 'znicena') this.napis(g, '✖', q.x, y + 24, '#ff5a45')
      else if (po.stav === 'zajata') this.napis(g, '⚑', q.x, y + 24, '#ffd98a')
      else if (ub > 0) this.napis(g, `−${ub}`, q.x, y + 24, '#ff7a63')
      if (l.poruchy.length) { this.pismo(g, 11, true); this.napis(g, '⚠'.repeat(l.poruchy.length), q.x, y - 13, '#e6c262') }
      if (l.strana === 'oni' && !vidimeZamer(s, l)) { this.pismo(g, 17, true); this.napis(g, '?', q.x + 24, q.y - 14, '#c9b8ff') }
      if (l.strana === 'my' && !l.civil && !this.plan[l.id]) { this.pismo(g, 13, true); this.napis(g, '…', q.x + 24, q.y - 14, '#e6c262') }
      // při míření ukázat odhad u každého cíle naráz, ne až po klepnutí
      if (m && moje && l.strana === 'oni' && ['salva', 'plosiny', 'energie'].includes(m.co)) {
        const o = this.odhad(moje, l, m.co as 'salva')
        this.pismo(g, 13, true)
        this.napis(g, o.kratky, q.x, q.y - 22, o.lze ? '#7dffb0' : '#8ba0ab')
        if (o.lze) { g.strokeStyle = '#7dffb0'; g.lineWidth = 1.5; g.setLineDash([5, 4]); g.beginPath(); g.arc(q.x, q.y, 11 + 9 * q.m, cas, cas + 6.3); g.stroke(); g.setLineDash([]) }
      }
    }
  }

  /** kruhy dostřelu kolem místa, kam vybraná loď letí: energie, jedno kolo, dolet */
  private dostrely(g: CanvasRenderingContext2D): void {
    const l = this.nad !== null ? lodId(this.s, this.nad) : this.lod()
    if (!l || l.stav !== 'boj') return
    const kam = l.strana === 'my' ? this.tah(l).kam : this.videne()[l.id]?.kam ?? l, [x, y, z] = svet(kam)
    for (const [d, barva, popis] of [[2.5, '#ff8d78', t('tb.a.energie')], [4.5, '#ffd98a', t('tb.jednoKolo')], [9.5, '#8fd2ff', t('tb.dolet')]] as const) {
      g.strokeStyle = barva; g.globalAlpha = 0.75; g.lineWidth = 1.3; g.setLineDash([6, 6]); g.beginPath()
      for (let i = 0; i <= 72; i++) { const a = i / 72 * 6.2832, q = promitni(this.ted, this.p, [x + Math.cos(a) * d * ROZTEC, y, z + Math.sin(a) * d * ROZTEC]); if (i) g.lineTo(q.x, q.y); else g.moveTo(q.x, q.y) }
      g.stroke(); g.setLineDash([])
      const q = promitni(this.ted, this.p, [x + Math.cos(-1.1) * d * ROZTEC, y, z + Math.sin(-1.1) * d * ROZTEC])
      g.globalAlpha = 1; this.pismo(g, 11); this.napis(g, popis, q.x, q.y - 8, barva)
    }
  }

  /** co akce udělá z místa, kam loď letí; počítá i salvy, které dopadnou s ní */
  private odhad(l: BLod, c: BLod, co: 'salva' | 'plosiny' | 'energie'): { lze: boolean; kratky: string; text: string } {
    const tah = this.tah(l), tam: BLod = { ...l, ...tah.kam, smer: tah.smer }, w = this.predpoved.s, pc = lodId(w, c.id) ?? c
    if (co === 'energie') {
      const r = ranaEnergie(w, tam, pc)
      return r.proc ? { lze: false, kratky: t(r.proc === 'klin' ? 'tb.odhadKlin' : r.proc === 'asteroidy' ? 'tb.odhadPlaneta' : 'tb.ne.daleko'), text: '' } : { lze: true, kratky: tf('tb.odhadE', { n: r.n }), text: '' }
    }
    const ne = lzeAkce(this.s, l, { ...tah, akce: { a: co, cil: c.id } })
    if (ne) return { lze: false, kratky: t(`tb.ne.${ne}`), text: '' }
    const n = raketNa(tam, pc) + (co === 'plosiny' ? l.salva : 0), k = letKol(tam, pc), cil = { ...pc, odvalena: false }
    if (prekazkaRaket(w, tam, cil) === 'planeta') return { lze: false, kratky: t('tb.odhadPlaneta'), text: '' }
    if (klin(cil, tam) === 'kryje') return { lze: false, kratky: t('tb.odhadKlin'), text: '' }
    const o = new Obrana({ ...w, lode: w.lode.map(a => ({ ...a, clona: false })) }), od = { ...tah.kam }
    const vlna = [...w.salvy.filter(v => v.cil === c.id && v.strana === 'my' && v.zbyva === k && v.strelec !== l.id), { id: -1, strana: 'my' as Str, strelec: l.id, cil: c.id, od, n, zbyva: k }].sort((a, b) => b.n - a.n)
    const zasah = vlna.reduce((a, v) => a + dopad(w, v, cil, o).poskozeni, 0)
    return { lze: true, kratky: `${n}➶${k} → −${zasah}`, text: `${tf(k === 1 ? 'tb.odhad' : 'tb.odhad2', { n, k })}, ${tf('tb.odhadZasah', { n: zasah })}` }
  }

  /** náhrada bez WebGL: tatáž data nakreslená na plochu */
  private plocha(g: CanvasRenderingContext2D): void {
    const c = (x: number): string => `#${x.toString(16).padStart(6, '0')}`
    for (const a of this.pole) {
      const r = rohy(a.b).map(b => promitni(this.ted, this.p, b))
      if (r.some(b => b.m <= 0)) continue
      g.beginPath(); r.forEach((b, i) => (i ? g.lineTo(b.x, b.y) : g.moveTo(b.x, b.y))); g.closePath()
      g.globalAlpha = Math.min(1, a.jas); g.strokeStyle = c(a.barva); g.lineWidth = 1; g.stroke()
      if (a.plne) { g.globalAlpha = a.plne * 0.22; g.fillStyle = c(a.barva); g.fill() }
    }
    g.globalAlpha = 1
    for (const a of this.s.teren) { const q = this.xy({ ...a, l: 0 }); g.fillStyle = a.t === 'planeta' ? '#8d8a84' : a.t === 'mlha' ? '#6a4fc066' : '#6e6250'; g.beginPath(); g.arc(q.x, q.y, (a.t === 'planeta' ? 13 : a.t === 'mlha' ? 14 : 7) * q.m, 0, 7); g.fill() }
    for (const a of this.sipky) { const m = this.xy(a.a), n = this.xy(a.b); g.globalAlpha = Math.min(1, a.jas); g.strokeStyle = c(a.barva); g.lineWidth = 1.6; if (a.tok) g.setLineDash([7, 5]); g.beginPath(); g.moveTo(m.x, m.y); g.lineTo(n.x, n.y); g.stroke(); g.setLineDash([]) }
    const sip = (b: Bod, smer: number, barva: string, a: number, plna: boolean): void => {
      const [x, y, z] = svet(b), u = SMER_Y(smer), bod = (d: number, s: number): { x: number; y: number } => promitni(this.ted, this.p, [x + Math.cos(u) * d + Math.sin(u) * s, y, z - Math.sin(u) * d + Math.cos(u) * s])
      const [m, n, o] = [bod(11, 0), bod(-8, 5), bod(-8, -5)]
      g.globalAlpha = a; g.beginPath(); g.moveTo(m.x, m.y); g.lineTo(n.x, n.y); g.lineTo(o.x, o.y); g.closePath()
      if (plna) { g.fillStyle = barva; g.fill() } else { g.strokeStyle = barva; g.lineWidth = 1.5; g.stroke() }
    }
    for (const h of this.holo) sip(h.b, h.smer, c(h.barva), 0.8, false)
    for (const l of zive(this.s)) sip(l, l.smer, l.strana === 'my' ? c(MY) : c(ONI), 1, true)
    g.globalAlpha = 1
  }

  /** při přehrávání: letící čísla poškození nad loděmi */
  private vrstvaHry(p: Prehravka, cas: number, strih: boolean): void {
    const g = this.kontext()
    if (!this.scena) this.plocha(g)
    if (strih) return
    const cislo = (id: number, x: string, c: string, od: number, k: number): void => {
      const a = cas - od, l = lodId(p.s1, id)
      if (!l || a < 0 || a > 1.5) return
      const q = this.xy(l)
      if (q.m <= 0) return
      g.globalAlpha = Math.min(1, (1.5 - a) * 2)
      this.pismo(g, 19, true)
      this.napis(g, x, q.x + (k % 3 - 1) * 26, q.y - 18 - a * 22, c)
      g.globalAlpha = 1
    }
    let k = 0
    for (const { e, t1 } of p.c.salvy.values()) cislo(e.cil, e.poskozeni ? `−${e.poskozeni}` : e.proc === 'klin' ? '⟋⟋' : e.proc === 'navnada' ? '◇' : '0', e.poskozeni ? '#ff7a63' : '#9ccfff', t1, k++)
    for (const { e, t: t0 } of p.c.energie) if (e.e === 'energie') cislo(e.cil, `−${e.n}`, e.n ? '#ff7a63' : '#9ccfff', t0 + 0.3, k++)
  }

  // ---------- panely ----------

  private lista(): void {
    const s = this.s, tecky = (k: Str): string => `<i class="${k}">${'●'.repeat(s.orbita[k])}${'○'.repeat(Math.max(0, ORBITA_VYHRA - s.orbita[k]))}</i>`
    const zal = (k: Str): number => s.zaloha.filter(l => l.strana === k).length
    this.el.querySelector('.tb-lista')!.innerHTML = `<b class="tb-kolo">${tf('tb.kolo', { n: Math.min(s.kolo, s.kol ?? KOL), c: s.kol })}</b><span class="tb-tit">${esc(this.v.titul)}</span>${this.v.ukol ? `<span class="tb-ukol">${esc(this.v.ukol)}</span>` : ''}`
      + (s.ukol.druh === 'boj' ? `<span title="${esc(t('tb.orbitaTip'))}"><small>${t('tb.orbita')}</small>${tecky('my')} ${tecky('oni')}</span>` : '')
      + `<span title="${esc(t('tb.ztratyTip'))}"><small>${t('tb.ztraty')}</small><i class="my">${t('tb.my')} ${ztrata(s, 'my')}</i> <i class="oni">${t('tb.oni')} ${ztrata(s, 'oni')}</i></span>`
      + (zal('my') + zal('oni') ? `<span><small>${tf('tb.zaloha', { n: '' }).trim()}</small><i class="my">${zal('my')}</i> <i class="oni">${zal('oni')}</i></span>` : '')
      + (s.boure ?? []).filter(k => k >= s.kolo).slice(0, 1).map(k => `<span class="tb-erupce${k === s.kolo ? ' ted' : ''}" title="${esc(t('tb.erupceTip'))}">${k === s.kolo ? t('tb.erupceTed') : tf('tb.erupce', { n: k })}</span>`).join('')
      + s.posily.map(a => `<span class="${a.lode[0]?.strana ?? 'my'}">${tf('tb.posily', { n: a.kolo })}</span>`).join('')
      + `<button data-a="senzory" class="${this.senzory ? 'active' : ''}" title="${esc(t('tb.senzoryTip'))}">${t('tb.senzory')}</button><button data-a="pohled">${t('tb.pohled')}</button><button data-a="nechat">${t('tb.nechat')}</button>`
  }
  private popisAkce(a: Akce): string {
    const c = 'cil' in a ? lodId(this.s, a.cil) : a.a === 'rusit' ? lodId(this.s, a.koho) : undefined
    return a.a === 'nic' ? t('tb.a.nic') : `${IKONA[a.a]} ${t(`tb.a.${a.a}`)}${c ? ` → ${esc(jm(c))}` : ''}`
  }
  private seznam(): void {
    const pred = this.predpoved.s
    this.el.querySelector('.tb-lode')!.innerHTML = zive(this.s, 'my').map((l, i) => {
      const po = lodId(pred, l.id) ?? l, z = po.stav === 'znicena' ? 0 : po.trup, pl = this.plan[l.id]
      return `<button class="tb-lod${l.id === this.vyber ? ' active' : ''}" data-lod="${l.id}" aria-pressed="${l.id === this.vyber}">${l.stanice ? '<img src="img/pomezi/karta-pevnost.jpg" alt="">' : l.trida === 'kolebka' ? '<img src="img/vyprava/kolebka.jpg" alt="">' : `<img src="img/${SHIP_IMAGES[l.trida]}.png" alt="">`}`
        + `<span><b>${esc(jm(l))}</b><small>${typ(l)} · ${i + 1}</small><small class="${pl && pl.akce.a !== 'nic' ? 'my' : 'zl'}">${this.popisAkce(pl?.akce ?? { a: 'nic' })}</small></span>`
        + `<u><s style="width:${100 * l.trup / l.trupMax}%"></s><s class="po" style="width:${100 * z / l.trupMax}%"></s></u></button>`
    }).join('')
  }
  private rozkazy(): void {
    const l = this.lod(), el = this.el.querySelector('.tb-rozkazy')!, m = this.miri
    this.provest()
    if (!l || this.s.vysledek) { el.innerHTML = ''; return }
    const tah = this.tah(l), druha = this.navic.druha?.[l.id], miriDruha = m !== null && 'druha' in m && m.druha
    const pocet: Record<string, number> = { salva: l.munice, plosiny: l.plosiny, navnada: l.navnady, oprava: l.opravy, odval: l.odvaly }
    const rada = m === null ? (this.hlaska || l.stanice || this.s.kolo > 2 ? '' : t('tb.vyberPole')) : m.co === 'rusit' ? t('tb.vyberSvou') : m.co === 'presmeruj' && m.salva === null ? t('tb.vyberSalvu') : miriDruha && m.co === 'salva' ? tf('tb.druha', { l: jm(l) }) : t('tb.vyberCil')
    el.innerHTML = `<p>${this.hlaska ? `<em>${esc(this.hlaska)}</em>` : esc(rada)}${m ? ` <button data-a="zrusit">${t('tb.zrusit')}</button>` : ''}</p>`
      + `<div class="tb-smer"><button data-a="vlevo" title="${esc(t('tb.vlevo'))} (Q)" aria-label="${esc(t('tb.vlevo'))}">↺</button><button data-a="vpravo" title="${esc(t('tb.vpravo'))} (E)" aria-label="${esc(t('tb.vpravo'))}">↻</button>`
      + `<button data-a="nahoru" title="${esc(t('tb.nahoru'))} (R)" aria-label="${esc(t('tb.nahoru'))}" ${this.patro > 0 ? 'disabled' : ''}>▲</button><button data-a="dolu" title="${esc(t('tb.dolu'))} (F)" aria-label="${esc(t('tb.dolu'))}" ${this.patro < 0 ? 'disabled' : ''}>▼</button><small>${tf('tb.vyska', { n: this.patro > 0 ? '+1' : this.patro < 0 ? '−1' : '0' })}</small></div>`
      + `<div class="tb-akce">${AKCE.filter(a => (!this.v.skryj?.includes(a) || tah.akce.a === a) && (!l.civil || a === 'odlet') && !(l.stanice && (a === 'odval' || a === 'odlet'))).map(a => {
        const ne = NA_CIL.has(a) ? (a in pocet && !pocet[a] ? a === 'salva' ? 'munice' : a : null) : lzeAkce(this.s, l, { ...tah, akce: { a } as Akce })
        const on = tah.akce.a === a || druha?.a === a || (m && m.co === a)
        return `<button data-akce="${a}" class="${on ? 'active' : ''}${this.v.nove?.includes(a) ? ' nove' : ''}" ${ne ? 'disabled' : ''} title="${esc(ne ? t(`tb.ne.${ne}`) : tf(`tb.p.${a}`, { n: pocet[a] ?? '' }))}"><i>${IKONA[a]}</i>${t(`tb.a.${a}`)}${a in pocet ? `<small>${pocet[a]}</small>` : ''}</button>`
      }).join('')}</div>`
  }
  private provest(): void {
    const bezi = !!this.hra
    this.el.querySelector('.tb-provest')!.innerHTML = this.s.vysledek ? '' : bezi ? `<button data-a="preskoc">${t('tb.rychlost')}</button>`
      : `<button data-a="navrh" title="${esc(t('tb.navrhTip'))}">${t('tb.navrh')}</button>${this.vratka ? `<button data-a="vrat" title="${esc(t('tb.vratTip'))}">${t('tb.vrat')}</button>` : ''}<button class="tb-go${this.varovano ? ' pozor' : ''}" data-a="proved">${t(this.varovano ? 'tb.presto' : 'tb.provest')}</button>`
  }

  /** co na loď v tomhle kole čeká, slovy a čísly */
  private radky(l: BLod): string[] {
    const o: string[] = [], pred = this.predpoved
    for (const e of pred.u) {
      if (e.e === 'dopad' && e.cil === l.id) {
        const n = this.s.salvy.find(v => v.id === e.salva)?.n ?? 0
        if (e.proc && ['klin', 'planeta', 'navnada', 'daleko', 'mlha', 'erupce'].includes(e.proc)) o.push(`<li class="ok">${tf(`tb.v.${e.proc}`, { n })}</li>`)
        else o.push(`<li class="${e.poskozeni ? 'zl' : 'ok'}">${tf('tb.v.dopad', { n, b: t(`tb.bok.${e.bok}`), s: e.sestreleno, t: e.stit, z: e.zasahy, p: e.poskozeni })}</li>`)
      }
      if (e.e === 'energie' && e.cil === l.id) {
        const a = lodId(this.s, e.od)!
        o.push(e.proc ? `<li class="ok">${tf('tb.v.energieNe', { l: esc(jm(a)) })}</li>` : `<li class="zl">${tf('tb.v.energie', { l: esc(jm(a)), b: '', p: e.n }).replace('  ', ' ')}</li>`)
      }
    }
    const po = lodId(pred.s, l.id)
    if (po?.stav === 'znicena') o.push(`<li class="zl"><b>${t('tb.v.znicena')}</b></li>`)
    if (!o.length) o.push(`<li class="ok">${t('tb.klid')}</li>`)
    const pak = pred.s.salvy.filter(v => v.cil === l.id && v.zbyva === 1).reduce((n, v) => n + v.n, 0)
    if (pak && po?.stav === 'boj') o.push(`<li>${tf('tb.v.letiPak', { n: pak })}</li>`)
    return o
  }
  private info(): void {
    const el = this.el.querySelector('.tb-info')!, l = lodId(this.s, this.nad ?? this.vyber ?? -1)
    if (!l || l.stav !== 'boj' || this.s.vysledek) { el.innerHTML = ''; return }
    const oni = l.strana === 'oni', vid = !oni || vidimeZamer(this.s, l), pl = oni ? this.s.plan[l.id] : null
    const zamer = !oni ? '' : `<h5>${t('tb.zamer')}</h5><p>${!vid ? t('tb.zamerNe') : this.navic.ticho?.includes(l.id) ? t('tb.umlcena') : `${t(pl && !stejne(pl.kam, l) ? 'tb.zamerLeti' : 'tb.zamerStoji')}, ${this.popisAkce(pl?.akce ?? { a: 'nic' })}`}</p>`
    const moje = this.lod(), od = oni && moje && !moje.civil && this.miri && ['salva', 'plosiny', 'energie'].includes(this.miri.co) ? this.odhad(moje, l, this.miri.co as 'salva') : null
    el.innerHTML = `<h4 class="${l.strana}">${esc(jm(l))} <small>${typ(l)}</small></h4><p>${tf('tb.trup', { n: l.trup, c: l.trupMax })}</p><p class="dim">${tf('tb.hodnoty', { s: l.salva, p: l.po, t: l.stit, e: l.energie, m: l.stanice ? 0 : l.pohyb })}</p>`
      + (l.perky ?? []).map(a => `<p title="${esc(t(`tb.perkCo.${a}`))}">★ ${t(`tb.perk.${a}`)} <small>${t(`tb.perkCo.${a}`)}</small></p>`).join('')
      + l.poruchy.map(a => `<p class="zl">⚠ ${t(`tb.porucha.${a}`)}</p>`).join('') + zamer
      + (od?.text ? `<p class="ok">${od.text}</p>` : '') + `<h5>${t('tb.co')}</h5><ul>${this.radky(l).join('')}</ul>`
  }
  private posadka(): void {
    const s = this.s, zb: Record<Velitel, number> = { ...s.velitele }
    zb.xo -= this.navic.druha ? 1 : 0; zb.engineer -= this.navic.tah?.length ?? 0; zb.comms -= this.navic.ticho?.length ? 1 : 0
    const l = this.lod(), na: Record<Velitel, boolean> = { xo: !!this.navic.druha, tactical: this.miri?.co === 'presmeruj', engineer: !!l && !!this.navic.tah?.includes(l.id), comms: !!this.navic.ticho?.length || this.miri?.co === 'ticho' }
    const lze: Record<Velitel, boolean> = { xo: zb.xo > 0 && !!l && !l.civil, tactical: zb.tactical > 0 && s.salvy.some(v => v.strana === 'my'), engineer: zb.engineer > 0 && !!l && !l.stanice, comms: zb.comms > 0 }
    this.el.querySelector('.tb-posadka')!.innerHTML = s.vysledek ? '' : (['xo', 'tactical', 'engineer', 'comms'] as const).filter(k => !this.v.skryj?.includes(k)).map(k =>
      `<button data-vel="${k}" class="${na[k] ? 'active' : ''}${this.v.nove?.includes(k) ? ' nove' : ''}" ${lze[k] || na[k] ? '' : 'disabled'} title="${esc(t(`tb.velP.${k}`))}">${avatarHtml(k)}<span><b>${t(`tb.vel.${k}`)}</b><small>${t(`tb.velP.${k}`)}</small></span><i>${'●'.repeat(Math.max(0, zb[k]))}</i></button>`).join('')
  }
  private velitel(k: Velitel): void {
    const l = this.lod()
    this.hlaska = ''
    if (k === 'xo') { if (this.navic.druha) delete this.navic.druha; else if (l) this.miri = { co: 'salva', druha: true } }
    else if (k === 'tactical') this.miri = this.miri?.co === 'presmeruj' ? null : { co: 'presmeruj', salva: null }
    else if (k === 'comms') { if (this.navic.ticho) delete this.navic.ticho; else this.miri = this.miri?.co === 'ticho' ? null : { co: 'ticho' } }
    else if (l) {
      const je = this.navic.tah?.includes(l.id)
      this.navic.tah = je ? this.navic.tah!.filter(a => a !== l.id) : [...(this.navic.tah ?? []), l.id]
      // bez nouzového tahu už loď na vzdálené pole nedoletí
      if (je && !dosah(this.s, l).has(klic(this.tah(l).kam))) delete this.plan[l.id]
    }
    this.zvuk.ui(1)
    this.srovnej()
  }

  // ---------- ovládání ----------

  private najdi(x: number, y: number): { lod?: BLod; pole?: Bod; salva?: number } {
    if (this.miri?.co === 'presmeruj' && this.miri.salva === null) {
      for (const v of this.s.salvy.filter(a => a.strana === 'my')) {
        const q = this.kdeSalva(v)
        if (Math.hypot(q.x - x, q.y - y) < 30) return { salva: v.id }
      }
    }
    const lode = zive(this.s).map(l => ({ l, q: this.xy(l) })).map(a => ({ ...a, d: Math.hypot(a.q.x - x, a.q.y - y) / Math.max(16, 9.5 * a.q.m) })).filter(a => a.q.m > 0 && a.d < 1).sort((a, b) => a.d - b.d)
    if (lode.length) return { lod: lode[0].l }
    let nej: Bod | undefined, dn = 1e9
    const P = this.s.polomer
    for (let q = -P; q <= P; q++) for (let r = -P; r <= P; r++) {
      const b = { q, r, l: this.patro }
      if (vzdal(b, { q: 0, r: 0 }) > P) continue
      const a = this.xy(b), d = Math.hypot(a.x - x, (a.y - y) / Math.sin(this.ted.sklon)) / Math.max(1, a.m)
      if (d < dn) { dn = d; nej = b }
    }
    return dn < 16 && nej ? { pole: nej } : {}
  }
  private meze(v: Pohled): Pohled {
    const m = (x: number, a: number, b: number): number => Math.min(b, Math.max(a, x))
    return { ...v, x: m(v.x, -190, 190), z: m(v.z, -170, 170), y: m(v.y, -30, 30), d: m(v.d, 70, 900), sklon: m(v.sklon, 0.06, 1.5) }
  }

  private ovladani(): void {
    const c = this.vrstva, prsty = new Map<number, { x: number; y: number }>()
    let tah = 0, posouva = false, sev = 0, uhel = 0, start: Pohled | null = null
    c.addEventListener('pointerdown', e => {
      if (this.film) { this.prehraj(); return }
      prsty.set(e.pointerId, { x: e.clientX, y: e.clientY })
      c.setPointerCapture(e.pointerId)
      posouva = e.button === 2 || e.shiftKey
      tah = 0
      if (prsty.size === 2) { const [a, b] = [...prsty.values()]; sev = Math.hypot(a.x - b.x, a.y - b.y); uhel = Math.atan2(b.y - a.y, b.x - a.x); start = { ...this.cil }; tah = 99 }
    })
    c.addEventListener('pointermove', e => {
      const a = prsty.get(e.pointerId)
      if (!a) { if (e.pointerType === 'mouse') this.prejed(e.clientX, e.clientY); return }
      const dx = e.clientX - a.x, dy = e.clientY - a.y
      prsty.set(e.pointerId, { x: e.clientX, y: e.clientY })
      tah += Math.abs(dx) + Math.abs(dy)
      if (tah < 7) return
      if (prsty.size === 2 && start) {
        const [m, n] = [...prsty.values()]
        this.cil = this.meze(posunPohled({ ...this.cil, d: start.d * sev / Math.max(20, Math.hypot(m.x - n.x, m.y - n.y)), yaw: start.yaw - (Math.atan2(n.y - m.y, n.x - m.x) - uhel) }, this.p, dx / 2, dy / 2))
      } else this.cil = this.meze(posouva ? posunPohled(this.cil, this.p, dx, dy) : { ...this.cil, yaw: this.cil.yaw - dx * 0.006, sklon: this.cil.sklon + dy * 0.005 })
      this.vlastniPohled = true
      if (this.hra) this.hra.rucne = true
      this.ted = { ...this.ted, x: this.cil.x, z: this.cil.z, yaw: this.cil.yaw, sklon: this.cil.sklon }
      this.kresli = true
    })
    const pust = (e: PointerEvent): void => {
      const byl = prsty.delete(e.pointerId)
      if (!prsty.size) start = null
      if (!byl || tah >= 7 || e.type !== 'pointerup' || this.hra) return
      const n = this.najdi(e.clientX, e.clientY)
      if (n.salva !== undefined && this.miri?.co === 'presmeruj') { this.miri = { co: 'presmeruj', salva: n.salva }; this.srovnej(); return }
      if (n.lod) { this.klikLod(n.lod); return }
      const l = this.lod()
      this.nad = null
      if (this.miri) { this.miri = null; this.srovnej(); return }
      if (n.pole && l && !this.let(l, n.pole)) this.srovnej()
    }
    c.addEventListener('pointerup', pust)
    c.addEventListener('pointercancel', pust)
    c.addEventListener('contextmenu', e => e.preventDefault())
    this.el.addEventListener('wheel', e => {
      if ((e.target as Element).closest('.tb-info,.tb-lode')) return
      e.preventDefault()
      const k = Math.exp(e.deltaY * 0.0012), q = promitni(this.cil, this.p, [this.cil.x, this.cil.y, this.cil.z]), f = ohnisko(this.p.h)
      const d = Math.min(900, Math.max(70, this.cil.d * k)), u = k < 1 ? 1 - d / this.cil.d : 0
      this.vlastniPohled = true
      if (this.hra) this.hra.rucne = true
      this.cil = this.meze(posunPohled({ ...this.cil, d }, this.p, -(e.clientX - q.x) * u * (f / f), -(e.clientY - q.y) * u))
    }, { passive: false })
    this.el.addEventListener('click', e => this.klik(e.target as Element))
    const klavesa = (e: KeyboardEvent): void => {
      if (document.querySelector('.overlay') || e.ctrlKey || e.metaKey) return
      const moje = zive(this.s, 'my'), n = Number(e.key)
      if (this.film) { if (e.key === 'Escape') this.prehraj(); else return }
      else if (this.hra) { if (e.key === 'Enter' || e.key === ' ' || e.key === 'Escape') this.hra.t = this.hra.p.c.delka; else return }
      else if (n >= 1 && n <= moje.length) { this.miri = null; this.klikLod(moje[n - 1]) }
      else if (e.key === 'Tab') { const i = moje.findIndex(l => l.id === this.vyber), d = moje[(i + (e.shiftKey ? moje.length - 1 : 1)) % moje.length]; if (d) { this.miri = null; this.klikLod(d) } }
      else if (e.key === 'q' || e.key === 'Q') this.otoc(-1)
      else if (e.key === 'e' || e.key === 'E') this.otoc(1)
      else if (e.key === 'r' || e.key === 'R') this.vyska(1)
      else if (e.key === 'f' || e.key === 'F') this.vyska(-1)
      else if (e.key === ' ') this.prepniSenzory()
      else if (e.key === 'Escape') { this.miri = null; this.srovnej() }
      else if (e.key === 'Enter' && (e.target as Element).tagName !== 'BUTTON') this.proved()
      else return
      e.preventDefault()
      e.stopPropagation()
    }
    window.addEventListener('keydown', klavesa, true)
    window.addEventListener('resize', this.velikost)
    this.uklid.push(() => window.removeEventListener('keydown', klavesa, true), () => window.removeEventListener('resize', this.velikost))
  }
  private prejed(x: number, y: number): void {
    if (this.hra || this.film || this.s.vysledek) return
    const n = this.najdi(x, y), id = n.lod?.id ?? null, stej = (!n.pole && !this.nadPole) || (!!n.pole && !!this.nadPole && stejne(n.pole, this.nadPole))
    if (id === this.nad && stej) return
    const zmenaLodi = id !== this.nad
    this.nad = id
    this.nadPole = n.pole ?? null
    this.vrstva.style.cursor = n.lod ? 'pointer' : 'default'
    this.sestavObraz()
    this.scena?.pole(this.pole)
    this.scena?.sipky(this.sipky)
    this.scena?.hologramy(this.holo)
    if (zmenaLodi) this.info()
    this.kresli = true
  }
  private klik(c: Element): void {
    const b = c.closest<HTMLButtonElement>('button')
    if (!b || b.disabled) return
    if (b.dataset.lod) { this.miri = this.miri && this.miri.co !== 'rusit' ? null : this.miri; const l = lodId(this.s, Number(b.dataset.lod)); if (l && !this.hra) this.klikLod(l); return }
    if (b.dataset.akce) { this.akce(b.dataset.akce as typeof AKCE[number]); return }
    if (b.dataset.vel) { this.velitel(b.dataset.vel as Velitel); return }
    switch (b.dataset.a) {
      case 'proved': this.proved(); break
      case 'preskoc': if (this.hra) this.hra.t = this.hra.p.c.delka; break
      case 'vrat': this.vrat(); break
      case 'navrh': this.plan = naplanuj(this.s, 'my', STYL.kapitani); this.miri = null; this.zvuk.ui(1); this.srovnej(); break
      case 'vlevo': this.otoc(-1); break
      case 'vpravo': this.otoc(1); break
      case 'nahoru': this.vyska(1); break
      case 'dolu': this.vyska(-1); break
      case 'zrusit': this.miri = null; this.srovnej(); break
      case 'pohled': this.senzory = this.vlastniPohled = false; this.el.classList.remove('senzory'); this.cil = this.celek(); this.srovnej(); break
      case 'senzory': this.prepniSenzory(); break
      case 'nechat': this.nechat(); break
      case 'film': this.prehraj(); break
      case 'uceni': this.dalsiRada(); this.srovnej(); break
    }
  }
  /** velitelský přehled: kolmo shora, potlačený obraz, dostřely vybrané lodi */
  private prepniSenzory(): void {
    this.senzory = !this.senzory
    this.el.classList.toggle('senzory', this.senzory)
    this.cil = this.senzory ? { ...this.celek(), yaw: 0, sklon: 1.45, d: this.celek().d * 1.02 } : this.celek()
    this.zvuk.ui(0)
    this.srovnej()
  }
  private nechat(): void {
    if (this.hra || this.s.vysledek) return
    const r = dohraj(this.s, STYL.kapitani, this.v.styl)
    const el = this.v.ui.overlay(`<h2>${t('tb.nechat')}</h2><div class="brief">${t(r.vysledek?.vitez === 'my' ? 'tb.nechatVyhra' : 'tb.nechatProhra')}</div><div class="pz-dole"><button id="tb-ano">${t('tb.nechatAno')}</button><button id="tb-ne">${t('tb.nechatNe')}</button></div>`)
    el.classList.add('pz-okno')
    this.v.ui.onTap(el.querySelector('#tb-ne'), () => el.remove())
    this.v.ui.onTap(el.querySelector('#tb-ano'), () => { el.remove(); this.s = r; this.scena?.stav(r); this.srovnej(); this.konec() })
  }

  // ---------- konec a film ----------

  private okno: HTMLElement | null = null
  private hlasu = 0
  /** soupeř se ozve, když se s ním nebo kolem něj něco stane; každou větu řekne jednou */
  private promluv(a: Bitva, b: Bitva): void {
    const p = this.v.protivnik, x = p && lodId(a, p.id), y = p && lodId(b, p.id)
    if (!p || !x || !y || x.stav !== 'boj') return
    const nase = (s: Bitva): number => s.lode.filter(l => l.strana === 'my' && l.stav === 'znicena').length
    const kdy = y.stav === 'znicena' ? 'padl' : y.stav === 'odletela' ? 'unik' : y.trup <= y.trupMax / 2 && x.trup > x.trupMax / 2 ? 'pul' : nase(b) > nase(a) ? 'nase' : null
    const h = kdy && p.hlas(kdy)
    if (!h) return
    const el = this.el.querySelector('.tb-hlas')!, n = ++this.hlasu
    el.innerHTML = h
    el.classList.add('ted')
    window.setTimeout(() => { if (n === this.hlasu) el.classList.remove('ted') }, 7000)
  }
  /** hudba podle toho, jak je zle: přiblížení, bitva, vlastní loď na dně */
  private podkresli(): void {
    const s = this.s, moje = zive(s, 'my'), zle = moje.some(l => l.trup < l.trupMax * 0.35) || s.lode.some(l => l.strana === 'my' && (l.stav === 'znicena' || l.stav === 'zajata'))
    AudioManager.hudba(zle ? 'critical' : s.salvy.length || s.kolo > 2 ? 'combat' : 'tension')
  }
  private konec(): void {
    AudioManager.hudba(this.s.vysledek!.vitez === 'my' ? 'victory' : 'defeat')
    const s = this.s, v = s.vysledek!, vyhra = v.vitez === 'my'
    this.zvuk.konec(vyhra)
    this.cil = { ...this.celek(), d: 520, yaw: this.ted.yaw + 0.8 }
    const rada = (k: Str): string => s.lode.filter(l => l.strana === k).map(l => `<div class="row"><span class="${k}">${esc(jm(l))}</span><span>${l.stav === 'boj' || l.stav === 'odletela' ? `${l.trup}/${l.trupMax}` : t(`tb.stav.${l.stav}`)}</span></div>`).join('')
    const el = this.v.ui.overlay(`<h2 class="${vyhra ? 'win' : 'lose'}">${t(`tb.konec.${v.vitez}`)}</h2><div class="brief">${t(`tb.jak.${v.jak}`)}${s.sebrano ? ` ${tf('tb.sebrano', { n: s.sebrano })}` : ''}</div><div class="pz-proti"><div>${rada('my')}</div><div>${rada('oni')}</div></div>`
      + `<div class="pz-dole">${this.zaznam.length && this.scena ? `<button id="tb-film">${t('tb.film')}</button>` : ''}<button id="tb-dal" class="pz-hlavni">${t('tb.dal')}</button></div>`)
    el.classList.add('pz-okno', 'tb-konec')
    this.okno = el
    this.v.ui.onTap(el.querySelector('#tb-film'), () => this.prehraj())
    this.v.ui.onTap(el.querySelector('#tb-dal'), () => { el.remove(); this.zavri(); this.v.konec(s) })
  }
  /** přepíná film celé bitvy a výsledek */
  private prehraj(): void {
    this.film = this.film ? null : { i: 0, t: 0 }
    this.el.classList.toggle('film', !!this.film)
    if (this.okno) this.okno.hidden = !!this.film
    if (!this.film) this.scena?.stav(this.s)
  }
  private zavri(): void {
    this.zavreno = true
    AudioManager.hudba(this.predtim)
    cancelAnimationFrame(this.raf)
    for (const f of this.uklid) f()
    this.scena?.zlikviduj()
    this.el.remove()
  }
}
