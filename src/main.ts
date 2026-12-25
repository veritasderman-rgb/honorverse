import { inject } from '@vercel/analytics'
import { vytvorScenu } from './scena'
import { vytvorZvuk } from './zvuk'
import { vytvorHru } from './hra/vytvor'
import { pripojUI } from './ui'

const scena = vytvorScenu(document.getElementById('scena')!)
const hra = vytvorHru(scena, vytvorZvuk())
pripojUI(document.getElementById('ui')!, hra)
scena.menu(true)
if (import.meta.env.PROD) inject()
// uklidí offline cache staré hry (nový sw.js se sám odhlásí)
void navigator.serviceWorker?.getRegistrations().then((r) => r.forEach((x) => void x.update())).catch(() => {})
// pro zkoušky z konzole a Playwrightu
Object.assign(window, { hra, scena })
