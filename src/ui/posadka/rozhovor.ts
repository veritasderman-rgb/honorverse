/**
 * Overlay rozhovoru posádky: místo děje, portréty a repliky odkrývané po
 * jedné; na konci volby kapitána nebo jedno tlačítko dál. Ukládání neřeší.
 */
import './posadka.css'
import { CHARACTERS } from '../../data/characters'
import type { Choice, Line, Scene } from '../../data/posadka'
import { getLang, t } from '../i18n'
import { avatarHtml, esc } from '../panels'

/** pomůcky z main.ts */
export interface UiDeps {
  overlay: (html: string) => HTMLElement
  onTap: (el: Element | null, fn: () => void) => void
}

/** chvíle po otevření / posledním odkrytí, kdy se klepnutí ignoruje */
const GUARD_MS = 350

/** klávesy patří jen rozhovoru, ne ovládání bitvy pod ním */
function captureKeys(el: HTMLElement, advance: () => void): () => void {
  const onKey = (e: KeyboardEvent): void => {
    if (!el.isConnected) return
    if (e.key === 'Tab') return
    e.stopImmediatePropagation()
    if (e.key !== ' ' && e.key !== 'Enter') return
    // na tlačítku nechat nativní aktivaci
    if ((e.target as Element | null)?.tagName === 'BUTTON') return
    e.preventDefault()
    if (!e.repeat) advance()
  }
  window.addEventListener('keydown', onKey, true)
  return () => window.removeEventListener('keydown', onKey, true)
}

const lineHtml = (l: Line): string => {
  const ch = CHARACTERS[l.who]
  const lang = getLang()
  const name = ch ? (lang === 'en' ? ch.nameEn ?? ch.name : ch.name) : l.who
  return (l.alone ? `<div class="talk-alone"><span>${esc(t('crew.alone'))}</span></div>` : '')
    + `<div class="talk-line">${avatarHtml(l.who)}<div>`
    + `<div class="talk-name">${esc(name)}${ch ? ` <span>· ${esc(t(ch.roleKey))}</span>` : ''}</div>`
    + `<div class="talk-text">${esc(l.text[lang])}</div></div></div>`
}

const optionsHtml = (choice: Choice, selected?: string): string =>
  `<div class="talk-choices">` + choice.options.map(o =>
    `<button class="talk-choice${o.id === selected ? ' active' : ''}" data-opt="${esc(o.id)}">`
    + `<b>${esc(o.text[getLang()])}</b><span>${esc(o.note[getLang()])}</span></button>`).join('')
  + `</div>`

export interface TalkOpts {
  scene: Scene
  /** které repliky zazní (indexy do scene.lines) */
  lines: number[]
  /** volba pod posledním řádkem — nedá se přeskočit */
  choice?: Choice
  /** všechno odkryté hned (opakované čtení) */
  revealed?: boolean
  /** popisek tlačítka dál (bez volby) */
  doneLabel: string
  onDone: (optionId?: string) => void
}

export function showTalk(ui: UiDeps, opts: TalkOpts): void {
  const lines = opts.lines.map(i => opts.scene.lines[i]).filter((l): l is Line => !!l)
  const el = ui.overlay(
    `<div class="talk-place">${esc(opts.scene.place[getLang()])}</div>`
    + `<div class="talk-lines" aria-live="polite"></div>`
    + `<div class="talk-end"></div>`
    + `<div class="talk-foot"><span class="talk-hint">${esc(t('crew.tapNext'))}</span>`
    + `<button class="talk-skip">${esc(t('crew.skip'))}</button></div>`,
  )
  el.classList.add('talk')
  const box = el.querySelector<HTMLElement>('.box')!
  const list = el.querySelector<HTMLElement>('.talk-lines')!
  const end = el.querySelector<HTMLElement>('.talk-end')!
  let shown = 0
  let finished = false
  let guard = performance.now() + GUARD_MS
  let release = (): void => { /* doplní se níž */ }

  const close = (optionId?: string): void => {
    if (finished) return
    finished = true
    release()
    el.remove()
    opts.onDone(optionId)
  }

  const showEnd = (): void => {
    el.querySelector('.talk-foot')?.remove()
    end.innerHTML = opts.choice
      ? optionsHtml(opts.choice)
      : `<button class="talk-done">${esc(opts.doneLabel)}</button>`
    guard = performance.now() + GUARD_MS
    ui.onTap(end.querySelector('.talk-done'), () => { if (performance.now() >= guard) close() })
    end.querySelectorAll<HTMLElement>('[data-opt]').forEach(b =>
      ui.onTap(b, () => { if (performance.now() >= guard) close(b.dataset.opt) }))
  }

  const reveal = (all = false): void => {
    if (shown >= lines.length) return
    const from = shown
    shown = all ? lines.length : shown + 1
    list.insertAdjacentHTML('beforeend', lines.slice(from, shown).map(lineHtml).join(''))
    if (shown >= lines.length) showEnd()
    // nová replika (nebo volby) do záběru; při odkrytí všeho začít od začátku
    // (s volbou ale musí být vidět možnosti, na telefonu by zůstaly pod okrajem)
    if (all && !opts.choice) box.scrollTop = 0
    else (shown >= lines.length ? end : list.lastElementChild!).scrollIntoView({ block: 'nearest' })
  }

  box.addEventListener('click', e => {
    if ((e.target as Element).closest('button') || performance.now() < guard) return
    reveal()
  })
  ui.onTap(el.querySelector('.talk-skip'), () => reveal(true))
  release = captureKeys(el, () => {
    if (shown < lines.length) reveal()
    else if (!opts.choice && performance.now() >= guard) close()
  })
  reveal(opts.revealed === true)
}

/** opakování mise: jen volba, minulá možnost je předvybraná */
export function showChoice(
  ui: UiDeps, choice: Choice, selected: string | undefined,
  onDone: (optionId: string) => void,
): void {
  let sel = selected
  const el = ui.overlay(
    `<h2>${esc(t('crew.choiceTitle'))}</h2>`
    + optionsHtml(choice, sel)
    + `<button class="talk-done"${sel ? '' : ' disabled'}>${esc(t('crew.toBattle'))}</button>`,
  )
  el.classList.add('talk')
  const done = el.querySelector<HTMLButtonElement>('.talk-done')!
  const guard = performance.now() + GUARD_MS
  let release = (): void => { /* doplní se níž */ }
  const confirm = (): void => {
    if (!sel || !el.isConnected || performance.now() < guard) return
    release()
    el.remove()
    onDone(sel)
  }
  el.querySelectorAll<HTMLElement>('[data-opt]').forEach(b => ui.onTap(b, () => {
    sel = b.dataset.opt
    el.querySelectorAll('[data-opt]').forEach(o => o.classList.toggle('active', o === b))
    done.disabled = false
  }))
  ui.onTap(done, confirm)
  release = captureKeys(el, confirm)
}
