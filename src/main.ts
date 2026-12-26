import { inject } from '@vercel/analytics'
import { zAdresy } from './souboj/adresa'
import { jenPocitac, ukazBranu } from './brana'

// jako první: klíč hráče z odkazu pro návrat musí z adresy zmizet dřív, než ji uvidí statistiky
const odkaz = zAdresy()

// hra je pro počítač: telefon ukáže jen obrazovku s odkazem a scénu, modely ani zvuk vůbec nestahuje
if (jenPocitac()) ukazBranu(document.getElementById('ui')!, odkaz)
else void import('./start').then((m) => m.hraj(odkaz))

if (import.meta.env.PROD) inject({ beforeSend: (e) => ({ ...e, url: e.url.replace(/#.*$/, '').replace(/([?&])souboj=[^&]*&?/, '$1').replace(/[?&]$/, '') }) })
