import { describe, expect, it } from 'vitest'
import { noveJmenoPadleho, prejmenujSvazy } from '../src/tazeni/jmena'
import { zkontroluj } from '../src/tazeni/uloziste'

describe('přejmenování svazů v uložené hře', () => {
  it('přepíše známé svazy podle id, i v uskupeních na mapě', () => {
    const stare = { flotila: [{ id: 'kovarna', jmeno: 'Kovárna' }], uskupeni: [{ id: 's-ragna', jmeno: 'Exekuce', svazy: [{ id: 's-ragna-1', jmeno: 'Exekuce' }] }] }
    expect(prejmenujSvazy(stare)).toEqual({ flotila: [{ id: 'kovarna', jmeno: 'Meridian' }], uskupeni: [{ id: 's-ragna', jmeno: 'Vendetta', svazy: [{ id: 's-ragna-1', jmeno: 'Vendetta' }] }] })
    expect(stare.flotila[0].jmeno).toBe('Kovárna')
  })
  it('jednotlivé lodě, cizí id a nové zápisy nechá být', () => {
    const x = { lode: [{ id: 'kovarna#1', jmeno: 'Tetřev', svaz: 'kovarna' }], flotila: [{ id: 'jezci', jmeno: 'Sentry' }, { id: 'x', jmeno: 'Kovárna' }] }
    expect(prejmenujSvazy(x)).toBe(x)
  })
  it('tažení po načtení ukazuje nová jména, i u padlých', () => {
    const s = zkontroluj({ verze: 1, flotila: [{ id: 'jestrabi', jmeno: 'Jestřábi', trida: 'stihaci', lodi: 5 }], padli: [{ jmeno: 'Ježci', velitel: null, mise: 'm1' }] })!
    expect(s.flotila[0].jmeno).toBe('Kestrel')
    expect(s.padli[0].jmeno).toBe('Sentry')
    expect(noveJmenoPadleho('Domobrana Marsu')).toBe('Domobrana Marsu')
  })
})
