/**
 * Filmová pozadí pro příběh: úvod mise, rozhovor, mapa, po výhře, po prohře. Každé má vlastní sestavu, světlo a pohyb kamery.
 * Kompozice: děj je v horních dvou třetinách, dole zůstává klid pro text (o posun středu se stará scéna, viz POSUN).
 */
import * as T from 'three'
import type { Formace, Misto, StavBitvy, Strana, Svaz, Trida } from '../jadro/typy'
import type { Boj } from './boj/boj'
import type { Flotila, SvazScena } from './lode/flotila'
import type { Obloha } from './svet/obloha'
import { zadaniNebe } from './svet/nebe'
import { sestav, smerSlunceZ, ZADANI, type Zadani } from './svet/planeta'

export type DruhZaberu = 'uvod' | 'rozhovor' | 'mapa' | 'vyhra' | 'prohra'
/** o kolik výšky obrazu je střed záběru nad středem obrazovky */
export const POSUN: Record<DruhZaberu, number> = { uvod: 0.12, rozhovor: 0.15, mapa: 0.1, vyhra: 0.12, prohra: 0.12 }
const RAD = Math.PI / 180, Y = new T.Vector3(0, 1, 0)
const smer = (az: number, el = 0) => new T.Vector3(Math.sin(az * RAD) * Math.cos(el * RAD), Math.sin(el * RAD), -Math.cos(az * RAD) * Math.cos(el * RAD))
const hladce = (x: number) => { x = Math.max(0, Math.min(1, x)); return x * x * (3 - 2 * x) }
/** rozjezd rychlý, dojezd nekonečně pomalý: záběr se nikdy úplně nezastaví */
const dojezd = (t: number, trva: number) => 1 - Math.exp(-t / trva)
const P = new T.Vector3(), L = new T.Vector3(), V = new T.Vector3()

export class Zabery {
  druh: DruhZaberu = 'uvod'
  misto: Misto = 'zeme'
  /** postavení planety a slunce; v generovaném systému podle jeho nebe */ private H: Zadani = ZADANI.zeme
  hloubka = 0; vzdalenost = 300; fov = 45
  private t = 0; private verze = 0; private D = new T.Vector3(); private S = new T.Vector3(); private hl: SvazScena | null = null; private L = 40; private odletu = 0; private strana = 1
  constructor(private fl: Flotila, private boj: Boj, private obloha: Obloha) {}

  /** Sestava pro záběr; stav bitvy jen napoví, kdo v ní je. */
  priprav(druh: DruhZaberu, misto: Misto, kvalita: number, z?: StavBitvy): StavBitvy {
    this.druh = druh; this.misto = misto; this.t = 0; this.odletu = 0; if (druh === 'rozhovor') this.verze++
    this.H = z?.nebe ? zadaniNebe(z.nebe) : ZADANI[misto]; const c0 = this.H.c[0], k = [0.5, 0.8, 1][kvalita]
    // kam flotila letí: šikmo kolem okraje planety, po výhře a prohře k němu
    this.D.copy(smer(c0 + { uvod: -34, rozhovor: -52, mapa: 60, vyhra: -8, prohra: -6 }[druh])); this.S.crossVectors(this.D, Y).normalize()
    const svazy: Svaz[] = []
    const s = (id: string, trida: Trida, n: number, vpred: number, vpravo: number, nahoru: number, formace: Formace = 'stena', o: Partial<Svaz> = {}) => {
      const strana: Strana = id[0] === 'h' ? 'hrac' : 'souper', p = this.bod(vpred, vpravo, nahoru, new T.Vector3()), c = this.D
      svazy.push({ id, strana, jmeno: id, trida, vlajkova: false, lode: new Array(Math.max(1, trida === 'bitevni' ? n : Math.round(n * k))).fill(1), poloha: [p.x, p.y, p.z], hladina: 0, celo: strana === 'hrac' || druh === 'vyhra' ? [c.x, 0, c.z] : [-c.x, 0, -c.z], formace, moralka: 100, stav: 'boj', prilet: 0, ...o })
    }
    const maTransporty = z?.svazy.some((x) => x.trida === 'transporty' && x.strana === 'hrac')
    // Bastion drží popředí, dokud ve flotile je
    const vlajka = { vlajkova: true, velitel: !z || z.svazy.some((x) => x.velitel === 'haas' && x.stav !== 'pryc') ? 'haas' : undefined }
    if (druh === 'uvod') {
      s('h1', 'bitevni', 1, 0, 0, 0, 'stena', vlajka)
      for (let i = 0; i < 6; i++) s('h' + (2 + i), 'bitevni', 1, 78 + i * 74, (i % 2 ? 15 : -9) - i * 4, (i % 3) * 7 - 5)
      s('h20', 'krizniky', 44, 330, -210, 60); s('h21', 'krizniky', 36, 560, 120, -40); s('h22', 'fregaty', 30, 180, -150, -60, 'rozptyl'); s('h23', 'stihaci', 60, 240, 70, 46, 'kuzel'); s('h24', 'stihaci', 40, 60, -80, 40, 'kuzel')
      if (maTransporty) s('h25', 'transporty', 9, 250, -70, -36, 'rozptyl')
      s('s1', 'bitevni', 9, 1750, -60, 30); s('s2', 'krizniky', 60, 1650, -330, 60); s('s3', 'krizniky', 60, 1700, 230, 10); s('s4', 'fregaty', 40, 1560, 20, 120, 'rozptyl'); s('s5', 'stihaci', 70, 1480, -140, 50, 'kuzel')
    } else if (druh === 'rozhovor') {
      s('h1', 'bitevni', 1, 0, 0, 0, 'stena', vlajka); s('h2', 'bitevni', 1, 150, -120, -14); s('h3', 'bitevni', 1, 95, 150, 26); s('h4', 'krizniky', 26, 330, -60, 60); s('h5', 'fregaty', 20, 210, 40, -70, 'rozptyl'); s('h6', 'stihaci', 18, 130, -40, 44, 'kuzel')
    } else if (druh === 'mapa') s('h1', 'krizniky', 7, 0, 0, 0, 'kuzel')
    else {
      const vyhra = druh === 'vyhra'
      s('h1', 'bitevni', 1, 130, -34, 16, 'stena', vlajka)
      s('h2', 'bitevni', vyhra ? 3 : 2, 330, 60, 34); s('h3', 'krizniky', vyhra ? 24 : 12, 420, -150, 60, 'stena'); s('h4', 'fregaty', vyhra ? 16 : 8, 260, 120, -20, 'rozptyl'); s('h5', 'stihaci', vyhra ? 30 : 12, 210, -20, 66, 'kuzel')
      if (maTransporty) s('h6', 'transporty', 6, 300, -60, -10, 'rozptyl')
      // vraky: po výhře soupeřovy, po prohře naše
      const w = vyhra ? 's' : 'h'
      s(w + '91', 'bitevni', 1, 34, 34, -2); s(w + '92', 'bitevni', 1, 120, -62, -20); s(w + '93', 'krizniky', vyhra ? 16 : 10, 150, 20, -26, 'rozptyl'); s(w + '94', 'fregaty', 14, 90, -40, 10, 'rozptyl')
    }
    return { verze: 1, seed: 0, velikost: 'bitva', obtiznost: 'stredni', misto, kolo: 1, maxKol: 1, konec: null, veleni: { hrac: 0, souper: 0 }, stanice: { poloha: [0, 0, 0], drzi: null, obsazeni: 0, sekce: [], rezim: 'zadna' }, pole: [], svazy, ...(z?.nebe ? { nebe: z.nebe } : {}) }
  }
  /** Bod v osách letu flotily. */
  private bod(vpred: number, vpravo: number, nahoru: number, v: T.Vector3) { return v.set(0, nahoru, 0).addScaledVector(this.D, vpred).addScaledVector(this.S, vpravo) }

  /** Po postavení světa: vraky, světlo, výchozí stav. */
  zacni(cas: number) {
    this.hl = this.fl.podle.get('h1') ?? null; this.L = (this.hl?.delka ?? 34) * 1.16
    // světlo z boku té strany trupu, na kterou se díváme
    this.strana = Math.sign(this.obloha.tema.slunce.dot(this.S)) || 1
    if (this.druh === 'vyhra' || this.druh === 'prohra') {
      for (const s of this.fl.svazy) if (/9\d$/.test(s.id)) for (let i = 0; i < s.n; i++) {
        this.fl.znic(s, i, cas, true, true)
        for (const w of this.fl.vraky.slice(-3)) if (w.svaz === s && w.lod === i) { w.t0 = cas - (this.druh === 'prohra' ? 70 : 260); this.fl.zklidni(w, 0.35) }
      }
      const c = new T.Color(0.045, 0.05, 0.058)
      for (let i = 0; i < 420; i++) { this.bod(20 + Math.random() * 330, (Math.random() - 0.5) * 300, (Math.random() - 0.5) * 130, P); this.boj.ulomky.pridej(-1, P, V.set(Math.random() - 0.5, Math.random() - 0.5, Math.random() - 0.5), 0.06 + Math.random() ** 5 * 0.95, cas - 30, c.r, c.g, c.b, 0) }
    }
  }
  /** Jak vysoko nad okrajem planety stojí slunce (°), null = běžné místo. */
  private slunceNad(): number | null {
    const t = this.t
    if (this.druh === 'vyhra') return -0.9 + 8 * hladce(t / 24)
    if (this.druh === 'prohra') return 3.4 - 4.6 * hladce((t - 4) / 24)
    return null
  }

  snimek(kam: T.PerspectiveCamera, dt: number, cas: number) {
    this.t += dt
    const t = this.t, H = this.H, kraj = H.c[1] + H.uhel   // výška okraje planety nad vodorovnou rovinou
    let fov = 45; this.hloubka = 0
    const nad = this.slunceNad(); if (nad !== null) this.obloha.nastavSlunce(smerSlunceZ(H, nad, (this.druh === 'vyhra' ? -19 : 17) * (H.druh > 1 ? 1.8 : 1) * (Math.sign(H.c[0]) || 1)))
    switch (this.druh) {
      case 'uvod': {
        // podél řady bitevních lodí, na konci se otevře výhled na soupeře
        const u = dojezd(t, 11), k = this.strana
        this.bod(-96 + 420 * u, k * (54 - 14 * u), 22 - 8 * u, P); this.bod(90 + 800 * u, k * (-6 - 40 * u), -2 + 34 * u, L); fov = 42 - 9 * hladce((t - 7) / 9)
        break
      }
      case 'rozhovor': {
        const l = this.L, u = dojezd(t, 26), k = this.strana, v = this.verze % 4; this.hloubka = 0.85; fov = 32
        if (v === 0) { this.bod(l * (0.62 - 0.42 * u), k * l * 1.35, l * 0.26, P); this.bod(l * (0.12 - 0.10 * u), 0, l * 0.05, L) }           // bok s okny
        else if (v === 1) { this.bod(-l * (1.45 - 0.22 * u), k * l * (0.72 - 0.16 * u), l * 0.42, P); this.bod(l * 0.35, -k * l * 0.06, l * 0.02, L) } // od motorů po palubě
        else if (v === 2) { this.bod(-l * (1.22 - 0.2 * u), -l * (0.8 - 0.1 * u), -l * 0.2, P); this.bod(l * 0.3, l * 0.05, l * 0.1, L) }      // zespodu od zádi, vpravo před přídí svítí planeta
        else { this.bod(-l * (0.30 - 0.12 * u), k * l * 0.30, l * 0.50, P); this.bod(l * 2.2, k * l * 0.05, l * 0.30, L); fov = 46; this.hloubka = 0.5 } // z paluby přes příď
        break
      }
      case 'mapa': {
        // celá planeta v dálce, pomalu ji obletíme; malý konvoj letí přes ni
        const c = sestav(H).stred, n = V.crossVectors(c, Y).normalize(), u = Math.sin(t * 0.03) * 4
        P.set(0, 0, 0); L.copy(c).addScaledVector(n, -0.16 + u * 0.004).addScaledVector(Y, 0.02).multiplyScalar(1000); fov = 40
        for (const s of this.fl.svazy) s.poloha.copy(c).multiplyScalar(620).addScaledVector(n, -170 + t * 5).addScaledVector(Y, 30 + t * 0.8)
        break
      }
      case 'vyhra': {
        const u = dojezd(t, 20); this.bod(-52 + 74 * u, 10 - 16 * u, 6 + 9 * u, P)
        L.copy(smer(H.c[0] - 3 + 2 * u, kraj * 0.55 + 1)).multiplyScalar(300).add(P); fov = 44; break
      }
      default: {
        const u = dojezd(t, 24); this.bod(-40 - 26 * u, 22 - 10 * u, 14 + 12 * u, P); L.copy(smer(H.c[0] + 2 - 3 * u, kraj * 0.5)).multiplyScalar(300).add(P); fov = 42
        for (const s of this.fl.svazy) if (s.vidCil) s.poloha.addScaledVector(this.D, dt * 9)
        // svaz po svazu odskočí domů, vlajková loď poslední
        const poradi = ['h5', 'h4', 'h6', 'h3', 'h2', 'h1'], kolik = Math.floor((t - 3.5) / 3)
        while (this.odletu <= kolik && this.odletu < poradi.length) { const s = this.fl.podle.get(poradi[this.odletu++]); if (s) this.fl.odlet(s) }
      }
    }
    // sotva znatelné dýchání kamery
    const d = P.distanceTo(L); this.vzdalenost = this.druh === 'rozhovor' ? P.distanceTo(this.hl?.poloha ?? L) : d
    L.x += Math.sin(cas * 0.31) * d * 0.0025; L.y += Math.sin(cas * 0.43 + 1) * d * 0.002
    kam.position.copy(P); kam.up.set(0, 1, 0); if (kam.fov !== fov) { kam.fov = fov; kam.updateProjectionMatrix() }
    kam.lookAt(L); kam.updateMatrixWorld()
  }
}
