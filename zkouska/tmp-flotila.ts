import { h, render } from 'preact'
import './prulom'
import { Prulom } from '../src/ui/prulom'
import { SinSlavy } from '../src/ui/zaznamy'
const w = window as any
const lod = (i: number, svaz: string, o = {}) => ({ id: svaz + i, jmeno: ['Trpělivost', 'Vrba', 'Kvočna', 'Dlouhá chvíle'][i % 4], trida: 'bitevni', svaz, index: i, kapitan: 'Irena Malá', vlajkova: i === 0, bitev: 3, znicila: 4 - i, jizvy: [], rysy: [], stav: 'slouzi', ...o })
w.kresli = (kam: string) => {
  const ui = document.getElementById('ui')!
  if (kam === 'sin') return render(h('div', { class: 'okno-telo' }, h(SinSlavy, null)), ui)
  const s = w.p.stav, svazy = s.v?.flotila ?? []
  const lode = svazy.flatMap((x: any) => [lod(0, x.id, { trida: x.trida, jizvy: [{ smer: 'bok', kde: 'U Kamen', kolo: 4, kdo: 'torpédoborec' }, { smer: 'bok', kde: 'U Kamen', kolo: 5, kdo: null }], rysy: [] }), lod(1, x.id, { trida: x.trida })])
  const a = lode[0]?.id ?? 'x'
  const postup = { verze: 1, odemceno: ['veteran', 'lehka', 'tove'], navratu: 2, vyprav: 3, veteran: lod(0, 'v'), padle: [{ jmeno: 'Sýkora', trida: 'fregaty', kapitan: 'Jan Vrána', veta: 'Kafe nechávám na stole.', datum: '2026-12-01' }] }
  if (lode[2]) Object.assign(lode[2], { stav: 'padla', konec: { kde: 'U Kamen', kolo: 6, kdo: null, veta: 'Zavřete za sebou, táhne sem.' } })
  const hlaseni = s.hlaseni && { ...s.hlaseni, zpravy: lode[2] ? [{ typ: 'padla', lod: lode[2].id, veta: 'Zavřete za sebou, táhne sem.' }, { typ: 'jizva', lod: a, jizva: lode[0].jizvy[0] }, { typ: 'zasluha', lod: a, znicila: 3 }] : [], zachranitelne: lode[2] ? [lode[2].id] : [], korist: { kdo: 'Krahův předvoj', palivo: 12, naboje: 20, ocel: 30, hodin: 2 } }
  render(null, ui)
  render(h(Prulom, { plavba: { ...s, lode, postup, hlaseni, odemceno: ['minova'] }, akce: w.p.akce }), ui)
}
