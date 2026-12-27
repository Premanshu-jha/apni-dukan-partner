/// <reference types="node" />
import { readFileSync } from 'node:fs'

const read = (lang: string, area: string) => JSON.parse(readFileSync(`${process.cwd()}/src/i18n/${lang}/${area}.json`, 'utf8')) as Record<string, string>

/** The salon's page on clozest.in shows the whole salon once its owner agreed: the policy and the Share screen say so. */
describe('what the salon page shows, in the policy and on Share', () => {
  it('in English: the full address, price group, brand, praise, closed days and all free times', () => {
    const { publicPage } = read('en', 'privacy')
    for (const part of ["the salon's name, full address, place on the map, kind and price group, its brand if it has one", 'rating and what customers praise, opening hours, closed days and free times', "what you put on your salon's page with your work photos, the number customers can call", 'It never shows your staff, or which of them is a woman.'])
      expect(publicPage).toContain(part)
    for (const key of ['customersSee', 'customersSeeLook']) expect(read('en', 'share')[key]).toContain('sees your full address, photos, prices, rating and free times')
  })

  // How each language said "some free times" before: no longer true
  it.each(Object.entries({
    en: 'some free times',
    hi: 'कुछ ख़ाली समय',
    te: 'కొన్ని ఖాళీ',
    ta: 'சில ஃப்ரீ',
    kn: 'ಕೆಲವು ಖಾಲಿ',
    mr: 'काही मोकळ्या',
  }))('in %s: no longer "some" free times, and Share says the same with and without booking', (lang, some) => {
    const { publicPage } = read(lang, 'privacy')
    expect(publicPage).toContain('clozest.in')
    expect(publicPage).not.toContain(some)
    const share = read(lang, 'share')
    expect(share.customersSee.startsWith(share.customersSeeLook)).toBe(true)
  })
})
