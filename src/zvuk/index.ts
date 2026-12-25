/** Zvuk hry: hudba podle fáze a průběhu, efekty syntetizované ve WebAudiu. Viz smlouva.ts. */
import type { StavBitvy } from '../jadro/typy'
import type { Faze } from '../hra/hra'
import type { Zvuk } from './smlouva'
import {
  Intenzita, Rozhodujici, STOPY_PLAVBY, casMinuti, dulezita, hudbaFaze, maStit, naladaPlavby, pingHladiny, pingyKontaktu, urovenKola, zmenyKola, zvukyPlavby, zvukyUdalosti,
  type Druh, type Povel, type StavPlavbyHudby, type Stopa, type Uroven,
} from './mix'
import { Motory } from './motory'
import { vyrobBanku, type Banka } from './synteza'
import { Efekty, omezovac } from './efekty'
import { Hudba } from './hudba'

const KLIKY = { vyber: 'klikVyber', rozkaz: 'klikRozkaz', chyba: 'klikChyba', provest: 'klikProvest' } as const satisfies Record<string, Druh>
const BOJ: Record<Uroven, Stopa> = { 0: 'boj-1', 1: 'boj-2', 2: 'boj-3' }
/** hudba v poměru k efektům */
const MIRA_HUDBY = 0.75

export type { Efekt, Kde, Nalada, Zvuk } from './smlouva'
export { kdeOdKamery } from './mix'

export function vytvorZvuk(): Zvuk {
  let ctx: AudioContext | null = null
  let efekty: Efekty | null = null
  let hudba: Hudba | null = null
  let hlavni: GainNode | null = null
  let motory: Motory | null = null
  /** mezi hudbou a výstupem: tady hudba ustupuje důležitým hláškám */
  let ustup: GainNode | null = null
  let vyhra: boolean | undefined
  let predKolem: StavBitvy | null = null
  let stit = ''
  let nastaveni = { hudba: 0.6, efekty: 0.8, ticho: false }
  let faze: Faze = 'menu'
  let stopa: Stopa = 'menu'
  const intenzita = new Intenzita()
  const rozhoduje = new Rozhodujici()
  /** nálada mapy systému; null = mapa není na obrazovce */
  let plavba: StavPlavbyHudby | null = null

  /** jezdec 0..1 → zisk; druhá mocnina odpovídá sluchu lépe než přímka */
  const krivka = (x: number) => Math.min(1, Math.max(0, x)) ** 2

  function nastav() {
    if (!ctx || !hlavni || !efekty || !hudba) return
    const t = ctx.currentTime
    const ticho = nastaveni.ticho || document.hidden
    const dej = (g: GainNode, v: number) => { g.gain.cancelScheduledValues(t); g.gain.setTargetAtTime(v, t, 0.012) }
    dej(hlavni, ticho ? 0 : 1)
    // výchozí polohy jezdců (0.6 a 0.8) dávají přiměřenou hlasitost, plný jezdec ještě přidá
    dej(efekty.hlasitost, krivka(nastaveni.efekty) * 1.56)
    dej(hudba.hlasitost, krivka(nastaveni.hudba) * MIRA_HUDBY * 1.6)
    hudba.zapnout(!ticho && nastaveni.hudba > 0)
  }

  function odemkni() {
    if (ctx) {
      if (document.hidden) return
      if (ctx.state !== 'running') void ctx.resume()
      hudba?.odemkni(stopa)
      return
    }
    const AC = window.AudioContext ?? (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext
    if (!AC) return
    ctx = new AC({ latencyHint: 'interactive' })
    hlavni = ctx.createGain()
    const pojistka = omezovac(ctx)
    hlavni.connect(pojistka); pojistka.connect(ctx.destination)
    const banka: Banka = {}
    efekty = new Efekty(ctx, banka, hlavni)
    ustup = ctx.createGain()
    ustup.connect(hlavni)
    motory = new Motory(ctx, efekty.hlasitost)
    hudba = new Hudba(ctx, ustup, import.meta.env.BASE_URL)
    hudba.odemkni(stopa)
    hudba.hraj(stopa, 1.5)
    nastav()
    void ctx.resume()
    void vyrobBanku(banka).catch((e) => console.warn('zvuk: efekty se nevyrobily', e))
  }

  if (typeof window !== 'undefined') {
    for (const e of ['pointerdown', 'pointerup', 'touchend', 'keydown']) window.addEventListener(e, odemkni, { capture: true, passive: true })
    document.addEventListener('visibilitychange', () => {
      if (!ctx) return
      nastav()
      if (document.hidden) { efekty?.zastav(); void ctx.suspend() } else void ctx.resume()
    })
  }

  function prepni(s: Stopa, prolnuti: number) {
    stopa = s
    hudba?.hraj(s, prolnuti)
  }

  const slysno = () => !!efekty && ctx?.state === 'running' && !nastaveni.ticho && !document.hidden

  function zahraj(druh: Druh, za = 0, sila = 1) {
    if (slysno()) efekty!.hraj(druh, za, sila)
  }

  /** hudba na chvíli ustoupí a plynule se vrátí */
  function ztlum(na = 0.45, doba = 1.6) {
    if (!ctx || !ustup) return
    const t = ctx.currentTime, g = ustup.gain
    g.cancelScheduledValues(t)
    g.setTargetAtTime(na, t, 0.08)
    g.setTargetAtTime(1, t + doba, 0.5)
  }

  return {
    faze(f: Faze, bitva: StavBitvy | null, o) {
      const minula = faze
      faze = f
      plavba = null
      // neurčené kontakty se při plánování ozvou sonarem
      if ((f === 'planovani' || f === 'rozestaveni') && bitva) for (const p of pingyKontaktu(bitva)) zahraj(p.druh, p.za, p.sila)
      if (bitva?.konec) vyhra = bitva.konec.vitez === 'hrac'
      if (f === 'menu' || f === 'brifink' || f === 'planovani') vyhra = undefined
      if (f !== 'prehravani') {
        motory?.stop()
        if (minula === 'prehravani') efekty?.zastav()
      }
      if (f === 'menu') efekty?.zastav()
      // po kole: cíle mise a přeběhnutí, které záznam nehlásí jako událost
      if ((f === 'shrnuti' || f === 'konec') && minula === 'prehravani' && predKolem && bitva) {
        for (const z of zmenyKola(predKolem, bitva)) zahraj(z.efekt, 0.3 + z.za)
      }
      if (f === 'prehravani') {
        efekty?.zastav()
        predKolem = bitva
        rozhoduje.vymaz()
        // průlet: svist ve chvíli, kdy se flotily minou (začátek zvuku o půldruhé sekundy dřív)
        const miji = bitva?.mise?.prulet ? casMinuti(bitva) : null
        if (miji !== null) zahraj('rychlyPrulet', Math.max(0, miji - 1.6))
        intenzita.zacni(bitva ? urovenKola(bitva) : 1)
        if (ctx && !nastaveni.ticho) motory?.start()
        const klic = bitva?.mise ? `${bitva.mise.id}-${bitva.seed}` : ''
        if (bitva && klic && klic !== stit && maStit(bitva)) { stit = klic; zahraj('stitZap', 0.4) }
        prepni(BOJ[intenzita.uroven], 1.5)
        return
      }
      const s = hudbaFaze(f, { bitva, vyhra, nalada: o?.nalada })
      if (s) prepni(s, f === 'menu' || f === 'konec' ? 2 : f === 'shrnuti' ? 4 : 3)
    },
    udalost(u, bitva, rychlost, kde) {
      const pred = intenzita.uroven
      const n = intenzita.udalost(u, bitva)
      if (faze === 'prehravani' && n > pred) prepni(BOJ[n], 2)
      if (!slysno()) return
      if (dulezita(u)) ztlum()
      const duraz = u.typ === 'palba' ? rozhoduje.salva(u, bitva) : 1
      for (const p of zvukyUdalosti(u, bitva, rychlost)) efekty!.hraj(p.druh, p.za, p.sila * duraz, rychlost, ctx!.currentTime, kde, p.trvani)
    },
    klik(druh) {
      if (nastaveni.ticho) return
      efekty?.hraj(KLIKY[druh])
    },
    efekt(druh) {
      zahraj(druh)
      if (druh === 'jadro' || druh === 'prebeh' || druh === 'cilSplnen' || druh === 'cilNesplnen' || druh === 'povyseni') ztlum(0.55, 1.2)
    },
    vysilacka(strana) {
      if (!slysno()) return
      zahraj(strana === 'souper' ? 'radioSouper' : 'radio')
      ztlum(0.55, 2.6) // po dobu, kdy se hláška čte
    },
    kontakt(hladina) {
      zahraj(pingHladiny(hladina))
    },
    system(s) {
      if (!s) { plavba = null; return }
      plavba = naladaPlavby(s, plavba ?? undefined)
      prepni(STOPY_PLAVBY[plavba], 5)
    },
    plavba(u, s) {
      if (u.typ === 'zprava') { this.vysilacka!(s.uskupeni.some((x) => x.strana === 'souper' && x.id === u.kdo) ? 'souper' : 'hrac'); return }
      const povely: Povel[] = zvukyPlavby(u, s)
      for (const p of povely) zahraj(p.druh, p.za, p.sila)
      if (u.typ === 'stret' || u.typ === 'miny' || u.typ === 'prosel') ztlum(0.55, 2)
      // nový kontakt nebo blízký soupeř přeladí hudbu hned, ne až po hodině
      if (plavba && (u.typ === 'kontakt' || u.typ === 'ztracen')) { plavba = naladaPlavby(s, plavba); prepni(STOPY_PLAVBY[plavba], 5) }
    },
    motory(blizkost) {
      motory?.priblizit(blizkost)
    },
    hlasitost(h) {
      nastaveni = { ...h }
      nastav()
      if (nastaveni.ticho) motory?.stop()
      else if (faze === 'prehravani') motory?.start()
    },
  }
}
