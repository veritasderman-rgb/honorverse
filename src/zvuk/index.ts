/** Zvuk hry: hudba podle fáze a průběhu, efekty syntetizované ve WebAudiu. Viz smlouva.ts. */
import type { StavBitvy } from '../jadro/typy'
import type { Faze } from '../hra/hra'
import type { Zvuk } from './smlouva'
import { Intenzita, stopaPlanu, urovenKola, zvukyUdalosti, type Druh, type Stopa, type Uroven } from './mix'
import { vyrobBanku, type Banka } from './synteza'
import { Efekty, omezovac } from './efekty'
import { Hudba } from './hudba'

const KLIKY = { vyber: 'klikVyber', rozkaz: 'klikRozkaz', chyba: 'klikChyba', provest: 'klikProvest' } as const satisfies Record<string, Druh>
const BOJ: Record<Uroven, Stopa> = { 0: 'boj-1', 1: 'boj-2', 2: 'boj-3' }
/** hudba v poměru k efektům */
const MIRA_HUDBY = 0.75

export function vytvorZvuk(): Zvuk {
  let ctx: AudioContext | null = null
  let efekty: Efekty | null = null
  let hudba: Hudba | null = null
  let hlavni: GainNode | null = null
  let nastaveni = { hudba: 0.6, efekty: 0.8, ticho: false }
  let faze: Faze = 'menu'
  let stopa: Stopa = 'menu'
  let posledniKolo = 1
  const intenzita = new Intenzita()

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
    hudba = new Hudba(ctx, hlavni, import.meta.env.BASE_URL)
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

  return {
    faze(f: Faze, bitva: StavBitvy | null) {
      const minula = faze
      faze = f
      if (bitva) posledniKolo = bitva.kolo
      if (f !== 'prehravani' && minula === 'prehravani') efekty?.zastav()
      switch (f) {
        case 'menu': efekty?.zastav(); prepni('menu', 2); break
        case 'nahravani': break
        case 'planovani': prepni(stopaPlanu(posledniKolo), 3); break
        case 'shrnuti': prepni(stopaPlanu(posledniKolo), 4); break
        case 'prehravani':
          efekty?.zastav()
          intenzita.zacni(bitva ? urovenKola(bitva) : 1)
          prepni(BOJ[intenzita.uroven], 1.5)
          break
        case 'konec': prepni(bitva?.konec?.vitez === 'hrac' ? 'vitezstvi' : 'porazka', 2); break
      }
    },
    udalost(u, bitva, rychlost) {
      const pred = intenzita.uroven
      const n = intenzita.udalost(u, bitva)
      if (faze === 'prehravani' && n > pred) prepni(BOJ[n], 2)
      if (!efekty || ctx?.state !== 'running' || nastaveni.ticho || document.hidden) return
      for (const p of zvukyUdalosti(u, bitva, rychlost)) efekty.hraj(p.druh, p.za, p.sila, rychlost)
    },
    klik(druh) {
      if (nastaveni.ticho) return
      efekty?.hraj(KLIKY[druh])
    },
    hlasitost(h) {
      nastaveni = { ...h }
      nastav()
    },
  }
}
