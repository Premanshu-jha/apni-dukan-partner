import { describe, expect, it } from 'vitest'
import { readFileSync } from 'node:fs'

const word = (lang: string) => (JSON.parse(readFileSync(`src/i18n/${lang}/register.json`, 'utf8')) as Record<string, string>).leaveDuringPhoto

describe('leaving while a photo goes up', () => {
  it('says the photo is kept on the phone and goes up later, not that it may be lost', () => {
    expect(word('en')).toBe('A photo is still uploading. Leave anyway? It is kept on this phone and goes up later.')
    expect(word('en')).not.toMatch(/may not be saved/)
  })
  it('is written for all six languages, each its own', () => {
    const all = ['en', 'hi', 'te', 'kn', 'mr', 'ta'].map(word)
    expect(new Set(all).size).toBe(6)
  })
})
