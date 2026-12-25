/** Telefon: hrubé ukazovátko a malý displej. Dostává jen menší varianty souborů (přípona -m). */
export const TELEFON = typeof window !== 'undefined' && typeof window.matchMedia === 'function' && window.matchMedia('(pointer: coarse)').matches && Math.min(screen.width, screen.height) < 900
