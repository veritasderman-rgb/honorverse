import { existsSync, readdirSync } from 'node:fs'
import { describe, expect, it } from 'vitest'

describe('soubory pro telefon', () => {
  it.each([['audio', /^hudba-.*(?<!-m)\.mp3$/], ['povrch', /(?<!-m)\.jpg$/]] as const)('%s: každý soubor má menší verzi -m', (slozka, vzor) => {
    const plne = readdirSync('public/' + slozka).filter((f) => vzor.test(f))
    expect(plne.length).toBeGreaterThan(0)
    expect(plne.filter((f) => !existsSync(`public/${slozka}/${f.replace(/\.(\w+)$/, '-m.$1')}`))).toEqual([])
  })
})
