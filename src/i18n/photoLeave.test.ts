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

describe('the come-back plan texts (Pooja\'s addendum, Lakshmi\'s J)', () => {
  const get = (lang: string, file: string, key: string) => (JSON.parse(readFileSync(`src/i18n/${lang}/${file}.json`, 'utf8')) as Record<string, string>)[key]
  it('say Grow and Pro in English, keep the plan names in Latin everywhere, and drop "who booked it"', () => {
    expect(get('en', 'register', 'servicesIntro')).toContain('On Clozest Grow and Pro, and in the free trial, customers get a reminder in the Clozest app')
    expect(get('en', 'setup', 'returnHint')).toBe('0 = no reminder. On Clozest Grow and Pro, customers who use the Clozest app get one message in the app, e.g. 21 days after a haircut.')
    for (const l of ['en', 'hi', 'te', 'kn', 'mr', 'ta']) {
      for (const [f, k] of [['register', 'servicesIntro'], ['setup', 'returnHint']]) {
        expect(get(l, f, k)).toMatch(/Grow/)
        expect(get(l, f, k)).toMatch(/Pro/)
      }
    }
  })
  it('keep the zero-width non-joiner before glued Telugu and Kannada endings', () => {
    expect(get('te', 'register', 'servicesIntro')).toContain('సర్వీస్\u200cలు')
    expect(get('te', 'setup', 'returnHint')).toContain('యాప్‌లో')
    expect(get('kn', 'register', 'servicesIntro')).toContain('ಆ್ಯಪ್‌ನಲ್ಲಿ')
    expect(get('kn', 'setup', 'returnHint')).toContain('ಹೇರ್‌ಕಟ್')
  })
})
