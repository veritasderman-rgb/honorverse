/** Kdo z velitelů v boji promluví. Hlídá, aby se nemluvilo pořád a aby se věty neopakovaly. */
import type { StavBitvy, Udalost } from '../jadro/typy'
import type { Postava } from '../tazeni/typy'

type Druh = keyof NonNullable<Postava['hlasky']>
export interface Veta { kdo: string; text: string; strana: 'hrac' | 'souper' }
const ROZESTUP = 3.2 // s záznamu mezi větami

export function vytvorHlasky(postavy: Record<string, Postava>) {
  let posledni = -99, naposled: Record<string, number> = {}
  const receno = new Set<string>()
  return {
    noveKolo() { posledni = -99; naposled = {} },
    nabidni(u: Udalost, b: StavBitvy): Veta | null {
      const vyber = koho(u)
      if (!vyber) return null
      const [svaz, druh, dulezite] = vyber
      const s = b.svazy.find((x) => x.id === svaz), kdo = s?.velitel, p = kdo ? postavy[kdo] : undefined
      const vety = p?.hlasky?.[druh]
      if (!s || !kdo || !vety?.length) return null
      if (u.t - posledni < (dulezite ? 1.5 : ROZESTUP) || u.t - (naposled[kdo] ?? -99) < 6) return null
      let volne = vety.filter((v) => !receno.has(v))
      if (!volne.length) { vety.forEach((v) => receno.delete(v)); volne = vety }
      const text = volne[Math.floor(Math.random() * volne.length)]!
      receno.add(text); posledni = u.t; naposled[kdo] = u.t
      return { kdo, text, strana: s.strana }
    },
    /** po poslední salvě promluví jeden z vítězů */
    vitez(b: StavBitvy): Veta | null {
      const st = b.konec?.vitez
      if (st !== 'hrac' && st !== 'souper') return null
      const kdo = b.svazy.filter((x) => x.strana === st && x.stav === 'boj' && x.velitel && postavy[x.velitel]?.hlasky?.vitezstvi?.length).map((x) => x.velitel!)
      const k = kdo[Math.floor(Math.random() * kdo.length)], vety = k ? postavy[k]!.hlasky!.vitezstvi! : []
      return k ? { kdo: k, text: vety[Math.floor(Math.random() * vety.length)]!, strana: st } : null
    },
  }
}
function koho(u: Udalost): [string, Druh, boolean] | null {
  switch (u.typ) {
    case 'kousek': return [u.svaz, 'kousek', true]
    case 'zlom': return [u.svaz, 'zlom', true]
    case 'podelna': return Math.random() < 0.6 ? [u.od, 'uspech', false] : [u.na, 'zasah', false]
    case 'ztrata': return Math.random() < 0.06 ? [u.svaz, 'ztraty', false] : null
    case 'zasah': return [u.svaz, 'rozkaz', false]
    default: return null
  }
}
