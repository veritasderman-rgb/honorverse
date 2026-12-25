/** Výprava: mapa, ztráty, rozhodnutí a to, že cesta domů jde projít, ale ne zadarmo. */
import { describe, expect, it } from 'vitest'
import { HODNOTY } from '../src/bitva/data'
import { dohraj, type Hrac } from '../src/bitva/rychle'
import { STYL } from '../src/bitva/souper'
import { LODE } from '../src/pomezi/data'
import '../src/ui/rezimyTexty'
import { prectiVyzvu, zapisVyzvu, type Vyzva } from '../src/ui/vyzva'
import { TEXTY } from '../src/ui/texty/vyprava'
import { denniVyprava, platna, textZapisu } from '../src/ui/vyprava/obrazovka'
import { lzeAkce } from '../src/bitva/pravidla'
import * as V from '../src/vyprava/pravidla'
import type { StavVypravy } from '../src/vyprava/typy'
import { lzeVolba, ROZHODNUTI, rozhodnuti, zvol } from '../src/vyprava/udalosti'

/** jednoduchý velitel výpravy: opravuje, staví, těží a volí klidnější cestu */
function projed(seed: number, obt: 0 | 1 | 2, hrac: Hrac, vidi: boolean): StavVypravy {
  const s = V.novaVyprava(seed, obt)
  for (let i = 0; i < 250 && !s.konec; i++) {
    if (s.vyber) { V.vezmi(s, s.vyber[0]); continue }
    if (s.korist.length) { const k = s.korist[0]; if (V.korist(s, k.id, 'posadka')) V.korist(s, k.id, 'srot'); continue }
    const c = V.cekaPovyseni(s)
    if (c) { V.povys(s, c.lod.id, c.nabidka[0]); continue }
    if (s.bitva) { V.poBitve(s, dohraj(V.bitvaVypravy(s), hrac, V.stylVypravy(s), vidi), vidi); continue }
    if (s.udalost) { zvol(s, rozhodnuti(s.udalost)!.volby.find(v => lzeVolba(s, v))!.id); continue }
    for (const l of s.lode) if (l.trup < HODNOTY[l.trida].trupMax * 0.7) V.oprav(s, l.id)
    if (s.archa < 20) V.oprav(s, 'archa')
    for (const t of ['ca-bastion', 'cl-sokol', 'dd-vichr']) if (s.ruda >= LODE[t].ruda + 25 && !V.postav(s, t)) break
    if (V.uzel(s).zasoba && s.naskok > 1) { V.tez(s); continue }
    if (s.palivo < V.cenaSkoku(s)) { V.sbirej(s); continue }
    V.skoc(s, V.uzel(s).dal[i % V.uzel(s).dal.length])
  }
  return s
}

describe('Výprava: mapa a pravidla', () => {
  it('z každého místa vede cesta k bráně a do každého se dá dostat', () => {
    for (let i = 0; i < 40; i++) {
      const s = V.novaVyprava(i * 77, 1)
      expect(platna(JSON.parse(JSON.stringify(s)))).toBe(true)
      for (const u of s.uzly) {
        if (u.druh !== 'brana') expect(u.dal.length).toBeGreaterThan(0)
        for (const j of u.dal) expect(s.uzly[j].sloupec).toBe(u.sloupec + 1)
        if (u.sloupec) expect(s.uzly.some(x => x.dal.includes(u.id))).toBe(true)
      }
      expect(s.uzly.filter(u => u.sloupec === 5).some(u => u.druh === 'pristav')).toBe(true)
    }
  })
  it('zdržování přivolá stíhače', () => {
    const s = V.novaVyprava(3, 1)
    while (!s.bitva) V.sbirej(s)
    expect(s.bitva.druh).toBe('stihaci')
    expect(V.obejdi(s)).toBe('nejde')
    expect(V.skoc(s, V.uzel(s).dal[0])).toBe('ceka')
  })
  it('ztracená loď se nevrátí, kapitán se schopností ano', () => {
    const s = V.novaVyprava(9, 1), l = s.lode[1]
    l.kapitan.perky = ['hlidka']
    s.bitva = { druh: 'boj' }
    const t = V.bitvaVypravy(s), lide = s.lide
    t.lode.find(a => a.id === l.id)!.stav = 'znicena'
    t.vysledek = { vitez: 'my', jak: 'zniceni' }
    const v = V.poBitve(s, t, true)
    expect(v.ztraceno).toEqual([l.jmeno])
    expect(s.padli).toContain(l.jmeno)
    expect(s.lide).toBeGreaterThan(lide)
    expect(s.volni.map(k => k.jmeno)).toContain(l.kapitan.jmeno)
    s.ruda = 500
    expect(V.postav(s, 'dd-vichr')).toBeNull()
    expect(s.lode.at(-1)!.kapitan.jmeno).toBe(l.kapitan.jmeno)
    expect(s.lode.at(-1)!.jmeno).not.toBe(l.jmeno)
  })
  it('zničená Kolébka znamená konec', () => {
    const s = V.novaVyprava(4, 1)
    s.bitva = { druh: 'obrana' }
    const t = V.bitvaVypravy(s)
    expect(t.ukol).toMatchObject({ druh: 'ochrana', lod: V.ID_ARCHY })
    t.lode.find(a => a.id === V.ID_ARCHY)!.stav = 'znicena'
    t.vysledek = { vitez: 'oni', jak: 'ukol' }
    V.poBitve(s, t, true)
    expect(s.konec).toEqual({ vyhra: false, jak: 'archa' })
  })
  it('výsledek bitvy bez velitele je pokaždé stejný', () => {
    const s = V.novaVyprava(12, 1)
    s.bitva = { druh: 'boj' }
    expect(V.bezVelitele(s)).toEqual(V.bezVelitele(s))
  })
  it('dřívější volby se vracejí u brány', () => {
    const s = V.novaVyprava(21, 1), sila = (): number => V.nepritel(s).reduce((n, l) => n + HODNOTY[l.trida].trupMax, 0)
    s.kde = s.uzly.find(u => u.druh === 'brana')!.id
    s.bitva = { druh: 'brana' }
    const bez = sila()
    s.stopy = ['klic', 'spojenci']
    expect(sila()).toBeLessThan(bez)
    expect(V.bitvaVypravy(s).posily.find(p => p.lode[0].strana === 'my')!.lode.length).toBe(2)
  })
  it('u brány rozhoduje, jestli projde Kolébka, ne kdo má víc lodí', () => {
    const s = V.novaVyprava(21, 1)
    s.kde = s.uzly.find(u => u.druh === 'brana')!.id
    s.bitva = { druh: 'brana' }
    const b = V.bitvaVypravy(s), a = b.lode.find(l => l.id === V.ID_ARCHY)!, tah = (q: number, r: number): string | null => lzeAkce(b, a, { kam: { q, r, l: 0 }, smer: 0, akce: { a: 'odlet' } })
    expect(b.ukol).toEqual({ druh: 'prulom', kolik: 1, lod: V.ID_ARCHY })
    expect(tah(6, 0)).toBeNull()
    // couvnout levým okrajem ani proklouznout rohem se nepočítá
    expect(tah(-6, 0)).toBe('okraj2')
    expect(tah(0, 6)).toBe('okraj2')
    a.stav = 'odletela'
    b.vysledek = { vitez: 'my', jak: 'ukol' }
    V.poBitve(s, b, true)
    expect(s.konec).toEqual({ vyhra: true, jak: 'domov' })
  })
})

describe('Výprava: začátky a body', () => {
  it('každý začátek má texty, vlastní lodě a dá se uložit', () => {
    for (const k of Object.keys(V.STARTY) as (keyof typeof V.STARTY)[]) {
      const s = V.novaVyprava(5, 1, k)
      expect(TEXTY[`vy.s.${k}`] && TEXTY[`vy.sp.${k}`]).toBeTruthy()
      expect(s.lode.map(l => l.trida)).toEqual(V.STARTY[k].lode.map(l => l[0]))
      expect(platna(JSON.parse(JSON.stringify(s)))).toBe(true)
    }
  })
  it('dojet domů je vždycky víc než zůstat na cestě', () => {
    const doma = V.novaVyprava(5, 1), venku = V.novaVyprava(5, 1)
    for (const s of [doma, venku]) s.kde = s.uzly.find(u => u.druh === 'brana')!.id
    doma.konec = { vyhra: true, jak: 'domov' }
    venku.konec = { vyhra: false, jak: 'zavreno' }
    expect(V.skore(doma)).toBeGreaterThan(V.skore(venku))
  })
})

describe('Výzvy', () => {
  it('odkaz přenese přesně tu samou cestu a nesmysl se zahodí', () => {
    const v: Vyzva[] = [{ rezim: 'v', seed: 123456, obt: 2, start: 'dilna', skore: 412 }, { rezim: 'p', seed: 7, obt: 'tezka', vel: 'velka', skore: 0 }]
    for (const x of v) expect(prectiVyzvu(zapisVyzvu(x))).toEqual(x)
    for (const h of ['', '#', '#vyzva=', '#vyzva=v.1.3.hlidka.5', '#vyzva=v.1.1.<b>.5', '#vyzva=p.1.stredni.mala.5x', '#vyzva=v.1.1.hlidka.-5']) expect(prectiVyzvu(h), h).toBeNull()
    expect(V.novaVyprava(9, 1, 'hradba')).toEqual(V.novaVyprava(9, 1, 'hradba'))
  })
  it('výprava dne je pro všechny stejná a během dvou týdnů vystřídá všechny začátky', () => {
    const dny = Array.from({ length: 14 }, (_, i) => `2026-12-${String(i + 10)}`)
    expect(denniVyprava('2026-12-25')).toEqual(denniVyprava('2026-12-25'))
    expect(new Set(dny.map(d => denniVyprava(d).seed)).size).toBe(14)
    expect(new Set(dny.map(d => denniVyprava(d).start)).size).toBe(4)
  })
})

describe('Výprava: Arriaga', () => {
  const uBrany = (): StavVypravy => { const s = V.novaVyprava(21, 1); s.kde = s.uzly.find(u => u.druh === 'brana')!.id; s.bitva = { druh: 'brana' }; return s }
  it('nese si poškození a pokaždé přidá obranu', () => {
    const s = V.novaVyprava(7, 1)
    s.bitva = { druh: 'stihaci' }
    const b = V.bitvaVypravy(s), r = b.lode.find(l => l.id === V.LOVEC.id)!, po = r.po
    r.trup = 5
    b.vysledek = { vitez: 'my', jak: 'orbita' }
    V.poBitve(s, b, true)
    expect(s.lovec).toMatchObject({ stav: 'zije', setkani: 1, minule: 'porazen' })
    s.bitva = { druh: 'stihaci' }
    const z = V.bitvaVypravy(s).lode.find(l => l.id === V.LOVEC.id)!
    expect(z.po).toBe(po + 1)
    expect(z.trup).toBeLessThan(z.trupMax)
    expect(z.trup).toBeGreaterThan(5)
  })
  it('když se vzdá, rozhodne se o něm na můstku; puštěný u brány neposlechne', () => {
    const s = V.novaVyprava(7, 1)
    s.bitva = { druh: 'stihaci' }
    const b = V.bitvaVypravy(s)
    b.lode.find(l => l.id === V.LOVEC.id)!.stav = 'zajata'
    b.vysledek = { vitez: 'my', jak: 'zniceni' }
    V.poBitve(s, b, true)
    expect(s.udalost).toBe('zajatec')
    expect(s.korist.some(l => l.id === V.LOVEC.id)).toBe(false)
    expect(zvol(s, 'pustit')).toBe(true)
    expect(s.lovec.stav).toBe('dluzi')
    const lode = (x: StavVypravy): number => { const t = V.bitvaVypravy(x); return [...t.lode, ...t.zaloha, ...t.posily.flatMap(p => p.lode)].filter(l => l.strana === 'oni').length }
    const dluh = uBrany(), bez = uBrany()
    dluh.lovec.stav = 'dluzi'
    expect(V.nepritel(bez)[0].id).toBe(V.LOVEC.id)
    expect(V.nepritel(dluh).some(l => l.id === V.LOVEC.id)).toBe(false)
    expect(lode(dluh)).toBeLessThan(lode(bez))
  })
})

describe('Výprava: rozhodnutí', () => {
  it('každé jde provést, má dva hlasy a texty v obou jazycích', () => {
    for (const r of ROZHODNUTI) {
      expect(r.hlasy[0]).not.toBe(r.hlasy[1])
      for (const k of ['t', 'a', 'b']) expect(TEXTY[`vy.u.${r.id}.${k}`], `${r.id}.${k}`).toBeTruthy()
      for (const v of r.volby) {
        const s = V.novaVyprava(2, 1)
        Object.assign(s, { ruda: 300, palivo: 60, lide: 90, udalost: r.id, padli: ['Rorýs'] })
        while (s.lode.length < 4) V.pridejLod(s, 'dd-vichr')
        expect(zvol(s, v.id), `${r.id}.${v.id}`).toBe(true)
        expect(TEXTY[`vy.u.${r.id}.${v.id}`] && TEXTY[`vy.d.u.${r.id}.${v.id}.log`], `${r.id}.${v.id}`).toBeTruthy()
        expect(textZapisu(s.denik.at(-1)!)).not.toMatch(/^vy\./)
      }
    }
    for (const [k, v] of Object.entries(TEXTY)) { expect(v.cs, k).toBeTruthy(); expect(v.en, k).toBeTruthy() }
  })
})

describe('Výprava: cesta domů', () => {
  const doma = (obt: 0 | 1 | 2, h: Hrac, vidi: boolean): number => Array.from({ length: 6 }, (_, i) => projed(300 + i * 41, obt, h, vidi)).filter(s => s.konec?.vyhra).length
  it('kdo jen posílá lodě proti sobě, nedoletí', () => { expect(doma(1, 'naivni', false)).toBeLessThanOrEqual(1) }, 120_000)
  it('schopný velitel doletí většinou a deník vždy dává smysl', () => {
    expect(doma(1, { um: 1, sum: 0 }, true)).toBeGreaterThanOrEqual(4)
    const s = projed(77, 0, STYL.kapitani, false)
    for (const z of s.denik) expect(textZapisu(z), z.klic).not.toMatch(/^vy\.|\{\w\}/)
  }, 180_000)
})
