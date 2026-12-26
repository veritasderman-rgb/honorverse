/** Věty na mapě systému: rozkazy, kontakty, střet a hlášení štábu. */
import type { Vec3 } from '../jadro/typy'
import { STRET, SVETLO } from '../system/cisla'
import type { Kontakt, PredpovedPlavby, RozkazPlavby, StavSystemu, Stret, Teleso, UdalostPlavby, Uskupeni } from '../system/typy'
import type { Vychodisko } from '../system'
import { stari } from '../scena/system/texty'
import { postava } from './data'
import { lodi, sklonuj } from './pomoc'

export { stari }
export const cislo = (x: number, mist = 1) => String(+x.toFixed(mist)).replace('.', ',')
/** hodiny lidsky: „za 40 min“, „za 2,5 h“ */
export const zaHodin = (h: number) => (h < 0.04 ? 'hned' : h < 0.95 ? `za ${Math.max(5, Math.round((h * 60) / 5) * 5)} min` : `za ${cislo(Math.round(h * 2) / 2)} h`)
export const pocetLodi = (u: Pick<Uskupeni, 'svazy'>) => u.svazy.reduce((a, s) => a + s.lodi, 0)
export const delka = (v: Vec3) => Math.hypot(...v)
export const vzdal = (a: Vec3, b: Vec3) => Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2])
export const najdiTeleso = (s: StavSystemu, id: string) => s.telesa.find(t => t.id === id)
export const sila = (k: Pick<Kontakt, 'lodi'>) => !k.lodi ? 'Neznámá síla' : k.lodi[0] === k.lodi[1] ? lodi(k.lodi[0]) : `${k.lodi[0]} až ${lodi(k.lodi[1])}`
export const kdeAsi = (k: Kontakt): Vec3 => k.videno.map((x, i) => x + k.rychlost[i] * k.stari) as Vec3

/** Co uskupení právě dělá, na kartu a do pruhu rozkazu. */
export function rozkazText(u: Uskupeni, s: StavSystemu): string {
  const r = u.rozkaz, t = r && 'teleso' in r ? najdiTeleso(s, r.teleso)?.jmeno ?? '' : ''
  if (u.rozhazene > 0 && !r) return 'Řadí se po boji'
  if (!r) return delka(u.rychlost) < 0.3 ? 'Stojí, čeká na rozkaz' : 'Letí setrvačností'
  switch (r.typ) {
    case 'let': return 'Letí na místo'
    case 'stret': return 'Jde do střetu'
    case 'vyhnout': return 'Uhýbá'
    case 'zakryt': return `Do zákrytu, ${t}`
    case 'tise': return 'Tichá plavba, motory vypnuté'
    case 'doplnit': return `Doplňuje, ${t}`
    case 'miny': return 'Klade miny'
    case 'majak': return `K průchodu, ${t}`
  }
}

/** Proti hlavním silám: kolik hodin zbývá do jejich příchodu a kdy nás s tímhle rozkazem dostihnou (null = nedostihnou). */
export interface HlavniSily { zbyva: number; dostihnou: number | null; /** přelet jejich příchodem končí */ konec?: boolean }
/** Nestihneme to? Věta na tlačítko a k cíli; prázdná = v pořádku nebo se neví. */
export function pozde(prilet: number | null, h: HlavniSily, typ: RozkazPlavby['typ']): string {
  if (prilet === null || typ === 'stret' || typ === 'vyhnout') return ''
  const chyti = (!!h.konec && h.zbyva > 0) || (h.dostihnou !== null && h.dostihnou < prilet)
  // „těsně“ je nejvýš hodina po nich; kdo přiletí později, má je už v zádech
  if (h.zbyva > 0) return prilet <= h.zbyva ? '' : `${typ !== 'majak' ? 'pozdě' : chyti ? 'nestihneme' : prilet - h.zbyva <= 1 ? 'jen těsně' : 'až po nich'}, hlavní síly ${zaHodin(h.zbyva)}`
  return chyti ? `${typ === 'majak' ? 'nestihneme' : 'pozdě'}, dostihnou nás asi ${zaHodin(h.dostihnou!)}` : ''
}
/** Vyjde tahle cesta z pronásledování? Mluví o celém plánu až k Majáku, ne jen o prvních hodinách. */
export function vyhled(v: Vychodisko, zbyva: number): { text: string; dobre: boolean } {
  if (v.id === 'bit') return { text: v.vyjde ? 'Skončí to bitvou.' : 'Podle předpovědi je nechytíme.', dobre: v.vyjde }
  if (v.vyjde) { const rezerva = zbyva - (v.celkem?.hodin ?? 0); return { text: rezerva < 1 ? `Vyjde to jen těsně, hlavní síly ${zaHodin(zbyva)}.` : 'Podle předpovědi to vyjde.', dobre: true } }
  if (v.predpoved.dostihnou !== null) return { text: `Nevyjde to, dostihnou nás ${zaHodin(v.predpoved.dostihnou)}.`, dobre: false }
  if (v.poLhute) return { text: `${v.id === 'schovat' ? 'Schovávání spálí lhůtu, hlavní' : 'Nestihneme to, hlavní'} síly dorazí ${zaHodin(zbyva)}.`, dobre: false }
  return { text: 'Podle předpovědi to nevyjde.', dobre: false }
}
/** Cena celého plánu: u úkrytu zvlášť schování a zvlášť všechno až k Majáku. */
export function cenaCesty(v: Vychodisko): string {
  const ted = Math.round((v.ukryt ?? v.predpoved).palivo)
  return v.id === 'schovat' && v.celkem ? `palivo −${ted} na úkryt, celkem asi −${Math.round(v.celkem.palivo)}` : `palivo −${Math.round(v.predpoved.palivo)}`
}
/** Odkud přiletíme, když se dráhy potkají: strana a výška dohromady. Meze jsou stejné jako v pravidlech střetu. */
function odkud(vz: Vec3, jejich: Vec3): string {
  const d = delka(vz) || 1, o = vz.map(x => -x / d) as Vec3, vj = delka(jejich)
  const k = vj > 0.7 ? (o[0] * jejich[0] + o[1] * jejich[1] + o[2] * jejich[2]) / vj : 1
  const strana = k > 0.45 ? 'čelem' : k < -0.45 ? 'zezadu' : 'z boku', vyska = o[1] > 0.5 ? 'shora' : o[1] < -0.5 ? 'zdola' : ''
  return vyska ? (strana === 'čelem' ? vyska : `${vyska} ${strana}`) : strana
}
export const KOL = { prulet: STRET.kolPrulet, souboj: STRET.kolSouboj, prepadeni: STRET.kolPrepadeni }
/** Co z plánovaného střetu bude v bitvě. */
export function vetaSetkani(p: PredpovedPlavby, k: Kontakt): { nadpis: string; veta: string; rada: string; odkud: string } | null {
  const s = p.setkani; if (!s) return null
  // rychlost při setkání se odečte z dráhy; za jejím koncem stačí směr, kterým letíme
  const n = Math.max(1, Math.min(p.draha.length - 1, Math.round(s.hodin * 24))), a = p.draha[n - 1], b = p.draha[n] ?? a
  const vz = s.hodin <= 3 ? b.map((x, i) => (x - a[i]) * 24 - k.rychlost[i]) as Vec3 : kdeAsi(k).map((x, i) => x + k.rychlost[i] * s.hodin - p.draha[0][i]) as Vec3
  const o = odkud(vz, k.rychlost)
  return s.druh === 'prulet'
    ? { odkud: o, nadpis: 'Průlet', veta: `Přiletíš jim ${o}, čtyři kola a jste od sebe.`, rada: 'V rychlosti se hůř míří. Oběma.' }
    : { odkud: o, nadpis: 'Souboj', veta: `Přiletíš jim ${o} a srovnáš s nimi rychlost.`, rada: `Bojuje se až ${KOL.souboj} kol a utéct se nedá.` }
}
const UHEL: Record<Stret['uhel'], string> = { celne: 'Letíte proti sobě.', zboku: 'Máš je z boku, letí v pochodové řadě.', zezadu: 'Jsi jim v zádech.', shora: 'Jsi nad nimi. Strop mají slabší.', zdola: 'Jsi pod nimi. Dno mají slabší.' }
export function popisStretu(s: StavSystemu, st: Stret): { nadpis: string; vety: string[] } {
  const t = st.teleso ? najdiTeleso(s, st.teleso) : null
  return {
    nadpis: st.druh === 'prulet' ? 'Průlet' : st.druh === 'souboj' ? 'Souboj' : st.prekvapeny === 'hrac' ? 'Přepadli nás' : 'Ze zálohy',
    vety: [
      st.prekvapeny === 'hrac' ? 'Uviděli jsme je pozdě, na rozestavení není čas.' : UHEL[st.uhel],
      st.prekvapeny === 'souper' ? 'Vědí o nás teprve chvíli, seřadit se nestihnou.' : '',
      st.druh === 'prulet' ? 'Čtyři kola a jste od sebe. V rychlosti se hůř míří.' : `Bojuje se až ${KOL[st.druh]} kol.`,
      t?.druh === 'pas' ? 'Kolem jsou kameny, dá se za ně schovat.' : t?.druh === 'stanice' ? `Uprostřed je ${t.jmeno}.` : '',
      st.miny.length ? 'Kolem leží miny.' : '',
    ].filter(Boolean),
  }
}

export interface Hlaseni { klic: number; text: string; kdo?: string; druh: 'nasi' | 'jejich' | 'nic' }
export const vSvetelnychMinutach = (d: number) => sklonuj(Math.max(1, Math.round(d)), 'světelná minuta', 'světelné minuty', 'světelných minut')
/** Hlášení štábu k události hodiny. null = nic neříkat. */
export function hlaseni(u: UdalostPlavby, s: StavSystemu, kontakty: Kontakt[]): Omit<Hlaseni, 'klic'> | null {
  const jm = (id: string) => s.uskupeni.find(x => x.id === id)
  switch (u.typ) {
    case 'kontakt': {
      const k = kontakty.find(x => x.id === u.id); if (!k) return null
      const d = Math.min(...s.uskupeni.filter(x => x.strana === 'hrac').map(x => vzdal(x.poloha, k.videno)))
      const t = s.telesa.filter(x => x.druh !== 'slunce' && x.druh !== 'pas').sort((a, b) => vzdal(a.poloha, k.videno) - vzdal(b.poloha, k.videno))[0]
      return { druh: 'jejich', text: `${u.novy ? 'Nový kontakt' : 'Zase je vidíme'}, ${sila(k).toLowerCase()}${Number.isFinite(d) ? `, ${vSvetelnychMinutach(d)} od nás` : ''}.${t && vzdal(t.poloha, k.videno) < 5 ? ` Nejblíž je ${t.jmeno}.` : ''}` }
    }
    case 'ztracen': return { druh: 'jejich', text: 'Ztratili jsme je z dohledu. Od teď jen odhadujeme.' }
    case 'stret': return null
    case 'miny': {
      const x = jm(u.uskupeni)
      return x?.strana === 'hrac'
        ? { druh: 'jejich', text: `${x.jmeno === 'Flotila' ? 'Flotila vletěla' : `Uskupení ${x.jmeno} vletělo`} do min. ${u.ztraty ? `Přišli jsme o ${sklonuj(u.ztraty, 'loď', 'lodě', 'lodí')}.` : 'Beze ztrát.'}` }
        : { druh: 'nasi', text: `Vletěli do našich min. ${u.ztraty ? `Přišli o ${sklonuj(u.ztraty, 'loď', 'lodě', 'lodí')}.` : 'Beze ztrát.'}` }
    }
    case 'doplneno': return { druh: 'nasi', text: `Doplněno. ${najdiTeleso(s, u.teleso)?.jmeno ?? ''}` }
    case 'prosel': return { druh: 'nasi', text: 'Prošli jsme. Maják je za námi.' }
    case 'zprava': { const p = postava(u.kdo); return { druh: p.strana === 'jejich' ? 'jejich' : 'nasi', kdo: p.jmeno, text: u.text } }
  }
}
export const svetloZa = (d: number) => d / SVETLO

const DRUH: Record<Teleso['druh'], string> = { slunce: 'Slunce', planeta: 'Planeta', mesic: 'Měsíc', pas: 'Pás kamení', stanice: 'Stanice', majak: 'Maják', vrak: 'Vrak' }
export const druhTelesa = (t: Teleso) => DRUH[t.druh]
/** Co těleso dovolí, jednou větou. */
export function vetaTelesa(t: Teleso): string {
  switch (t.druh) {
    case 'slunce': return 'Přes slunce nikdo nevidí. Ani my.'
    case 'planeta': return 'Kdo zatočí za ní, toho nikdo neuvidí.'
    case 'mesic': return 'Malý zákryt, na jednu flotilu stačí.'
    case 'pas': return 'Mezi kameny nás uvidí na poloviční dálku.'
    case 'stanice': return t.drzi === 'souper' ? 'Drží ji soupeř.' : t.drzi === 'hrac' ? 'Je naše a dívá se za nás.' : 'Nepatří nikomu.'
    case 'majak': return t.vede === 'zpet' ? 'Tudy jsme přiletěli, zpátky se nedá.' : t.drzi === 'souper' ? 'Je zavřený. Kdo u něj zastaví a má klid, ten ho rozsvítí.' : 'Svítí. Projít se dá jen pomalu.'
    case 'vrak': return 'Dá se z něj něco vzít.'
  }
}
