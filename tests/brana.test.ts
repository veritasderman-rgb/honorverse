import { describe, expect, it } from 'vitest'
import { adresaProPocitac, jenPocitac } from '../src/brana'

const zarizeni = (dotyk: boolean, width: number, height: number) => jenPocitac(() => ({ matches: dotyk }), { width, height })
describe('obrazovka pro telefon', () => {
  it('zastaví jen dotyk bez myši na malé obrazovce', () => {
    expect(zarizeni(true, 390, 844)).toBe(true)
    expect(zarizeni(true, 932, 430)).toBe(true)
    expect(zarizeni(true, 1024, 1366)).toBe(false)   // velký tablet
    expect(zarizeni(false, 800, 600)).toBe(false)    // malé okno s myší
  })
  it('odkaz souboje drží i klíč hráče', () => {
    expect(adresaProPocitac('https://x.cz', '/', null)).toBe('https://x.cz/')
    expect(adresaProPocitac('https://x.cz', '/', { id: 'abcdefghij', klic: null })).toBe('https://x.cz/?souboj=abcdefghij')
    expect(adresaProPocitac('https://x.cz', '/', { id: 'abcdefghij', klic: 'k' })).toBe('https://x.cz/?souboj=abcdefghij#klic=k')
  })
})
