/** Texty a vzhled štítků na mapě. */
import type { Kontakt } from '../../system/typy'

/** Jak starý je obraz: minuty do hodiny, pak hodiny. */
export function stari(h: number): string {
  const m = Math.round(h * 60); if (m < 2) return 'teď'
  if (m < 60) return `před ${m < 10 ? m : Math.round(m / 5) * 5} min`
  return `před ${h < 9.5 ? String(Math.round(h * 2) / 2).replace('.', ',') : Math.round(h)} h`
}
/** za jak dlouho: „35 min“, „12,5 h“ */
export const zaCas = (h: number) => (h < 0.95 ? `${Math.max(5, Math.round(h * 12) * 5)} min` : `${String(Math.round(h * 2) / 2).replace('.', ',')} h`)
/** Malé hodiny: vyplněná výseč je stáří obrazu, celý kruh hodina. */
export function hodiny(h: number): string {
  const k = Math.min(0.999, Math.max(0.02, h % 1 || (h >= 1 ? 0.999 : 0))), a = k * 6.28319, x = 8 + Math.sin(a) * 6, y = 8 - Math.cos(a) * 6
  return `<svg viewBox="0 0 16 16"><circle cx="8" cy="8" r="7" fill="none" stroke="currentColor" stroke-width="1.4"/>${h >= 1 ? '<circle cx="8" cy="8" r="6" fill="currentColor" opacity=".35"/>' : ''}<path d="M8 8V2A6 6 0 ${k > 0.5 ? 1 : 0} 1 ${x.toFixed(2)} ${y.toFixed(2)}Z" fill="currentColor"/></svg>`
}
export const lodiKontaktu = (k: Pick<Kontakt, 'lodi'>) => (!k.lodi ? 'neznámá síla' : `${k.lodi[0] === k.lodi[1] ? k.lodi[0] : `${k.lodi[0]}–${k.lodi[1]}`} ${k.lodi[1] === 1 ? 'loď' : k.lodi[1] < 5 ? 'lodě' : 'lodí'}`)
export const stitekStari = (h: number) => `${hodiny(h)}<span>${stari(h)}</span>`
export const stitekKontaktu = (k: Kontakt, uvidi?: number) => `<b>Soupeř, ${lodiKontaktu(k)}</b><u>${hodiny(k.stari)}${k.ztraceny ? 'ztracen ' : 'viděno '}${stari(k.stari)}</u>${uvidi !== undefined ? `<em>uvidí nás za ${Math.max(1, Math.round(uvidi * 60))} min</em>` : ''}`

export const STYL = `
.vp .ms-n{display:flex;align-items:baseline;gap:6px;padding:2px 7px 3px;border-bottom:2px solid #6cb4ff;background:rgba(6,10,19,.72);color:#dcecff;font-size:13px}
.vp .ms-n i{font-style:normal;font-weight:800;color:#6cb4ff}
.vp .ms-n.vyb{background:#1d3357;color:#fff}
.vp .ms-k{display:flex;flex-direction:column;padding:2px 7px 3px;border-bottom:2px solid #ff7a55;background:rgba(19,9,8,.72);color:#ffd9cd;font-size:13px}
.vp .ms-k u{display:flex;align-items:center;gap:4px;text-decoration:none;font-weight:400;font-size:12px;color:#ff9f82}
.vp .ms-k em{font-style:normal;font-weight:600;font-size:12px;color:#ffd9cd}
.vp .ms-k svg,.vp .ms-k>svg{width:12px;height:12px;color:#ff9f82;flex:none}
.vp .ms-k.vyb{background:#4a1c12}
.vp .ms-k.pryc{border-bottom-style:dashed;opacity:.8}
.vp .ms-t{font-size:12px;font-weight:400;color:#a9b9d3;text-shadow:0 0 5px #02040a,0 0 2px #02040a;padding:1px 3px}
.vp .ms-planeta{font-size:14px;color:#d6e1f3}
.vp .ms-majak,.vp .ms-stanice{font-weight:600;color:#e8eef8}
.vp .ms-t.hrac{color:#8fc6ff}.vp .ms-t.souper{color:#ff9f82}
.vp .ms-vychod{font-size:13px;font-weight:600;color:#fff;background:rgba(6,10,19,.72);border-bottom:2px solid #e8eef8;padding:2px 7px 3px}
.vp .ms-vychod.souper{border-bottom-color:#ff7a55}
.vp .ms-vychod i{font-style:normal;font-weight:400;margin-left:7px;color:#b9c6dd}
.vp .ms-vlna{font-size:13px;font-weight:600;color:#06101f;background:#a9d3ff;padding:3px 9px 4px}
.vp .ms-br{font-size:12px;font-weight:600;color:#e8f2ff;background:rgba(6,10,19,.72);padding:1px 6px 2px}
.vp .ms-vychod.pozde i{color:#ff9f82}.vp .ms-vychod em{display:block;font-style:normal;font-size:12px;color:#ff9f82}
.vp .ms-cil{font-size:12px;font-weight:600;color:#ffe2a3;background:rgba(6,10,19,.72);padding:1px 6px 2px}
.vp .ms-cil.pozde,.vp .ms-br.pozde{color:#ff9f82}
.vp .ms-miny{font-size:12px;font-weight:600;color:#ff9f82;text-shadow:0 0 4px #02040a,0 0 2px #02040a}.vp .ms-miny.hrac{color:#8fc6ff}
.vp .ms-n[data-mimo=l]::before,.vp .ms-k[data-mimo=l]>b::before,.vp .ms-vychod[data-mimo=l]::before{content:'◀ '}.vp .ms-n[data-mimo=p]::after,.vp .ms-k[data-mimo=p]>b::after,.vp .ms-vychod[data-mimo=p]::after{content:' ▶'}.vp .ms-n[data-mimo=n]::before,.vp .ms-k[data-mimo=n]>b::before,.vp .ms-vychod[data-mimo=n]::before{content:'▲ '}.vp .ms-n[data-mimo=d]::before,.vp .ms-k[data-mimo=d]>b::before,.vp .ms-vychod[data-mimo=d]::before{content:'▼ '}
.vp .ms-t.vyb{color:#fff;box-shadow:0 1px 0 #fff}
.vp .ms-h{font-size:11px;font-weight:600;color:#8fc6ff;text-shadow:0 0 4px #02040a}
.vp .ms-d{font-size:12px;font-weight:600;color:#a9d3ff;text-shadow:0 0 4px #02040a,0 0 2px #02040a}
.vp .ms-r{font-size:11px;font-weight:400;color:#6f86ad;text-shadow:0 0 4px #02040a}
`
