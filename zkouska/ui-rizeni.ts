/** Falešný příběh pro zkoušení obrazovek. Řízení tažení je skutečné (src/tazeni). */
import { vytvorTazeni } from '../src/tazeni'
import type { MisePribehu, Postava, Pribeh, Rozhodnuti } from '../src/tazeni/typy'

const P = (id: string, jmeno: string, funkce: string, strana: Postava['strana'], kousek?: Postava['kousek']): Postava =>
  ({ id, jmeno, funkce, strana, portret: id === 'novak' ? null : id, povaha: '', kousek })
const postavy = Object.fromEntries([
  P('varga', 'Lin Varga', 'náčelnice štábu', 'nasi', 'zed'), P('sip', 'Adam Šíp', 'velitel stíhačů', 'nasi', 'prulet'),
  P('haas', 'Bruno Haas', 'opraváři, loď Bašta', 'nasi', 'oprava'), P('roth', 'Kilián Roth', 'torpédovci', 'nasi', 'salva'),
  P('reyes', 'Inés Reyes', 'spojení a rušení', 'nasi', 'ruseni'), P('rook', 'Jasper Rook', 'pašerák od Jupiteru', 'sami', 'navnada'),
  P('brandl', 'Viktor Brandl', 'kancléř Rady', 'sami'), P('krahe', 'Osvald Krahe', 'velitel flotily Prstence', 'jejich', 'slib'),
  P('novak', 'Starý Novák', 'strojník', 'nasi'),
].map(p => [p.id, p]))

const rozhodnuti: Rozhodnuti = {
  id: 'r2', otazka: [{ kdo: 'varga', text: 'Transporty jsou čtyři. Vezmeme všechny a pomalu, nebo dva a rychle?' }],
  volby: [
    { id: 'vsechny', text: 'Poletí všichni.', naznak: 'Delší cesta pod palbou. Posádky si to budou pamatovat.', nasledek: { moralka: 10 }, odpoved: [{ kdo: 'haas', text: 'Dobře. Motory vydrží, když na ně nebudeme křičet.' }] },
    { id: 'dva', text: 'Dva a hned. Zbytek počká na druhou vlnu, {osloveni}.', naznak: 'Kratší boj, horší nálada.', nasledek: { moralka: -10, ocel: 40 }, odpoved: [{ kdo: 'varga', text: 'Zapíšu jména těch, co čekají.' }] },
    { id: 'rook', text: 'Zeptáme se Rooka, co za to chce.', naznak: null, nasledek: {}, odpoved: [] },
  ],
}

const NAZVY = ['První zvonění', 'Zhasnutý Maják', 'Zadní voj', 'Cizí tanker', 'V mračnech', 'Archiv na Io', 'Nad kaňonem', 'Kdo velí', 'Dvě vlajky', 'Poslední směna', 'Noční Evropa', 'Slunovrat']
const KAP = ['saturn', 'jupiter', 'mars', 'zeme'] as const
const mise: MisePribehu[] = NAZVY.map((nazev, i) => ({
  id: 'm' + (i + 1), cislo: i + 1, kapitola: KAP[Math.floor(i / 3)], nazev, misto: KAP[Math.floor(i / 3)],
  popisek: 'Průzkum Prstence obchází hlídku a nikdo doma nebere vysílačku.',
  uvod: [
    { kdo: 'vypravec', text: 'Saturn, rok 2341. Na můstku je cítit spálená káva a nikdo ji nevylije.' },
    { kdo: 'varga', text: '{osloveni}, hlásí se průzkum. Devět kontaktů a ani jeden se nepředstavil.' },
    { kdo: 'sip', text: 'Devět? To je akorát. Jestřábi jsou venku za dvě minuty.' },
  ],
  ukol: ['Vydrž do konce šestého kola.', 'Nenech padnout vlajkovou loď.'],
  rada: 'Stěnu otoč čelem k nim a fregaty nech u bitevní lodi, {osloveni}.',
  pred: i === 1 ? rozhodnuti : undefined,
  mist: 5,
  zadani: (s, v) => ({
    id: 'm' + (i + 1), nazev, misto: KAP[Math.floor(i / 3)], obtiznost: s.obtiznost, seed: 1, maxKol: 8, zamer: 'utok',
    hrac: v.map((x, k) => ({ id: x.id, jmeno: x.jmeno, trida: x.trida, lodi: x.lodi, poloha: [k * 40, 200], hladina: 0 })),
    souper: (['krizniky', 'fregaty', 'stihaci', 'torpedovci', 'bitevni'] as const).map((t, k) => ({ id: 's' + (k + 1), jmeno: ['Penále', 'Úrok', 'Exekuce', 'Upomínka', 'Splátka'][k], trida: t, lodi: 20, poloha: [k * 40, -200], hladina: 0, velitel: k === 0 ? 'krahe' : undefined, kousek: k === 0 ? 'slib' : undefined })),
    stanice: { rezim: i === 6 ? 'pevnost' : 'sporna', drzi: i === 6 ? 'souper' : null },
    cile: [
      { id: 'a', text: 'Vydržet do konce 6. kola', hlavni: true, cil: { druh: 'prezit', kol: 6 } },
      { id: 'b', text: 'Vlajková loď přežije', hlavni: true, cil: { druh: 'prezit', kol: 6 } },
      { id: 'c', text: 'Ztratit nejvýš 40 lodí', hlavni: false, cil: { druh: 'ztraty', nejvys: 40 } },
    ],
    zvraty: [],
  }),
  poVyhre: [{ kdo: 'haas', text: 'Bašta drží. Má tři díry a jednu nabručenou posádku.' }],
  poProhre: [{ kdo: 'varga', text: 'Stahujeme se. Seznam jmen máte na stole.' }],
  prohraPokracuje: i !== 1,
  odmena: { ocel: 120, zaCil: { c: { ocel: 30 } } },
}))

export const PRIBEH: Pribeh = {
  nazev: 'Dlouhý návrat',
  prolog: [
    { kdo: 'vypravec', text: 'Před osmatřiceti lety přestaly k Saturnu chodit zásoby. Napsali tomu dočasně.' },
    { kdo: 'krahe', text: 'Letíme domů. Vezeme účet a ten se bude platit.' },
    { kdo: 'brandl', text: 'Žádám vás o klid. Rada má situaci pod kontrolou a já spím čtyři hodiny denně.' },
  ],
  postavy,
  pocatecni: [
    { id: 'h1', jmeno: 'Bašta', trida: 'bitevni', lodi: 8, velitel: 'haas', zkusenost: 2 },
    { id: 'h2', jmeno: 'Hradba', trida: 'krizniky', lodi: 30, velitel: 'varga', zkusenost: 1 },
    { id: 'h3', jmeno: 'Jestřábi', trida: 'stihaci', lodi: 80, velitel: 'sip', zkusenost: 1 },
    { id: 'h4', jmeno: 'Sršni', trida: 'torpedovci', lodi: 36, velitel: 'roth' },
    { id: 'h5', jmeno: 'Slídiči', trida: 'fregaty', lodi: 36, velitel: 'reyes' },
    { id: 'h6', jmeno: 'Učni', trida: 'krizniky', lodi: 18 },
  ],
  mise,
  konce: [{
    id: 'smir', nazev: 'Smír', text: [{ kdo: 'vypravec', text: 'Dluh se zaplatil. Ne celý.' }],
    epilog: [
      { kdo: 'varga', text: 'Vede archiv. Seznam padlých doplnila o tři jména, která Rada vynechala.' },
      { kdo: 'sip', text: 'Odletěl k Saturnu hledat bratra. Poslal jednu zprávu, dlouhou dvě slova.' },
      { kdo: 'haas', text: 'Bašta stojí v doku. Chodí se na ni dívat každé úterý.' },
      { kdo: 'novak', text: 'Otevřel dílnu na Marsu a opravuje hrnky.' },
    ],
  }],
}
export const rizeni = vytvorTazeni(PRIBEH)
