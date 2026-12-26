/** Střet na mapě → zadání taktické bitvy a zpátky. Ztráty počítají pravidla tažení, tady se neopakují. */
import { LODI_VE_SVAZU, MORALKA, TRIDY } from '../jadro/data'
import { nahoda, smichej } from '../jadro/nahoda'
import { SESTAVY } from '../jadro/sestavy'
import type { Hladina, NebeBitvy, SestavaSvazu, StavBitvy, Strana, Trida, Vec3, ZadaniMise } from '../jadro/typy'
import { POSTAVY } from '../pribeh/postavy'
import { jeMlhovina, vzhled, type DruhHvezdy } from '../scena/system/vzhled'
import { rada } from '../pribeh/pomoc'
import { vytvorTazeni } from '../tazeni'
import type { MisePribehu, Pribeh, StavTazeni, SvazTazeni } from '../tazeni/typy'
import { CLUNY, CLUNY_VITEZ, NABOJE, STRET } from './cisla'
import { sila } from './flotily'
import { zrychleni } from './pohyb'
import { pocetLodi } from './svetlo'
import type { StavSystemu, Stret, Uskupeni } from './typy'
import { delka, krat, minus, plus, skal, smer, vzdal } from './vektor'
import { druha, klicKlidu, kopie, type StavPlavby } from './vnitrek'

const najdi = (s: StavSystemu, id: string) => s.uskupeni.find((u) => u.id === id)

/** Průlet, nebo souboj podle vzájemné rychlosti; kdo si průlet objednal, dostane ho i při menší. */
export const druhPodle = (rychlost: number, chtelPrulet: boolean): 'prulet' | 'souboj' => (rychlost >= (chtelPrulet ? STRET.pruletRozkaz : STRET.prulet) ? 'prulet' : 'souboj')
/** Na jakou dálku si dvě uskupení vymění palbu: čím rychleji se míjejí, tím dřív začnou, jinak by se minula beze slova. */
export const dalkaStretu = (rychlost: number) => Math.min(STRET.dalkaNejvys, STRET.dalka + Math.max(0, rychlost - STRET.prulet) * STRET.dalkaZaRychlost)

/** Popíše střet dvou uskupení, která se právě potkala. */
export function popisStretu(s: StavPlavby, h: Uskupeni, c: Uskupeni, poloha: Vec3, t: number): Stret {
  const vz = minus(h.rychlost, c.rychlost), rychlost = delka(vz)
  const od = (strana: Strana, kdo: string) => { const o = s.vnitrek.videnoOd[`${strana}:${kdo}`]; return o === undefined ? 0 : t - o }
  const vHrac = od('hrac', c.id), vSouper = od('souper', h.id)
  const prekvapeny: Strana | null = vHrac < STRET.prekvapeni && vSouper >= STRET.prekvapeni ? 'hrac' : vSouper < STRET.prekvapeni && vHrac >= STRET.prekvapeni ? 'souper' : null
  // odkud hráč přilétá, když soupeř kouká ve směru letu; stojící soupeř kouká na toho, koho čeká
  const odkud = rychlost > 0.3 ? smer(krat(vz, -1)) : smer(minus(h.poloha, c.poloha))
  let uhel: Stret['uhel'] = 'celne'
  if (Math.abs(odkud[1]) > 0.5) uhel = odkud[1] > 0 ? 'shora' : 'zdola'
  else if (delka(c.rychlost) > 0.7) { const k = skal(odkud, smer(c.rychlost)); uhel = k > 0.45 ? 'celne' : k < -0.45 ? 'zezadu' : 'zboku' }
  else if (prekvapeny === 'souper') uhel = 'zboku'
  const teleso = s.telesa.filter((x) => vzdal(x.poloha, poloha) < x.polomer + 1.2).sort((a, b) => vzdal(a.poloha, poloha) - a.polomer - vzdal(b.poloha, poloha) + b.polomer)[0]
  return {
    id: `b${++s.vnitrek.citac}`, hrac: h.id, souper: c.id, poloha, rychlost: +rychlost.toFixed(2), uhel, prekvapeny,
    druh: druhPodle(rychlost, h.rozkaz?.typ === 'stret' && !!h.rozkaz.prulet) === 'prulet' ? 'prulet' : prekvapeny ? 'prepadeni' : 'souboj',
    teleso: teleso?.id ?? null, miny: s.miny.filter((m) => vzdal(m.poloha, poloha) < m.polomer + 0.8).map((m) => m.id),
  }
}

/** Zastupuje admirála tam, kde uskupení vlajkovou loď nemá: jeho pád láme morálku uskupení. */
const PORADI: Trida[] = ['bitevni', 'krizniky', 'fregaty', 'torpedovci', 'stihaci', 'transporty']
const vedouci = (z: SvazTazeni[]) => z.find((x) => x.vlajkova) ?? z.slice().sort((a, b) => PORADI.indexOf(a.trida) - PORADI.indexOf(b.trida) || b.lodi - a.lodi)[0]
const mez = (x: number, m: number) => Math.max(-m, Math.min(m, Math.round(x)))

function strana(s: StavPlavby, u: Uskupeni, kdo: Strana): SestavaSvazu[] {
  const z = u.svazy.filter((x) => x.lodi > 0), v = vedouci(z)
  const moralka = Math.max(45, Math.min(100, MORALKA.start + (kdo === 'hrac' ? s.vnitrek.moralka : 0) - (u.naboje < 20 ? 8 : 0) - (u.rozhazene > 0 ? 8 : 0)))
  return rada(z.map((x) => ({ ...x, vlajkova: x === v })), [0, 490]).map((x) => ({
    ...x, moralka, ...(kdo === 'hrac' && s.vnitrek.rysy?.[x.id!] ? { vylepseni: [...(x.vylepseni ?? []), ...s.vnitrek.rysy[x.id!]] } : {}), zasoba: +(u.naboje / u.maxNaboje).toFixed(2), poloha: [mez(x.poloha[0], 620), Math.max(470, Math.min(700, x.poloha[1]))] as [number, number],
    // bez náhradního id z příběhu: kousek zná jen postava
    ...(x.velitel && !POSTAVY[x.velitel] ? { velitel: undefined, kousek: undefined } : {}),
  }))
}

/** Co je z místa střetu vidět na obloze: jen u generovaných systémů, tažení má svá skutečná místa. Vzhled bere z téže funkce jako mapa. */
export function nebeStretu(s: StavSystemu, poloha: Vec3): NebeBitvy | undefined {
  if (!s.id.startsWith('gen:')) return undefined
  const r2 = (x: number) => Math.round(x * 100) / 100, dal = (t: { poloha: Vec3; polomer: number }) => Math.max(0.2, vzdal(t.poloha, poloha) - t.polomer)
  const podle = (druh: string) => s.telesa.filter((t) => t.druh === druh).sort((a, b) => dal(a) - dal(b))
  const planety = podle('planeta'), mesice = podle('mesic'), hlavni = planety[0] ?? mesice[0]
  if (!hlavni && !podle('pas').length) return undefined
  const [v, id] = hlavni ? vzhled(hlavni, s) : ['pas' as const, `${s.seed}`], druh = v === 'mesic' ? 'mrtvy' : v
  if (druh !== 'plynny' && druh !== 'ledovy' && druh !== 'poustni' && druh !== 'oceansky' && druh !== 'lavovy' && druh !== 'mrtvy' && druh !== 'pas') return undefined
  const slunce = podle('slunce'), velke = slunce.slice().sort((a, b) => b.polomer - a.polomer)[0]
  // vzhled měsíce se skutečným jménem by na mapě byl skutečný, tady umíme jen vymyšlené
  const vedle = mesice.filter((t) => t !== hlavni && vzhled(t, s)[1] === `${s.seed}-${t.id}`).slice(0, 2)
  return {
    druh, id, blizko: hlavni ? r2(Math.exp(-dal(hlavni) / (5 + hlavni.polomer * 4))) : 0,
    ...(velke ? { slunce: { druh: slunce.length > 1 ? 'dvojhvezda' : (vzhled(velke, s)[1] as DruhHvezdy), velikost: r2(Math.min(1, (velke.polomer / dal(velke)) * 2.5)) } } : {}),
    ...(vedle.length ? { mesice: vedle.map((t) => ({ id: `${s.seed}-${t.id}`, velikost: r2(Math.max(1.3, Math.min(4, 2.2 * Math.sqrt((t.polomer / dal(t)) * 57.3)))) })) } : {}),
    ...(jeMlhovina(s.id) ? { mlhovina: `${s.seed}` } : {}),
  }
}

export function zadaniStretu(stav: StavSystemu, st: Stret): ZadaniMise {
  const s = stav as StavPlavby, h = najdi(s, st.hrac), c = najdi(s, st.souper)
  if (!h || !c) throw new Error(`Střet ${st.id}: uskupení už tu není`)
  const seed = smichej(s.seed, s.hodina * 977 + Number(st.id.slice(1)) * 31), r = nahoda(seed), prulet = st.druh === 'prulet'
  let hrac = strana(s, h, 'hrac'), souper = strana(s, c, 'souper').map((x) => ({ ...x, poloha: [-x.poloha[0], -x.poloha[1]] as [number, number] }))
  const sestavy: Partial<Record<Strana, string>> = {}
  // kdo je překvapený nebo ho berou zezadu či z boku, letí tak, jak zrovna letěl: v řadě za sebou
  const pochod = (z: SestavaSvazu[], k: 1 | -1, naruby: boolean) => {
    const p = z.slice().sort((a, b) => Number(!!a.vlajkova) - Number(!!b.vlajkova) || TRIDY[b.trida].let - TRIDY[a.trida].let)
    return z.map((x) => { const i = p.indexOf(x), kus = p.length > 1 ? i / (p.length - 1) : 0.5; return { ...x, poloha: [((i % 3) - 1) * 130, k * Math.round(naruby ? 700 - kus * 220 : 480 + kus * 220)] as [number, number] } })
  }
  if (st.prekvapeny === 'hrac') hrac = pochod(hrac, 1, st.uhel === 'celne')
  // vlastní sestavu hráče (vlastni-1…3) zná jen rozhraní, to ji použije samo
  else if (Object.hasOwn(SESTAVY, h.sestava)) sestavy.hrac = h.sestava
  if (st.uhel === 'zezadu') souper = pochod(souper, -1, true)
  else if (st.uhel === 'zboku' || st.prekvapeny === 'souper') souper = pochod(souper, -1, false)
  else if (st.uhel === 'celne' && Object.hasOwn(SESTAVY, c.sestava)) sestavy.souper = c.sestava
  // shora: soupeř je pod námi, zdola: nad námi; stíhači si výšku drží
  if (st.uhel === 'shora' || st.uhel === 'zdola') souper = souper.map((x) => (x.trida === 'stihaci' ? x : { ...x, hladina: (st.uhel === 'shora' ? -1 : 1) as Hladina }))
  // přepadená flotila má nepřítele i z boku
  if (st.prekvapeny === 'hrac' && !prulet) {
    const bok = r() < 0.5 ? -1 : 1
    let kolik = 0
    souper = souper.map((x) => (!x.vlajkova && kolik < 1 && (x.trida === 'stihaci' || x.trida === 'krizniky') ? (kolik++, { ...x, poloha: [bok * 610, 60] as [number, number] }) : x))
  }
  const t = s.telesa.find((x) => x.id === st.teleso)
  const pole: NonNullable<ZadaniMise['pole']> = []
  if (t?.druh === 'pas') for (let i = 0; i < 5; i++) pole.push({ poloha: [mez(-460 + i * 230 + (r() - 0.5) * 120, 650), mez((r() - 0.5) * 620, 320)], hladina: (Math.floor(r() * 3) - 1) as Hladina, polomer: Math.round(90 + r() * 45) })
  else if (t && (t.druh === 'mesic' || t.druh === 'vrak')) pole.push({ poloha: [mez((r() - 0.5) * 700, 400), mez((r() - 0.5) * 300, 200)], hladina: 0, polomer: 110 })
  const miny: NonNullable<ZadaniMise['miny']> = []
  for (const id of st.miny.slice(0, 2)) {
    const m = s.miny.find((x) => x.id === id)
    if (!m) continue
    const z = m.strana === 'hrac' ? 1 : -1, x = Math.round((r() - 0.5) * 300)
    for (const k of [-1, 1]) miny.push({ strana: m.strana, poloha: [x + k * 170, z * 130], hladina: 0, polomer: 95, sila: +m.sila.toFixed(2), odhalene: m.odhalene })
  }
  const jeStanice = !prulet && t?.druh === 'stanice', maxKol = prulet ? STRET.kolPrulet : st.druh === 'prepadeni' ? STRET.kolPrepadeni : STRET.kolSouboj
  const lodi = pocetLodi(h), nejvys = Math.max(3, Math.ceil(lodi * (prulet ? 0.12 : 0.25))), vudce = souper.find((x) => x.vlajkova)
  const jmeno = { prulet: 'Průlet', souboj: 'Střet', prepadeni: st.prekvapeny === 'hrac' ? 'Přepadení' : 'Ze zálohy' }[st.druh]
  const civiliste = hrac.filter((x) => x.trida === 'transporty'), nebe = nebeStretu(s, st.poloha)
  return {
    id: `system-${s.id}-${st.id}`.replace(/[^a-z0-9-]/g, '-'), nazev: `${jmeno}: ${c.jmeno}`, misto: s.misto, obtiznost: s.obtiznost, seed: seed % 1_000_000, maxKol,
    hrac, souper, stanice: { rezim: jeStanice ? 'sporna' : 'zadna', drzi: jeStanice ? t!.drzi ?? null : null },
    ...(pole.length ? { pole } : {}), ...(miny.length ? { miny } : {}), ...(prulet ? { prulet: { rychlost: +Math.min(1, st.rychlost / 11).toFixed(2) } } : {}), ...(st.prekvapeny ? { prekvapeny: st.prekvapeny } : {}), sestavy, ...(nebe ? { nebe } : {}),
    cile: [
      { id: 'prezit', text: prulet ? 'Proletět' : `Vydržet do konce ${maxKol}. kola, nebo soupeře rozprášit`, hlavni: true, cil: { druh: 'prezit', kol: maxKol } },
      ...(vudce ? [{ id: 'vudce', text: `Vyřadit svaz ${vudce.jmeno}, velí se z něj`, hlavni: false, cil: { druh: 'znicit' as const, svazy: 'vlajkova' as const } }] : []),
      ...(civiliste.length ? [{ id: 'civiliste', text: civiliste.length > 1 ? 'Žádný konvoj nesmí zmizet celý' : `${civiliste[0].jmeno} musí přežít`, hlavni: false, cil: { druh: 'prezit' as const, kol: maxKol, svazy: civiliste.map((x) => x.id!) } }] : []),
      { id: 'ztraty', text: `Ztratit nejvýš ${nejvys} ${nejvys < 5 ? 'lodě' : 'lodí'}`, hlavni: false, cil: { druh: 'ztraty', nejvys } },
    ],
    zvraty: [], zamer: s.vnitrek.mysl.poslani[c.id]?.ukol === 'hlida' ? 'obrana' : civiliste.length ? 'lov' : 'utok',
  }
}

/** Hráč průletu uhne, když ho včas viděl, má palivo a jeho lodě nejsou línější než soupeřovy. */
export function vyhnoutStretu(stav: StavSystemu, st: Stret): StavSystemu | null {
  const h = najdi(stav, st.hrac), c = najdi(stav, st.souper)
  if (!h || !c || stav.stret?.id !== st.id || st.druh !== 'prulet' || st.prekvapeny === 'hrac' || h.rozhazene > 0 || h.palivo < STRET.uhybPalivo || h.rozkaz?.typ === 'stret') return null
  if (zrychleni(h) < zrychleni(c) * 0.99) return null
  const s = kopie(stav), u = najdi(s, st.hrac)!
  u.palivo -= STRET.uhybPalivo
  dalsiStret(s, st, STRET.klidPrulet)
  return s
}
function dalsiStret(s: StavPlavby, st: Stret, klid: number) {
  s.vnitrek.klid[klicKlidu(st.hrac, st.souper)] = s.hodina + klid
  s.stret = s.vnitrek.fronta.shift() ?? null
}

/** Pravidla tažení použitá na jedno uskupení: opozdilci, zkušenost, smrt velitele, zbytek vlajkového svazu. */
function poBitve(svazy: SvazTazeni[], b: StavBitvy, seed: number): { svazy: SvazTazeni[]; padli: string[]; volni: string[] } {
  const mise = { id: 'stret', cislo: 1, kapitola: 'saturn', nazev: '', misto: 'saturn', popisek: '', uvod: [], ukol: [], rada: '', mist: 99, zadani: () => { throw new Error('jen vyhodnocení') }, poVyhre: [], poProhre: [], prohraPokracuje: true, odmena: { ocel: 0 } } as MisePribehu
  const pribeh: Pribeh = { nazev: '', prolog: [], postavy: {}, pocatecni: [], mise: [mise], konce: [] }
  const stav: StavTazeni = { verze: 1, seed, obtiznost: b.obtiznost, osloveni: 'Admirále', dalsi: 0, flotila: svazy, padli: [], ocel: 0, moralka: 0, priznaky: {}, historie: [], konec: null }
  const po = vytvorTazeni(pribeh).uzavri(stav, b, svazy.map((x) => x.id), b.kolo).stav, melVlajku = svazy.some((x) => x.vlajkova)
  const ano = (p: string) => Object.keys(po.priznaky).filter((k) => k.startsWith(p) && po.priznaky[k]).map((k) => k.slice(p.length))
  return { svazy: melVlajku ? po.flotila : po.flotila.map((x) => (x.vlajkova ? { ...x, vlajkova: false } : x)), padli: ano('padl_'), volni: ano('volny_') }
}

/** Podíl původní síly, pod kterým je uskupení soupeře rozbité. */
export const ROZBITE = 0.4
export function vysledekStretu(stav: StavSystemu, st: Stret, bitva: StavBitvy): StavSystemu {
  const s = kopie(stav), h = najdi(s, st.hrac), c = najdi(s, st.souper), prulet = st.druh === 'prulet'
  if (!h || !c) return dalsiStret(s, st, 0), s
  const seed = smichej(s.seed, s.hodina * 131 + Number(st.id.slice(1)))
  const vlajka = h.svazy.find((x) => x.vlajkova), bv = vlajka && bitva.svazy.find((x) => x.id === vlajka.id), vlajkaPadla = !!bv && bv.lode.every((l) => l <= 0)
  const otoceno: StavBitvy = {
    ...bitva, svazy: bitva.svazy.map((x) => ({ ...x, strana: druha[x.strana] })), mise: undefined,
    konec: bitva.konec && { ...bitva.konec, vitez: bitva.konec.vitez === 'nikdo' ? 'nikdo' : druha[bitva.konec.vitez] },
  }
  const nase = poBitve(h.svazy, bitva, seed), jejich = poBitve(c.svazy, otoceno, seed + 1)
  const cluny: Record<string, number> = {}, vycisteno = sila(jejich.svazy) < (s.vnitrek.zaklad[c.id] ?? 0) * ROZBITE
  for (const x of nase.svazy) { const n = Math.floor((h.svazy.find((y) => y.id === x.id)!.lodi - x.lodi) * (vycisteno ? CLUNY_VITEZ : CLUNY)); if (n > 0) cluny[x.id] = n }
  if (!prulet && Object.keys(cluny).length) s.vnitrek.cluny = [...(s.vnitrek.cluny ?? []).filter((x) => x.uskupeni !== h.id), { uskupeni: h.id, do: s.hodina, svazy: cluny }]
  h.svazy = nase.svazy; c.svazy = jejich.svazy
  s.vnitrek.padli.push(...nase.padli)
  // velitel, který o svaz přišel, ale žije, přejde k jinému uskupení
  for (const kdo of nase.volni) { const x = s.uskupeni.flatMap((u) => (u.strana === 'hrac' ? u.svazy : [])).filter((y) => !y.velitel).sort((a, b) => b.lodi / LODI_VE_SVAZU[b.trida] - a.lodi / LODI_VE_SVAZU[a.trida])[0]; if (x) x.velitel = kdo }
  const utrata = (prulet ? NABOJE.prulet : NABOJE.souboj) * Math.min(1, bitva.kolo / Math.max(1, bitva.maxKol))
  for (const u of [h, c]) { u.naboje = Math.max(0, Math.round(u.naboje - utrata)); u.rozhazene = 1; u.tise = false }
  if (!prulet) {
    // boj srovnal rychlosti: těžší flotila určuje, kam se to celé sune
    const a = sila(h.svazy), b = sila(c.svazy), v = a + b > 0 ? plus(krat(h.rychlost, a / (a + b)), c.rychlost, b / (a + b)) : h.rychlost
    h.rychlost = v; c.rychlost = v
  }
  for (const [kdo, u] of [['hrac', c], ['souper', h]] as const) { const k = s.kontakty[kdo].find((x) => x.id === u.id); if (k) { const n = pocetLodi(u); k.lodi = [n, n] } }
  // střet je za námi: rozkaz „na něj“ končí, ať se flotila nerozletí znovu na zbytky a může posbírat čluny
  if (h.rozkaz?.typ === 'stret' && h.rozkaz.cil === c.id) h.rozkaz = null
  dalsiStret(s, st, prulet ? STRET.klidPrulet : STRET.klidSouboj)
  s.uskupeni = s.uskupeni.filter((u) => u.svazy.length > 0)
  uklid(s)
  if (vlajkaPadla || !s.uskupeni.some((u) => u.strana === 'hrac')) konec(s, vlajkaPadla ? 'zniceni' : undefined)
  return s
}
/** Od jaké převahy podle síly nechá hráč bitvu na štábu a soupeř přemýšlí, jestli se vůbec bít. */
export const PREVAHA = 4
export function prevaha(stav: StavSystemu, st: Stret): number {
  const h = najdi(stav, st.hrac), c = najdi(stav, st.souper)
  return h && c ? sila(h.svazy) / Math.max(0.05, sila(c.svazy)) : 0
}
/** Co udělá beznadějně slabší soupeř: Ragna se bije vždycky, Rada má na kapitulaci formulář, ostatní vezmou nohy na ramena, když je nikdo nezaskočil. null = tak slabý není. */
export function reakceSlabeho(stav: StavSystemu, st: Stret): 'bojuje' | 'vzda' | 'prchne' | null {
  if (prevaha(stav, st) < PREVAHA) return null
  const povaha = (stav as StavPlavby).vnitrek.mysl.poslani[st.souper]?.povaha
  return !povaha || povaha === 'ragna' ? 'bojuje' : povaha === 'rada' || st.prekvapeny === 'souper' ? 'vzda' : 'prchne'
}
/** Střet, který skončil bez výstřelu. Kdo se vzdal, zmizí z mapy; kdo prchl, chvíli nepřekáží a už se nevnucuje. */
export function bezBoje(stav: StavSystemu, st: Stret, jak: 'vzda' | 'prchne'): StavSystemu {
  const s = kopie(stav), h = najdi(s, st.hrac), c = najdi(s, st.souper)
  dalsiStret(s, st, STRET.klidSouboj)
  if (!c) return s
  if (h?.rozkaz?.typ === 'stret' && h.rozkaz.cil === c.id) h.rozkaz = null
  if (jak === 'vzda') s.uskupeni = s.uskupeni.filter((u) => u !== c)
  else { c.rozkaz = { typ: 'vyhnout', koho: st.hrac }; const p = s.vnitrek.mysl.poslani[c.id]; if (p) p.ukol = 'ustup' }
  uklid(s)
  return s
}
/** Smaže, co patřilo uskupením, která už nejsou. */
export function uklid(s: StavPlavby) {
  const ziji = new Set(s.uskupeni.map((u) => u.id)), v = s.vnitrek
  for (const id of Object.keys(v.stopy)) if (!ziji.has(id)) delete v.stopy[id]
  for (const id of Object.keys(v.mysl.poslani)) if (!ziji.has(id)) delete v.mysl.poslani[id]
  for (const kdo of ['hrac', 'souper'] as const) s.kontakty[kdo] = s.kontakty[kdo].filter((k) => ziji.has(k.id))
  v.fronta = v.fronta.filter((x) => ziji.has(x.hrac) && ziji.has(x.souper))
  if (s.stret && !(ziji.has(s.stret.hrac) && ziji.has(s.stret.souper))) s.stret = v.fronta.shift() ?? null
}
export function konec(s: StavPlavby, vysledek?: 'prosli' | 'zniceni' | 'odrizli') {
  s.konec = { vysledek: vysledek ?? (s.proslo.length ? 'prosli' : 'zniceni'), proslo: s.proslo.slice() }
  s.stret = null; s.vnitrek.fronta = []
}
