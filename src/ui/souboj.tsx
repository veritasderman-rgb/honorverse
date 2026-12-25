/** Souboj na dálku: výzva, pozvánka, čekání, zbývající čas při tahu a seznam rozehraných. Rozkazy a boj mají obrazovky společné s ostatní hrou. */
import { render } from 'preact'
import { useEffect, useState } from 'preact/hooks'
import type { Hra } from '../hra/hra'
import { MISTA, VELIKOSTI } from '../jadro/data'
import type { Misto, Velikost } from '../jadro/typy'
import { vytvorKlienta, type UlozenySouboj } from '../souboj/klient'
import { LHUTY, VETY, type DuvodKonce, type Lhuta, type NastaveniSouboje, type PohledSouboje, type Pozvanka as DataPozvanky } from '../souboj/typy'
import { lodi, lodiSestavy, sklonuj } from './pomoc'
import { Okno } from './zaklad'
import { zkopiruj } from './zaznamy'
import './styl.css'
import './souboj.css'

const JMENA_LHUT: Record<Lhuta, string> = { 600: '10 minut', 86400: 'Den', 259200: 'Tři dny' }
const NEJ_JMENO = 20
const popisBitvy = (n: NastaveniSouboje) => `${VELIKOSTI[n.velikost].jmeno}, ${MISTA[n.misto].jmeno}, na kolo ${JMENA_LHUT[n.lhuta].toLowerCase()}`
const cas = (ms: number) => {
  const s = Math.max(0, Math.ceil(ms / 1000)), h = Math.floor(s / 3600), m = Math.floor(s / 60) % 60
  return h >= 48 ? sklonuj(Math.floor(h / 24), 'den', 'dny', 'dní') : h ? `${h} h ${m} min` : `${m}:${String(s % 60).padStart(2, '0')}`
}
/** Zbývající čas podle hodin serveru; překresluje se sám, celá obrazovka kvůli tomu ne. */
function Zbyva({ hra, d }: { hra: Hra; d: PohledSouboje }) {
  const [, tik] = useState(0)
  useEffect(() => { const c = setInterval(() => tik((n) => n + 1), 1000); return () => clearInterval(c) }, [])
  if (d.termin === null) return null
  const ms = d.termin - Date.now() - hra.stav.dalka.posun
  return <time class={ms < 60_000 ? 'malo' : ''} role="timer">{ms > 0 ? cas(ms) : 'čas vypršel'}</time>
}

function Jmeno({ hodnota, zmena, potvrdit }: { hodnota: string; zmena: (j: string) => void; potvrdit: () => void }) {
  return (
    <label class="so-jmeno"><span>Tvoje jméno</span>
      <input type="text" value={hodnota} maxLength={NEJ_JMENO} autocomplete="nickname" spellcheck={false} enterkeyhint="go"
        onInput={(e) => zmena((e.target as HTMLInputElement).value)} onKeyDown={(e) => { if (e.key === 'Enter') potvrdit() }} />
    </label>
  )
}
const minuleJmeno = (hra: Hra) => hra.stav.dalka.ulozene.find((u) => u.jmeno)?.jmeno ?? ''
const platne = (j: string) => [...j.trim()].length >= 2

/** Věta z menu: na kolika bojištích se čeká na hráče. */
export function stavSouboju(u: UlozenySouboj[]): string {
  const bezi = u.filter((x) => x.faze !== 'konec'), tah = bezi.filter((x) => x.naTahu).length
  return tah ? (tah === 1 ? 'Jsi na tahu' : `Na tahu: ${tah}`) : bezi.length ? 'Čeká se na soupeře' : ''
}
const stavJednoho = (u: UlozenySouboj) => (u.faze === 'konec' ? 'Dohráno' : u.naTahu ? 'Jsi na tahu' : u.faze === 'ceka' ? 'Nikdo se nepřidal' : 'Čeká se')

/** Okno v menu: nová výzva a rozehrané souboje. */
export function OknoSouboj({ hra, zavrit }: { hra: Hra; zavrit: () => void }) {
  const k = hra.stav.dalka, a = hra.akce.dalka
  const [jmeno, setJmeno] = useState(() => minuleJmeno(hra))
  const [n, setN] = useState<NastaveniSouboje>({ velikost: hra.stav.nastaveni.velikost, misto: hra.stav.nastaveni.misto ?? 'zeme', lhuta: 86400 })
  useEffect(() => { a.obnov() }, [])
  const vyzvat = () => { if (platne(jmeno) && !k.pracuje) void a.zalozit(jmeno.trim(), n) }
  return (
    <Okno nazev="Souboj na dálku" zavrit={zavrit}>
      <p>Pošleš soupeři odkaz a oba dostanete stejné lodě. Rozkazy zadáváte skrytě, kolo se pak přehraje oběma.</p>
      {k.ulozene.length > 0 && (
        <ul class="so-seznam" aria-label="Rozehrané souboje">
          {k.ulozene.slice(0, 6).map((u) => (
            <li key={u.id}>
              <button class={'so-hra' + (u.naTahu ? ' tah' : '')} onClick={() => a.otevrit(u.id)}>
                <b>{u.souper ?? 'Čeká na soupeře'}</b><span>{stavJednoho(u)}{u.kolo > 0 && `, ${u.kolo}. kolo`}</span>
              </button>
              {u.faze === 'konec' && <button class="so-smazat" aria-label={`Odebrat souboj ${u.souper ?? ''}`} onClick={() => a.zapomen(u.id)}>×</button>}
            </li>
          ))}
        </ul>
      )}
      <Jmeno hodnota={jmeno} zmena={setJmeno} potvrdit={vyzvat} />
      <div class="volby velikosti" role="group" aria-label="Velikost bitvy">
        {(Object.keys(VELIKOSTI) as Velikost[]).map((v) => <button class="volba" aria-pressed={n.velikost === v} onClick={() => setN({ ...n, velikost: v })}><b>{VELIKOSTI[v].jmeno}</b><small>{lodi(lodiSestavy(VELIKOSTI[v].sestava, v))}</small></button>)}
      </div>
      <div class="volby" role="group" aria-label="Místo bitvy">
        {(Object.keys(MISTA) as Misto[]).map((v) => <button class="volba" aria-pressed={n.misto === v} onClick={() => setN({ ...n, misto: v })}>{MISTA[v].jmeno}</button>)}
      </div>
      <div class="volby" role="group" aria-label="Čas na jedno kolo">
        {LHUTY.map((v) => <button class="volba" aria-pressed={n.lhuta === v} data-popis="Tolik času má každý na jedno kolo. Kdo to nestihne, tomu rozkazy zadá štáb. Podruhé za sebou prohraje." onClick={() => setN({ ...n, lhuta: v })}>{JMENA_LHUT[v]}</button>)}
      </div>
      {k.hlaska && <p class="jejich" role="status">{k.hlaska}</p>}
      <button class="zlate velke" aria-disabled={!platne(jmeno) || k.pracuje} onClick={vyzvat}>{k.pracuje ? 'Zakládám' : 'Vyzvat soupeře'}</button>
    </Okno>
  )
}

/** Tlačítka Kopírovat a Sdílet; kde kopírovat nejde, zůstane odkaz k označení. */
function Odkaz({ adresa, text }: { adresa: string; text: string }) {
  const [stav, setStav] = useState<'ne' | 'ano'>('ne')
  const sdili = typeof navigator !== 'undefined' && typeof navigator.share === 'function'
  return (
    <>
      <input class="so-odkaz" type="text" readOnly value={adresa} aria-label="Odkaz pro soupeře" onFocus={(e) => (e.target as HTMLInputElement).select()} />
      <div class="dvojice">
        <button class={sdili ? 'tl' : 'zlate'} onClick={() => { void zkopiruj(adresa).then((ok) => { if (ok) setStav('ano') }) }}>{stav === 'ano' ? 'Zkopírováno' : 'Kopírovat odkaz'}</button>
        {sdili && <button class="zlate" onClick={() => { void navigator.share({ title: 'Velkoadmirál', text, url: adresa }).catch(() => {}) }}>Sdílet</button>}
      </div>
    </>
  )
}
/** Odkaz s klíčem: kdo ho otevře, hraje za tohoto hráče. */
function JineZarizeni({ hra }: { hra: Hra }) {
  const [hotovo, setHotovo] = useState(false)
  return (
    <button class="tl" data-popis="Zkopíruje tvůj soukromý odkaz. Kdo ho má, hraje za tebe, takže soupeři ho neposílej."
      onClick={() => { const o = hra.akce.dalka.odkazProNavrat(); if (o) void zkopiruj(o).then(setHotovo) }}>{hotovo ? 'Odkaz zkopírován' : 'Hrát na jiném zařízení'}</button>
  )
}

/** Pevné věty: poslední soupeřova a výběr vlastní. */
export function Vety({ hra, d }: { hra: Hra; d: PohledSouboje }) {
  const [vyber, setVyber] = useState(false)
  // stará věta z minulých kol už nic neříká
  const cerstva = (v: { veta: number; kolo: number } | null) => (v && (d.faze === 'konec' || v.kolo >= d.kolo - 1) ? VETY[v.veta] : null), jeho = cerstva(d.vety.souper), moje = cerstva(d.vety.ja)
  if (!d.souper) return null
  return (
    <div class="so-vety">
      {jeho && <q class="jejich">{jeho}</q>}
      {moje && <q class="nasi">{moje}</q>}
      <button class="tl" aria-expanded={vyber} onClick={() => setVyber(!vyber)}>Vzkaz</button>
      {vyber && <div class="so-vyber" role="group" aria-label="Vzkaz soupeři">{VETY.map((v, i) => <button class="tl" onClick={() => { setVyber(false); hra.akce.dalka.veta(i) }}>{v}</button>)}</div>}
    </div>
  )
}

/** Fáze 'dalka': bez bitvy karta na pozadí menu, s bitvou jen spodní lišta. */
export function Souboj({ hra }: { hra: Hra }) {
  const k = hra.stav.dalka, d = k.souboj, a = hra.akce.dalka
  const menu = <button class="tl" data-zpet onClick={() => hra.akce.doMenu()}>Do menu</button>
  if (d && hra.stav.bitva) return (
    <footer data-spodek class="lista so-cekani">
      <p role="status">{d.odevzdano ? <>Na tahu je <b class="jejich">{d.souper}</b></> : 'Kolo se přehraje za chvíli'} <Zbyva hra={hra} d={d} /></p>
      {k.hlaska && <p class="tlum">{k.hlaska}</p>}
      <div class="so-rada"><Vety hra={hra} d={d} /><JineZarizeni hra={hra} />{menu}</div>
      {d.nastaveni.lhuta > 600 && <p class="tlum so-pozdeji">Klidně odejdi, souboj najdeš v menu.</p>}
    </footer>
  )
  return (
    <div class="zaves so-karta"><section class="okno" aria-label="Souboj na dálku">
      {k.rezim === 'pozvanka' && k.pozvanka ? <Pozvanka hra={hra} /> : d?.faze === 'ceka' ? (
        <>
          <h2 class="vysledek">Výzva čeká</h2>
          <p>{popisBitvy(d.nastaveni)}. Pošli odkaz soupeři, stačí ho otevřít.</p>
          <Odkaz adresa={a.odkaz() ?? ''} text={`${d.jmeno} tě vyzývá na souboj.`} />
          {d.odevzdano ? <p class="nasi">Flotila už stojí na svých místech.</p> : <button class="tl" onClick={() => a.rozestavit()}>Zatím rozestavit flotilu</button>}
          <div class="so-rada"><JineZarizeni hra={hra} /><button class="tl" onClick={() => a.zrusit()}>Zrušit výzvu</button>{menu}</div>
          {k.hlaska && <p class="tlum" role="status">{k.hlaska}</p>}
        </>
      ) : (
        <>
          <p role="status">{k.hlaska ?? 'Spojuji se'}</p>
          {menu}
        </>
      )}
    </section></div>
  )
}
function Pozvanka({ hra }: { hra: Hra }) {
  const k = hra.stav.dalka, p = k.pozvanka!
  const [jmeno, setJmeno] = useState(() => minuleJmeno(hra))
  const prijmout = () => { if (platne(jmeno) && !k.pracuje) void hra.akce.dalka.pripojit(jmeno.trim()) }
  return (
    <>
      <h2 class="vysledek">{p.volno ? 'Výzva' : 'Obsazeno'}</h2>
      <p>{p.volno ? <><b class="jejich">{p.vyzyvatel}</b> tě vyzývá na souboj. Lodě máte oba stejné.</> : 'Tenhle souboj už má oba hráče.'}</p>
      <p class="tlum">{popisBitvy(p.nastaveni)}</p>
      {p.volno && <Jmeno hodnota={jmeno} zmena={setJmeno} potvrdit={prijmout} />}
      {p.volno && k.hlaska && <p class="jejich" role="status">{k.hlaska}</p>}
      <div class="dvojice">
        <button class="tl" data-zpet onClick={() => hra.akce.doMenu()}>Do menu</button>
        {p.volno && <button class="zlate velke" aria-disabled={!platne(jmeno) || k.pracuje} onClick={prijmout}>Přijmout</button>}
      </div>
    </>
  )
}

/** Telefon: hra se nespustí, odkaz se jen předá počítači. */
function NaPocitac({ p, adresa }: { p: DataPozvanky | null; adresa: string }) {
  return (
    <div class="zaves so-karta"><section class="okno" aria-label="Souboj na dálku">
      <h2 class="vysledek">Výzva</h2>
      <p>{p && <><b class="jejich">{p.vyzyvatel}</b> tě vyzývá na souboj. </>}Velkoadmirál se hraje na počítači. Otevři tam tenhle odkaz.</p>
      {p && <p class="tlum">{popisBitvy(p.nastaveni)}</p>}
      <Odkaz adresa={adresa} text="Souboj ve Velkoadmirálovi" />
    </section></div>
  )
}
export function pozvankaNaPocitac(koren: HTMLElement, o: { id: string; klic: string | null }) {
  const el = koren.appendChild(document.createElement('div')), adresa = `${location.origin}/?souboj=${o.id}${o.klic ? `#klic=${o.klic}` : ''}`
  el.className = 'vk'; el.lang = 'cs'
  const kresli = (p: DataPozvanky | null) => render(<NaPocitac p={p} adresa={adresa} />, el)
  kresli(null)
  // vlastní souboj se tu neotvírá, stačí jméno vyzyvatele
  const klient = vytvorKlienta({ uloziste: null })
  if (!o.klic) void klient.otevrit(o.id).then(() => { kresli(klient.stav.pozvanka); klient.znicit() })
}

/** Štítek v rohu při vlastním tahu: proti komu a kolik času zbývá. */
export function Stitek({ hra }: { hra: Hra }) {
  const k = hra.stav.dalka, d = k.souboj
  const [otevreno, setOtevreno] = useState(false)
  if (!d) return null
  return (
    <aside class={'cile so-stitek' + (otevreno ? ' otevrene' : '')}>
      <button class="cile-hlava" aria-expanded={otevreno} onClick={() => setOtevreno(!otevreno)}><b class="jejich">{d.souper ?? 'Bez soupeře'}</b><Zbyva hra={hra} d={d} /><i aria-hidden="true" /></button>
      {(otevreno || k.hlaska) && (
        <div class="cile-telo">
          {k.hlaska && <p class="jejich" role="status">{k.hlaska}</p>}
          {otevreno && d.zmeskal.ja > 0 && <p class="jejich">Minulé kolo za tebe odehrál štáb. Zmeškej i tohle a prohraješ.</p>}
          {otevreno && d.zmeskal.souper > 0 && <p>Soupeř minulé kolo nestihl.</p>}
          {otevreno && <p class="tlum">{d.souperOdevzdal ? 'Soupeř už má odesláno.' : 'Soupeř ještě přemýšlí.'}</p>}
          {otevreno && <Vety hra={hra} d={d} />}
        </div>
      )}
    </aside>
  )
}

export const DUVODY_SOUBOJE: Partial<Record<DuvodKonce, Record<'ja' | 'souper' | 'nikdo', string>>> = {
  vzdal: { ja: 'Soupeř to vzdal.', souper: 'Souboj skončil tvým vzdáním.', nikdo: '' },
  zmeskani: { ja: 'Soupeř dvě kola za sebou neposlal rozkazy.', souper: 'Dvě kola za sebou od tebe nepřišly rozkazy.', nikdo: 'Dvě kola za sebou neposlal rozkazy nikdo.' },
  pravidla: { ja: '', souper: '', nikdo: 'Hra mezitím dostala nová pravidla, souboj končí smírem.' },
}
/** Spodek obrazovky Konec: odveta místo nové bitvy. */
export function KonecSouboje({ hra }: { hra: Hra }) {
  const k = hra.stav.dalka, d = k.souboj!
  return (
    <>
      {k.hlaska && <p class="jejich" role="status">{k.hlaska}</p>}
      <div class="dvojice tlacitka">
        <button class="tl" onClick={() => hra.akce.doMenu()}>Do menu</button>
        <button class="zlate velke" data-dal aria-disabled={k.pracuje} onClick={() => hra.akce.dalka.odveta()}>{d.odveta ? 'Přijmout odvetu' : 'Odveta'}</button>
      </div>
    </>
  )
}
