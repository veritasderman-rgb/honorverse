/** Texty nových režimů. Stahují se až s nimi, do hlavního slovníku se přidají při otevření. */
import { pridejTexty } from './i18n'
import { TEXTY as TB } from './texty/bitva'
import { TEXTY as OP } from './texty/operace'
import { TEXTY as POMEZI } from './texty/pomezi'
import { TEXTY as VY } from './texty/vyprava'

pridejTexty({ ...POMEZI, ...TB, ...OP, ...VY })
